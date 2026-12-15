import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { Led } from "@/components/ui/led";
import { Arrow } from "@/components/ui/icons";
import { EnterTitle } from "@/components/motion/primitives";
import { TeamInvite } from "@/components/team/team-invite";
import { FirstRunGuide } from "@/components/dashboard/first-run-guide";
import { FirstRunLaunch } from "@/components/onboarding/first-run-launch";
import { readStartGoalId } from "@/lib/recommend";
import { GuestMigration } from "@/components/guest-migration";
import { ProfileSetupForm } from "@/components/onboarding/profile-setup-form";
import {
  AchievementBadge,
  type AchievementView,
} from "@/components/dashboard/achievement-badge";
import { getSession } from "@/lib/auth";
import {
  getDepartments,
  getDepartmentBySlug,
  getReferralCount,
  getTeamMemberCount,
} from "@/lib/queries";
import { getProfileSetupState } from "@/lib/onboarding-server";
import { needsUsernameStep, usernameStepHref } from "@/lib/usernames";
import { createClient } from "@/lib/supabase/server";
import { clampPct, cn, pluralize } from "@/lib/utils";
import type { Achievement } from "@/lib/types";
import { homeClasses } from "@/lib/classes/static-pages";
import { getTeacher } from "@/lib/app/class-teachers";
import { DashboardClasses } from "@/components/classes/dashboard-classes";
import { ProgressLedger, type NextCertificate } from "./_instrument-panel";
import { WhatsNew } from "./_whats-new";
import { KickoffEmailCard } from "./_kickoff-email";

/**
 * The dashboard, the page a learner works from. It answers two questions in
 * the order they're asked: "what do I open next" and "how far along am I".
 *
 *  - The hero: the greeting, one line of where you are, the one green action.
 *    Beside it, the lesson to open next (or, with nothing to resume yet, the
 *    trailer still of a phone open on a lesson).
 *  - The day-one gates, when they apply: the team-number ask and the
 *    first-run plan.
 *  - One frame of progress: the figures, the leaderboard switch, the next
 *    certificate. Honest zeros.
 *  - The departments as rows with a meter and a figure each, then the badges.
 *
 * Nothing animates as you scroll. The hero enters once on load.
 *
 * BEHAVIOUR IS UNCHANGED: the same session gate, the same five queries, the
 * same streak and level arithmetic, the same three invite slots keyed to the
 * same engagement threshold, and the same `#invite-card` anchor. The two
 * figures the frame adds (lessons in the last 7 days, the closest
 * certificate) are read off the rows this page already fetched.
 */

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your progress, streak, and achievements across every FRC department.",
  robots: { index: false, follow: false },
};

const XP_PER_LEVEL = 100;

/** The 2027 game reveal. The Kickoff email card shows up to and including
 *  this day (Pacific), then retires. */
const KICKOFF_DAY = "2027-01-09";

/** Today's date in Pacific time as YYYY-MM-DD, the form KICKOFF_DAY uses. */
function pacificToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Consecutive local calendar days of activity, counted back from today. */
function streakFromDates(timestamps: string[]): number {
  const keyOf = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;

  const days = new Set<string>();
  for (const ts of timestamps) {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) continue;
    days.add(keyOf(d));
  }
  if (days.size === 0) return 0;

  const dayMs = 86_400_000;
  const today = new Date();
  const yesterday = new Date(today.getTime() - dayMs);
  // Streak only counts if the most recent activity was today or yesterday.
  if (!days.has(keyOf(today)) && !days.has(keyOf(yesterday))) return 0;

  let streak = 0;
  const cursor = new Date(today);
  if (!days.has(keyOf(today))) cursor.setTime(cursor.getTime() - dayMs);
  while (days.has(keyOf(cursor))) {
    streak++;
    cursor.setTime(cursor.getTime() - dayMs);
  }
  return streak;
}

/**
 * Distinct lessons completed in the last 7 days: the same rolling window and
 * the same count the weekly leaderboard uses (getWeeklyLeaderboard).
 */
function lessonsInLastWeek(rows: { lesson_id: string; completed_at: string }[]): number {
  const since = Date.now() - 7 * 86_400_000;
  const ids = new Set<string>();
  for (const r of rows) {
    const t = new Date(r.completed_at).getTime();
    if (!Number.isNaN(t) && t >= since) ids.add(r.lesson_id);
  }
  return ids.size;
}

