import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { QUIZ_RULE_TEXT, TAKEAWAY_RULE_TEXT } from "@/lib/quiz-rules";
import {
  checkExtras,
  parseDecision,
  readDecisions,
  readQuery,
  type ItemError,
} from "@/lib/moderation-decisions";

export const dynamic = "force-dynamic";

/**
 * Endpoint the scheduled AI moderator calls. It keeps all DB/email credentials
 * on the server: the routine only needs the shared secret + the site URL.
 *
 *  GET  ?secret=CRON_SECRET  -> pending edits + submissions to review (or {disabled:true}),
 *                               plus `rules` for the quiz and key takeaways
 *  POST ?secret=CRON_SECRET  -> { decisions: [...] } : validate, apply, log; returns
 *                               { applied, done, errors }. The routine emails `done`
 *                               through /api/digest.
 *  POST ...&dry_run=1        -> same lookups and validation, writes nothing
 *
 * Approving a submission needs a quiz and key takeaways that pass
 * src/lib/quiz-rules.ts; lesson edits may replace them; article edits can't.
 * Request and decision checks live in src/lib/moderation-decisions.ts.
 */

function authed(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const url = new URL(req.url);
  const provided = url.searchParams.get("secret") || req.headers.get("x-cron-secret");
  return provided === secret;
}

function slugify(s: string): string {
  return (
    s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80) ||
    "untitled"
  );
}

// Same rule text the validators enforce, so the routine never drifts from the code.
const RULES = { quiz: QUIZ_RULE_TEXT, key_takeaways: TAKEAWAY_RULE_TEXT };

export async function GET(req: Request) {
  if (!authed(req)) return new NextResponse(null, { status: 401 });
  const admin = createAdminClient();

  const { data: cfg } = await admin
    .from("app_config")
    .select("value")
    .eq("key", "moderation_enabled")
    .maybeSingle();
  if (cfg && cfg.value === false)
    return NextResponse.json({ disabled: true, edits: [], submissions: [], rules: RULES });

  const [{ data: edits }, { data: subs }] = await Promise.all([
    admin
      .from("content_edits")
      .select("id, content_type, lesson_id, article_id, original_content, proposed_content, note")
      .eq("status", "pending")
      .limit(30),
    admin
      .from("content_submissions")
      .select("id, department_id, module_id, new_module_title, title, summary, content, note")
      .eq("status", "pending")
      .limit(30),
  ]);

  // Enrich edits with the lesson/article title (and a lesson's live quiz and
  // takeaways); submissions with dept/module names.
  const lessonIds = [...new Set((edits ?? []).map((e) => e.lesson_id).filter(Boolean))] as string[];
  const artIds = [...new Set((edits ?? []).map((e) => e.article_id).filter(Boolean))] as string[];
  const deptIds = [...new Set((subs ?? []).map((s) => s.department_id as string))];
  const modIds = [...new Set((subs ?? []).map((s) => s.module_id).filter(Boolean))] as string[];
  type LessonRow = { id: string; title: string; quiz: unknown; key_takeaways: unknown };
  const [lessons, arts, depts, mods] = await Promise.all([
    lessonIds.length
      ? admin.from("lessons").select("id, title, quiz, key_takeaways").in("id", lessonIds)
      : Promise.resolve({ data: [] as LessonRow[] }),
    artIds.length
      ? admin.from("articles").select("id, title").in("id", artIds)
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
    deptIds.length
      ? admin.from("departments").select("id, name").in("id", deptIds)
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    modIds.length
      ? admin.from("modules").select("id, title").in("id", modIds)
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
  ]);
  const lb = new Map(((lessons.data ?? []) as LessonRow[]).map((l) => [l.id, l]));
  const at = new Map((arts.data ?? []).map((a) => [a.id, a.title]));
  const dt = new Map((depts.data ?? []).map((d) => [d.id, d.name]));
  const mt = new Map((mods.data ?? []).map((m) => [m.id, m.title]));

  return NextResponse.json({
    rules: RULES,
    edits: (edits ?? []).map((e) => {
      const isArticle = e.content_type === "article";
      const lesson = isArticle ? undefined : lb.get(e.lesson_id as string);
      return {
        id: e.id,
        content_type: isArticle ? "article" : "lesson",
        lessonTitle: isArticle
          ? (at.get(e.article_id as string) ?? "Unknown article")
          : (lesson?.title ?? "Unknown lesson"),
        note: e.note,
        original_content: e.original_content,
        proposed_content: e.proposed_content,
        current_quiz: lesson?.quiz ?? null,
        current_key_takeaways: lesson?.key_takeaways ?? null,
      };
    }),
    submissions: (subs ?? []).map((s) => ({
      id: s.id,
      title: s.title,
      department: dt.get(s.department_id as string) ?? "-",
      module: s.module_id
        ? (mt.get(s.module_id as string) ?? "an existing module")
        : `New module: ${s.new_module_title ?? "Community Lessons"}`,
      summary: s.summary,
      content: s.content,
      note: s.note,
    })),
  });
}

