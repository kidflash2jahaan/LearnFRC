import { cn } from "@/lib/utils";

/**
 * The week's count, written the way a count is written on paper: the figure
 * first, the trough under it, the window named beneath.
 *
 * It used to be a segmented SVG dial. This system has one radius scale and no
 * circles outside an avatar, and a five-unit total is a figure, not an arc: a
 * reader gets "2 of 5" faster from two characters than from a gauge they have
 * to estimate. The meter stays because it is the fastest read of "how much is
 * left", and the number is printed beside it so the bar is never the only way
 * to know.
 *
 * ZERO STATE is the branch this is tuned for. A brand-new learner sees `0/5`
 * and an empty trough, which is a shape to fill, not a monument to having done
 * nothing.
 *
 * Server Component: no clock, no hook, no client state, so the markup the
 * server sends is the final markup.
 */
export function WeekRing({
  count,
  goal,
  label,
  className,
}: {
  /** Lessons completed in the window. Values above `goal` still fill it. */
  count: number;
  goal: number;
  /** Caption under the figure, e.g. "this week". */
  label?: string;
  /**
   * Accepted for compatibility with callers that still describe the old dial
   * (`size`, `stroke`, `from`, `to`). This draws one shape at one scale
   * in one accent, so all four are ignored.
   */
  size?: number;
  stroke?: number;
  from?: string;
  to?: string;
  className?: string;
}) {
  const safeGoal = Math.max(1, Math.floor(goal));
  const filled = Math.max(0, Math.min(safeGoal, Math.floor(count)));
  const pct = Math.round((filled / safeGoal) * 100);

  return (
    <div className={cn("min-w-[8.5rem]", className)}>
      <p className="num num--xl">
        {filled}
        <span className="text-[18px] text-muted"> of {safeGoal}</span>
      </p>

      <span className="meter mt-3 block" aria-hidden="true">
        <span className="meter__bar" style={{ width: `${pct}%` }} />
      </span>

      {label && <p className="label mt-2.5">{label}</p>}
    </div>
  );
}
