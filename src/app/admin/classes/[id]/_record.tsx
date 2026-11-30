"use client";

import * as React from "react";
import { Caret } from "@/components/ui/icons";

/**
 * The transcript and the chat, collapsible and searchable (classes-design.md
 * 7.6). Chat messages the filter stopped show in place, marked. Each line has
 * an id (`t-<seconds>`) so a flag's timestamp can jump to it.
 */

type Line = { atSeconds: number; clock: string; label: string; role: string | null; text: string };
type Chat = { id: number; atSeconds: number; clock: string; username: string; role: string; status: "shown" | "blocked"; kinds: string[]; body: string };

const ROLE_TAG: Record<string, string> = { teacher: " (teacher)", staff: " (staff)" };

/** A 56px summary row, the caret turning over when it's open. */
const SUMMARY =
  "disclosure min-h-14 px-[var(--card-pad)] text-[16px] focus-visible:outline-offset-[-3px]";

export function ClassRecord({ transcript, chat }: { transcript: Line[]; chat: Chat[] }) {
  const [q, setQ] = React.useState("");
  const uid = React.useId();
  const needle = q.trim().toLowerCase();
  const lines = needle ? transcript.filter((l) => `${l.label} ${l.text}`.toLowerCase().includes(needle)) : transcript;
  const msgs = needle ? chat.filter((m) => `@${m.username} ${m.body}`.toLowerCase().includes(needle)) : chat;
  const blocked = chat.filter((m) => m.status === "blocked").length;

  return (
    <div className="min-w-0">
      <div className="field max-w-md">
        <label className="field-label" htmlFor={`${uid}-q`}>
          Search the transcript and chat
        </label>
        <input id={`${uid}-q`} type="search" value={q} onChange={(e) => setQ(e.target.value)} className="input" />
      </div>

      <details open className="group card card--flush mt-6">
        <summary className={SUMMARY}>
          <span>
            Transcript <span className="font-normal text-muted">({needle ? `${lines.length} of ${transcript.length}` : transcript.length} lines)</span>
          </span>
          <Caret />
        </summary>
        {transcript.length === 0 ? (
          <p className="small border-t border-line px-[var(--card-pad)] py-4">No transcript is stored for this class.</p>
        ) : (
          <ol className="max-h-[36rem] overflow-y-auto border-t border-line px-[var(--card-pad)] py-3">
            {lines.map((l, i) => (
              <li key={`${l.atSeconds}-${i}`} id={`t-${Math.floor(l.atSeconds)}`} className="py-1.5 text-[15px] leading-snug target:rounded-s target:bg-go-soft">
                <span className="mr-2 text-[13px] tabular-nums text-muted">{l.clock}</span>
                <b className="font-medium">
                  {l.label}
                  {l.role ? (ROLE_TAG[l.role] ?? "") : ""}:
                </b>{" "}
                <span className="break-words">{l.text}</span>
              </li>
            ))}
          </ol>
        )}
      </details>

      <details open className="group card card--flush mt-4">
        <summary className={SUMMARY}>
          <span>
            Chat{" "}
            <span className="font-normal text-muted">
              ({chat.length} messages{blocked ? `, ${blocked} stopped by the filter` : ""})
            </span>
          </span>
          <Caret />
        </summary>
        {chat.length === 0 ? (
          <p className="small border-t border-line px-[var(--card-pad)] py-4">Nobody used the chat.</p>
        ) : (
          <ol className="max-h-[28rem] overflow-y-auto border-t border-line px-[var(--card-pad)] py-3">
            {msgs.map((m) => (
              <li key={m.id} className="py-1.5 text-[15px] leading-snug">
                <span className="mr-2 text-[13px] tabular-nums text-muted">{m.clock}</span>
                <b className="font-medium">
                  @{m.username}
                  {ROLE_TAG[m.role] ?? ""}:
                </b>{" "}
                <span className={m.status === "blocked" ? "break-words text-muted line-through" : "break-words"}>{m.body}</span>
                {m.status === "blocked" ? (
                  <span className="chip chip--stop ml-2">Stopped by the filter: {m.kinds.join(", ").replace(/_/g, " ") || "link"}</span>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </details>
    </div>
  );
}
