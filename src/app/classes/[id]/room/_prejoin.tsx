"use client";

import * as React from "react";
import Link from "next/link";
import { CLASS_NOTICE, CLASS_NOTICE_CHECKBOX } from "@/lib/classes/notice";
import { LocalTime } from "@/components/classes/local-time";
import { SWEEP_RULES } from "@/lib/classes/sweep-rules";
import type { ClassRole } from "@/lib/classes/types";
import { usernameStepHref } from "@/lib/usernames";
import { Arrow, CheckCircle } from "@/components/ui/icons";

/**
 * The pre-join screen (section 6.5): the class, the recording notice with its
 * required box, the rules in plain words, and the name everyone will see.
 * Everyone sees it on every join, late joiners and rejoiners included, and
 * ticking the box is what makes joinClass write the notice record.
 *
 * A student who presses Join before the teacher or staff is in the room
 * waits here (`waiting`), and the room lets them in as soon as one arrives.
 */

/** What a waiting student reads while the room waits for the teacher. */
const WAITING_NOTE = "Waiting for your teacher. You'll go in as soon as they arrive.";

/** Minutes after the start before a class with no teacher ends (the sweep's rule). */
const NO_TEACHER_MINUTES = SWEEP_RULES.teacherGoneMs / 60_000;

/** Refusals that pressing Join again can't fix; the button is off for them. */
const BLOCKING = new Set([
  "hidden",
  "not_found",
  "canceled",
  "closed",
  "over",
  "not_enrolled",
  "removed",
  "suspended",
  "blocked",
  "eligibility",
  "needs_handle",
  "bio",
  "username",
  "cap",
  "early",
  "paused",
  "not_configured",
  "not_ready",
]);

const RULES: Record<ClassRole, string[]> = {
  student: [
    "Your mic starts muted. Unmute when you want to ask something.",
    "Student cameras stay off, and nobody can ask you to turn one on.",
    "There's no private messaging. The class chat is for everyone, and it won't send links outside LearnFRC and the docs, @handles, emails, phone numbers or other apps' usernames.",
    "Don't share your age, school, where you live or how to reach you.",
    "If anything feels wrong, press Report someone or Leave. You can leave at any time.",
  ],
  teacher: [
    "Your camera and mic start off. Turn them on when you're ready; your camera is optional.",
    "Say the recording notice out loud when the class starts.",
    "Students can't come into the call until you're in it. Anyone who's waiting goes in as soon as you join. Class controls let you mute or remove someone, and you can report anyone who breaks the rules.",
    `If you're not in the room for ${NO_TEACHER_MINUTES} minutes once the class has started, it ends for everyone.`,
    "Your messages go through the same chat filter as everyone's, so share links from LearnFRC or the docs.",
    "Keep to the topic. Never ask anyone's age, school or location, and never ask anyone to turn a camera on.",
  ],
  staff: [
    "You show to everyone as LearnFRC staff.",
    "Your camera and mic start off.",
    "Students who are waiting for the teacher go in as soon as you join, the same as when the teacher does.",
    "Class controls let you mute or remove someone, or end the class for everyone.",
  ],
};

export type PrejoinProps = {
  title: string;
  teacherUsername: string | null;
  role: ClassRole | null;
  displayName: string | null;
  classId: string;
  joining: boolean;
  /** Pressed Join before the teacher or staff was in the room, and waiting to go in. */
  waiting: boolean;
  /** Why Join was (or would be) refused, if it was. */
  refusal: { reason: string; message: string; opensAt?: string } | null;
  onJoin: (acceptedNotice: boolean) => void;
};

