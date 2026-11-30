import Link from "next/link";
import { cn } from "@/lib/utils";
import type { StarterPlan } from "@/lib/recommend";
import { Led } from "@/components/ui/led";
import { Arrow } from "@/components/ui/icons";

/**
 * THE PLAN, one obvious next action and a finish line five lessons away.
 *
 * Two things are load-bearing here:
 *
 *  1. ONE primary button. It names a specific lesson, its department, and its
 *     REAL read time (derived from the word count, not the `estimated_minutes`
 *     column, which overstates the first lesson a rookie meets by 12x, 25
 *     minutes claimed against a two-minute read. A 25-minute price tag at the
 *     decision point is a reason to leave).
 *
 *  2. A five-row checklist. Five is the measured retention threshold: 21.4% of
 *     learners who finish five lessons in week one are still completing
 *     lessons on days 8 to 28, against 3.7% who do not, and d21 survival is 32%
 *     against 6%. So the visible finish line is five, drawn before the first
 *     lesson is opened so the learner knows what they are aiming at.
 *
 * HOW IT IS DRAWN. A frame of real product UI: the route's name in the bar,
 * the next lesson and its one button in the body, then the five lessons as a
 * lane, one LED per step. A cleared lesson's LED is lit and says "Done"; the
 * next one is `aria-current="step"`, lit, and says "Next". State is always a
 * word as well as a light.
 *
 * `compact` is the dashboard embed: the same frame, with a smaller heading
 * and an ink button, because the dashboard hero already has the green one.
 *
 * Pure Server Component: no client state, no motion, nothing read from the
 * browser during render, so the markup is identical on both sides of hydration.
 */
export function FirstRunPlan({
  plan,
  compact = false,
}: {
  plan: StarterPlan;
  compact?: boolean;
}) {
  const total = plan.lessons.length;
  const next = plan.next;

  return (
    <section aria-labelledby="first-run-plan-title" className="frame">
      <div className="frame__bar">
        <b className="min-w-0 truncate">{plan.pathTitle}</b>
        <span className="shrink-0">
          {plan.doneCount} of {total} cleared
        </span>
      </div>

      <div className="frame__body">
        <h2
          id="first-run-plan-title"
          className={cn("max-w-[24ch]", compact ? "h3" : "h2")}
        >
          {plan.doneCount === 0
            ? `Your first ${total} lessons`
            : plan.doneCount >= total
              ? `All ${total} cleared`
              : `${plan.doneCount} down, ${total - plan.doneCount} to go`}
        </h2>

        <p className="mt-2.5 max-w-[60ch] text-muted">
          {plan.doneCount >= total
            ? "That's the point where it starts to stick. Keep working down the route, everything below it is open and free."
            : "Learners who clear five lessons in their first week are about five times more likely to still be building three weeks later. One at a time."}
        </p>

        {/* ── The single action ────────────────────────────────────────── */}
        {next && (
          <div className="well mt-6 grid gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0">
              <p className="label">
                {plan.doneCount === 0 ? "Start here" : "Next up"},{" "}
                {/* `step` runs past the plan once all five are ticked: the route
                    keeps going, but "lesson 6 of 5" does not. */}
                {next.step <= total
                  ? `lesson ${next.step} of ${total}`
                  : "further down your route"}
              </p>
              <h3 className="h4 mt-1.5">{next.title}</h3>
              <p className="small mt-1">
                {next.deptName}, {next.readMins} min read, quiz at the end
              </p>
            </div>

            {/* Green on /start, where it is the page's one action. Ink in the
                dashboard embed, where the hero's green button already leads. */}
            <Link
              href={next.href}
              className={cn("btn justify-self-start", compact ? "btn--ink" : "btn--go")}
            >
              {plan.doneCount === 0 ? "Open the first lesson" : "Open this lesson"}
              <Arrow />
            </Link>
          </div>
        )}

        {/* ── The finish line, drawn before the work starts ────────────── */}
        <ol className="lane mt-6" aria-label={`The ${total} lessons on this route`}>
          {plan.lessons.map((lesson, i) => {
            const isNext = next?.step === i + 1;
            return (
              <li
                key={lesson.id}
                aria-current={isNext ? "step" : undefined}
                className={lesson.done ? "is-on" : undefined}
              >
                <Led />
                <Link
                  href={lesson.href}
                  className="group -my-1 flex min-h-[44px] items-start justify-between gap-4 py-1"
                >
                  <span className="min-w-0">
                    {/* The drawn underline, triggered by the whole row's hover. */}
                    <b
                      className={cn(
                        "uline inline group-hover:[background-position:left_100%] group-hover:[background-size:100%_1.5px] group-focus-visible:[background-size:100%_1.5px]",
                        lesson.done && "text-muted"
                      )}
                    >
                      {lesson.title}
                    </b>
                    <small>{lesson.deptName}</small>
                  </span>
                  {(lesson.done || isNext) && (
                    <span
                      className={cn(
                        "chip shrink-0",
                        lesson.done ? "chip--go" : "chip--line"
                      )}
                    >
                      {lesson.done ? "Done" : "Next"}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
      </div>

      {/* ── Everything else is deferred until after lesson one ───────── */}
      <div className="frame__foot flex-wrap gap-y-0 py-1">
        <Link href={plan.tailored ? "/start?change=1" : "/start"} className="tlink tlink--go">
          <span>
            {plan.tailored
              ? "Not your subteam? Change the route"
              : "Tell us what you do and we'll cut this to fit"}
          </span>
        </Link>
        <Link href={`/paths/${plan.pathSlug}`} className="tlink">
          <span>See the whole route</span>
          <Arrow />
        </Link>
      </div>
    </section>
  );
}