type Done = {
  kind: string;
  title: string;
  decision: string;
  reason: string;
  quiz_questions?: number;
  key_takeaways?: number;
};

export async function POST(req: Request) {
  if (!authed(req)) return new NextResponse(null, { status: 401 });
  // Fails closed: a misspelled dry-run flag is a 400, never a real run.
  const query = readQuery(new URL(req.url).searchParams);
  if ("error" in query) return NextResponse.json({ error: query.error }, { status: 400 });
  const dryRun = query.dryRun;
  const admin = createAdminClient();

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }

  const errors: ItemError[] = [];
  const read = readDecisions(body);
  if ("error" in read) errors.push(read.error);
  const decisions = "decisions" in read ? read.decisions : [];

  const done: Done[] = [];
  const wouldApply: (Omit<Done, "reason"> & { id: string })[] = [];
  const seen = new Set<string>();
  // Set once lesson or article content is actually written, for revalidation.
  let published = false;

  for (const raw of decisions) {
    let kind = "unknown";
    let id = "";
    let title: string | undefined;
    let wrote = false;
    // A module this decision created, removed again if its lesson insert fails.
    let newModuleId: string | null = null;
    const fail = (msgs: string[]) => errors.push({ kind, id, ...(title ? { title } : {}), errors: msgs });

    try {
      const parsed = parseDecision(raw);
      if ("error" in parsed) {
        errors.push(parsed.error);
        continue;
      }
      const d = parsed.d;
      kind = d.kind;
      id = d.id;
      const approve = d.decision !== "rejected";

      if (seen.has(`${d.kind}:${d.id}`)) {
        fail(["Duplicate decision for this item in the same batch; send one decision per item."]);
        continue;
      }
      seen.add(`${d.kind}:${d.id}`);

      if (d.kind === "edit") {
        // Lookups and validation first; nothing is written unless all of it passes.
        const { data: edit, error: lookupErr } = await admin
          .from("content_edits")
          .select("id, content_type, lesson_id, article_id, proposed_content, status")
          .eq("id", d.id)
          .maybeSingle();
        if (lookupErr) throw new Error(`Couldn't look up this edit (check the id): ${lookupErr.message}`);
        if (!edit) {
          fail(["No edit with this id. Copy the id exactly from the GET, or drop this decision if the item is gone."]);
          continue;
        }
        if (edit.status !== "pending") {
          fail([`This edit was already reviewed (status "${edit.status}"). Drop this decision.`]);
          continue;
        }
        const isArticle = edit.content_type === "article";
        const targetTable = isArticle ? "articles" : "lessons";
        const targetId = (isArticle ? edit.article_id : edit.lesson_id) as string;
        const { data: target } = await admin
          .from(targetTable)
          .select("title")
          .eq("id", targetId)
          .maybeSingle();
        title = (target?.title as string) ?? (isArticle ? "article" : "lesson");
        const x = checkExtras(d, isArticle ? "article" : "lesson");
        if (x.errors.length) {
          fail(x.errors);
          continue;
        }
        const counts = {
          ...(x.quiz ? { quiz_questions: x.quiz.length } : {}),
          ...(x.takeaways ? { key_takeaways: x.takeaways.length } : {}),
        };
        if (dryRun) {
          wouldApply.push({ kind: "edit", id: d.id, title, decision: d.decision, ...counts });
          continue;
        }

        if (approve) {
          const content =
            d.decision === "edited_and_approved" && d.corrected_content
              ? d.corrected_content
              : (edit.proposed_content as string);
          const update: Record<string, unknown> = { content };
          if (x.quiz) update.quiz = x.quiz;
          if (x.takeaways) update.key_takeaways = x.takeaways;
          const { error } = await admin.from(targetTable).update(update).eq("id", targetId);
          if (error) throw new Error(`Couldn't update the ${isArticle ? "article" : "lesson"}: ${error.message}`);
          published = wrote = true;
        }
        const { error: statusErr } = await admin
          .from("content_edits")
          .update({ status: approve ? "accepted" : "rejected", reviewed_at: new Date().toISOString() })
          .eq("id", d.id);
        const { error: logErr } = await admin.from("moderation_log").insert({
          kind: "edit",
          ref_id: d.id,
          title,
          decision: d.decision,
          reason: d.reason ?? null,
          sources: d.sources,
        });
        done.push({ kind: "edit", title, decision: d.decision, reason: d.reason ?? "", ...counts });
        const after = [
          statusErr && `Applied, but marking the edit reviewed failed: ${statusErr.message}`,
          logErr && `Applied, but the moderation log insert failed: ${logErr.message}`,
        ].filter((m): m is string => !!m);
        if (after.length) fail(after);
      } else {
        const { data: sub, error: lookupErr } = await admin
          .from("content_submissions")
          .select("*")
          .eq("id", d.id)
          .maybeSingle();
        if (lookupErr) throw new Error(`Couldn't look up this submission (check the id): ${lookupErr.message}`);
        if (!sub) {
          fail([
            "No submission with this id. Copy the id exactly from the GET, or drop this decision if the item is gone.",
          ]);
          continue;
        }
        title = sub.title as string;
        if (sub.status !== "pending") {
          fail([`This submission was already reviewed (status "${sub.status}"). Drop this decision.`]);
          continue;
        }
        const x = checkExtras(d, "submission");
        if (x.errors.length) {
          fail(x.errors);
          continue;
        }
        const counts = approve
          ? { quiz_questions: x.quiz!.length, key_takeaways: x.takeaways!.length }
          : {};
        if (dryRun) {
          wouldApply.push({ kind: "submission", id: d.id, title, decision: d.decision, ...counts });
          continue;
        }

        let createdLessonId: string | null = null;
        if (approve) {
          // resolve module
          let moduleId = sub.module_id as string | null;
          if (!moduleId) {
            const modTitle = (sub.new_module_title as string) || "Community Lessons";
            const { data: maxMod } = await admin
              .from("modules")
              .select("sort_order")
              .eq("department_id", sub.department_id as string)
              .order("sort_order", { ascending: false })
              .limit(1)
              .maybeSingle();
            const base = slugify(modTitle);
            let slug = base;
            for (let i = 2; ; i++) {
              const { data: clash } = await admin
                .from("modules")
                .select("id")
                .eq("department_id", sub.department_id as string)
                .eq("slug", slug)
                .maybeSingle();
              if (!clash) break;
              slug = `${base}-${i}`;
            }
            const { data: mod, error: modErr } = await admin
              .from("modules")
              .insert({
                department_id: sub.department_id as string,
                title: modTitle,
                slug,
                sort_order: ((maxMod?.sort_order as number) ?? 0) + 1,
              })
              .select("id")
              .single();
            if (modErr || !mod) throw new Error(`Couldn't create the module: ${modErr?.message ?? "no row"}`);
            wrote = true;
            moduleId = newModuleId = mod.id as string;
          }
          const { data: maxLes } = await admin
            .from("lessons")
            .select("sort_order")
            .eq("module_id", moduleId)
            .order("sort_order", { ascending: false })
            .limit(1)
            .maybeSingle();
          const base = slugify(title);
          let slug = base;
          for (let i = 2; ; i++) {
            const { data: clash } = await admin
              .from("lessons")
              .select("id")
              .eq("module_id", moduleId)
              .eq("slug", slug)
              .maybeSingle();
            if (!clash) break;
            slug = `${base}-${i}`;
          }
          const content =
            d.decision === "edited_and_approved" && d.corrected_content
              ? d.corrected_content
              : (sub.content as string);
          const words = content.split(/\s+/).length;
          const { data: les, error: lesErr } = await admin
            .from("lessons")
            .insert({
              module_id: moduleId,
              slug,
              title,
              summary: (sub.summary as string) ?? null,
              content,
              estimated_minutes: Math.max(1, Math.round(words / 200)),
              sort_order: ((maxLes?.sort_order as number) ?? 0) + 1,
              quiz: x.quiz,
              key_takeaways: x.takeaways,
            })
            .select("id")
            .single();
          if (lesErr || !les) throw new Error(`Couldn't create the lesson: ${lesErr?.message ?? "no row"}`);
          createdLessonId = les.id as string;
          newModuleId = null;
          published = wrote = true;
        }
        const { error: statusErr } = await admin
          .from("content_submissions")
          .update({
            status: approve ? "accepted" : "rejected",
            reviewed_at: new Date().toISOString(),
            created_lesson_id: createdLessonId,
          })
          .eq("id", d.id);
        const { error: logErr } = await admin.from("moderation_log").insert({
          kind: "submission",
          ref_id: d.id,
          title,
          decision: d.decision,
          reason: d.reason ?? null,
          sources: d.sources,
        });
        done.push({ kind: "submission", title, decision: d.decision, reason: d.reason ?? "", ...counts });
        const after = [
          statusErr && `Published, but marking the submission reviewed failed: ${statusErr.message}`,
          logErr && `Published, but the moderation log insert failed: ${logErr.message}`,
        ].filter((m): m is string => !!m);
        if (after.length) fail(after);
      }
    } catch (e) {
      // One bad decision can't break the batch, but it is reported.
      let msg = e instanceof Error ? e.message : String(e);
      // Don't leave an empty module behind; a retry would create another one.
      if (newModuleId) {
        try {
          const { error: delErr } = await admin.from("modules").delete().eq("id", newModuleId);
          if (delErr) throw new Error(delErr.message);
          wrote = false;
        } catch (de) {
          msg += `; the new empty module it created couldn't be removed (${de instanceof Error ? de.message : String(de)})`;
        }
      }
      fail([`${wrote ? "Partly applied, check it by hand" : "Not applied"}: ${msg}`]);
    }
  }

  if (dryRun) return NextResponse.json({ dry_run: true, applied: 0, would_apply: wouldApply, errors });

  // Revalidate cached content if anything was published, so it goes live.
  if (published) revalidateTag("catalog", "max");

  // No email here: the scheduled routine folds `done` into one combined digest.
  return NextResponse.json({ applied: done.length, done, errors });
}
