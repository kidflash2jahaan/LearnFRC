import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadClassesDesk, type DeskClass } from "@/lib/app/admin-classes";
import { pacificTime } from "@/lib/classes/emails";
import { AdminLocked, DeskError, DeskHead, DeskSection, Meta } from "@/components/admin/desk";
import { EmptyState } from "@/components/ui/empty-state";
import { Led } from "@/components/ui/led";
import { ConsentLookup, PauseForm, SafetyLeadForm, SettingsForm, ToolButton } from "./_controls";

export const metadata: Metadata = {
  // The root template appends " · LearnFRC".
  title: "Classes",
  robots: { index: false, follow: false },
};

// The End and pause buttons call RealtimeKit; give them room.
export const maxDuration = 60;

/**
 * /admin/classes: the live-classes desk (classes-design.md 7.6). Open to a
 * super admin and the safety lead (requireClassReviewer); everything comes
 * from loadClassesDesk in src/lib/app/admin-classes.ts.
 *
 * No `export const dynamic`: the session read makes the route dynamic, the
 * rule /admin and /admin/reports follow.
 */

const VERDICT_WORD: Record<string, string> = {
  looks_fine: "looks fine",
  needs_review: "needs a look",
  urgent: "urgent",
};

const STATUS_WORD: Record<string, string> = {
  scheduled: "scheduled",
  live: "live",
  ended: "ended, notes coming",
  in_review: "notes ready",
  approved: "approved",
  rejected: "rejected",
  canceled: "canceled",
};

function LockedDrawer() {
  return (
    <AdminLocked title="Class reviewers only">
      Class reviews hold recordings and transcripts of students, so they&rsquo;re open to
      LearnFRC&rsquo;s super admins and the safety lead only. Nothing is wrong with your account.
    </AdminLocked>
  );
}

/** A class's status as a chip. Live lights its LED; the rest are words. */
function StatusChip({ status }: { status: string }) {
  const word = STATUS_WORD[status] ?? status;
  const label = word.charAt(0).toUpperCase() + word.slice(1);
  if (status === "live")
    return (
      <span className="chip chip--go">
        <Led on pulse size="sm" />
        {label}
      </span>
    );
  if (status === "approved")
    return (
      <span className="chip chip--go">
        <Led on size="sm" />
        {label}
      </span>
    );
  if (status === "rejected") return <span className="chip chip--stop">{label}</span>;
  return <span className="chip">{label}</span>;
}

function ClassLine({ c, extra }: { c: DeskClass; extra?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-[var(--card-pad)] py-4">
      {/* Full width on a phone, so Join and End drop under the words instead of squeezing them. */}
      <div className="min-w-0 flex-1 max-sm:min-w-full">
        <p className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-2">
          <Link
            href={`/admin/classes/${c.id}`}
            className="inline-flex min-h-11 min-w-0 max-w-full items-center text-[16px] font-medium text-[var(--text)] no-underline"
          >
            <span className="uline truncate">{c.title}</span>
          </Link>
          <StatusChip status={c.status} />
          {c.verdict ? (
            <span className={c.verdict === "urgent" ? "chip chip--stop" : "chip chip--line"}>
              {VERDICT_WORD[c.verdict].charAt(0).toUpperCase() + VERDICT_WORD[c.verdict].slice(1)}
            </span>
          ) : null}
          {c.restricted ? <span className="chip chip--ink">Dhiren has it</span> : null}
          {c.firstClass && c.status !== "scheduled" ? <span className="chip chip--line">First class</span> : null}
        </p>
        <Meta className="mt-1.5">
          <span>{c.teacherUsername ? `@${c.teacherUsername}` : "A deleted account"}</span>
          <span className="whitespace-nowrap">{pacificTime(c.startsAt)}</span>
          <span className="whitespace-nowrap">{c.durationMinutes} min</span>
          <span className="whitespace-nowrap">
            {c.status === "live" ? `${c.presentNow} in the room` : `${c.enrolled} enrolled`}
          </span>
          {c.creditedMinutes != null ? (
            <span className="whitespace-nowrap">{c.creditedMinutes} min credited</span>
          ) : c.creditedMinutesComputed != null ? (
            <span className="whitespace-nowrap">{c.creditedMinutesComputed} min computed</span>
          ) : null}
        </Meta>
      </div>
      {extra ? <div className="flex shrink-0 flex-wrap items-start gap-2">{extra}</div> : null}
    </li>
  );
}

