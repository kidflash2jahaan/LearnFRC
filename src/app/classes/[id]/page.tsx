import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  CLASS_SENTENCES,
  classEligibility,
  classRoster,
  eligibilitySentence,
  getClassDetail,
} from "@/lib/app/classes";
import { CLASS_LIMITS, TEACHER_LABEL, earliestJoinFor } from "@/lib/classes/constants";
import { CLASS_NOTICE } from "@/lib/classes/notice";
import type { ClassDetail, ClassRole, Eligibility } from "@/lib/classes/types";
import { LocalTime } from "@/components/classes/local-time";
import { usernameStepHref } from "@/lib/usernames";
import { lengthLabel, seatsLabel } from "@/components/classes/class-card";
import { ClassReportPanel } from "@/components/classes/class-report-panel";
import { Badge } from "@/components/ui/badge";
import { Led } from "@/components/ui/led";
import { Arrow, ArrowBack } from "@/components/ui/icons";
import { EnrollButton, LeaveButton } from "./_enroll";

/**
 * One class (classes-design.md section 11).
 *
 * Title, topic, time, length, seats, what to expect (the recording notice
 * everyone accepts before joining), and ONE next step that follows
 * classEligibility: sign in, pick a username, the one-time setup, sign up,
 * leave, or join when the room is open. The teacher's @handle shows only to
 * a signed-in viewer; signed out the page says "Taught by an FRC student"
 * and its HTML carries no handle.
 *
 * For 30 days after a class, the people who were in it can report someone
 * from it here (the shared class report panel, by username). Any signed-in
 * reader can report the class itself, which reports its teacher.
 *
 * Hidden classes, the other RealtimeKit app's classes and bad ids are all a
 * 404, the same as every other class route before launch. Not indexed: a
 * class is here for a few weeks and its title is a student's own words.
 */

type Params = { params: Promise<{ id: string }> };

// A class report from this page takes an evidence hold, whose recording copy
// runs after the response (src/lib/classes/holds.ts).
export const maxDuration = 300;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const c = await getClassDetail(id, null);
  return {
    title: c ? c.title : "Live class",
    description: c
      ? `A free live class on LearnFRC${c.topic ? ` about ${c.topic.title}` : ""}, taught by an FRC student.`
      : undefined,
    robots: { index: false, follow: true },
    alternates: c ? { canonical: `/classes/${c.id}` } : undefined,
  };
}

async function viewerOf() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user ?? null;
  } catch {
    return null;
  }
}

/** Where the class is in time, worked out once per request. */
function timeline(c: ClassDetail, role: ClassRole | null) {
  const now = Date.now();
  const starts = Date.parse(c.startsAt);
  const hardEnd = Date.parse(c.hardEndAt);
  const roomRole = role === "teacher" || role === "staff" ? role : "student";
  const opensAt = earliestJoinFor(new Date(starts), roomRole).getTime();
  const open = c.classStatus === "scheduled" || c.classStatus === "live";
  return {
    over: !open || now >= hardEnd,
    canceled: c.classStatus === "canceled",
    roomOpen: open && now >= opensAt && now < hardEnd,
    enrollClosed: !open || now > starts + CLASS_LIMITS.enrollCloseAfterStartMinutes * 60_000,
    earlyMinutes: roomRole === "student" ? CLASS_LIMITS.studentEarlyJoinMinutes : CLASS_LIMITS.teacherEarlyJoinMinutes,
  };
}

/** The link for a state that has one more step before signing up. */
function stepFor(state: Eligibility, classId: string): { href: string; label: string } | null {
  const back = encodeURIComponent(`/classes/${classId}`);
  switch (state) {
    case "signed_out":
      return { href: `/login?next=${back}`, label: "Sign in to sign up" };
    case "needs_handle":
      return { href: usernameStepHref(`/classes/${classId}`), label: "Choose your username" };
    case "needs_age":
    case "needs_parent":
    case "waiting_parent":
      return { href: `/classes/ready?next=${back}`, label: "Get set up" };
    default:
      return null;
  }
}

