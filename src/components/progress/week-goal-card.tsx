import Link from "next/link";
import { describeRhythm, type Rhythm } from "@/lib/streaks";
import { cn } from "@/lib/utils";
import { Arrow } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { DayStrip } from "./day-strip";
import { WeekRing } from "./week-ring";

/**
 * THE week-one retention surface: five lessons, one week, one next action.
 *
 * WHY THIS SHAPE (all measured on this database, see src/lib/streaks.ts for the
 * full note):
 *   - 5 lessons in the first 7 days is the only milestone that predicts
 *     survival (21.4% vs 3.7% still active on d8-28, p = 5.2e-5). 1-4 lessons
 *     predicts nothing over 0, which is why this keeps pointing at five instead
 *     of congratulating a learner into a dead end at lesson one.
 *   - It replaces a choice with an action. A zero-progress learner otherwise
 *     meets six counters reading 0, eleven department cards at 0% and eleven
 *     locked badges before anything tells them what to do. This shows one shape
 *     to fill and one link to press.
 *
 * WHAT IT WILL NOT DO: no countdown, no "expires tonight", no streak-loss
 * warning, no guilt for a gap. The one urgency-adjacent fact it states, that
 * five in a week is where retention jumps, is true, is said once, and is framed
 * as information rather than as a threat. Coming back after two weeks away
 * produces a welcome, not a scolding.
 *
 * ZERO STATE is deliberately the nicest branch. `phase` is "new" when nothing
 * has ever been completed: the count reads 0/5 with an empty trough, the strip
 * shows a blank week, and the records footer disappears rather than printing a
 * row of zeros.
 *
 * HYDRATION: Server Component. Every time-derived value (day keys, weekday
 * labels, `isToday`, the phase, the copy) arrives pre-computed in `rhythm` from
 * `computeRhythm({ now: Date.now(), ... })` called on the server. Nothing in
 * this subtree reads a clock, `window` or `localStorage`, so the server HTML
 * and the first client render are byte-identical.
 */
export function WeekGoalCard({
  rhythm,
  resume,
  className,
}: {
  rhythm: Rhythm;
  /** Where "next lesson" goes. Null hides the CTA rather than linking nowhere. */
  resume?: { href: string; lessonTitle: string; deptName: string } | null;
  /**
   * `accent` and `ink` are still accepted so callers don't have to change.
   * There is one accent, so both are ignored.
   */
  accent?: string;
  ink?: string;
  className?: string;
}) {
  const copy = describeRhythm(rhythm);
  const met = rhythm.phase === "goal-met";
  // The shared copy table carries a party emoji on the goal-met headline;
  // emoji aren't part of this system, so it is dropped at the edge.
  const headline = copy.headline.replace(/\s*\p{Extended_Pictographic}+/gu, "").trim();

  // Permanent records. Only rendered once they exist, so a new account never
  // reads "best week: 0". Nothing on this line can ever go down.
  const records: string[] = [];
  if (rhythm.lifetime > 0)
    records.push(
      `${rhythm.lifetime} ${rhythm.lifetime === 1 ? "lesson" : "lessons"} all time`
    );
  if (rhythm.bestWindow > 0) records.push(`best week ${rhythm.bestWindow}`);
  if (rhythm.bestStreak > 1) records.push(`best run ${rhythm.bestStreak} days`);

  return (
    <section
      className={cn("frame", className)}
      aria-labelledby="week-goal-heading"
    >
      {/* The window's name is the panel's title bar, not an eyebrow over the
          heading. Hitting the mark lights the LED and says so in words. */}
      <div className="frame__bar">
        <b>{copy.eyebrow}</b>
        {met ? (
          <span className="chip chip--go">
            <Led on size="sm" />
            Week made
          </span>
        ) : null}
      </div>

      <div className="frame__body flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 flex-1">
          <h2 id="week-goal-heading" className="h3">
            {headline}
          </h2>
          <p className="small mt-2 max-w-[52ch] text-[15px]">{copy.body}</p>

          <DayStrip days={rhythm.days} className="mt-6 max-w-sm" />

          {resume && (
            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Link href={resume.href} className="btn btn--ink btn--sm">
                {copy.cta}
                <Arrow />
              </Link>
              <p className="small">
                {resume.lessonTitle}, {resume.deptName}
              </p>
            </div>
          )}
        </div>

        <WeekRing
          count={rhythm.windowCount}
          goal={rhythm.goal}
          label={rhythm.windowKind === "first-week" ? "Your first week" : "This week"}
          className="shrink-0"
        />
      </div>

      {records.length > 0 && (
        <p className="frame__foot small">{records.join(", ")}</p>
      )}
    </section>
  );
}