export function Prejoin({
  title,
  teacherUsername,
  role,
  displayName,
  classId,
  joining,
  waiting,
  refusal,
  onJoin,
}: PrejoinProps) {
  const [accepted, setAccepted] = React.useState(false);
  const [opened, setOpened] = React.useState(false);
  const uid = React.useId();
  const boxId = `${uid}-notice`;
  const errorId = `${uid}-error`;

  // An "early" refusal lifts by itself when the room opens.
  React.useEffect(() => {
    if (refusal?.reason !== "early" || !refusal.opensAt) return;
    const ms = Date.parse(refusal.opensAt) - Date.now();
    const t = window.setTimeout(() => setOpened(true), Math.min(Math.max(0, ms), 2 ** 31 - 1));
    return () => window.clearTimeout(t);
  }, [refusal]);

  const blocked = !!refusal && BLOCKING.has(refusal.reason) && !(refusal.reason === "early" && opened);
  const canPress = !blocked && !joining && !waiting && accepted;

  return (
    <div className="wrap page">
      <div className="max-w-[720px]">
        <h1 className="h1 break-words">{title}</h1>
        <p className="lead mt-5">
          {teacherUsername ? <>Taught by @{teacherUsername}</> : "Taught by an FRC student"}
        </p>

        <section className="frame mt-10" aria-labelledby={`${uid}-h`}>
          <div className="frame__bar">
            <h2 id={`${uid}-h`} className="text-[13px] font-medium text-[var(--text)]">
              Recording notice
            </h2>
            <span>Before you join</span>
          </div>
          <div className="frame__body">
            <div className="flex flex-col gap-3 text-[15px] leading-[1.6]">
              {CLASS_NOTICE.map((p) => (
                <p key={p.slice(0, 24)}>{p}</p>
              ))}
            </div>
          </div>
          <div className="border-t border-line px-[28px] py-3 max-sm:px-[18px]">
            <label htmlFor={boxId} className="choice items-start py-2 font-medium">
              <input
                id={boxId}
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                disabled={joining || waiting}
                className="check mt-px"
              />
              <span>{CLASS_NOTICE_CHECKBOX}</span>
            </label>
          </div>
        </section>

        {role ? (
          <section className="mt-12">
            <h2 className="h3">The rules, in plain words</h2>
            <ul className="mt-5 grid gap-3 text-[15px] leading-[1.55]">
              {RULES[role].map((r) => (
                <li key={r} className="flex items-start gap-3">
                  <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-go-ink" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {displayName ? (
          <p className="mt-10 border-t border-line pt-6 text-[16px]">
            You&rsquo;ll show as <b className="font-semibold">{displayName}</b> to everyone in this class.
          </p>
        ) : null}

        <div aria-live="polite">
          {refusal && !(refusal.reason === "early" && opened) ? (
            <div id={errorId} className="well mt-6">
              <p className="text-[15px] leading-[1.5]">
                {refusal.reason === "waiting_for_teacher" && waiting ? WAITING_NOTE : refusal.message}
              </p>
              {refusal.reason === "waiting_for_teacher" && !waiting ? (
                <p className="hint mt-1">Press Join class and you&rsquo;ll go in as soon as they arrive.</p>
              ) : null}
              {refusal.reason === "waiting_for_teacher" && waiting ? (
                <p className="hint mt-1">
                  If they aren&rsquo;t here {NO_TEACHER_MINUTES} minutes after the start time, the class ends and this
                  page tells you.
                </p>
              ) : null}
              {refusal.reason === "early" && refusal.opensAt ? (
                <p className="hint mt-1">
                  The room opens for you at <LocalTime iso={refusal.opensAt} style="time" />. This page will let you in
                  then.
                </p>
              ) : null}
              {refusal.reason === "eligibility" ? (
                <Link href="/classes/ready" className="link mt-2 inline-block">
                  Finish getting ready for classes
                </Link>
              ) : null}
              {refusal.reason === "needs_handle" ? (
                <Link href={usernameStepHref(`/classes/${classId}/room`)} className="link mt-2 inline-block">
                  Choose your username
                </Link>
              ) : null}
              {refusal.reason === "bio" ? (
                <Link href="/settings" className="link mt-2 inline-block">
                  Edit your bio in Settings
                </Link>
              ) : null}
              {refusal.reason === "username" ? (
                <Link href="/settings" className="link mt-2 inline-block">
                  Change your username in Settings
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn btn--go"
            disabled={!canPress}
            aria-busy={joining || waiting}
            aria-describedby={refusal ? errorId : undefined}
            onClick={() => onJoin(accepted)}
          >
            {joining ? "Joining" : waiting ? "Waiting for your teacher" : "Join class"}
            {!joining && !waiting ? <Arrow /> : null}
          </button>
          <Link href={`/classes/${classId}`} className="btn btn--line">
            Back to the class page
          </Link>
        </div>
        {!accepted && !blocked ? (
          <p className="hint mt-3">Tick the box above to join.</p>
        ) : null}
      </div>
    </div>
  );
}