export default async function DashboardPage() {
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/dashboard");

  // A generated username (Google sign-in never shows the signup form): choose
  // or keep it first, on its own page. Redirecting before the dashboard's
  // queries also means we do not spend them.
  if (needsUsernameStep(profile)) redirect(usernameStepHref("/dashboard"));

  // Google sign-ins never see the signup form, so 70% of them arrive with no
  // team number. Ask once, here, skippable.
  const setup = await getProfileSetupState(profile);

  const supabase = await createClient();

  const [departments, progressRes, lessonMapRes, achievementsRes, earnedRes, liveClasses] =
    await Promise.all([
      getDepartments().catch(() => []),
      supabase
        .from("lesson_progress")
        .select("lesson_id, completed_at")
        .eq("user_id", user.id),
      // lesson -> department mapping in a single query
      supabase.from("lessons").select("id, modules(department_id)"),
      supabase
        .from("achievements")
        .select("id, slug, name, description, icon, criteria, sort_order")
        .order("sort_order"),
      supabase
        .from("user_achievements")
        .select("achievement_id, earned_at")
        .eq("user_id", user.id),
      // The homepage's next three classes (cached), or null while classes
      // are hidden: "/" sends signed-in readers here, so they show here too.
      homeClasses(),
    ]);
  // Only read when there's a classes card to put the teaching link on.
  const teaches = liveClasses ? !!(await getTeacher(user.id)) : false;

  const progressRows = (progressRes.data ?? []) as {
    lesson_id: string;
    completed_at: string;
  }[];
  const completedIds = new Set(progressRows.map((r) => r.lesson_id));
  const completedCount = completedIds.size;
  // Which starter goal this learner picked on /start, if any. Only read for a
  // zero-progress learner, where it decides between showing their five-lesson
  // plan and offering the question that produces one.
  const startGoalId = completedCount === 0 ? await readStartGoalId() : null;
  const streak = streakFromDates(progressRows.map((r) => r.completed_at));
  // Lesson XP = 10 + 1 per streak-day, capped at 20 (max 2x). Show the multiplier.
  const xpMultiplier = (1 + Math.min(10, Math.max(0, streak - 1)) / 10).toFixed(1);

  // "Streak at risk": has an active streak but hasn't done a lesson today yet, so
  // one lesson before midnight keeps it alive. Drives a return nudge.
  const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const todayKey = dayKey(new Date());
  const didToday = progressRows.some((r) => {
    const d = new Date(r.completed_at);
    return !Number.isNaN(d.getTime()) && dayKey(d) === todayKey;
  });
  const streakAtRisk = streak > 0 && !didToday;

  // lesson -> department id
  const lessonRows = (lessonMapRes.data ?? []) as {
    id: string;
    modules: { department_id?: string } | null;
  }[];
  const lessonToDept = new Map<string, string>();
  const deptTotals = new Map<string, number>();
  const deptDone = new Map<string, number>();
  for (const l of lessonRows) {
    const depId = l.modules?.department_id;
    if (!depId) continue;
    lessonToDept.set(l.id, depId);
    deptTotals.set(depId, (deptTotals.get(depId) ?? 0) + 1);
    if (completedIds.has(l.id)) deptDone.set(depId, (deptDone.get(depId) ?? 0) + 1);
  }

  // Per-department progress
  const deptProgress = departments.map((d) => {
    const total = deptTotals.get(d.id) ?? d.lessonCount ?? 0;
    const done = deptDone.get(d.id) ?? 0;
    const pct = total > 0 ? clampPct((done / total) * 100) : 0;
    return { dept: d, total, done, pct };
  });

  const departmentsInProgress = deptProgress.filter(
    (p) => p.done > 0 && p.pct < 100
  ).length;
  const departmentsCompleted = deptProgress.filter(
    (p) => p.total > 0 && p.pct >= 100
  ).length;

  // ── Achievements ──────────────────────────────────────────────
  const allAchievements = (achievementsRes.data ?? []) as Achievement[];
  const earnedRows = (earnedRes.data ?? []) as {
    achievement_id: string;
    earned_at: string;
  }[];
  const earnedMap = new Map(earnedRows.map((r) => [r.achievement_id, r.earned_at]));
  const achievements: AchievementView[] = allAchievements.map((a) => ({
    slug: a.slug,
    name: a.name,
    description: a.description,
    icon: a.icon,
    earned: earnedMap.has(a.id),
    earnedAt: earnedMap.get(a.id) ?? null,
  }));
  const achievementsEarned = achievements.filter((a) => a.earned).length;
  const achievementsPct = achievements.length
    ? clampPct((achievementsEarned / achievements.length) * 100)
    : 0;

  // ── Level / XP ────────────────────────────────────────────────
  const xp = profile?.xp ?? 0;
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const xpIntoLevel = xp % XP_PER_LEVEL;
  const levelPct = clampPct((xpIntoLevel / XP_PER_LEVEL) * 100);
  const xpToNext = XP_PER_LEVEL - xpIntoLevel;
  const nextLevel = level + 1;

  // ── Kickoff email ask ─────────────────────────────────────────
  // Only for an account that has never answered the email question. Anyone
  // who said no (Settings, the corner prompt, an unsubscribe link, or the box
  // left unticked at signup) has email_choice_at set and is never asked here.
  // The card itself is rendered for the whole window, asking or not, so it
  // stays mounted through the refresh its own answer causes (see
  // _kickoff-email.tsx).
  const today = pacificToday();
  const kickoffWindow = !!profile && today <= KICKOFF_DAY;
  const kickoffAsk = kickoffWindow && !profile?.email_choice_at;

  const displayName =
    profile?.full_name || profile?.username || user.email?.split("@")[0] || "there";
  const firstName = displayName.split(" ")[0];

  const referralCount = profile?.username ? await getReferralCount(user.id) : 0;
  // Tone for the invite below. 109 of 144 teams here are a single person, and
  // the solo copy is a materially different (and better) ask for them, so it is
  // worth one head-only count to get it right.
  const teamMemberCount =
    profile?.team_number != null
      ? await getTeamMemberCount(profile.team_number)
      : 1;

  // ── Invite: ask in proportion to what the learner has actually done ──
  // Referral converts far better than any other channel precisely because the
  // sender has context to lend; they can vouch for the thing. So the ask is
  // only worth making once there is something to vouch FOR.
  //
  // Threshold picked from production (Aug 2026, 186 learners with any
  // progress). There is a steep trial cliff in the first few lessons:
  // 34 learners stop at 1, 29 at 2, 14 at 3, 6 at 4. Then a stable tail:
  // 103 learners have cleared 5 or more, and the median among learners with
  // any progress at all is 8. Five is the first point where someone has worked
  // through a real chunk of a module rather than sampled the site, so five is
  // where the ask is earned. Below it the card still exists, just far down the
  // page where only someone deliberately looking for it will meet it.
  const INVITE_EARNED_AT = 5;
  const inviteEarned = completedCount >= INVITE_EARNED_AT;

  // Framing reflects what they've done. No urgency, no guilt: for someone who
  // has already referred people, the honest encouragement is that it worked.
  // The card itself already prints the referral count twice (chip + body), so
  // the lead-in acknowledges it qualitatively instead of stating it a third
  // time, and spends its words on the only new thing: it worked, do it again.
  const inviteLead =
    referralCount > 0
      ? `${
          referralCount === 1 ? "A teammate is" : "Teammates are"
        } already learning here because you sent them the link. If there's someone else on your team who'd use it, it's the same link below.`
      : `You've cleared ${pluralize(completedCount, "lesson")}${
          streak > 1 ? `, ${streak} days running` : ""
        }${
          departmentsCompleted > 0
            ? ` and finished ${pluralize(departmentsCompleted, "department")}`
            : ""
        }. If someone on your team asks how you learned this, the link below is the short answer.`;

  // One card, one anchor (#invite-card is the target of the What's New CTA),
  // so it is only ever rendered in a single slot, chosen by engagement below.
  const inviteNode = profile?.username ? (
    <div id="invite-card" className="scroll-mt-[calc(var(--nav)+24px)]">
      {inviteEarned && (
        <p className="lead mb-6">{inviteLead}</p>
      )}
      <TeamInvite
        username={profile.username}
        teamNumber={profile.team_number ?? null}
        referralCount={referralCount}
        tone={teamMemberCount <= 1 ? "solo" : "crew"}
        via="team-invite-dashboard"
      />
    </div>
  ) : null;

  // ── Continue learning target ──────────────────────────────────
  // Pick the started-but-not-finished department with the most progress;
  // otherwise the user hasn't started anything → suggest getting-started.
  const inProgressSorted = deptProgress
    .filter((p) => p.done > 0 && p.pct < 100)
    .sort((a, b) => b.pct - a.pct || b.done - a.done);

  let continueLesson: {
    deptSlug: string;
    deptName: string;
    moduleSlug: string;
    lessonSlug: string;
    lessonTitle: string;
    moduleTitle: string;
    pct: number;
    fresh: boolean;
  } | null = null;

  const target =
    inProgressSorted[0]?.dept ??
    departments.find((d) => d.slug === "getting-started") ??
    departments[0];

  if (target) {
    const full = await getDepartmentBySlug(target.slug).catch(() => null);
    if (full) {
      const fresh = !inProgressSorted[0]?.dept;
      // first lesson (in order) that isn't completed
      let pick:
        | { moduleSlug: string; moduleTitle: string; lessonSlug: string; lessonTitle: string }
        | null = null;
      outer: for (const m of full.modules) {
        for (const l of m.lessons) {
          if (!completedIds.has(l.id)) {
            pick = {
              moduleSlug: m.slug,
              moduleTitle: m.title,
              lessonSlug: l.slug,
              lessonTitle: l.title,
            };
            break outer;
          }
        }
      }
      // if everything in target is done (edge case), fall back to its first lesson
      if (!pick && full.modules[0]?.lessons[0]) {
        const m = full.modules[0];
        const l = m.lessons[0];
        pick = {
          moduleSlug: m.slug,
          moduleTitle: m.title,
          lessonSlug: l.slug,
          lessonTitle: l.title,
        };
      }
      if (pick) {
        const tp = deptProgress.find((p) => p.dept.id === target.id);
        continueLesson = {
          deptSlug: target.slug,
          deptName: target.name,
          pct: tp?.pct ?? 0,
          fresh,
          ...pick,
        };
      }
    }
  }

  const resumeHref = continueLesson
    ? `/guides/${continueLesson.deptSlug}/${continueLesson.moduleSlug}/${continueLesson.lessonSlug}`
    : null;
  // The big card is only worth drawing once there is something to RESUME. At
  // zero progress the first-run block above already points at this exact
  // lesson, and two cards for one link is how a page teaches people to ignore
  // its cards.
  const showResume = !!(continueLesson && resumeHref && completedCount > 0);
  const showProfileNudge =
    !setup.show && !!profile?.username && !profile?.team_number;

  // The weekly board's window, read off the progress rows already fetched.
  const weekLessons = lessonsInLastWeek(progressRows);

  // The department closest to its certificate: the furthest-along one in
  // progress, else Getting Started, else the first one not yet finished.
  const certPick =
    inProgressSorted[0] ??
    deptProgress.find((p) => p.dept.slug === "getting-started" && p.pct < 100) ??
    deptProgress.find((p) => p.total > 0 && p.pct < 100) ??
    null;
  const nextCertificate: NextCertificate | null = certPick
    ? {
        slug: certPick.dept.slug,
        name: certPick.dept.name,
        done: certPick.done,
        total: certPick.total,
      }
    : null;

  // What sits in the hero's right-hand column: the next-up tile, or on day
  // one the question that builds a plan. With neither, the lead and buttons
  // move over there instead of leaving the column empty.
  const hasResume = !!(showResume && continueLesson && resumeHref && continueLesson.lessonTitle);
  const planAsk = !hasResume && completedCount === 0 && !startGoalId;
  const heroAside = hasResume || planAsk;
  const heroWords = (
    <>
      <p className="lead mt-6" data-enter-item="1">
        {completedCount > 0
          ? `${pluralize(completedCount, "lesson")} cleared, ${pluralize(
              departmentsInProgress,
              "department"
            )} open${streak > 1 ? `, ${streak} days running` : ""}.`
          : "Nothing cleared yet. Open one lesson and this page starts keeping score."}
      </p>

      <div className="mt-9 flex flex-wrap gap-3" data-enter-item="2">
        {resumeHref ? (
          <Link href={resumeHref} className="btn btn--go">
            {continueLesson?.fresh ? "Start learning" : "Continue learning"}
            <Arrow />
          </Link>
        ) : (
          <Link href="/guides" className="btn btn--go">
            Browse the guides
            <Arrow />
          </Link>
        )}
        <Link href="/leaderboard" className="btn btn--line">
          Leaderboard
        </Link>
      </div>
    </>
  );

  return (
    // The bottom padding holds a section's worth of ground above the footer,
    // whichever section happens to be last for this learner.
    <div className="pb-[clamp(64px,8vw,120px)]">
      {/* Migrate any guest (pre-signup) progress into this account, once. */}
      <GuestMigration />

      {/* The one card above the greeting, and only until Kickoff. It brings
          its own spacing and draws nothing when it isn't asking. */}
      {kickoffWindow && (
        <KickoffEmailCard ask={kickoffAsk} kickoffToday={today === KICKOFF_DAY} />
      )}

      {/* ===================== HERO ===================== */}
      <section className="wrap page enter pb-0" aria-labelledby="dash-h">
        <div className={cn("g12", heroAside ? "items-center" : "items-end")}>
          <div className="col-span-12 lg:col-span-7">
            {/* The avatar sits over the greeting on a phone, so a long
                username gets the whole line instead of breaking mid-word. */}
            <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              <Avatar
                name={displayName}
                seed={user.id}
                className="h-16 w-16 shrink-0 text-[19px] max-sm:h-14 max-sm:w-14 max-sm:text-[17px]"
              />
              <EnterTitle
                id="dash-h"
                className={cn(
                  "h1 min-w-0 [overflow-wrap:anywhere]",
                  firstName.length > 12 && "max-sm:text-[clamp(28px,8.2vw,34px)]"
                )}
              >
                {`Hey, ${firstName}`}
              </EnterTitle>
            </div>

            {heroAside ? heroWords : null}
          </div>

          {/* Same guard ResumeCard used: nothing without an href and a title.
              On day one there is no next lesson, so the column holds the one
              question that builds a plan instead; with a plan already built
              (it shows below) the lead and buttons move over here, so the
              right half is never empty. */}
          {hasResume && continueLesson && resumeHref ? (
            <div className="col-span-12 mt-10 lg:col-span-5 lg:col-start-8 lg:mt-0" data-enter-media>
              {/* NEXT UP. The lesson to open, as one linked tile. The hero's
                  green button already says "Continue", so the tile carries an
                  arrow rather than a second green button. */}
              <Link href={resumeHref} className="tile">
                <span className="label">Next up in {continueLesson.deptName}</span>
                <span className="h3 mt-2 block pr-8">{continueLesson.lessonTitle}</span>
                <span className="small mt-1.5 block">{continueLesson.moduleTitle}</span>
                <div className="mt-6">
                  <span className="label flex items-baseline justify-between gap-2">
                    <span>{continueLesson.deptName}</span>
                    <span className="text-ink">{continueLesson.pct}%</span>
                  </span>
                  <Progress
                    className="mt-2"
                    value={continueLesson.pct}
                    label={`${continueLesson.pct}% of ${continueLesson.deptName} finished`}
                  />
                </div>
                <Arrow className="absolute right-6 top-6" />
              </Link>

              {/* The streak is a fact about today, so it is a note under the
                  tile rather than a second card with its own button. No
                  countdown and no "expires at midnight": a lapsed streak just
                  starts again. */}
              {streakAtRisk && (
                <p className="well mt-3 flex items-start gap-3">
                  <Led on className="mt-1.5" />
                  <span>
                    <span className="font-medium">{streak} days running.</span>{" "}
                    A lesson today makes it {streak + 1}, and back-to-back days
                    pay {xpMultiplier}x XP. One lesson is enough.
                  </span>
                </p>
              )}
            </div>
          ) : planAsk ? (
            <div className="col-span-12 mt-10 lg:col-span-5 lg:col-start-8 lg:mt-0" data-enter-media>
              {/* The one question that turns the catalogue into five lessons,
                  for an account that hasn't answered it yet. */}
              <Link href="/start" className="tile">
                <span className="h3 block pr-8">Not sure where to start?</span>
                <span className="small mt-2 block">
                  Answer one question and get five lessons picked for your job
                  on the team.
                </span>
                <span className="mt-6 font-medium">Build my plan</span>
                <Arrow className="absolute right-6 top-6" />
              </Link>
            </div>
          ) : (
            <div className="col-span-12 lg:col-span-5 lg:col-start-8">{heroWords}</div>
          )}
        </div>
      </section>

      {/* ===================== ENTRY GATES =====================
          Only two things ever render here, and both are one-time: the OAuth
          profile ask, and the first-run block for an account with nothing
          ticked off yet. Neither is chrome a returning learner ever sees. */}
      {(setup.show ||
        (completedCount === 0 && (startGoalId || (continueLesson && resumeHref)))) && (
        <section className="wrap mt-[clamp(48px,6vw,80px)]" aria-label="Getting started">
          <div className="grid gap-6">
            {/* Google sign-ins usually have no team. Ask once, here,
                skippable, before anything else below the hero. */}
            {setup.show && <ProfileSetupForm mode={setup.mode} />}

            {/* FIRST RUN. `FirstRunLaunch` renders the goal-aware five-lesson
                plan when the learner already answered the one question on
                /start, so coming back here shows their plan rather than
                resetting them. With no answer stored it falls back to the
                generic next-lesson card, and the row below offers the question:
                the email confirmation link cannot reliably route people to
                /start (Supabase's template hardcodes its own destination), so
                the dashboard has to be a real entry point, not a backstop. */}
            {completedCount === 0 &&
              (startGoalId ? (
                <FirstRunLaunch userId={user.id} />
              ) : (
                <>
                  {continueLesson && resumeHref && (
                    <FirstRunGuide
                      href={resumeHref}
                      lessonTitle={continueLesson.lessonTitle}
                      deptName={continueLesson.deptName}
                    />
                  )}
                  {/* "Not sure where to start?" is up in the hero's right
                      column. */}
                </>
              ))}
          </div>
        </section>
      )}

      {/* ===================== PROGRESS ===================== */}
      <section className="wrap mt-[clamp(48px,6vw,80px)]" aria-label="Your progress">
        <div className="grid gap-6">
          <ProgressLedger
            level={level}
            levelPct={levelPct}
            xpIntoLevel={xpIntoLevel}
            xpToNext={xpToNext}
            nextLevel={nextLevel}
            xp={xp}
            streak={streak}
            xpMultiplier={xpMultiplier}
            lessonsCompleted={completedCount}
            departmentsInProgress={departmentsInProgress}
            departmentsCompleted={departmentsCompleted}
            departmentsTotal={departments.length}
            achievementsEarned={achievementsEarned}
            achievementsTotal={achievements.length}
            weekLessons={weekLessons}
            teamNumber={profile?.team_number ?? null}
            teamMembers={teamMemberCount}
            nextCertificate={nextCertificate}
          />

          <WhatsNew inviteHref={profile?.username ? "#invite-card" : "/settings"} />

          {/* Fallback nudge for the team gap. Suppressed while the setup card
              is up top, which already asks for it inline, and kept for learners
              who skipped that card so the ask survives without repeating. */}
          {showProfileNudge && (
            <Link
              href="/settings"
              className="tile flex-row flex-wrap items-center justify-between gap-x-6 gap-y-3"
            >
              <span className="min-w-0">
                <span className="block font-medium">Add your team number</span>
                <span className="small mt-0.5 block">
                  It puts your team beside your name on the leaderboard.
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2 font-medium">
                Settings
                <Arrow />
              </span>
            </Link>
          )}
        </div>
      </section>

      {/* ===================== INVITE, EARNED SLOT =====================
          Directly after the progress frame: the one moment on this page
          where "you actually use this" is self-evident. */}
      {inviteNode && inviteEarned && (
        <section className="wrap mt-[clamp(64px,8vw,112px)]">{inviteNode}</section>
      )}

      {/* ===================== LIVE CLASSES =====================
          Only while classes are visible (homeClasses returns null when
          they're hidden): the next three, and the ways in. */}
      {liveClasses ? <DashboardClasses classes={liveClasses} teaches={teaches} /> : null}

      {/* ===================== DEPARTMENTS =====================
          Rows, not cards: this is a list you scan for the one you're in. Each
          row carries its meter AND its figure. */}
      <section className="wrap mt-[clamp(64px,8vw,112px)]" aria-labelledby="depts-h">
        {/* Last-baseline alignment: the heading sits on the same line as the
            link's words, not on the bottom of the link's 44px target. */}
        <div className="sechead lg:[align-items:last_baseline]">
          <h2 id="depts-h" className="h3">
            Your {departments.length} departments
          </h2>
          <div>
            <p className="small">
              Each one shows how much of it you&rsquo;ve finished. Open them in
              any order.
            </p>
            <Link href="/guides" className="tlink mt-1 text-[15px]">
              <span>The whole catalogue</span>
              <Arrow />
            </Link>
          </div>
        </div>

        {deptProgress.length > 0 ? (
          <ul className="grid gap-x-[var(--col-gap)] border-t border-line lg:grid-cols-2">
            {deptProgress.map(({ dept, pct, done, total }) => (
              <li key={dept.slug} className="border-b border-line">
                <Link
                  href={`/guides/${dept.slug}`}
                  className="group grid min-h-[64px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 py-3 sm:grid-cols-[minmax(0,1fr)_8rem_3.5rem_18px]"
                >
                  {/* Both cells of the first line are pinned on a phone: an item
                      with only a row set is placed before the others, so the
                      figure used to take the name's cell and push the name
                      right. Name and figure on one line, the meter under. */}
                  <span className="col-start-1 row-start-1 min-w-0">
                    <span className="uline font-medium group-hover:[background-position:left_100%] group-hover:[background-size:100%_1.5px] group-focus-visible:[background-size:100%_1.5px]">
                      {dept.name}
                    </span>
                    <span className="label mt-0.5 block">
                      {done} of {total} lessons
                    </span>
                  </span>
                  <Progress
                    className="col-span-2 sm:col-span-1"
                    value={pct}
                    label={`${pct}% of ${dept.name} finished`}
                  />
                  <span className="num col-start-2 row-start-1 text-right text-[16px] sm:col-start-auto sm:row-start-auto">
                    {pct}%
                  </span>
                  <Arrow className="hidden text-muted transition-transform duration-[var(--m-out)] ease-pit group-hover:translate-x-[3px] group-hover:text-ink sm:block" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="The catalogue didn't load this time"
            action={
              <Link href="/guides" className="btn btn--line btn--sm">
                Go to the guides
              </Link>
            }
          >
            Reload the page, or go straight to the guides.
          </EmptyState>
        )}

        {/* At zero progress the departments list IS the browse surface, so the
            only thing left to say is which one to open when none of them
            obviously fits. That is a sentence, so it is written as one. */}
        {completedCount === 0 && (
          <p className="small mt-6 max-w-[64ch]">
            None of them the obvious one? Open{" "}
            <Link href="/guides/getting-started" className="link">
              Getting Started
            </Link>
            . It walks the whole map of what each department does in a season,
            and every other one makes more sense afterwards.
          </p>
        )}
      </section>

      {/* ===================== INVITE, QUIET SLOT =====================
          One to four lessons in: still deciding whether they like this. The
          card stays reachable (and keeps #invite-card anchored for the What's
          New link) but carries no personalised prompt. */}
      {inviteNode && !inviteEarned && completedCount > 0 && (
        <section className="wrap mt-[clamp(64px,8vw,112px)]">{inviteNode}</section>
      )}

      {/* ===================== BADGES ===================== */}
      {achievements.length > 0 && (
        <section className="wrap mt-[clamp(64px,8vw,112px)]" aria-labelledby="badges-h">
          <div className="sechead">
            <div>
              <h2 id="badges-h" className="h3">
                Badges
              </h2>
              <p className="small mt-3">
                {achievementsEarned > 0
                  ? `${achievementsEarned} of ${achievements.length} earned. The locked ones say how far off they are.`
                  : `All ${achievements.length} of them unlock from lessons you were going to read anyway.`}
              </p>
            </div>
            <div className="lg:justify-self-end lg:text-right">
              <p>
                <span className="num num--l">{achievementsEarned}</span>
                <span className="text-[18px] text-muted"> of {achievements.length}</span>
              </p>
              {/* A set width: in the right-aligned column a percentage
                  width shrank the meter to the width of "0 of 11". */}
              <Progress
                className="mt-3 w-64 max-w-full lg:ml-auto"
                value={achievementsPct}
                label={`${achievementsEarned} of ${achievements.length} badges earned`}
              />
            </div>
          </div>

          {/* Rows in two columns, like the departments above: a list you
              read down, not a wall of locked cards. */}
          <ul className="grid gap-x-[var(--col-gap)] border-t border-line lg:grid-cols-2">
            {achievements.map((a) => (
              <AchievementBadge key={a.slug} achievement={a} />
            ))}
          </ul>
        </section>
      )}

      {/* ===================== INVITE, DORMANT SLOT =====================
          Zero lessons: nothing to vouch for yet, so nobody is asked to
          recommend anything. The card renders last, purely so the What's New
          link still has somewhere to land for a learner who goes looking. */}
      {inviteNode && completedCount === 0 && (
        <section className="wrap mt-[clamp(64px,8vw,112px)]">{inviteNode}</section>
      )}
    </div>
  );
}
