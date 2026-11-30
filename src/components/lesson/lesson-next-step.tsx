import Link from "next/link";
import { Arrow } from "@/components/ui/icons";

/**
 * The "Keep going" block after the quiz: finish this one, then the next.
 *
 * WHY THIS EXISTS
 * ---------------
 * Measured on the site's best search page
 * (/guides/cad-design/worked-examples-mini-projects/swerve-drivebase-layout):
 * 139 search visitors, 1.0 pages each, 0 signups. The page was not link-starved
 * (83 links), but when the prose ended at y=1638 the only "next lesson"
 * affordance sat at y=3943, i.e. 2,305px further down, behind a 1,102px quiz and
 * a signup ask, and the first clickable thing offered after the prose was a card
 * of target="_blank" links to other sites. We handed the reader the exit before
 * we offered the continuation. This block renders immediately after the
 * takeaways and before the quiz, so the continuation comes first.
 *
 * HOW IT IS DRAWN
 * ---------------
 * A heading, one line saying where you are, then the next lesson as the one
 * linked tile (it lifts, its arrow nudges), then the quieter text links and
 * the related lessons as rows. Exactly one thing is visually primary.
 *
 * CONTRACT
 * --------
 * - Pure Server Component: no client JS, no state. The links are in the static
 *   HTML at full opacity, so crawlers and fast scrollers both get them, and
 *   there is no layout shift.
 * - Exactly one thing is visually primary. Everything else is quieter so it
 *   cannot compete.
 * - ONE deliberate exception, above the card: a link to this lesson's quiz.
 *   Fixing the exit-before-continuation problem created a second one, because
 *   the completion control (the only thing that writes a lesson_progress row) is
 *   rendered further down the page than this block, so a reader could chain
 *   lessons forever and record zero completions, which is the exact shape of the
 *   45% of accounts that have never completed anything. The quiz link is quieter
 *   than the card but it comes first, so the activation is offered before the
 *   exit. It is a plain anchor with no state, so it holds the pure-server
 *   contract: `#lesson-quiz` resolves to the quiz card, or to the sign-off once
 *   the lesson is finished, so it is correct in both states.
 * - Cold-landing context: a visitor arriving mid-curriculum from search is told
 *   which module this is, where in it they are, and where to start if new.
 */

export type NextStepLink = {
  title: string;
  summary: string | null;
  href: string;
};

export function LessonNextStep({
  deptName,
  deptHref,
  moduleTitle,
  moduleHref,
  moduleLessonCount,
  positionInModule,
  next,
  nextIsNewModule,
  related,
  relatedLabel,
  startHref,
  showStart,
}: {
  deptName: string;
  deptHref: string;
  moduleTitle: string;
  moduleHref: string;
  moduleLessonCount: number;
  positionInModule: number;
  /** The concrete next lesson, or null when this is the last in the track. */
  next: NextStepLink | null;
  /** True when `next` starts a different module, which is worth saying. */
  nextIsNewModule: boolean;
  /** 2 to 4 genuinely related lessons (same module first, then neighbours). */
  related: NextStepLink[];
  /** Heading for `related`, kept honest about where those lessons come from. */
  relatedLabel: string;
  /** First lesson of the department, for readers who landed mid-curriculum. */
  startHref: string;
  showStart: boolean;
}) {
  return (
    <section aria-labelledby="next-step-heading" className="mt-14">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 id="next-step-heading" className="h3">
          {next ? "Keep going" : "That's the end of this track"}
        </h2>

        {/* The activation, offered before the exit below it. The XP
            qualifier is not padding: this page is ISR-cached, so this string
            is the same static HTML for every reader and can't branch on auth.
            A guest completion writes `guest_progress`, which pays no XP; the
            `on_lesson_completed` trigger on `lesson_progress` does. "With an
            account" is true both ways: signed in it pays now, as a guest it
            pays when the row migrates at signup. 10 is the trigger's floor. */}
        <span className="flex flex-wrap items-center gap-x-3">
          <a href="#lesson-quiz" className="tlink tlink--go text-[15px]">
            <span>Take the quiz</span>
          </a>
          <span className="small">+10 XP with an account</span>
        </span>
      </div>

      {/* Where a cold visitor actually is. */}
      <p className="small mt-2 text-[15px]">
        Lesson {positionInModule} of {moduleLessonCount} in{" "}
        <Link href={moduleHref} className="link link--ink">
          {moduleTitle}
        </Link>
        , part of{" "}
        <Link href={deptHref} className="link link--ink">
          {deptName}
        </Link>
        .
      </p>

      {/* ---- the one thing to press ---- */}
      {next && (
        <Link href={next.href} className="tile group mt-5 p-[var(--card-pad)] pr-14">
          <span className="label">
            {nextIsNewModule ? "The next module starts with" : "Next lesson"}
          </span>
          <span className="mt-1.5 block font-display text-[clamp(20px,1.6vw,24px)] font-medium leading-[1.2] tracking-[-0.012em]">
            {next.title}
          </span>
          {/* No `block` on the clamp: `block` beats line-clamp's required
              display:-webkit-box and the clamp silently dies. */}
          {next.summary && (
            <span className="small mt-1.5 line-clamp-2 text-[15px]">{next.summary}</span>
          )}
          <Arrow className="absolute right-6 top-1/2 -translate-y-1/2" />
        </Link>
      )}

      {/* ---- the quieter ways out ---- */}
      <div className="mt-3 flex flex-wrap items-center gap-x-6">
        <Link href={moduleHref} className="tlink text-[15px]">
          <span>
            All {moduleLessonCount} lessons in {moduleTitle}
          </span>
        </Link>
        {showStart && (
          <Link href={startHref} className="tlink tlink--muted text-[15px]">
            <span>New to {deptName}? Start at lesson one</span>
          </Link>
        )}
      </div>

      {/* ---- genuinely related: same module first, then track neighbours ---- */}
      {related.length > 0 && (
        <div className="mt-8">
          <h3 className="label">{relatedLabel}</h3>
          <ul className="rows mt-2">
            {related.map((r) => (
              <li key={r.href}>
                <Link href={r.href} className="text-[15px]">
                  <span className="min-w-0 leading-snug">{r.title}</span>
                  <Arrow />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
