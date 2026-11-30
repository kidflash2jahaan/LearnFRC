import Link from "next/link";
import { cn } from "@/lib/utils";
import { Arrow } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";

/**
 * "Pick up where you left off", extracted so it can sit on every surface a
 * returning learner might land on rather than only on /dashboard.
 *
 * WHY: 63% of first sessions are a single pageview and the median visitor sees
 * one page. Someone who comes back through search, a bookmark, /guides or a
 * glossary term would otherwise have to navigate to the dashboard to find out
 * what they were doing, two chooser pages deep. A returning learner should
 * never have to remember where they were; the product already knows.
 *
 * TWO SHAPES, deliberately unalike so a page never shows the same card twice:
 *   bar   one row: the lesson on the left and the way in on the right.
 *         Sprinkle it widely; it disappears when there is nothing to resume.
 *   tile  a bigger linked card, for a page where this IS the answer.
 *
 * Both are `.tile`s, so the whole card is the link and it lifts on hover.
 * The button inside is drawn, not a second link (aria-hidden), so the card
 * has one accessible name. Server Component; renders nothing when `href` is
 * empty, so a caller can pass a null-ish target without guarding.
 */
export function ResumeCard({
  href,
  lessonTitle,
  deptName,
  moduleTitle,
  pct,
  fresh = false,
  variant = "bar",
  className,
}: {
  href: string;
  lessonTitle: string;
  deptName: string;
  /** Accepted for compatibility; the card names the department instead. */
  deptSlug: string;
  moduleTitle?: string;
  /** Department completion 0-100. Omitted or 0 hides the meter. */
  pct?: number;
  /** True when this is the learner's first lesson rather than a resume. */
  fresh?: boolean;
  variant?: "bar" | "tile";
  className?: string;
}) {
  if (!href || !lessonTitle) return null;

  const kicker = fresh ? "Start here" : "Pick up where you left off";
  const action = fresh ? "Begin" : "Resume";

  if (variant === "bar") {
    return (
      <Link
        href={href}
        className={cn("tile flex-row items-center justify-between gap-4", className)}
      >
        <span className="min-w-0">
          <span className="label flex items-center gap-2">
            <Led on={!fresh} size="sm" />
            {kicker}
          </span>
          <span className="mt-1.5 block truncate text-[17px] font-medium leading-tight">
            {lessonTitle}
          </span>
          <span className="small mt-0.5 block truncate">
            {deptName}
            {moduleTitle ? `, ${moduleTitle}` : ""}
          </span>
        </span>
        <span className="btn btn--ink btn--sm shrink-0" aria-hidden="true">
          {action}
          <Arrow />
        </span>
      </Link>
    );
  }

  return (
    <Link href={href} className={cn("tile p-[var(--card-pad)]", className)}>
      <span className="label flex items-center gap-2">
        <Led on={!fresh} size="sm" />
        {kicker}
      </span>

      <span className="h3 mt-3 block">{lessonTitle}</span>

      <span className="small mt-1.5 block">
        {deptName}
        {moduleTitle ? `, ${moduleTitle}` : ""}
      </span>

      {typeof pct === "number" && pct > 0 && (
        <span className="mt-6 flex max-w-sm items-center gap-3">
          <span className="meter block flex-1" aria-hidden="true">
            <span className="meter__bar" style={{ width: `${pct}%` }} />
          </span>
          <span className="num text-[15px] text-muted">
            {pct}%<span className="sr-only"> of {deptName} done</span>
          </span>
        </span>
      )}

      <span className="mt-6 flex">
        <span className="btn btn--ink btn--sm" aria-hidden="true">
          {action}
          <Arrow />
        </span>
      </span>
    </Link>
  );
}
