import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  getDepartmentBySlug,
  getCompletedLessonIds,
  flattenLessons,
} from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/certificate/print-button";
import { ShareButton } from "@/components/share-button";
import { TeamChallenge } from "@/components/team-challenge";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow, ArrowBack } from "@/components/ui/icons";
import { CertificateSeal, SealProgress } from "./_seal";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ department: string }>;
}): Promise<Metadata> {
  const { department } = await params;
  const dept = await getDepartmentBySlug(department).catch(() => null);
  return {
    title: dept ? `${dept.name}: Certificate` : "Certificate",
    robots: { index: false, follow: false },
  };
}

/**
 * Everything on this page except the certificate itself is chrome, so print
 * takes the certificate alone and lifts it to the top of the sheet. Landscape,
 * because the artifact is wider than it is tall and a portrait page would set
 * the name at half the size it deserves.
 */
const PRINT_CSS = `
@media print {
  body * { visibility: hidden !important; }
  #certificate, #certificate * { visibility: visible !important; }
  #certificate {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    box-shadow: none !important;
  }
  @page { size: landscape; margin: 0.5in; }
}
`;

export default async function CertificatePage({
  params,
}: {
  params: Promise<{ department: string }>;
}) {
  const { department } = await params;
  const dept = await getDepartmentBySlug(department);
  if (!dept) notFound();

  const { user, profile } = await getSession();
  if (!user) redirect(`/login?next=/certificate/${department}`);

  const flat = flattenLessons(dept);
  const total = flat.length;
  const completed = await getCompletedLessonIds(user.id);
  const done = flat.filter((l) => completed.has(l.id)).length;
  const earned = total > 0 && done === total;
  // The person's own name, else their username (every account has one).
  const name = profile?.full_name || profile?.username || "";
  const moduleCount = dept.modules?.length ?? 0;

  /* ================================================================
     NOT EARNED YET.

     Not a certificate with the good bits greyed out: a different page. The
     words say how far is left, and beside them a frame holds the seal's
     unearned state, a ring filling green, and the way to the next lesson.
     ================================================================ */
  if (!earned) {
    const pct = total ? Math.round((done / total) * 100) : 0;
    const remaining = total - done;
    const next = flat.find((l) => !completed.has(l.id)) ?? flat[0];

    return (
      <section className="enter wrap page" aria-labelledby="cert-h">
        <Link href={`/guides/${dept.slug}`} className="tlink tlink--muted nudge -mt-2">
          <ArrowBack />
          <span>Back to {dept.name}</span>
        </Link>

        <div className="g12 mt-4 items-center gap-y-10">
          <div className="col-span-12 lg:col-span-6">
            <EnterTitle id="cert-h" className="h1">
              {`${remaining} ${remaining === 1 ? "lesson" : "lessons"} left to earn this certificate`}
            </EnterTitle>
            <p className="lead mt-6" data-enter-item="1">
              Finish every lesson in {dept.name} and this page turns into a
              certificate with your name on it, printable, for the pit wall or a
              college application. There is one per department, not per lesson.
            </p>
          </div>

          <div className="col-span-12 lg:col-span-5 lg:col-start-8" data-enter-media>
            <div className="frame">
              <div className="frame__bar">
                <b className="truncate">{dept.name}</b>
                <span className="shrink-0">
                  {moduleCount} {moduleCount === 1 ? "module" : "modules"}
                </span>
              </div>
              <div className="frame__body flex flex-wrap items-center gap-x-7 gap-y-5">
                <SealProgress pct={pct} done={done} total={total} />
                <div className="min-w-0">
                  <p className="num num--xl">
                    {done}
                    <span className="text-[18px] text-muted"> of {total}</span>
                  </p>
                  <p className="label mt-2.5">Lessons finished</p>
                </div>
              </div>
              {next && (
                // Wraps on a phone, so the next lesson's title is read in
                // full instead of cut to "What Is ..." beside the button.
                <div className="frame__foot flex-wrap gap-y-2 py-3">
                  <p className="small min-w-0 flex-[1_1_10rem]">Next: {next.title}</p>
                  <Link
                    href={`/guides/${dept.slug}/${next.moduleSlug}/${next.slug}`}
                    className="btn btn--go btn--sm shrink-0"
                  >
                    Read the next one
                    <Arrow />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  /* ================================================================
     SIGNED OFF. The printable artifact.
     ================================================================ */
  const supabase = await createClient();
  const { data: lp } = await supabase
    .from("lesson_progress")
    .select("completed_at")
    .eq("user_id", user.id)
    .in(
      "lesson_id",
      flat.map((l) => l.id)
    )
    .order("completed_at", { ascending: false })
    .limit(1);
  const completedAt = lp?.[0]?.completed_at
    ? new Date(lp[0].completed_at)
    : new Date();
  const dateStr = completedAt.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const year = completedAt.getFullYear();

  // Short human-readable credential id, stable per user and department.
  const credId = `LFRC-${dept.slug
    .replace(/[^a-z]/gi, "")
    .slice(0, 3)
    .toUpperCase()}-${String(total).padStart(2, "0")}${String(year).slice(-2)}`;

  return (
    <section className="enter wrap page" aria-label={`${dept.name} certificate`}>
      <style>{PRINT_CSS}</style>

      {/* Chrome. Never printed: a button photographed onto paper is a button
          nobody can press. */}
      <div className="mx-auto mb-8 flex max-w-[56rem] flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/guides/${dept.slug}`} className="tlink tlink--muted nudge">
          <ArrowBack />
          <span>Back to {dept.name}</span>
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <ShareButton
            variant="outline"
            label="Share it"
            text={`I just earned the ${dept.name} certificate on LearnFRC, free FRC training for every seat on the team. Earn yours:`}
            // With a username this is a real referral, so tag the surface that
            // earned it. Without one there is nothing to attribute, and the
            // plain homepage URL must stay bare (no ref, no via).
            url={
              profile?.username
                ? `https://learnfrc.com/signup?ref=${profile.username}&via=certificate`
                : "https://learnfrc.com"
            }
          />
          <PrintButton />
        </div>
      </div>

      {/* ==================== THE CERTIFICATE ====================
          A white sheet with a fine double rule, the seal in its corner, the
          name set large. It settles in once on load; that is the one moment
          this page has. print-color-adjust keeps the green FRC box and the
          seal in colour on paper. */}
      <div
        id="certificate"
        data-enter-media
        className="relative mx-auto max-w-[56rem] rounded-l border border-line bg-surface p-[clamp(8px,1.2vw,14px)] text-[var(--text)] [-webkit-print-color-adjust:exact] [print-color-adjust:exact]"
      >
        <div className="relative rounded-[14px] border border-line-strong px-[clamp(20px,5vw,64px)] pb-[clamp(28px,4.5vw,52px)] pt-[clamp(28px,5vw,60px)] text-center">
          {/* Centred above everything on a phone, in the top-right corner on
              anything wider. One element either way, so it is read once. */}
          <div className="mb-6 flex justify-center sm:absolute sm:right-[clamp(20px,3vw,36px)] sm:top-[clamp(20px,3vw,36px)] sm:mb-0">
            <CertificateSeal deptName={dept.name} year={year} size={124} />
          </div>

          <p className="flex justify-center" data-enter-item="1">
            <span className="wordmark text-[28px]">
              <span className="vh">LearnFRC</span>
              <span className="wordmark__learn" aria-hidden="true">learn</span>
              <span className="wordmark__frc" aria-hidden="true">FRC</span>
            </span>
          </p>

          <p className="mt-[clamp(28px,4vw,44px)] text-[15px] font-medium text-muted">
            Certificate of completion
          </p>

          <p className="mt-[clamp(24px,3.4vw,36px)] text-[17px] text-muted">This certifies that</p>

          <h1 className="h1 mt-3 break-words">{name}</h1>

          {/* The department, set on its own fine rule. */}
          <div className="mx-auto mt-[clamp(20px,3vw,30px)] flex max-w-[36rem] items-center gap-4">
            <span aria-hidden="true" className="h-px flex-1 bg-line-strong" />
            <span className="font-display text-[clamp(18px,1.7vw,23px)] font-medium tracking-[-0.01em]">
              {dept.name}
            </span>
            <span aria-hidden="true" className="h-px flex-1 bg-line-strong" />
          </div>

          <p className="mx-auto mt-[clamp(16px,2.4vw,24px)] max-w-[52ch] text-[17px] leading-[1.6] text-muted">
            has finished the whole {dept.name} department on LearnFRC:{" "}
            <b className="font-semibold text-[var(--text)]">
              {total} {total === 1 ? "lesson" : "lessons"}
            </b>{" "}
            across{" "}
            <b className="font-semibold text-[var(--text)]">
              {moduleCount} {moduleCount === 1 ? "module" : "modules"}
            </b>
            , every quiz passed.
          </p>

          {/* Who signed it, when, and for which team. */}
          <div className="mx-auto mt-[clamp(32px,4.4vw,48px)] grid max-w-[44rem] gap-x-8 gap-y-5 border-t border-line pt-6 text-left sm:grid-cols-3">
            <div>
              <p className="text-[16px] font-medium">{dateStr}</p>
              <p className="label mt-1">Date awarded</p>
            </div>
            {profile?.team_number ? (
              <div className="sm:text-center">
                <p className="text-[16px] font-medium">Team {profile.team_number}</p>
                <p className="label mt-1">FRC team</p>
              </div>
            ) : (
              <div aria-hidden="true" className="hidden sm:block" />
            )}
            <div className="sm:text-right">
              <p className="text-[16px] font-medium">Jahaan Pardhanani</p>
              <p className="label mt-1">Founder, LearnFRC</p>
            </div>
          </div>

          <p className="mt-[clamp(20px,3vw,30px)] font-code text-[13px] tracking-[0.06em] text-muted">
            {credId}
          </p>
        </div>
      </div>

      {profile?.username && (
        <div className="mx-auto mt-10 max-w-[56rem] print:hidden">
          <TeamChallenge username={profile.username} via="certificate" />
        </div>
      )}

      <p className="small mt-8 text-center print:hidden">
        Print it, then choose &ldquo;Save as PDF&rdquo; to keep a copy.
      </p>
    </section>
  );
}
