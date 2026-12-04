import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { loadAdminDashboard, type DashRow } from "@/lib/app/admin-dashboard";
import { listFeedback } from "@/lib/app/admin-feedback";
import { StatSheet, StatColumn, Stat } from "@/components/admin/stat-tile";
import { CollapsiblePanel } from "@/components/admin/collapsible-panel";
import { MiniList, MiniListPair, type MiniRow } from "@/components/admin/mini-list";
import { GrowthChart } from "@/components/admin/growth-chart";
import { SourceBreakdown } from "@/components/admin/source-breakdown";
import { FeedbackInbox } from "@/components/admin/feedback-inbox";
import { AutoRefresh } from "@/components/admin/auto-refresh";
import { AdminLocked, DeskHead, DeskSection, sentence } from "@/components/admin/desk";
import { Arrow } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

function timeAgo(iso: string): string {
  const d = Date.now() - new Date(iso).getTime();
  const m = Math.round(d / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

/**
 * A shared dashboard row in the shape MiniList draws. The view-model sends
 * null where there is nothing; the component wants the key left out.
 */
function mini(rows: DashRow[]): MiniRow[] {
  return rows.map((r) => ({
    label: r.label,
    sub: r.sub ?? undefined,
    value: r.value,
    valueSuffix: r.valueSuffix ?? undefined,
    pct: r.pct ?? undefined,
  }));
}

/**
 * The quiet paragraph that says what a set of figures can and cannot be read
 * to mean. At reading size, because the whole point of it is that it gets read.
 */
function Footnote({ children }: { children: React.ReactNode }) {
  return <p className="small mt-4 max-w-[68ch]">{children}</p>;
}

/**
 * One row of the "Waiting on a person" frame: a figure and what it wants.
 *
 * With `href` the whole row is the link: the label's underline draws and the
 * arrow nudges on hover, and the arrow is there at rest, so the row reads as
 * a link by keyboard and on a touch screen too. Every row clears 44px.
 */
function NowRow({
  value,
  label,
  hint,
  href,
  live = false,
}: {
  value: number;
  label: string;
  hint?: string;
  href?: string;
  /** A live reading (people online): its LED breathes while it's above zero. */
  live?: boolean;
}) {
  const body = (
    <>
      <span className="num min-w-[3ch] shrink-0 text-[28px]">{value.toLocaleString()}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-[15px] leading-snug font-medium">
          {/* Hung in the gap before the label, so every label in the frame starts on one edge. */}
          {live ? <Led on={value > 0} pulse size="sm" className="-ml-4" /> : null}
          <span className={href ? "uline" : undefined}>{label}</span>
        </span>
        {hint ? <span className="small mt-0.5 block">{hint}</span> : null}
      </span>
      {href ? <Arrow className="shrink-0 text-muted" /> : null}
    </>
  );
  const shell = "flex min-h-14 items-center gap-4 px-5 py-3";
  return (
    <li>
      {href ? (
        <Link href={href} className={`${shell} nudge text-[var(--text)] no-underline hover:bg-[color-mix(in_srgb,var(--sunk)_45%,transparent)] focus-visible:outline-offset-[-3px]`}>
          {body}
        </Link>
      ) : (
        <div className={shell}>{body}</div>
      )}
    </li>
  );
}

/**
 * Borders for one cell of a four-figure band: two columns on a phone, four
 * from lg up, ruled between cells and never on the outside edge.
 */
function bandCell(i: number): string {
  return `min-w-0 border-line p-[var(--card-pad)] ${i % 2 === 1 ? "border-l" : ""} ${i >= 2 ? "max-lg:border-t" : ""} ${i === 2 ? "lg:border-l" : ""}`;
}

/** What a signed-in account without the admin role sees here. */
function LockedDrawer() {
  return (
    <AdminLocked title="Admins only">
      /admin holds the raw numbers for the whole site, so it&rsquo;s open to administrators only.
      Nothing is wrong with your account.
    </AdminLocked>
  );
}

export default async function AdminPage() {
  const { user, isAdmin } = await getSession();
  if (!user) redirect("/login?next=/admin");

  if (!isAdmin) return <LockedDrawer />;

  // Every figure, label and footnote below comes from loadAdminDashboard
  // (src/lib/app/admin-dashboard.ts), the same view-model the app's
  // /api/app/admin/dashboard sends, so the two doors print the same sentence
  // over the same number. Both shared functions re-check the role themselves.
  const [dashResult, feedbackResult] = await Promise.all([
    loadAdminDashboard(user),
    listFeedback(user),
  ]);
  if (!dashResult.ok || !feedbackResult.ok) return <LockedDrawer />;
  const dash = dashResult;
  const feedback = feedbackResult.items;
  const isSuperAdmin = dash.role === "superadmin";
  const { now, notes, growth, funnel, sources, engagement, teams, activity } = dash;
  const openFeedback = now.openFeedback;

  return (
    <div className="wrap page">
      {/* The head: what this page is, and the one frame that says whether
          anything wants doing today. Everything actionable is here, at the
          top, before a single standing total. */}
      <DeskHead
        title="Everything the site knows about itself"
        aside={
          <section aria-labelledby="now-h" className="frame">
            <div className="frame__bar">
              <h2 id="now-h" className="font-sans text-[13px] leading-snug font-medium tracking-normal text-[var(--text)]">
                Waiting on a person
              </h2>
              <span>Start here</span>
            </div>
            <ul className="divide-y divide-line">
              <NowRow
                value={now.onlineNow}
                label="People on the site right now"
                hint="Active in the last few minutes"
                live
              />
              <NowRow
                value={openFeedback}
                label="Messages waiting for a reply"
                hint={`${now.feedbackTotal.toLocaleString()} received in total`}
                href="#feedback"
              />
              {/* Super admins only, and a link. Applications are the single
                  thing on the site that nobody else can answer. A plain admin
                  does not get the row, because a link to a page that turns
                  you away is worse than no link. */}
              {isSuperAdmin && now.pendingApplications !== null ? (
                <NowRow
                  value={now.pendingApplications}
                  label={
                    now.pendingApplications === 1
                      ? "Admin team application waiting on you"
                      : "Admin team applications waiting on you"
                  }
                  hint="People asking to help run LearnFRC"
                  href="/admin/team"
                />
              ) : null}
              {/* A link: reports are answered on their own desk, within 24
                  hours of coming in. */}
              <NowRow
                value={now.openReports}
                label={now.openReports === 1 ? "Report waiting on a person" : "Reports waiting on a person"}
                hint="Answer each within 24 hours"
                href="/admin/reports"
              />
              {/* Super admins only, like applications. Null while live
                  classes are hidden and nothing waits, so the row never
                  shows before launch. */}
              {isSuperAdmin && now.pendingClassReviews !== null ? (
                <NowRow
                  value={now.pendingClassReviews}
                  label={
                    now.pendingClassReviews === 1
                      ? "Class waiting on your review"
                      : "Classes waiting on your review"
                  }
                  hint="Urgent first, then teachers' first classes"
                  href="/admin/classes"
                />
              ) : null}
              {/* Teacher applications live on the teachers desk; this row takes
                  you straight there instead of leaving them two clicks deep. */}
              {isSuperAdmin && now.pendingTeacherApplications !== null ? (
                <NowRow
                  value={now.pendingTeacherApplications}
                  label={
                    now.pendingTeacherApplications === 1
                      ? "Teacher application to decide"
                      : "Teacher applications to decide"
                  }
                  hint="Accept or turn down on the teachers page"
                  href="/admin/classes/teachers"
                />
              ) : null}
              {isSuperAdmin && now.classEmailFailures ? (
                <NowRow
                  value={now.classEmailFailures}
                  label={now.classEmailFailures === 1 ? "Class email didn't send" : "Class emails didn't send"}
                  hint="In the last 7 days"
                  href="/admin/classes"
                />
              ) : null}
              <NowRow value={now.pendingEdits} label="Content edits to review" />
              <NowRow value={now.pendingSubmissions} label="Lesson submissions to review" />
            </ul>
          </section>
        }
      >
        <p className="lead">
          Read straight off the database on every load, with no rounding and no smoothing.
          Where a number can&rsquo;t see the whole history, it says so underneath.
        </p>
        <p>
          <AutoRefresh seconds={30} />
        </p>
        {/* Wayfinding only, with no count on it: the count lives in the frame
            with the other things waiting on a person. A plain admin does not
            get the link at all. */}
        {isSuperAdmin ? (
          <p>
            <Link href="/admin/team" className="tlink tlink--go">
              <span>Manage the admin team</span>
              <Arrow />
            </Link>
          </p>
        ) : null}
      </DeskHead>

      {/* The headline: who is learning. A learner is a distinct person, with an
          account or as a guest, who finished at least one lesson in the window
          (src/lib/admin.ts). Signups are a different fact and keep their own
          name wherever they show. One of the two bands set big. */}
      <DeskSection
        id="learners-h"
        title="Who is learning"
        lead="People who finished at least one lesson, with an account or as a guest, each counted once. Readers are the people who opened a lesson page."
      >
        <div className="card card--flush grid grid-cols-2 lg:grid-cols-4">
          {dash.headline.map((tile, i) => (
            <div key={tile.key} className={bandCell(i)}>
              <p className="num text-[clamp(26px,7vw,46px)] lg:text-[clamp(36px,3.4vw,46px)]">
                {tile.value.toLocaleString()}
              </p>
              <p className="label mt-2.5">{sentence(tile.label)}</p>
              {tile.hint ? <p className="small mt-1.5">{sentence(tile.hint)}</p> : null}
            </div>
          ))}
        </div>
      </DeskSection>

      {/* The four standing totals: how far the whole thing has got. The other
          band on this page where a figure is set big. */}
      <DeskSection
        id="size-h"
        title="How far it has got"
        lead="Totals over the whole history of the site, not a window. The notes under them say how far back each one can actually see."
      >
        <div className="card card--flush grid grid-cols-2 lg:grid-cols-4">
          {dash.stamps.map((stamp, i) => (
            <div key={stamp.key} className={bandCell(i)}>
              {/* Steps down on a phone so a six-digit figure fits half the width. */}
              <p className="num text-[clamp(26px,7vw,46px)] lg:text-[clamp(36px,3.4vw,46px)]">
                {stamp.value.toLocaleString()}
              </p>
              <p className="label mt-2.5">{sentence(stamp.label)}</p>
              {stamp.key === "learners" && stamp.hint ? (
                <p className="small mt-1.5">
                  {sentence(stamp.hint)}. {(stamp.accounts ?? 0).toLocaleString()} accounts,{" "}
                  {(stamp.guests ?? 0).toLocaleString()} guests.
                </p>
              ) : null}
            </div>
          ))}
        </div>

        {notes.traffic || notes.coverage ? (
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {notes.traffic ? (
              <div className="well">
                <p className="font-medium">{sentence(notes.traffic.slug)}</p>
                <p className="mt-1.5 text-muted">{notes.traffic.text}</p>
              </div>
            ) : null}
            {notes.coverage ? (
              <div className="well">
                <p className="font-medium">What those four numbers cover</p>
                <p className="mt-1.5 text-muted">{notes.coverage}</p>
              </div>
            ) : null}
          </div>
        ) : null}
      </DeskSection>

      {/* The standing totals nobody needs set big: three columns, one row per
          reading. No time windows in here; anything period-shaped lives in a
          panel below. */}
      <DeskSection id="tally-h" title="Standing totals">
        <StatSheet>
          {dash.tally.map((column) => (
            <StatColumn key={column.slug} slug={column.slug}>
              {column.rows.map((r) => (
                <Stat
                  key={r.label}
                  label={r.label}
                  value={r.value}
                  suffix={r.suffix ?? undefined}
                  hint={r.hint ?? undefined}
                />
              ))}
            </StatColumn>
          ))}
        </StatSheet>
      </DeskSection>

      {/* Everything that needs a chart, a list or a form. Closed on arrival so
          the page reads as figures first and detail second, and so the chart
          only mounts once something is going to look at it. */}
      <DeskSection
        id="detail-h"
        title="Charts, lists and feedback"
        lead="Each panel opens when you need it."
      >
        <div className="grid gap-4">
          <CollapsiblePanel title="Growth" badge="Last 30 days">
            {/* Visitors, learners and completions. The figures beside each
                line are TRUE 30-day-window totals (visitors and learners are
                distinct people over the window), not a sum of the daily
                series. */}
            <GrowthChart daily={growth.daily} totals={growth.totals} />
            <Footnote>{growth.learnersNote}</Footnote>
            {/* The 30-day window straddles the day visitor ids started, so the
                visitor line legitimately sits at zero for its left-hand days.
                Saying so stops it reading as a traffic collapse. */}
            {growth.footnote ? <Footnote>{growth.footnote}</Footnote> : null}
          </CollapsiblePanel>

          {/* Directly under Growth because it answers the one question the
              figures above cannot: WHERE the accounts that never complete a
              lesson actually stop. */}
          <CollapsiblePanel title="Activation funnel" badge={funnel.badge ?? undefined}>
            <MiniList rows={mini(funnel.rows)} empty={funnel.empty} />

            {funnel.note ? <Footnote>{funnel.note}</Footnote> : null}

            {funnel.anonymousRows.length > 0 ? (
              <section
                aria-label="Before signup, anonymous readers"
                className="mt-8 min-w-0 border-t border-line pt-5"
              >
                <h3 className="label mb-3">Before signup: anonymous readers</h3>
                <MiniList rows={mini(funnel.anonymousRows)} />
                <Footnote>{funnel.anonymousNote}</Footnote>
              </section>
            ) : null}
          </CollapsiblePanel>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <CollapsiblePanel title="Where they come from">
              <SourceBreakdown
                userWeek={sources.users.week}
                userAllTime={sources.users.allTime}
                visitorWeek={sources.visitors.week}
                visitorAllTime={sources.visitors.allTime}
                visitorTotal={sources.visitors.allTimeTotal}
                visitorWeekTotal={sources.visitors.weekTotal}
              />
              {/* The two halves of this control do NOT cover the same span,
                  and both say "All-time", so the difference is written down,
                  always: the mismatch is unconditional. */}
              <Footnote>{sources.footnote}</Footnote>
            </CollapsiblePanel>

            <CollapsiblePanel title="What gets read">
              <MiniListPair
                left={{
                  title: "Most-completed lessons",
                  rows: mini(engagement.lessons),
                  empty: "No completions yet.",
                }}
                right={{
                  title: "Top departments",
                  rows: mini(engagement.departments),
                  empty: "No completions yet.",
                }}
              />
            </CollapsiblePanel>

            <CollapsiblePanel title="Teams and referrals">
              <MiniListPair
                left={{
                  title: "Top teams",
                  rows: mini(teams.teams),
                  empty: "No teams yet.",
                }}
                right={{
                  title: "Top recruiters",
                  rows: mini(teams.recruiters),
                  empty: "No referrals yet.",
                }}
              />

              <section
                aria-label="Referral signups by surface"
                className="mt-8 min-w-0 border-t border-line pt-5"
              >
                <h3 className="label mb-3">Referral signups by surface</h3>
                <MiniList rows={mini(teams.surfaces)} empty="No referrals yet." />
                {teams.surfacesFootnote ? <Footnote>{teams.surfacesFootnote}</Footnote> : null}
              </section>
            </CollapsiblePanel>

            <CollapsiblePanel title="Top articles">
              <MiniList rows={mini(dash.articles)} empty="No article views yet." />
            </CollapsiblePanel>

            <CollapsiblePanel title="Achievements">
              <MiniList rows={mini(dash.achievements)} empty="No achievements earned yet." />
            </CollapsiblePanel>

            <CollapsiblePanel title="Recent activity">
              <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
                <section aria-label="Newest members" className="min-w-0">
                  <h3 className="label mb-3 border-b border-line pb-2">Newest members</h3>
                  {activity.newestMembers.length === 0 ? (
                    <p className="small py-1">No signups yet.</p>
                  ) : (
                    <ul className="min-w-0 divide-y divide-line">
                      {activity.newestMembers.map((u, i) => (
                        <li
                          key={`${u.createdAt}-${i}`}
                          className="flex items-baseline justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                        >
                          <span className="min-w-0 truncate text-[15px]">
                            {u.username ? `@${u.username}` : "New member"}
                            {u.teamNumber ? (
                              <span className="ml-2 text-[14px] text-muted">Team {u.teamNumber}</span>
                            ) : null}
                          </span>
                          <span className="shrink-0 text-[14px] tabular-nums text-muted">{timeAgo(u.createdAt)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section aria-label="Recent completions" className="min-w-0">
                  <h3 className="label mb-3 border-b border-line pb-2">Recent completions</h3>
                  {activity.recentCompletions.length === 0 ? (
                    <p className="small py-1">No completions yet.</p>
                  ) : (
                    <ul className="min-w-0 divide-y divide-line">
                      {activity.recentCompletions.map((c, i) => (
                        <li
                          key={`${c.user}-${c.at}-${i}`}
                          className="flex items-baseline justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                        >
                          <span className="min-w-0 truncate text-[15px]" title={`${c.user}: ${c.lesson}`}>
                            {c.user}
                            <span className="text-muted"> {c.lesson}</span>
                          </span>
                          <span className="shrink-0 text-[14px] tabular-nums text-muted">{timeAgo(c.at)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </CollapsiblePanel>
          </div>

          {/* "Messages waiting for a reply" at the top links here, and the
              panel starts open whenever something is waiting. */}
          <div id="feedback" className="scroll-mt-24">
            <CollapsiblePanel
              title="Feedback"
              badge={openFeedback > 0 ? `${openFeedback} open` : undefined}
              defaultOpen={openFeedback > 0}
            >
              <FeedbackInbox items={feedback} />
            </CollapsiblePanel>
          </div>
        </div>
      </DeskSection>
    </div>
  );
}
