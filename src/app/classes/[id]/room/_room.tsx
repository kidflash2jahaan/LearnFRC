"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { CLASS_NOTICE_VERSION } from "@/lib/classes/notice";
import { RecordingBadge } from "@/components/classes/recording-badge";
import { ClassReportPanel } from "@/components/classes/class-report-panel";
import { Led } from "@/components/ui/led";
import {
  endClassAction,
  joinClassAction,
  roomRosterAction,
  roomStatusAction,
  roomWaitAction,
} from "@/app/actions/class-room";
import type { JoinGrant, RoomView } from "@/lib/app/classes-room";
import type { ClassEndReason, ClassStatus } from "@/lib/classes/types";
import { Prejoin } from "./_prejoin";
import { ChatPanel } from "./_chat-panel";
import type { MeetingHandle } from "./_meeting";

/**
 * The class room, in the browser (section 6.5).
 *
 *   prejoin  the notice, the rules and "Join class" (_prejoin.tsx). A
 *            student who presses Join before the teacher or staff is in
 *            the room waits here and goes in by themselves once one of
 *            them arrives (roomWait, then joinClass again). Nobody admits
 *            anyone.
 *   in       our bar (the recording badge, Report someone, Class controls
 *            for the teacher and staff, Leave), the meeting (_meeting.tsx,
 *            browser only) and the chat panel (_chat-panel.tsx)
 *   left     after Leave, or a drop: join again
 *   removed  "You were removed from this class." plus Report someone,
 *            because a removed student may need to report who removed them
 *   ended    why the class ended ("This class was ended for a safety check."),
 *            with Report someone for anyone who was in it, or, once they've
 *            reported, "You've reported this class."
 *
 * Every browser also sets a timer for the hard end and asks the server to end
 * the class then ("Class time is up."). The server only agrees once its own
 * clock has passed the hard end; its sweep is what guarantees it.
 */

const Meeting = dynamic(() => import("./_meeting"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[22rem] items-center justify-center rounded-[var(--r-l)] border border-line bg-surface p-6">
      <p className="flex items-center gap-3 text-[15px] font-medium text-muted">
        <Led on pulse size="sm" />
        Loading the room
      </p>
    </div>
  ),
});

type Phase =
  | { kind: "prejoin" }
  | { kind: "in"; grant: JoinGrant }
  | { kind: "left"; why: string }
  | { kind: "removed" }
  | { kind: "ended"; reason: ClassEndReason | null; canceled?: boolean };

const OPEN: readonly ClassStatus[] = ["scheduled", "live"];

/** How often a waiting student asks whether the teacher or staff is in yet. */
const WAIT_POLL_MS = 4_000;

function endedMessage(reason: ClassEndReason | null, canceled?: boolean): string {
  if (canceled) return "This class was canceled.";
  switch (reason) {
    case "reports":
      return "This class was ended for a safety check.";
    case "time":
      return "Class time is up.";
    case "teacher":
      return "The teacher ended the class.";
    case "admin":
      return "LearnFRC staff ended the class.";
    case "paused":
      return "LearnFRC paused every class for a moment, so this one ended.";
    case "teacher_gone":
      return "The class ended because the teacher wasn't there.";
    default:
      return "This class has ended.";
  }
}

function initialPhase(v: RoomView): Phase {
  if (v.removed) return { kind: "removed" };
  if (v.status === "canceled") return { kind: "ended", reason: null, canceled: true };
  if (!OPEN.includes(v.status)) return { kind: "ended", reason: v.endReason };
  return { kind: "prejoin" };
}