function Section({
  id,
  title,
  count,
  empty,
  emptyHint,
  children,
}: {
  id: string;
  title: string;
  count: number;
  empty: string;
  /** How the list fills, under the empty title. */
  emptyHint?: string;
  children: React.ReactNode;
}) {
  return (
    <DeskSection id={id} title={title} count={count}>
      {count === 0 ? (
        <EmptyState title={empty}>{emptyHint}</EmptyState>
      ) : (
        <ul className="card card--flush divide-y divide-line">{children}</ul>
      )}
    </DeskSection>
  );
}

export default async function ClassesDeskPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/classes");

  const res = await loadClassesDesk(user);
  if (!res.ok) {
    if (res.code === "forbidden") return <LockedDrawer />;
    return <DeskError message={res.error} />;
  }
  const d = res.desk;
  const sw = d.switches;

  return (
    <div className="wrap page">
      <DeskHead
        crumbs={d.isSuperAdmin ? [{ href: "/admin", label: "Admin" }] : undefined}
        current="Classes"
        title="Every class, and what it needs"
      >
        <p className="lead">
          Notes land here after each class. Urgent ones come first, then teachers&rsquo; first
          classes, then the oldest. Approving freezes the teacher&rsquo;s minutes.
        </p>
      </DeskHead>

      <nav aria-label="Class desks" className="mt-8 flex flex-wrap gap-2">
        <Link href="/admin/classes/teachers" className="chip">
          Teachers
          {d.teacherApplicationsWaiting > 0 ? ` · ${d.teacherApplicationsWaiting} waiting` : ""}
        </Link>
        <Link href="/admin/classes/holds" className="chip">
          Holds
        </Link>
        <Link href="/admin/classes/letters" className="chip">
          Letters
        </Link>
        <Link href="/admin/classes/playbook" className="chip">
          Playbook
        </Link>
        {d.isSuperAdmin ? (
          <Link href="/admin/reports" className="chip">
            Reports
          </Link>
        ) : null}
      </nav>

      {d.teacherApplicationsWaiting > 0 ? (
        <p className="well mt-6 text-[15px]">
          {d.teacherApplicationsWaiting === 1
            ? "A teacher application is waiting for a decision."
            : `${d.teacherApplicationsWaiting} teacher applications are waiting for a decision.`}{" "}
          <Link href="/admin/classes/teachers" className="link">
            {d.teacherApplicationsWaiting === 1 ? "Review it" : "Review them"} on the teachers page
          </Link>
          .
        </p>
      ) : null}

      {d.emailFailures.length ? (
        <section
          aria-label="Failed class emails"
          className="mt-10 rounded-l border border-stop bg-stop-soft p-[var(--card-pad)]"
          role="alert"
        >
          <p className="flex items-center gap-2.5 font-medium">
            <Led on tone="stop" size="sm" />
            {d.emailFailures.length === 1 ? "A class email" : `${d.emailFailures.length} class emails`}{" "}didn&rsquo;t go out in the last 7 days.
          </p>
          <ul className="mt-3 grid gap-1.5 text-[15px]">
            {d.emailFailures.slice(0, 5).map((f, i) => (
              <li key={`${f.at}-${i}`}>
                <span className="tabular-nums text-muted">{pacificTime(f.at)}:</span> {f.what}
                {f.classId ? (
                  <>
                    {" "}
                    (
                    <Link href={`/admin/classes/${f.classId}`} className="link link--ink">
                      the class
                    </Link>
                    )
                  </>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="small mt-3">
            Safety emails that failed need a person: open the class and read the notes here.
          </p>
        </section>
      ) : null}

      {d.unknownMeetings.length ? (
        <section aria-label="Unknown meetings" className="well mt-6">
          <p className="font-medium">Unknown meetings</p>
          <p className="mt-1.5">
            Cloudflare sent events for {d.unknownMeetings.length === 1 ? "a meeting" : `${d.unknownMeetings.length} meetings`}{" "}LearnFRC
            didn&rsquo;t create this week. It could be a breakout room.
          </p>
          <ul className="mt-2 grid gap-1 text-[14px] text-muted">
            {d.unknownMeetings.slice(0, 5).map((u) => (
              <li key={u.meetingId} className="break-all">
                <code>{u.meetingId}</code> {u.event}, {pacificTime(u.at)}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <section aria-labelledby="switches-h" className="frame">
          <div className="frame__bar">
            <h2 id="switches-h" className="font-sans text-[13px] leading-snug font-medium tracking-normal text-[var(--text)]">
              Switches
            </h2>
          </div>
          <div className="frame__body">
            <p className="flex items-center gap-2.5 text-[16px]">
              <Led on={sw.visible} size="sm" />
              <span>
                Classes are <b className="font-medium">{sw.visible ? "visible" : "hidden"}</b>.
              </span>
            </p>
            <p className="hint mt-1.5">
              CLASSES_VISIBLE is {sw.envVisible ? "on" : "off"} on this server; the database switch is{" "}
              {sw.dbVisible ? "on" : "off"}. Both must be on.
              {sw.devOverride ? " This dev server opens both with CLASSES_DEV_SWITCHES." : ""}
            </p>
            {d.isSuperAdmin ? (
              <div className="mt-4">
                <ToolButton
                  tool="visible"
                  extra={{ visible: sw.dbVisible ? "0" : "1" }}
                  label={sw.dbVisible ? "Hide classes" : "Show classes"}
                  pendingLabel="Saving"
                  ghost={sw.dbVisible}
                />
              </div>
            ) : null}
            <div className="mt-6 border-t border-line pt-5">
              <p className="flex items-center gap-2.5 text-[16px]">
                <Led on={!sw.joinsPaused} size="sm" />
                <span>
                  Joins are <b className="font-medium">{sw.joinsPaused ? "paused" : "open"}</b>.
                </span>
              </p>
              <div className="mt-3">
                <PauseForm paused={sw.joinsPaused} reason={sw.pausedReason} />
              </div>
            </div>
            {!d.configured ? (
              <p className="hint mt-5">
                RealtimeKit isn&rsquo;t set up on this server ({d.app}{" "}app), so classes say &ldquo;Classes open soon&rdquo; and no one can join.
              </p>
            ) : null}
          </div>
        </section>

        <section aria-labelledby="month-h" className="frame">
          <div className="frame__bar">
            <h2 id="month-h" className="font-sans text-[13px] leading-snug font-medium tracking-normal text-[var(--text)]">
              This month
            </h2>
          </div>
          <div className="frame__body">
            <p className="num num--xl">{d.minutesThisMonth.toLocaleString("en-US")}</p>
            <p className="label mt-2.5">
              Participant-minutes of {d.settings.monthlyMinuteCap.toLocaleString("en-US")} ({d.capPercent}%)
            </p>
            <div className="meter mt-4" aria-hidden="true">
              <div className="meter__bar" style={{ width: `${d.capPercent}%` }} />
            </div>
            <p className="hint mt-5">
              {d.settings.maxLiveClasses} classes live at once at most. Students under {d.settings.minStudentAccountDays}{" "}
              days old don&rsquo;t count toward teacher minutes.
            </p>
            <p className="hint mt-1.5">
              Safety lead: {d.settings.safetyLead ? `@${d.settings.safetyLead.username ?? "a deleted account"}` : "not set"}.
            </p>
          </div>
        </section>
      </div>

      <Section id="live-h" title="Live now" count={d.live.length} empty="No class is live">
        {d.live.map((c) => (
          <ClassLine
            key={c.id}
            c={c}
            extra={
              <>
                <Link href={`/classes/${c.id}/room`} className="btn btn--ink btn--sm">
                  Join as staff
                </Link>
                <ToolButton
                  tool="end"
                  classId={c.id}
                  label="End"
                  pendingLabel="Ending"
                  armedText={`One more click ends "${c.title}" for everyone in it.`}
                  danger
                />
              </>
            }
          />
        ))}
      </Section>

      <Section id="waiting-h" title="Waiting on review" count={d.waiting.length} empty="Nothing is waiting" emptyHint="Notes arrive about half an hour after a class ends.">
        {d.waiting.map((c) => (
          <ClassLine key={c.id} c={c} />
        ))}
      </Section>

      <Section id="upcoming-h" title="Upcoming" count={d.upcoming.length} empty="No classes are scheduled">
        {d.upcoming.map((c) => (
          <ClassLine key={c.id} c={c} />
        ))}
      </Section>

      <Section id="decided-h" title="Recently decided" count={d.decided.length} empty="Nothing decided in the last 30 days">
        {d.decided.map((c) => (
          <ClassLine key={c.id} c={c} />
        ))}
      </Section>

      <DeskSection
        id="consent-h"
        title="Parent OKs"
        lead="Look up a student's parent requests and their own confirmations that a parent knows. Revoking either blocks their next join at once."
      >
        <div className="card">
          <ConsentLookup />
        </div>
      </DeskSection>

      {d.isSuperAdmin ? (
        <DeskSection id="settings-h" title="Settings">
          <div className="card grid gap-10 md:grid-cols-2">
            <SettingsForm
              monthlyMinuteCap={d.settings.monthlyMinuteCap}
              maxLiveClasses={d.settings.maxLiveClasses}
              minStudentAccountDays={d.settings.minStudentAccountDays}
            />
            <SafetyLeadForm current={d.settings.safetyLead?.username ?? null} />
          </div>
        </DeskSection>
      ) : null}
    </div>
  );
}
