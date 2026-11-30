import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow } from "@/components/ui/icons";
import { getOverviewStats } from "@/lib/queries";
import { needsUsernameStep, usernameStepHref } from "@/lib/usernames";
import { getSession } from "@/lib/auth";
import { FirstRunGoalPicker } from "@/components/onboarding/first-run-goal-picker";
import { FirstRunPlan } from "@/components/onboarding/first-run-plan";
import {
  getGoalOptions,
  getStarterPlan,
  readStartGoalId,
  STARTER_TARGET,
} from "@/lib/recommend";

/**
 * /start, the first-run route.
 *
 * THE PROBLEM THIS EXISTS FOR: 45% of accounts (156 of 347) have never
 * completed a single lesson, and the loss is not the content or the quiz.
 * 95.7% of people who spend a minute on a lesson page finish it, and the
 * completion step of the funnel is 97.7%. Everything is lost upstream, on the
 * choosing. A brand-new account today lands on /dashboard, where it is shown
 * five competing calls to action pointing at four destinations, six gauges
 * reading zero, eleven department cards at 0% and eleven locked badges. 43% of
 * new accounts land there and complete a median of ONE lesson; the handful who
 * land directly on a lesson page complete a median of 22.
 *
 * THE SHAPE: one question, then one plan, then one button into one lesson.
 * Nothing else is on this page: no stats, no catalogue, no leaderboard, no
 * badges. Every other choice is deferred until after lesson one.
 *
 * WHY IT IS ONE NARROW COLUMN: one question gets one measure and no second
 * thing to look at, not even a photo. The design argument and the product
 * argument are the same argument here, and anything added to make the page
 * look busier would be competing with the question.
 *
 * HOW LEARNERS GET HERE (all one-shot, nothing redirects into this page
 * repeatedly, so it cannot become a wall):
 *   - straight after account creation, from `/auth/callback` (Google, and the
 *     emailed confirmation link) and `/auth/confirm` (token-hash confirmation),
 *     but only when the destination would otherwise have been the generic
 *     dashboard. An invite or any explicit `?next=` still wins. See
 *     `src/lib/first-run.ts`.
 *   - from the guides index, for the 156 existing accounts that never completed
 *     a lesson and so never saw this page.
 *   - from the plan itself (`/start?change=1`) when someone picked wrong.
 *
 * ALWAYS SKIPPABLE. Every branch below renders at least one way out to somewhere
 * that works, the dashboard or the full catalogue, and no page in the app
 * redirects back to /start, so there is no cycle to be caught in. The two
 * `redirect("/dashboard")` guards exist for the same reason: a version of this
 * page with no action on it is strictly worse than the dashboard it replaces.
 */

export const metadata: Metadata = {
  title: "Start here",
  description:
    "Answer one question and we'll turn the whole catalogue into the five lessons that get you started.",
  // Signed-in only, and a thin router. Keep it out of the index entirely so it
  // never competes with the guides for crawl budget.
  robots: { index: false, follow: false },
};

export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<{ change?: string }>;
}) {
  // Live, so this copy cannot promise a catalogue size the site no longer has.
  const { lessonCount, deptCount } = await getOverviewStats().catch(() => ({
    lessonCount: 0,
    deptCount: 0,
  }));
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/start");
  const { change } = await searchParams;
  // A generated username first: OAuth already sends a new account through the
  // step, and this catches anyone who arrives here another way. `?change=1`
  // comes back with them.
  if (needsUsernameStep(profile))
    redirect(usernameStepHref(change === "1" ? "/start?change=1" : "/start"));

  const goalId = await readStartGoalId();
  // `?change=1` is the only way back to the question once it is answered, so a
  // wrong tap is never permanent, but the default is always to move forward.
  const showPicker = !goalId || change === "1";

  const displayName =
    profile?.full_name || profile?.username || user.email?.split("@")[0] || "";
  const firstName = displayName.split(" ")[0];

  const [goals, plan] = await Promise.all([
    showPicker ? getGoalOptions() : Promise.resolve([]),
    showPicker ? Promise.resolve(null) : getStarterPlan(user.id, goalId),
  ]);

  // Defensive: a missing catalogue would leave this page with no action at all,
  // and a dead end here is strictly worse than the dashboard we are replacing.
  // Both branches are covered: the picker with no answers to offer is just as
  // dead as a plan with no lessons in it, and this page is now the first thing
  // a brand-new account sees, so neither may ever render empty.
  if (!showPicker && !plan) redirect("/dashboard");
  if (showPicker && goals.length === 0) redirect("/dashboard");

  return (
    <section className="enter wrap page">
      {/* One measure for the whole page, wide enough for the picker, narrow
          enough that the question never competes with anything beside it. */}
      <div className="max-w-[58rem]">
        {showPicker ? (
          <>
            <EnterTitle className="h1 max-w-[16ch]">
              {`What do you do on your team${firstName ? `, ${firstName}` : ""}?`}
            </EnterTitle>

            <p className="lead mt-6" data-enter-item="1">
              Pick the closest one. It turns {lessonCount.toLocaleString()} lessons across{" "}
              {deptCount} departments into the {STARTER_TARGET} that get you moving, and you
              can change it any time.
            </p>

            <div data-enter-item="2">
              <FirstRunGoalPicker goals={goals} />
            </div>

            {/* The way out. Quiet, but present and plain, because a first-run
                screen you can't leave is a trap. Two text actions, not two
                more buttons beside five answers. */}
            <div className="well mt-10 max-w-[46rem] px-5 py-4" data-enter-item="3">
              <p className="font-medium text-[var(--text)]">Not ready to choose?</p>
              <p className="mt-1">
                The first answer is the safe one. It starts with how FRC works and covers
                everything a new member needs.
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-6">
                <Link href="/guides" className="tlink tlink--go">
                  <span>Browse all {deptCount} departments</span>
                  <Arrow />
                </Link>
                <Link href="/dashboard" className="tlink tlink--muted">
                  <span>Skip for now</span>
                </Link>
              </p>
            </div>
          </>
        ) : (
          plan && (
            <>
              <EnterTitle className="h1 max-w-[14ch]">
                {firstName ? `You’re set, ${firstName}.` : "You’re set."}
              </EnterTitle>

              <p className="lead mt-6" data-enter-item="1">
                Everything below follows the {plan.pathTitle}{" "}
                path. Start at the top and work down: that&rsquo;s the whole plan.
              </p>

              <div className="mt-10" data-enter-item="2">
                <FirstRunPlan plan={plan} />
              </div>

              <p className="small mt-8 max-w-[52ch]" data-enter-item="3">
                Your dashboard is waiting when you want it. Stats, streak, achievements and the
                leaderboard all fill in as you go.{" "}
                <Link href="/dashboard" className="link">
                  Go to dashboard
                </Link>
              </p>
            </>
          )
        )}
      </div>
    </section>
  );
}
