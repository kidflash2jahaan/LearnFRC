import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { loadReportsDesk, type DeskReport } from "@/lib/app/admin-reports";
import { AdminLocked, DeskError, DeskHead, DeskSection, Meta, sentence } from "@/components/admin/desk";
import { EmptyState } from "@/components/ui/empty-state";
import { Led } from "@/components/ui/led";
import { ReportControls } from "./_report-controls";

export const metadata: Metadata = {
  // The root template appends " · LearnFRC".
  title: "Reports",
  robots: { index: false, follow: false },
};

// A ban or a live-class Remove can take an evidence hold, whose recording
// copy runs after the response (src/lib/classes/holds.ts).
export const maxDuration = 300;

/**
 * /admin/reports: what members reported about each other, and the three
 * answers to it. Everything here comes from loadReportsDesk
 * (src/lib/app/admin-reports.ts), which the app's GET /api/app/admin/reports
 * sends too, and every answer goes through the same shared functions.
 *
 * No `export const dynamic`: getSession() reads the auth cookie, so the route
 * is dynamic already (the rule /admin and /admin/team follow).
 */

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** UTC and table-driven, like /admin/team. */
function utcStamp(iso: string | null): string {
  if (!iso) return "not recorded";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "not recorded";
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${hh}:${mm} UTC`;
}

function timeAgo(iso: string | null): string {
  if (!iso) return "";
  const d = Date.now() - new Date(iso).getTime();
  const m = Math.round(d / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

/** "answer within 6h", or "overdue by 3h". */
function clock(answerBy: string | null): string {
  if (!answerBy) return "";
  const left = new Date(answerBy).getTime() - Date.now();
  const h = Math.max(1, Math.round(Math.abs(left) / 3600_000));
  return left >= 0 ? `answer within ${h}h` : `overdue by ${h}h`;
}

/** Past its answer-by time. */
function isOverdue(answerBy: string | null): boolean {
  return !!answerBy && new Date(answerBy).getTime() < Date.now();
}

const SURFACE_WORD: Record<string, string> = {
  profile: "their profile",
  leaderboard: "a leaderboard",
  team: "the team sheet",
  contributions: "the change log",
  class: "a live class",
  classes_list: "the app's classes list",
};

const PLATFORM_WORD: Record<string, string> = {
  web: "the website",
  ios: "the iPhone app",
  ipados: "the iPad app",
  macos: "the Mac app",
};

/** One labelled line of what the content showed, skipped when empty. */
function Shown({ label, value }: { label: string; value: string | number | null }) {
  if (value === null || value === "") return null;
  return (
    <div className="grid min-w-0 gap-1 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-4">
      <dt className="label pt-0.5">{label}</dt>
      <dd className="max-w-[68ch] whitespace-pre-wrap break-words text-[15px] leading-[1.5]">{value}</dd>
    </div>
  );
}

function who(r: DeskReport): string {
  const h = r.currentUsername ?? r.reportedUsername;
  return h ? `@${h}` : "this account";
}

/** One open report: who and why, what it showed, the reporter's words, then the answers. */
function OpenReport({ r, canBan }: { r: DeskReport; canBan: boolean }) {
  const s = r.snapshot;
  const handle = who(r);
  const renamed =
    r.currentUsername && r.reportedUsername && r.currentUsername !== r.reportedUsername;
  const overdue = isOverdue(r.answerBy);
  return (
    <li className="card">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="min-w-0 truncate text-[17px] font-medium">
            {r.accountExists && r.currentUsername ? (
              <Link href={`/u/${r.currentUsername}`} className="link link--ink">
                {handle}
              </Link>
            ) : (
              handle
            )}
          </p>
          <Meta className="mt-1">
            <span className="whitespace-nowrap">{sentence(r.contentKindLabel)}</span>
            <span className="whitespace-nowrap">Came in {timeAgo(r.createdAt)}</span>
          </Meta>
        </div>
        {r.answerBy ? (
          <span className={overdue ? "chip chip--stop" : "chip chip--line"}>
            {overdue ? <Led on tone="stop" size="sm" /> : null}
            {sentence(clock(r.answerBy))}
          </span>
        ) : null}
      </div>

      <h3 className="h4 mt-4">{r.reasonLabel}</h3>
      <p className="small mt-1">
        From {r.reporterUsername ? `@${r.reporterUsername}` : "a member"}, on{" "}
        {SURFACE_WORD[r.surface ?? ""] ?? "a page"}, in {PLATFORM_WORD[r.platform ?? ""] ?? "an unknown place"}.
        {r.openAboutAccount > 1 ? ` ${r.openAboutAccount} open reports about this account.` : ""}
        {!r.accountExists ? " The account is gone." : ""}
        {renamed ? ` Reported as @${r.reportedUsername}.` : ""}
      </p>

      {r.details ? (
        <div className="well mt-4 max-w-[64ch]">
          <p className="label">What the reporter wrote</p>
          <p className="mt-1.5 whitespace-pre-wrap">{r.details}</p>
        </div>
      ) : r.detailsWithheld ? (
        <p className="small mt-4 max-w-[62ch]">
          The reporter wrote more. It went to the safety lead, who has this one.
        </p>
      ) : null}

      <div className="mt-5">
        <p className="label">What it showed when it was reported</p>
        <dl className="mt-3 grid gap-3">
          {r.contentKind === "profile" ? (
            <>
              <Shown label="Username" value={s.username ? `@${s.username}` : null} />
              <Shown label="Bio" value={s.bio} />
              <Shown label="Team" value={s.teamNumber} />
            </>
          ) : (
            <>
              <Shown label="On" value={s.target} />
              <Shown label="Title" value={s.title} />
              <Shown label="New module" value={s.newModuleTitle} />
              <Shown label="Their note" value={s.note} />
            </>
          )}
        </dl>
      </div>

      <ReportControls
        id={r.id}
        handle={handle}
        isProfile={r.contentKind === "profile"}
        canBan={canBan}
        accountExists={r.accountExists}
        suggestReplace={r.reason === "offensive" || r.reason === "impersonation"}
        classRole={r.contentKind === "class" ? (s.classRole ?? "student") : null}
      />
    </li>
  );
}

function ClosedLine({ r }: { r: DeskReport }) {
  return (
    // On a phone the chip and the time share the first line and the words take
    // the full width under them; from 640 it's one row.
    <li className="flex flex-wrap items-baseline gap-x-4 gap-y-2 px-[var(--card-pad)] py-3.5">
      <span className="chip">{sentence(r.statusWord)}</span>
      <span className="min-w-0 flex-1 text-[15px] leading-snug max-sm:order-last max-sm:min-w-full">
        <b className="font-medium">{who(r)}</b> <span className="text-muted">{r.reasonLabel}</span>
        {r.resolutionNote ? (
          <span className="mt-0.5 block break-words text-[14px] text-muted">{r.resolutionNote}</span>
        ) : null}
      </span>
      <span className="ml-auto shrink-0 text-[14px] tabular-nums text-muted">{utcStamp(r.resolvedAt)}</span>
    </li>
  );
}

function LockedDrawer() {
  return (
    <AdminLocked title="Admins only">
      Reports name the people who sent them, so this desk is open to administrators only. Nothing is
      wrong with your account.
    </AdminLocked>
  );
}

export default async function ReportsDeskPage() {
  const { user, isAdmin } = await getSession();
  if (!user) redirect("/login?next=/admin/reports");
  if (!isAdmin) return <LockedDrawer />;

  const desk = await loadReportsDesk(user);
  if (!desk.ok) {
    if (desk.code === "forbidden") return <LockedDrawer />;
    return <DeskError message={desk.error} back={{ href: "/admin", label: "Back to the admin panel" }} />;
  }

  return (
    <div className="wrap page">
      <DeskHead
        crumbs={[{ href: "/admin", label: "Admin" }]}
        current="Reports"
        title="What members flagged, and what was done"
      >
        <p className="lead">
          Every report gets an answer within {desk.answerWithinHours}{"\u00a0"}hours of coming in. Close it
          when there&rsquo;s nothing to take down, remove the content when there is, and ban the
          account when it shouldn&rsquo;t be here at all. The person reported is never told who
          sent it.
        </p>
        {!desk.canBan ? (
          <p className="small">
            Banning deletes an account for good, so it&rsquo;s a super admin&rsquo;s call. If an
            account needs banning, leave the report open and tell a super admin.
          </p>
        ) : null}
      </DeskHead>

      <DeskSection id="open-h" title="Waiting on a person" count={desk.openCount} countLabel="open">
        {desk.open.length === 0 ? (
          <EmptyState title="Nothing is waiting">
            New reports land here and in your inbox.
          </EmptyState>
        ) : (
          <ul className="grid gap-4">
            {desk.open.map((r) => (
              <OpenReport key={r.id} r={r} canBan={desk.canBan} />
            ))}
          </ul>
        )}
      </DeskSection>

      {desk.closed.length > 0 ? (
        <DeskSection
          id="closed-h"
          title="Recently answered"
          lead={
            desk.closed.length === 1
              ? "The last one answered. It's in the moderation log too."
              : `The last ${desk.closed.length}, newest first. Each one is in the moderation log too.`
          }
        >
          <ul className="card card--flush divide-y divide-line">
            {desk.closed.map((r) => (
              <ClosedLine key={r.id} r={r} />
            ))}
          </ul>
        </DeskSection>
      ) : null}
    </div>
  );
}
