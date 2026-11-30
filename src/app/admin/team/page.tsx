import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { loadAdminTeamDesk, type DeskApplication } from "@/lib/app/admin-team-desk";
import { CollapsiblePanel } from "@/components/admin/collapsible-panel";
import { AdminLocked, DeskHead, Meta, Said, sentence } from "@/components/admin/desk";
import { EmptyState } from "@/components/ui/empty-state";
import { ReviewControls } from "./_review-controls";
import { MemberControls } from "./_member-controls";

export const metadata: Metadata = {
  // The root template appends " · LearnFRC".
  title: "Team",
  robots: { index: false, follow: false },
};

/**
 * No `export const dynamic` on purpose, which is what /admin does too:
 * `getSession()` reads the auth cookie, so this route is already dynamic and a
 * second declaration of that fact is one more thing that can drift.
 */

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/**
 * `2026-07-22T23:13:50Z` to `Jul 22, 2026`.
 *
 * UTC and table-driven, the same rule /admin follows: `toLocaleDateString`
 * returns different strings on different ICU builds, and this runs in a Server
 * Component whose output is handed down as a plain string, so hydration cannot
 * disagree with it. The year is never dropped. Every date on this page is a
 * historical one, and a bare "Sep 6" on a grant made last season reads as today.
 */