export default async function ClassPage({ params }: Params) {
  const { id } = await params;
  const viewer = await viewerOf();
  const c = await getClassDetail(id, viewer);
  if (!c) notFound();

  const state: Eligibility = viewer ? await classEligibility(viewer) : "signed_out";
  const t = timeline(c, c.viewerRole);
  const isTeacher = c.viewerRole === "teacher";
  const isStaff = c.viewerRole === "staff";
  const enrolled = c.enrollment === "enrolled";
  const blocked = c.blockedEitherWay && !isTeacher;
  const showHandle = !!viewer && !!c.teacher && !blocked;

  // Report: the people who were in it, its teacher included, see the whole
  // roster for 30 days; any other signed-in reader can report the class
  // itself (its teacher) while it's scheduled or on.
  const canReport = !!viewer && (isTeacher ? c.canReportFromClass : c.canReportFromClass || !t.over);
  const roster = canReport ? await classRoster(c.id) : [];
  const reportRoster = c.canReportFromClass ? roster : roster.filter((r) => r.role === "teacher");

  const liveNow = c.status === "live" && !t.over;
  const facts = [
    {
      k: "When",
      v: (
        <>
          <LocalTime iso={c.startsAt} />
          <span className="text-muted">, in your time zone</span>
        </>
      ),
    },
    { k: "Length", v: lengthLabel(c.durationMinutes) },
    { k: "Seats", v: seatsLabel(c.seats) },
    {
      k: "Teacher",
      v: showHandle && c.teacher ? `@${c.teacher.username}` : TEACHER_LABEL,
    },
  ];

  return (
    <div className="wrap page">
      <nav aria-label="Breadcrumb">
        <Link href="/classes" className="tlink tlink--muted nudge">
          <ArrowBack />
          <span>Live classes</span>
        </Link>
      </nav>

      {/* Header, then the next step, then the details: on a phone the one
          action sits right under the title instead of below every fact. At
          1024+ the next step moves to its own column beside both. */}
      <div className="g12 mt-6 gap-y-10">
        <div className="col-span-7 max-lg:col-span-12 lg:col-start-1 lg:row-start-1">
          <header className="enter">
            {liveNow && (
              <p className="mb-5" data-enter-item="1">
                <Badge variant="go">
                  <Led on pulse size="sm" />
                  Live now
                </Badge>
              </p>
            )}
            {/* A student's own words, so a plain h1 that wraps anywhere. */}
            <h1 className="h1 break-words" data-enter-item="1">
              {c.title}
            </h1>
            {c.topic ? (
              <p className="lead mt-6" data-enter-item="2">
                On{" "}
                <Link href={new URL(c.topic.url).pathname} className="link">
                  {c.topic.title}
                </Link>
                {c.topic.kind === "module" ? " (the whole module)" : ""}
              </p>
            ) : (
              <p className="lead mt-6" data-enter-item="2">
                A general class, not tied to one lesson or module.
              </p>
            )}
          </header>
        </div>

        {/* ---- the one next step ---------------------------------------- */}
        <div className="col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <section
            aria-label="Your place in this class"
            className="frame lg:sticky lg:top-[calc(var(--nav)+24px)]"
          >
            <div className="frame__bar">
              <b>Your place in this class</b>
            </div>
            <div className="frame__body">
              <NextStep c={c} state={state} t={t} isTeacher={isTeacher} isStaff={isStaff} enrolled={enrolled} blocked={blocked} />
            </div>
          </section>
        </div>

        <div className="col-span-7 max-lg:col-span-12 lg:col-start-1 lg:row-start-2">
          {/* ---- the facts ---------------------------------------------- */}
          <dl className="border-t border-line">
            {facts.map((row) => (
              <div
                key={row.k}
                className="grid gap-x-6 gap-y-1 border-b border-line py-4 sm:grid-cols-[minmax(0,8rem)_minmax(0,1fr)]"
              >
                <dt className="text-[15px] font-medium">{row.k}</dt>
                <dd className="text-[16px]">{row.v}</dd>
              </div>
            ))}
          </dl>

          {c.description && (
            <p className="measure mt-8 whitespace-pre-line text-[17px] leading-[1.7]">{c.description}</p>
          )}
        </div>
      </div>

      {/* ---- what to expect ------------------------------------------------
          On the same seven columns as the details above, so its rule and
          the well meet the facts' edges instead of stopping between columns. */}
      <div className="g12 mt-20">
        <div className="col-span-7 max-lg:col-span-12">
          <section aria-labelledby="expect" className="border-t border-line pt-12">
            <h2 id="expect" className="h3">
              What to expect
            </h2>
            <p className="small mt-2">Everyone reads and accepts this before joining, every time.</p>
            <div className="well mt-6 flex flex-col gap-3 p-6 text-[15px] leading-[1.6]">
              {CLASS_NOTICE.map((p) => (
                <p key={p.slice(0, 24)}>{p}</p>
              ))}
            </div>
          </section>

          {canReport && reportRoster.length > 0 && (
            <section aria-label="Report" className="mt-10">
              <ClassReportPanel
                classId={c.id}
                roster={reportRoster}
                viewerId={viewer?.id ?? null}
                surface="class_page"
                liveNow={c.classStatus === "live"}
                label={c.canReportFromClass ? "Report someone from this class" : "Report this class"}
              />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/** The state line at the top of the next-step frame, with its light. */
function Status({ on = false, children }: { on?: boolean; children: ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-[17px] font-medium">
      <Led on={on} />
      <span>{children}</span>
    </p>
  );
}

function NextStep({
  c,
  state,
  t,
  isTeacher,
  isStaff,
  enrolled,
  blocked,
}: {
  c: ClassDetail;
  state: Eligibility;
  t: ReturnType<typeof timeline>;
  isTeacher: boolean;
  isStaff: boolean;
  enrolled: boolean;
  blocked: boolean;
}) {
  const roomHref = `/classes/${c.id}/room`;

  if (t.canceled) {
    return (
      <>
        <Status>Canceled</Status>
        <p className="small mt-3">This class was canceled.</p>
        <Link href="/classes" className="btn btn--ink btn--full mt-6">
          See other classes
          <Arrow />
        </Link>
      </>
    );
  }
  if (t.over) {
    return (
      <>
        <Status>Over</Status>
        <p className="small mt-3">This class has ended.</p>
        <Link href="/classes" className="btn btn--ink btn--full mt-6">
          See upcoming classes
          <Arrow />
        </Link>
      </>
    );
  }

  if (isTeacher || isStaff) {
    return (
      <>
        <Status on>{isTeacher ? "You're teaching this one" : "You're staff in this class"}</Status>
        {t.roomOpen ? (
          <Link href={roomHref} className="btn btn--go btn--full mt-6">
            Open the room
            <Arrow />
          </Link>
        ) : (
          <p className="small mt-3">
            The room opens {t.earlyMinutes} minutes before the start.
          </p>
        )}
        {isTeacher && (
          <p className="hint mt-5">
            <Link href="/classes/teaching" className="link">
              Your teaching page
            </Link>{" "}
            has who signed up and the cancel button.
          </p>
        )}
      </>
    );
  }

  if (blocked) {
    return (
      <>
        <Status>Not for you</Status>
        <p className="small mt-3">{CLASS_SENTENCES.blocked}</p>
      </>
    );
  }
  if (c.enrollment === "removed") {
    return (
      <>
        <Status>Removed</Status>
        <p className="small mt-3">{CLASS_SENTENCES.removed}</p>
      </>
    );
  }

  if (enrolled) {
    const ready = state === "ready";
    const setup = ready ? null : stepFor(state, c.id);
    return (
      <>
        {/* "you’re in" stays lowercase: the classes pages check looks for it. */}
        <Status on>Seat saved, you&rsquo;re in</Status>
        {t.roomOpen && ready ? (
          <Link href={roomHref} className="btn btn--go btn--full mt-6">
            Join the class
            <Arrow />
          </Link>
        ) : (
          <p className="small mt-3">
            {ready
              ? `The room opens ${t.earlyMinutes} minutes before the start. Come back here to join.`
              : eligibilitySentence(state)}
          </p>
        )}
        {setup ? (
          <Link href={setup.href} className="btn btn--line btn--sm mt-4">
            {setup.label}
          </Link>
        ) : null}
        <p className="hint mt-4">
          You&rsquo;ll show as your LearnFRC username to everyone in the class. Your camera stays off.
        </p>
        <div className="mt-6 border-t border-line pt-5">
          <LeaveButton classId={c.id} />
        </div>
      </>
    );
  }

  if (t.enrollClosed) {
    return (
      <>
        <Status>Closed</Status>
        <p className="small mt-3">{CLASS_SENTENCES.closed}</p>
      </>
    );
  }
  if (c.seats.left <= 0) {
    return (
      <>
        <Status>Full</Status>
        <p className="small mt-3">{CLASS_SENTENCES.full}</p>
        <Link href="/classes" className="btn btn--line btn--sm mt-6">
          See other classes
        </Link>
      </>
    );
  }

  if (state === "ready" || state === "waiting_parent") {
    return (
      <>
        <Status>Free, {seatsLabel(c.seats).toLowerCase()}</Status>
        <div className="mt-6">
          <EnrollButton classId={c.id} waitingParent={state === "waiting_parent"} />
        </div>
      </>
    );
  }

  const step = stepFor(state, c.id);
  return (
    <>
      <Status>{state === "signed_out" ? "Free, with an account" : "One more step"}</Status>
      <p className="small mt-3">
        {state === "signed_out"
          ? "Classes are free. You need a LearnFRC account to sign up, and making one takes a minute."
          : eligibilitySentence(state)}
      </p>
      {step && (
        <Link href={step.href} className="btn btn--go btn--full mt-6">
          {step.label}
          <Arrow />
        </Link>
      )}
    </>
  );
}
