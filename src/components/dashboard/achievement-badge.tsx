import { cn } from "@/lib/utils";
import type { BadgeProgress } from "@/lib/streaks";
import { Led } from "@/components/ui/led";
import { Progress } from "@/components/ui/progress";

export type AchievementView = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  earned: boolean;
  earnedAt: string | null;
  /**
   * How close this badge is, derived from the SAME `achievements.criteria`
   * shapes the award logic already uses (see `achievementProgress` in
   * src/lib/streaks.ts). Nothing new is stored, and a caller that doesn't
   * supply it gets exactly the previous behaviour.
   *
   * Why it matters: a zero-progress learner otherwise scrolls past eleven
   * identical locked cards, which reads as a wall rather than a ladder. "3 of 5"
   * on the nearest badge turns the same grid into something aimable.
   */
  progress?: BadgeProgress | null;
};

/**
 * One badge, as a row in the badge list (the dashboard renders it inside a
 * `<ul>`): the LED, the name and what earns it, and the state on the right.
 * Rows, not cards, because eleven identical locked cards read as a wall,
 * and on a phone they stacked into a screen and a half of boxes.
 *
 * No hover popover: the description is printed, because a phone has no hover.
 * STATE IS MARKED TWICE, never by colour alone: an earned badge's LED is lit
 * and it prints the date; a locked one's LED is off, its name is muted, and it
 * prints either the distance left or the word "Locked".
 *
 * `icon` stays on the type because the database column and the award logic use
 * it, but nothing is drawn from it: a badge is identified by its name.
 */
export function AchievementBadge({
  achievement,
}: {
  achievement: AchievementView;
}) {
  const { earned, name, description, earnedAt, progress } = achievement;

  // Only meaningful while locked and actually started. An untouched badge
  // shows nothing rather than a zero-width bar and a "0 of 25".
  const meter =
    !earned && progress && progress.target > 0 && progress.current > 0
      ? progress
      : null;
  const meterPct = meter
    ? Math.max(4, Math.min(100, Math.round((meter.current / meter.target) * 100)))
    : 0;
  const remaining = meter ? Math.max(0, meter.target - meter.current) : 0;
  const unit =
    meter && remaining === 1 && meter.unit.endsWith("s")
      ? meter.unit.slice(0, -1)
      : meter?.unit;

  const earnedLabel = earnedAt
    ? new Date(earnedAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <li className="grid grid-cols-[12px_minmax(0,1fr)_auto] items-start gap-x-4 border-b border-line py-4">
      <Led on={earned} className="mt-1.5" />

      <div className="min-w-0">
        <h3 className={cn("font-sans text-[16px] font-medium leading-snug tracking-normal", !earned && "text-muted")}>
          {name}
        </h3>
        <p className="small mt-0.5">{description}</p>
        {meter ? (
          <>
            <Progress
              className="mt-2.5 max-w-[16rem]"
              value={meterPct}
              label={`${meter.current} of ${meter.target} ${meter.unit} toward ${name}`}
            />
            <p className="label mt-1.5">
              {remaining} more {unit}
            </p>
          </>
        ) : null}
      </div>

      <p className={cn("label pt-0.5 text-right", (earned || meter) && "text-ink")}>
        {meter
          ? `${meter.current} of ${meter.target}`
          : earned
            ? earnedLabel
              ? `Earned ${earnedLabel}`
              : "Earned"
            : "Locked"}
      </p>
    </li>
  );
}
