import Link from "next/link";
import { Arrow, ArrowBack } from "@/components/ui/icons";

/**
 * The end of the lesson: previous and next as two tiles, then one quiet line
 * saying where the reader is.
 *
 * WHY THIS EXISTS
 * ---------------
 * Measured on the site's best search page
 * (/guides/cad-design/worked-examples-mini-projects/swerve-drivebase-layout):
 * 139 search visitors, 1.0 pages each, 0 signups. The page was not link-starved
 * (83 links), but when the prose ended the only "next lesson" affordance sat
 * 2,305px further down, and the first clickable thing offered after the prose
 * was a card of target="_blank" links to other sites. We handed the reader the
 * exit before we offered the continuation.
 *
 * HOW IT IS DRAWN
 * ---------------
 * The Pit Lane lesson order: takeaways, the quiz, the save prompt, sources and
 * corrections, then this. It used to be a second "Keep going" block above the
 * sources with its own next-lesson tile, a quiz link and a list of related
 * lessons, which said everything the module rail and these tiles already say.
 * It is now merged into the tiles, so the page ends once:
 *  - the next tile names the next lesson, and says when it starts a new module;
 *  - with no next lesson it goes back to the department;
 *  - the line under the tiles tells a cold visitor which module and department
 *    this is, and where lesson one is.
 * The quiz now sits above the first exit on the page, which is what the old
 * "Take the quiz" link up here was for. The related lessons are the module
 * rail's list (beside the article at 1024+, after it below that) and the
 * folded department contents at the foot of the article.
 *
 * CONTRACT
 * --------
 * - Pure Server Component: no client JS, no state. The links are in the static
 *   HTML at full opacity, so crawlers and fast scrollers both get them, and
 *   there is no layout shift.
 */

export type NextStepLink = {
  title: string;
  summary: string | null;
  href: string;
};

// previous and next tiles, plus where-you-are line
export function LessonNextStep({
  deptName,
  deptHref,
  moduleTitle,
  moduleHref,
  moduleLessonCount,
  positionInModule,
  prev,
  next,
  nextIsNewModule,
  startHref,
  showStart,
}: {
  deptName: string;
  deptHref: string;
  moduleTitle: string;
  moduleHref: string;
  moduleLessonCount: number;
  positionInModule: number;
  /** The lesson before this one, or null on the first lesson of the track. */
  prev: { title: string; href: string } | null;
  /** The concrete next lesson, or null when this is the last in the track. */
  next: NextStepLink | null;
  /** True when `next` starts a different module, which is worth saying. */
  nextIsNewModule: boolean;
  /** First lesson of the department, for readers who landed mid-curriculum. */
  startHref: string;
  showStart: boolean;
}) {
  return (
    <nav aria-label="Lesson pagination" className="mt-14">
      <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
        {/* The first lesson has nothing before it, so its next tile
            keeps the right-hand cell on its own. */}
        {prev && (
          <Link
            href={prev.href}
            className="card lift nudge flex min-w-0 flex-col gap-1.5"
            rel="prev"
          >
            <span className="label flex items-center gap-1.5">
              <ArrowBack className="size-[15px]" />
              Previous lesson
            </span>
            <span className="font-display text-[18px] font-medium leading-snug tracking-[-0.01em]">
              {prev.title}
            </span>
          </Link>
        )}

        <Link
          href={next ? next.href : deptHref}
          className="card lift nudge col-start-2 flex min-w-0 flex-col gap-1.5 text-right max-sm:col-start-1 max-sm:text-left"
          {...(next ? { rel: "next" } : {})}
        >
          <span className="label flex items-center justify-end gap-1.5 max-sm:justify-start">
            {next
              ? nextIsNewModule
                ? "The next module starts with"
                : "Next lesson"
              : "That's the end of this track"}
            <Arrow className="size-[15px]" />
          </span>
          <span className="font-display text-[18px] font-medium leading-snug tracking-[-0.01em]">
            {next ? next.title : `Back to ${deptName}`}
          </span>
        </Link>
      </div>

      {/* Where a cold visitor actually is. */}
      <p className="small mt-4 text-[15px]">
        Lesson {positionInModule} of {moduleLessonCount} in{" "}
        <Link href={moduleHref} className="link link--ink">
          {moduleTitle}
        </Link>
        , part of{" "}
        <Link href={deptHref} className="link link--ink">
          {deptName}
        </Link>
        .
        {showStart && (
          <>
            {" "}
            <Link href={startHref} className="link">
              New to {deptName}? Start at lesson one
            </Link>
            .
          </>
        )}
      </p>
    </nav>
  );
}