export function Room(view: RoomView) {
  const { classId } = view;
  const [phase, setPhase] = React.useState<Phase>(() => initialPhase(view));
  const [refusal, setRefusal] = React.useState<{ reason: string; message: string; opensAt?: string } | null>(
    view.refusal
  );
  const [joining, setJoining] = React.useState(false);
  // Pressed Join before the teacher or staff was in the room: waiting to go in.
  const [waiting, setWaiting] = React.useState(false);
  const [roster, setRoster] = React.useState(view.roster);
  const [controlsOpen, setControlsOpen] = React.useState(false);
  // The page's copy of these was read before this browser joined: a student
  // on their first visit wasn't a participant yet, so it said they couldn't
  // report. Joining and leaving update them.
  const [canReport, setCanReport] = React.useState(view.canReport);
  const [reported, setReported] = React.useState(view.reported);
  // Whether the class is on, for the report panel's line about where a
  // report goes. The page's copy can be from before the class went live.
  const [live, setLive] = React.useState(view.liveNow);
  const meetingRef = React.useRef<MeetingHandle | null>(null);
  // The token of the call this browser is in right now, or null once it has
  // left. A meeting can report leaving more than once (the Leave button, then
  // leave-on-unmount), and those answers arrive late: without this, a
  // "you left" from the old call landed after "Join again" and threw the
  // person back out.
  const activeToken = React.useRef<string | null>(null);

  /** Leave the room screen for another one, ignoring anything the old call says after. */
  const exitRoom = React.useCallback((next: Phase) => {
    activeToken.current = null;
    setPhase(next);
  }, []);

  const refreshRoster = React.useCallback(() => {
    roomRosterAction(classId)
      .then((r) => {
        if (r.length) setRoster(r);
      })
      .catch(() => {});
  }, [classId]);

  async function join(accepted: boolean) {
    setJoining(true);
    try {
      const r = await joinClassAction(classId, accepted ? CLASS_NOTICE_VERSION : "");
      if (r.ok) {
        setWaiting(false);
        setRefusal(null);
        // They're a participant now, so they can report from this class.
        setCanReport(true);
        setLive(true);
        activeToken.current = r.authToken;
        setPhase({ kind: "in", grant: r });
        return;
      }
      if (r.reason === "waiting_for_teacher") {
        // They chose to join: they go in as soon as someone in charge does.
        setRefusal({ reason: r.reason, message: r.error });
        setWaiting(accepted);
        return;
      }
      setWaiting(false);
      if (r.reason === "removed") setPhase({ kind: "removed" });
      else if (r.reason === "over" || r.reason === "closed") setPhase({ kind: "ended", reason: null });
      else if (r.reason === "canceled") setPhase({ kind: "ended", reason: null, canceled: true });
      else setRefusal({ reason: r.reason, message: r.error, opensAt: r.opensAt });
    } catch {
      setWaiting(false);
      setRefusal({ reason: "rtk", message: "Couldn't reach LearnFRC. Check your connection and try again." });
    } finally {
      setJoining(false);
    }
  }
  // The waiting loop below calls the newest join.
  const joinRef = React.useRef(join);
  React.useEffect(() => {
    joinRef.current = join;
  });

  // Waiting for the teacher: ask every few seconds (a read, so it never uses
  // up a join), and join the moment the teacher or staff is in the room. A
  // class that ends or a removal while waiting shows its own screen.
  const waitingNow = waiting && phase.kind === "prejoin";
  React.useEffect(() => {
    if (!waitingNow) return;
    let stopped = false;
    let busy = false;
    const tick = async () => {
      if (busy || stopped) return;
      busy = true;
      try {
        const w = await roomWaitAction(classId);
        if (stopped) return;
        if (w.removed) {
          setWaiting(false);
          setPhase({ kind: "removed" });
        } else if (w.status === "canceled") {
          setWaiting(false);
          setPhase({ kind: "ended", reason: null, canceled: true });
        } else if (w.status && !OPEN.includes(w.status)) {
          setWaiting(false);
          setPhase({ kind: "ended", reason: w.endReason });
        } else if (w.open) {
          await joinRef.current(true);
        }
      } catch {
        // Asked again on the next tick.
      } finally {
        busy = false;
      }
    };
    const every = window.setInterval(() => void tick(), WAIT_POLL_MS);
    return () => {
      stopped = true;
      window.clearInterval(every);
    };
  }, [waitingNow, classId]);

  const onMeeting = React.useCallback((h: MeetingHandle | null) => {
    meetingRef.current = h;
  }, []);

  /** After the meeting ends for this browser, find out why. */
  const onLeft = React.useCallback(
    (why: string, token: string) => {
      // A late word from a call this browser already left.
      if (activeToken.current !== token) return;
      const settle = (next: Phase) => {
        if (activeToken.current !== token) return;
        exitRoom(next);
      };
      // "ended" is the kick-all that ends a class for everyone.
      const fallback: Phase = why === "ended" ? { kind: "ended", reason: null } : { kind: "left", why };
      // Never wait on a status read that hangs (a captive portal, a dead
      // network): this runs exactly when the connection is bad.
      const giveUp = window.setTimeout(() => settle(fallback), 8_000);
      const read = async () => {
        let s = await roomStatusAction(classId);
        // The kick-all lands before the end is written, so a read straight
        // away can still say the class is on. Ask once more.
        if (why === "ended" && s.status && OPEN.includes(s.status)) {
          await new Promise((r) => window.setTimeout(r, 2_000));
          s = await roomStatusAction(classId);
        }
        return s;
      };
      read()
        .then((s) => {
          window.clearTimeout(giveUp);
          if (activeToken.current !== token) return;
          if (s.status) {
            setCanReport(s.canReport);
            setReported(s.reported);
            setLive(s.status === "live");
          }
          if (s.removed) settle({ kind: "removed" });
          else if (s.status === "canceled") settle({ kind: "ended", reason: null, canceled: true });
          else if (s.status && !OPEN.includes(s.status)) settle({ kind: "ended", reason: s.endReason });
          else settle(fallback);
        })
        .catch(() => {
          window.clearTimeout(giveUp);
          settle(fallback);
        });
      // Server actions run one at a time: after a dropped connection, don't
      // queue a roster read in front of the "Join again" that comes next.
      if (why !== "disconnected") refreshRoster();
    },
    [classId, refreshRoster, exitRoom]
  );

  // Every browser asks the server to end the class at its hard end. The
  // server only agrees once the time is really up on its own clock (a fast
  // clock here can't end it early), and the room closes only then. If it
  // keeps refusing, the server's sweep ends the class, and its kick-all
  // closes the room (onLeft), as does the status check below. Server actions
  // run one at a time, so a hung request here also holds up that check.
  const hardEndAt = phase.kind === "in" ? phase.grant.hardEndAt : null;
  React.useEffect(() => {
    if (!hardEndAt) return;
    const ms = Math.min(Math.max(0, Date.parse(hardEndAt) - Date.now()), 2 ** 31 - 1);
    let stopped = false;
    let tries = 0;
    let retry: number | undefined;
    // A clock a little fast gets "not yet": ask again shortly, a few times.
    const again = () => {
      if (!stopped && ++tries < 5) retry = window.setTimeout(ask, 15_000);
    };
    const ask = () => {
      void endClassAction(classId, "time")
        .then((r) => {
          if (stopped) return;
          if (!r.ok) return again();
          void meetingRef.current?.leave().catch(() => {});
          exitRoom({ kind: "ended", reason: "time" });
        })
        .catch(again);
    };
    const t = window.setTimeout(ask, ms);
    return () => {
      stopped = true;
      window.clearTimeout(t);
      window.clearTimeout(retry);
    };
  }, [hardEndAt, classId, exitRoom]);

  // Each phase is its own screen, and a new screen opens at its top. "Join
  // class" sits at the bottom of the long pre-join page, and the browser kept
  // that scroll offset when the room replaced it, so the room opened scrolled
  // down, with our bar and the top of the video above the window (and the
  // short "ended" screen could open the same way). Before the new screen
  // paints, and only when the screen changes: scrolling within one is the
  // person's, and nothing here moves it.
  const shownKind = React.useRef(phase.kind);
  React.useLayoutEffect(() => {
    if (shownKind.current === phase.kind) return;
    shownKind.current = phase.kind;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [phase.kind]);

  // New people show up in the report panel and the controls as they arrive.
  // The same check notices a class that ended or a removal the call itself
  // never reported (a connection that died quietly), and closes the room.
  const inRoom = phase.kind === "in";
  React.useEffect(() => {
    if (!inRoom) return;
    const checkStatus = () => {
      const token = activeToken.current;
      if (!token) return;
      roomStatusAction(classId)
        .then((s) => {
          if (activeToken.current !== token || !s.status) return;
          let next: Phase | null = null;
          if (s.removed) next = { kind: "removed" };
          else if (s.status === "canceled") next = { kind: "ended", reason: null, canceled: true };
          else if (!OPEN.includes(s.status)) next = { kind: "ended", reason: s.endReason };
          if (!next) return;
          setCanReport(s.canReport);
          setReported(s.reported);
          setLive(s.status === "live");
          void meetingRef.current?.leave().catch(() => {});
          exitRoom(next);
        })
        .catch(() => {});
    };
    const tick = () => {
      refreshRoster();
      checkStatus();
    };
    const first = window.setTimeout(refreshRoster, 5_000);
    const every = window.setInterval(tick, 45_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(every);
    };
  }, [inRoom, refreshRoster, classId, exitRoom]);

  const reportPanel = (surface: "room" | "after" | "removed", liveNow: boolean, label?: string) => (
    <ClassReportPanel
      classId={classId}
      roster={roster}
      viewerId={view.viewerId}
      surface={surface}
      liveNow={liveNow}
      label={label}
    />
  );

  if (phase.kind === "prejoin") {
    return (
      <Prejoin
        title={view.title}
        teacherUsername={view.teacherUsername}
        role={view.role}
        displayName={view.displayName}
        classId={classId}
        joining={joining}
        waiting={waiting}
        refusal={refusal}
        onJoin={(accepted) => void join(accepted)}
      />
    );
  }

  if (phase.kind !== "in") {
    const heading =
      phase.kind === "removed"
        ? "You were removed from this class."
        : phase.kind === "ended"
          ? phase.reason === "teacher" && view.role === "teacher"
            ? "You ended the class."
            : endedMessage(phase.reason, phase.canceled)
          : phase.why === "kicked"
            ? "You were disconnected from the class."
            : phase.why === "disconnected"
              ? "Your connection to the class dropped."
              : "You left the class.";
    // The words and the report button have to agree: "report it here" only
    // when the button is there, and someone who already reported is told so.
    const sub =
      phase.kind === "removed"
        ? "You can't rejoin it or read its chat. If something happened that LearnFRC should know about, report it here."
        : phase.kind === "ended"
          ? reported
            ? "You've reported this class. LearnFRC is looking at it."
            : phase.reason === "reports"
              ? canReport
                ? "LearnFRC is looking at what happened. If you saw something, you can report it here too."
                : "LearnFRC is looking at what happened."
              : view.role === "teacher"
                ? "Thanks for teaching it. LearnFRC reviews every class, and your teaching page shows when it's approved."
                : "Thanks for being part of it."
          : phase.why === "kicked"
            ? "That happens when you join from another tab or device. Join again to come back here."
            : phase.why === "disconnected"
              ? "Check your internet, then join again. You can come back while the class is on."
              : "You can join again while the class is on.";
    return (
      <div className="wrap page">
        <div className="max-w-[720px]">
          <h1 className="h1">{heading}</h1>
          <p className="lead mt-6">{sub}</p>
          <p className="small mt-3 break-words">Class: {view.title}</p>
          <div className="mt-10 flex flex-wrap items-start gap-3">
            {phase.kind === "left" ? (
              <button type="button" className="btn btn--go" onClick={() => setPhase({ kind: "prejoin" })}>
                Join again
              </button>
            ) : null}
            <Link href={`/classes/${classId}`} className="btn btn--line">
              Back to the class page
            </Link>
          </div>
          {phase.kind === "removed" || canReport ? (
            <div className="mt-10 border-t border-line pt-8">
              {reportPanel(
                phase.kind === "removed" ? "removed" : "after",
                phase.kind !== "ended" && live,
                reported && phase.kind === "ended" ? "Report someone else" : undefined
              )}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  const { grant } = phase;
  const canControl = grant.role === "teacher" || grant.role === "staff";
  return (
    <div className="wrap pb-12 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line pb-4">
        <div className="min-w-0">
          <p className="truncate text-[17px] font-medium">{grant.title}</p>
          <div className="mt-1">
            <RecordingBadge />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canControl ? (
            <button
              type="button"
              className="btn btn--line btn--sm"
              aria-expanded={controlsOpen}
              onClick={() => setControlsOpen((o) => !o)}
            >
              {controlsOpen ? "Hide class controls" : "Class controls"}
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn--danger btn--sm"
            onClick={() => {
              const h = meetingRef.current;
              const token = activeToken.current;
              // Normally the call reports leaving and onLeft picks the screen.
              // If it doesn't (a join that failed and was already closed),
              // leave anyway.
              const fallback = () => {
                if (activeToken.current === token) exitRoom({ kind: "left", why: "left" });
              };
              if (!h) return fallback();
              void h
                .leave()
                .catch(() => {})
                .finally(() => window.setTimeout(fallback, 3_000));
            }}
          >
            Leave
          </button>
        </div>
      </div>

      <div className="mt-4">{reportPanel("room", true)}</div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          <Meeting
            key={grant.authToken}
            authToken={grant.authToken}
            classId={classId}
            role={grant.role}
            roster={roster}
            controlsOpen={controlsOpen}
            onMeeting={onMeeting}
            onLeft={onLeft}
          />
        </div>
        <ChatPanel classId={classId} viewerId={view.viewerId} hiddenSenderIds={view.hiddenSenderIds} />
      </div>
      <p className="hint mt-4">
        You&rsquo;re in as <b className="font-medium text-[var(--text)]">{grant.displayName}</b>. Everyone in the class sees your username.
      </p>
    </div>
  );
}
