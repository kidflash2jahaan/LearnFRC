import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { gradeQuizCheck, networkKey, waitMessage } from "@/lib/app/quiz-grade";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE = { "Cache-Control": "no-store" };

/** Errors in the `{ error, code }` shape every /api/app route uses, since the
 *  app calls this route for guests too. Statuses are unchanged. */
function err(status: number, code: string, error: string, headers?: HeadersInit) {
  return NextResponse.json({ error, code }, { status, headers: { ...NO_STORE, ...headers } });
}

/**
 * Lesson progress for a reader with no account, keyed to the anonymous visitor
 * id.
 *
 * This is not a mirror of localStorage any more. It is the ONLY copy
 * /api/migrate-guest will carry into a real account, because a client supplied
 * list of lesson ids is not evidence that anyone did the lessons. So the quiz
 * gate is enforced here exactly the way setLessonComplete enforces it for
 * signed-in readers: same rule, same server, no account required. quiz_passed is
 * then a fact rather than a claim, and "sign up and keep your progress" is a
 * promise the migration can actually honour.
 *
 * Anonymous and rate limited. Writes go through the service role client because
 * guest_progress is RLS-locked with no public policies.
 */

/** The visitor's completed lesson ids, the set that migrates at signup. */
export async function GET(req: Request) {
  const visitor = (
    new URL(req.url).searchParams.get("visitorId") || ""
  ).slice(0, 64);
  if (!visitor)
    return NextResponse.json({ lessonIds: [] }, { headers: NO_STORE });

  if (!(await rateLimit("guest-progress-read", 240, 3600)))
    return NextResponse.json({ lessonIds: [] }, { headers: NO_STORE });

  const admin = createAdminClient();
  // Paged, because PostgREST silently truncates any select at 1000 rows. One
  // visitor cannot realistically pass that today, there are 394 lessons, but the
  // catalogue grows and a silent truncation here would quietly drop lessons out
  // of somebody's migration.
  const PAGE = 1000;
  const ids: string[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data } = await admin
      .from("guest_progress")
      .select("lesson_id")
      .eq("visitor", visitor)
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    const chunk = (data ?? []) as { lesson_id: string }[];
    for (const r of chunk) ids.push(r.lesson_id);
    if (chunk.length < PAGE) break;
  }
  return NextResponse.json({ lessonIds: ids }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return err(400, "validation", "Something went wrong. Try again.");
  }

  const visitor =
    typeof body.visitorId === "string" && body.visitorId.length <= 64
      ? body.visitorId
      : "";
  const lessonId = typeof body.lessonId === "string" ? body.lessonId : "";
  if (!visitor || !UUID.test(lessonId))
    return err(400, "validation", "Something went wrong. Try again.");

  const complete = body.complete !== false; // default true
  const answers = Array.isArray(body.answers) ? (body.answers as unknown[]) : null;

  // 429, not a silent 204. The client parks unconfirmed writes in a retry queue
  // and needs to tell "saved" apart from "dropped". The old 204-on-limit was
  // indistinguishable from success, so a throttled completion looked saved and
  // then vanished at signup.
  if (!(await rateLimit("guest-progress", 120, 3600)))
    return err(429, "rate_limited", "Too many attempts. Wait a minute and try again.", {
      "Retry-After": "3600",
    });

  const admin = createAdminClient();

  if (!complete) {
    await admin
      .from("guest_progress")
      .delete()
      .eq("visitor", visitor)
      .eq("lesson_id", lessonId);
    return NextResponse.json({ saved: false }, { headers: NO_STORE });
  }

  // Server-enforced quiz gate, graded by gradeQuizCheck (src/lib/app/quiz-grade.ts),
  // which logs the check and enforces the wait after a miss, the same as every
  // other door. The website's quiz card now checks through checkLessonQuiz,
  // which writes the verified row itself; this route stays for the queued
  // retries that follow it and for app versions that grade on the phone.
  let quizPassed = false;
  if (answers) {
    const grade = await gradeQuizCheck(admin, {
      lessonId,
      answers,
      visitor,
      net: await networkKey(),
      source: "guest-progress",
    });
    if (grade.status === "not_found")
      return err(404, "not_found", "We couldn't find that lesson.");
    if (grade.status === "error") return err(500, "server", "Couldn't save that. Try again.");
    if (grade.status === "wait")
      return err(429, "rate_limited", waitMessage(grade.retryAfter), {
        "Retry-After": String(grade.retryAfter),
      });
    if (grade.status === "passed") quizPassed = true;
    if (grade.status === "no_quiz") {
      // Nothing to pass: save it as before, without a verified flag.
    } else if (!quizPassed) {
      if (!(await hasVerifiedRow(admin, visitor, lessonId)))
        return err(422, "validation", "Answer every quiz question correctly to complete this lesson.");
      quizPassed = true;
    }
  } else {
    const { data: lesson } = await admin
      .from("lessons")
      .select("quiz")
      .eq("id", lessonId)
      .maybeSingle();
    if (!lesson) return err(404, "not_found", "We couldn't find that lesson.");
    const quizLength = Array.isArray(lesson.quiz) ? lesson.quiz.length : 0;
    if (quizLength > 0) {
      // No answers on this request, so it is a retry from the pending queue or
      // a save right after a passed check. Accept it only if this visitor
      // already has a verified row for the lesson.
      if (!(await hasVerifiedRow(admin, visitor, lessonId)))
        return err(422, "validation", "Answer every quiz question correctly to complete this lesson.");
      quizPassed = true;
    }
  }

  // Upsert on (visitor, lesson_id), so repeat completions are idempotent.
  const { error } = await admin
    .from("guest_progress")
    .upsert(
      { visitor, lesson_id: lessonId, quiz_passed: quizPassed },
      { onConflict: "visitor,lesson_id" }
    );
  if (error) return err(500, "server", "Couldn't save that. Try again.");

  return NextResponse.json({ saved: true }, { headers: NO_STORE });
}

/** True when this visitor already passed this lesson's quiz on the server. */
async function hasVerifiedRow(
  admin: ReturnType<typeof createAdminClient>,
  visitor: string,
  lessonId: string
): Promise<boolean> {
  const { data } = await admin
    .from("guest_progress")
    .select("quiz_passed")
    .eq("visitor", visitor)
    .eq("lesson_id", lessonId)
    .maybeSingle();
  return !!data?.quiz_passed;
}