function utcDay(iso: string | null): string {
  if (!iso) return "not recorded";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "not recorded";
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/** How long an application has been sitting there. */
function timeAgo(iso: string): string {
  const d = Date.now() - new Date(iso).getTime();
  const m = Math.round(d / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

/**
 * One old application: who it is, when it landed, then both answers, then
 * the Reject control. Nothing here is a name or an email address, because
 * loadAdminTeamDesk never returns one.
 */
function ApplicationEntry({ app }: { app: DeskApplication }) {
  const handle = app.username ? `@${app.username}` : "this account";

  return (
    <li className="py-6 first:pt-0 last:pb-0">
      <p className="min-w-0 truncate text-[17px] font-medium">
        {app.username ? `@${app.username}` : "No username yet"}
      </p>
      <Meta className="mt-1">
        <span className="whitespace-nowrap">Team {app.teamNumber ?? "not given"}</span>
        <span className="min-w-0 max-w-full truncate">{app.teamRoleLabel}</span>
        <span className="whitespace-nowrap">Came in {timeAgo(app.createdAt)}</span>
      </Meta>

      {app.availability ? (
        <p className="small mt-1 max-w-[68ch] break-words">Available: {app.availability}</p>
      ) : null}

      <div className="mt-5 grid gap-4">
        <Said label={"What they’ve done in FRC"}>{app.experience}</Said>
        <Said label="Why they want to help">{app.why}</Said>
      </div>

      <ReviewControls id={app.id} handle={handle} />
    </li>
  );
}

/**
 * The locked page /admin shows a signed-in non-admin, with the words this
 * case needs: an admin who lands here has the right account, just not this
 * desk.
 */
function SuperAdminsOnly() {
  return (
    <AdminLocked
      title="This one stays with the super admins"
      href="/admin"
      action="Back to the admin panel"
    >
      {/* Not "owner only", which the page behind this disproves: a super
          admin can promote any admin to super admin, so this is a role
          somebody could be given. */}
      Admins open /admin and work the numbers, the feedback inbox and the edit queue. Deciding
      who&rsquo;s on the admin team is for super admins. Nothing is wrong with this account.
    </AdminLocked>
  );
}

export default async function AdminTeamPage() {
  const { user, isSuperAdmin } = await getSession();
  if (!user) redirect("/login?next=/admin/team");

  if (!isSuperAdmin) return <SuperAdminsOnly />;

  // Every row below comes from loadAdminTeamDesk
  // (src/lib/app/admin-team-desk.ts), the same desk the app's
  // GET /api/app/admin/team sends. It re-checks the role itself.
  const desk = await loadAdminTeamDesk(user);
  if (!desk.ok) return <SuperAdminsOnly />;
  const { pending, team, decided } = desk;

  return (
    <div className="wrap page">
      {/* What this page is. Applying on /apply closed on 2026-11-09, so
          there's no grant card any more: nothing an application could hand
          over is left. */}
      <DeskHead
        crumbs={[{ href: "/admin", label: "Admin" }]}
        current="Team"
        title={"Who’s on the admin team"}
      >
        <p className="lead">
          The admin team, and any application left from before applying closed. Teacher
          applications are decided on the{" "}
          <Link href="/admin/classes/teachers" className="link">
            teacher desk
          </Link>
          .
        </p>
      </DeskHead>

      {/* Old applications get a panel only while one is waiting, and it opens
          itself: that is the one thing on this page that needs doing. */}
      <div className="mt-12 grid gap-4 lg:mt-16">
        {pending.length > 0 ? (
          <CollapsiblePanel title="Old applications" badge={`${pending.length} waiting`} defaultOpen>
            <p className="small mb-6">Applying here is closed. Turn these down with a short note.</p>
            <ul className="min-w-0 divide-y divide-line">
              {pending.map((app) => (
                <ApplicationEntry key={app.id} app={app} />
              ))}
            </ul>
            {/* `getApplications` pages at 60. The badge counts what is
                rendered, and a badge that quietly undercounts is worse than
                a line saying so. */}
            {desk.pendingTruncated ? (
              <p className="small mt-5">
                60 shown, which is the page size. If there are more, they come up once you clear
                these.
              </p>
            ) : null}
          </CollapsiblePanel>
        ) : null}

        <CollapsiblePanel
          title="The admin team"
          badge={`${team.length} ${team.length === 1 ? "person" : "people"}`}
        >
          {team.length === 0 ? (
            <EmptyState title="Nobody has been added yet">
              Your own access comes from the owner email in the site config rather than from this
              list, so you won&rsquo;t see yourself here.
            </EmptyState>
          ) : (
            <ul className="min-w-0 divide-y divide-line">
              {team.map((m) => {
                // Owners are super admins by configuration and the action
                // refuses to touch them; so is your own row. Neither gets
                // controls (`canChange` is false), because offering a button
                // that answers "no" is worse than not offering it.
                return (
                  <li key={m.userId} className="py-5 first:pt-0 last:pb-0">
                    {/* The controls drop under the identity until 1024, and
                        only then sit beside it: the select plus two buttons
                        is about 400px unwrapped. */}
                    <div className="grid gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
                      <div className="min-w-0">
                        <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
                          <span className="min-w-0 truncate text-[17px] font-medium">
                            {m.username ? `@${m.username}` : "No username yet"}
                          </span>
                          <span className="chip chip--line">{sentence(m.roleWord)}</span>
                          {m.isYou ? <span className="chip">You</span> : null}
                        </p>
                        <Meta className="mt-1">
                          <span className="whitespace-nowrap">Team {m.teamNumber ?? "not given"}</span>
                          <span className="whitespace-nowrap">Since {utcDay(m.grantedAt)}</span>
                        </Meta>
                        {m.note ? (
                          <p className="small mt-1 max-w-[68ch] break-words">Note: {m.note}</p>
                        ) : null}
                      </div>

                      {!m.canChange ? null : (
                        <MemberControls
                          userId={m.userId}
                          role={m.role}
                          handle={m.username ? `@${m.username}` : "this account"}
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CollapsiblePanel>

        <CollapsiblePanel title="Decided">
          {decided.length === 0 ? (
            <EmptyState title="Nothing decided yet">
              Every answer you give lands here afterwards.
            </EmptyState>
          ) : (
            <>
              <ul className="min-w-0 divide-y divide-line">
                {decided.map((a) => (
                  <li key={a.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
                      <span className="min-w-0 max-w-full truncate font-medium">
                        {a.username ? `@${a.username}` : "No username yet"}
                      </span>
                      <span className="chip">{sentence(a.statusWord)}</span>
                      <span className="whitespace-nowrap text-[14px] text-muted">
                        {utcDay(a.reviewedAt ?? a.createdAt)}
                      </span>
                    </p>
                    {a.reviewNote ? (
                      <p className="small mt-1 max-w-[68ch] break-words">Note: {a.reviewNote}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
              {desk.decidedTruncated ? (
                <p className="small mt-5">
                  The 30 most recent. Older ones are still on file, they&rsquo;re just not printed
                  here.
                </p>
              ) : null}
            </>
          )}
        </CollapsiblePanel>
      </div>
    </div>
  );
}
