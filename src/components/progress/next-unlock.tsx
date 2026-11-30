import Link from "next/link";
import type { BadgeProgress } from "@/lib/streaks";
import { cn } from "@/lib/utils";

/**
 * "Next unlock": one reachable badge, and the distance to it.
 *
 * The achievements grid is eleven badges and a new account has none of them, so
 * the section reads as eleven locked boxes: a scoreboard of things not done.
 * This lifts the single nearest one out of the grid and states the gap in
 * lessons, which is the only number a learner can act on.
 *
 * It adds no data. `progress` comes from `achievementProgress()`, which reads
 * the same `criteria` shapes (`lessons` / `departments` / `streak`) that
 * `awardAchievements()` already awards against. Pick the badge with
 * `pickNextUnlock()`.
 *
 * Renders nothing when there is no next badge, so the caller needs no guard.
 *
 * A `.tile` when it links somewhere (the next lesson), a static `.card` when
 * it doesn't. Server Component. Nothing here reads a clock or a browser API.
 */
export function NextUnlock({
  name,
  description,
  progress,
  href,
  className,
}: {
  name: string;
  description: string;
  /**
   * Icon NAME, still accepted so the department page does not have to change.
   * A badge is identified by its name and the figure beside it.
   */
  icon?: string;
  progress: BadgeProgress | null | undefined;
  /** Optional target for the whole card, e.g. the next lesson. */
  href?: string;
  /** Accepted for compatibility. There is one accent, so it is ignored. */
  accent?: string;
  className?: string;
}) {
  if (!progress || progress.target <= 0) return null;
  const remaining = Math.max(0, progress.target - progress.current);
  if (remaining <= 0) return null;

  const pct = Math.max(
    0,
    Math.min(100, Math.round((progress.current / progress.target) * 100))
  );
  const unit =
    remaining === 1 && progress.unit.endsWith("s")
      ? progress.unit.slice(0, -1)
      : progress.unit;

  const body = (
    <>
      <span className="min-w-0">
        <span className="label block">Next badge</span>
        <span className="mt-1.5 block truncate text-[17px] font-medium leading-tight">
          {name}
        </span>
        <span className="small mt-1 block">
          {remaining} more {unit}. {description}
        </span>
      </span>

      {/* The figure is printed next to the bar, always. */}
      <span className="mt-auto flex w-full items-center gap-3 pt-5">
        <span className="meter block flex-1" aria-hidden="true">
          <span className="meter__bar" style={{ width: `${pct}%` }} />
        </span>
        <span className="num shrink-0 text-[15px]">
          {progress.current}
          <span className="text-muted"> of {progress.target}</span>
        </span>
      </span>
    </>
  );

  return href ? (
    <Link href={href} className={cn("tile", className)}>
      {body}
    </Link>
  ) : (
    <div className={cn("card flex flex-col", className)}>{body}</div>
  );
}
