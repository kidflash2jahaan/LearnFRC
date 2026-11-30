import { chooseGoal } from "@/app/start/actions";
import type { GoalOption } from "@/lib/recommend";
import { Arrow } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";

/**
 * THE ONE QUESTION.
 *
 * This is the entire first-run decision surface: five answers, each of which
 * is a submit button that records the answer and hands back a five-lesson
 * plan. There is deliberately nothing else on the page.
 *
 * WHY ONE QUESTION AND NOT A PLACEMENT QUIZ: FRC subteam is a role, not a
 * proficiency level, so there is nothing to place. And activation is a
 * same-session event, 70% of everyone who has ever activated completed their
 * first lesson within TEN MINUTES of signing up, median 4.5 minutes, so any
 * intake longer than one tap is spending the window it exists to protect.
 *
 * WHY ASK AT ALL, given every route opens on the same lesson: the answer buys
 * three things the dashboard cannot. It replaces "11 departments / 394
 * lessons" with one named route; it puts the learner's own subteam at lesson
 * TWO instead of lesson 29; and it is a micro-commitment made before any work
 * is asked for. The measured alternative, dropping people on /dashboard, is
 * where 43% of new accounts land today, and they complete a median of ONE
 * lesson against 22 for people who land on a lesson page.
 *
 * WHY ROWS AND NOT A GRID OF TILES: five answers read in one downward pass on
 * a list and in a zig-zag on a grid, and the whole argument for asking at all
 * is that the seconds here are expensive. Each row is one 1px-ruled line: the
 * answer and what it means on the left, the route's length and an arrow on
 * the right. The whole row is the button; its title's underline draws and the
 * arrow nudges on hover.
 *
 * Server Component on purpose: every row is a plain <form> posting a Server
 * Function, so the whole screen ships zero client JavaScript and there is no
 * hydration boundary anywhere near the first-run path.
 */
export function FirstRunGoalPicker({ goals }: { goals: GoalOption[] }) {
  return (
    <ul className="mt-8 border-t border-line">
      {goals.map((goal, i) => (
        <li key={goal.id}>
          <form action={chooseGoal}>
            <input type="hidden" name="goal" value={goal.id} />
            {/* The whole row is the target, so the button IS the row. */}
            <button
              type="submit"
              className="nudge group grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 border-b border-line bg-transparent py-5 text-left transition-colors duration-[var(--m-out)] ease-pit hover:bg-surface sm:px-4"
            >
              <span className="block min-w-0">
                {/* The first answer is the modal one for this audience and the
                    safest default: 328 of 347 accounts are students, and all 156
                    zero-progress accounts are. It is marked rather than made
                    bigger, because a taller first row would push the other four
                    down the page. */}
                {i === 0 && (
                  <span className="chip chip--go mb-2.5">
                    <Led on size="sm" />
                    Start here if you&rsquo;re unsure
                  </span>
                )}
                <span className="block font-display text-[clamp(19px,1.6vw,23px)] font-medium leading-tight tracking-[-0.012em]">
                  <span className="uline group-hover:[background-position:left_100%] group-hover:[background-size:100%_1.5px] group-focus-visible:[background-size:100%_1.5px]">
                    {goal.label}
                  </span>
                </span>
                <span className="mt-1.5 block max-w-[60ch] text-[15px] leading-snug text-muted">
                  {goal.blurb}
                </span>
                {/* The stops, in order. This is what makes the question worth
                    answering: you can see the answer change what happens next
                    before you commit to it. */}
                <span className="label mt-2 block max-w-[64ch]">
                  {goal.route.map((stop) => stop.name).join(", then ")}
                </span>
              </span>

              <span className="flex items-center gap-3">
                <span className="label hidden whitespace-nowrap sm:inline" aria-hidden="true">
                  {goal.route.length} stops
                </span>
                <Arrow className="text-muted" />
                {/* Named so the answer is traceable back to the published path. */}
                <span className="sr-only">
                  {goal.route.length} stops. Learning path: {goal.pathTitle}. {goal.outcome}.
                </span>
              </span>
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}
