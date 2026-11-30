"use client";

import * as React from "react";
import { useRealtimeKitSelector } from "@cloudflare/realtimekit-react";
import { endClassAction, removeFromClassAction } from "@/app/actions/class-room";
import { ReportControl } from "@/components/safety/report-control";
import { useArmed } from "@/components/use-armed";
import { CLASS_REPORT_REASONS } from "@/lib/report-reasons";
import type { ClassRole, ClassRosterEntry } from "@/lib/classes/types";

/**
 * "Class controls" (section 6.5), for the teacher and staff: everyone in the
 * room with Mute, Remove and Report, and "End class for everyone". There's no
 * Admit list: students who arrive before the teacher or staff wait on their
 * own room page and go in by themselves once one of them is in the room
 * (joinClass in src/lib/app/classes-room.ts).
 *
 * Mute is RealtimeKit's own (the teacher and staff presets may disable
 * someone's audio). Remove and End go through the server (removeFromClass
 * and endClass in src/lib/app/classes-room.ts), so they stick: a removed
 * student's participant is deleted, their chat stops, and they can't rejoin.
 * Remove and End arm first, like the reports desk: the first press says what
 * will happen, the second does it. They stay armed until a click elsewhere,
 * Escape or 10 seconds (useArmed, src/components/use-armed.ts).
 */

type Person = {
  id: string;
  name: string;
  customParticipantId?: string;
  audioEnabled?: boolean;
  disableAudio?: () => Promise<void>;
};

export function RoomControls({
  classId,
  role,
  roster,
}: {
  classId: string;
  role: ClassRole;
  roster: ClassRosterEntry[];
}) {
  const joinedMap = useRealtimeKitSelector((m) => m.participants.joined);
  const joined = (joinedMap?.toArray() ?? []) as unknown as Person[];
  const [armed, setArmed, armScope] = useArmed<string | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);

  const roleOf = (userId?: string) => roster.find((r) => r.userId === userId)?.role ?? "student";
  const usernameOf = (userId?: string) => roster.find((r) => r.userId === userId)?.username ?? null;

  async function remove(p: Person) {
    const key = `remove:${p.id}`;
    if (armed !== key) {
      setArmed(key);
      return;
    }
    if (!p.customParticipantId) return;
    setArmed(null);
    setBusy(key);
    const r = await removeFromClassAction(classId, p.customParticipantId);
    setBusy(null);
    setMessage(r.ok ? `${p.name} was removed from the class.` : r.error);
  }

  async function mute(p: Person) {
    try {
      await p.disableAudio?.();
      setMessage(`${p.name} is muted.`);
    } catch {
      setMessage(`Couldn't mute ${p.name}. Try again.`);
    }
  }

  async function endForEveryone() {
    if (armed !== "end") {
      setArmed("end");
      return;
    }
    setArmed(null);
    setBusy("end");
    const r = await endClassAction(classId, role === "teacher" ? "teacher" : "admin");
    setBusy(null);
    if (!r.ok) setMessage(r.error);
  }

  return (
    <section className="frame mb-4" aria-label="Class controls">
      <div className="frame__bar">
        <b>Class controls</b>
        <span>In the room</span>
      </div>

      <div className="px-5 py-3">
        {joined.length === 0 ? (
          <p className="hint py-2">Nobody else is in the room yet.</p>
        ) : (
          <ul className="grid">
            {joined.map((p) => {
              const r = roleOf(p.customParticipantId);
              const removable = r === "student";
              const username = usernameOf(p.customParticipantId);
              return (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2.5 last:border-b-0"
                >
                  <span className="min-w-0 break-words font-medium">{p.name}</span>
                  <span className="flex flex-wrap justify-end gap-2">
                    {username ? (
                      <ReportControl
                        key={username}
                        reasons={CLASS_REPORT_REASONS}
                        username={username}
                        userId={p.customParticipantId}
                        contentKind="class"
                        contentId={classId}
                        surface="class"
                        label="Report"
                        what={`@${username} in this class`}
                      />
                    ) : null}
                    <button
                      type="button"
                      className="btn btn--line btn--sm"
                      disabled={!p.audioEnabled}
                      onClick={() => void mute(p)}
                    >
                      {p.audioEnabled ? "Mute" : "Muted"}
                    </button>
                    {removable ? (
                      <button
                        type="button"
                        className="btn btn--danger btn--sm"
                        disabled={busy === `remove:${p.id}` || !p.customParticipantId}
                        aria-busy={busy === `remove:${p.id}`}
                        onClick={() => void remove(p)}
                        {...armScope}
                      >
                        {busy === `remove:${p.id}` ? "Removing" : armed === `remove:${p.id}` ? "Yes, remove" : "Remove"}
                      </button>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3">
        <button
          type="button"
          className="btn btn--danger btn--sm"
          disabled={busy === "end"}
          aria-busy={busy === "end"}
          onClick={() => void endForEveryone()}
          {...armScope}
        >
          {busy === "end" ? "Ending" : armed === "end" ? "Yes, end it for everyone" : "End class for everyone"}
        </button>
      </div>

      <p role="status" className="hint px-5 pb-3 empty:pb-0" {...armScope}>
        {armed?.startsWith("remove:")
          ? "One more press removes them for good: they leave the room, lose the chat and can't rejoin this class."
          : armed === "end"
            ? "One more press ends the class for everyone and closes the room."
            : (message ?? "")}
      </p>
    </section>
  );
}
