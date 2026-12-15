"use client";

import * as React from "react";
import { KICKOFF_START, kickoffPhase, type KickoffPhase } from "./_phase";

/**
 * The live countdown to the 2027 Kickoff broadcast, and the switch the rest
 * of the page uses so its words follow the same clock.
 *
 * The clock is read through useSyncExternalStore. The server snapshot is the
 * phase the server rendered with, so the server HTML and the first client
 * render match (no hydration mismatch), then the reader's own clock takes
 * over. That matters because the page is cached: HTML built at 11:55 a.m. ET
 * still says "before" at 12:05, and this flips it on the reader's screen.
 * The countdown boxes are drawn from the start, so nothing moves when the
 * numbers fill in.
 */

// tick once a second
function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 1000);
  return () => window.clearInterval(id);
}

// whole seconds, so the value is stable within a second
function getSnapshot(): number {
  return Math.floor(Date.now() / 1000);
}

// no clock on the server
function getServerSnapshot(): number | null {
  return null;
}

// time left, split into parts
function parts(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

// the phase by the reader's clock
function getPhase(): KickoffPhase {
  return kickoffPhase(Date.now());
}

// two digits, except days
function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

// "9:00 AM PST on Saturday" in the reader's own zone, or null if they're on ET
function localTime(): string | null {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone === "America/New_York" || zone === "America/Detroit" || zone === "America/Toronto") {
      return null;
    }
    const time = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(KICKOFF_START);
    const day = new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(KICKOFF_START);
    return `${time} on ${day}`;
  } catch {
    return null;
  }
}

/**
 * Words that change with the broadcast: `before` until 12:00 p.m. ET, `live`
 * while it runs (falls back to `after`), `after` once it ends. The server
 * picks with its own clock and the reader's clock corrects it after load.
 */
export function KickoffPhaseText({
  serverPhase,
  before,
  live,
  after,
}: {
  serverPhase: KickoffPhase;
  before: React.ReactNode;
  live?: React.ReactNode;
  after: React.ReactNode;
}) {
  const phase = React.useSyncExternalStore(subscribe, getPhase, () => serverPhase);
  if (phase === "before") return <>{before}</>;
  if (phase === "live" && live !== undefined) return <>{live}</>;
  return <>{after}</>;
}

export function KickoffCountdown({ serverPhase }: { serverPhase: KickoffPhase }) {
  const nowSec = React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const now = nowSec === null ? null : nowSec * 1000;

  const phase = now === null ? serverPhase : kickoffPhase(now);
  const left = now === null ? null : parts(KICKOFF_START - now);
  const local = now === null ? null : localTime();

  if (phase === "live") {
    return (
      <div className="rounded-l border border-line bg-surface p-[var(--card-pad)]">
        <p className="label flex items-center gap-2.5">
          <span aria-hidden="true" className="led is-on led--pulse" />
          On now
        </p>
        <p className="h2 mt-3">Kickoff is live</p>
        <p className="small mt-2">
          The broadcast runs until 1:30 p.m. ET on the FIRST Robotics Competition YouTube channel.
        </p>
      </div>
    );
  }

  if (phase === "after") {
    return (
      <div className="rounded-l border border-line bg-surface p-[var(--card-pad)]">
        <p className="label">Kickoff, January 9, 2027</p>
        <p className="h2 mt-3">BIOCORE has been revealed</p>
        <p className="small mt-2">
          The broadcast is over. The reveal is on the FIRST Robotics Competition YouTube channel.
        </p>
      </div>
    );
  }

  const cells: { value: string; unit: string }[] = [
    { value: left ? String(left.days) : "", unit: left?.days === 1 ? "day" : "days" },
    { value: left ? pad(left.hours) : "", unit: left?.hours === 1 ? "hour" : "hours" },
    { value: left ? pad(left.minutes) : "", unit: left?.minutes === 1 ? "minute" : "minutes" },
    { value: left ? pad(left.seconds) : "", unit: left?.seconds === 1 ? "second" : "seconds" },
  ];

  return (
    <div>
      {/* Screen readers get one quiet sentence, not a number every second. */}
      <p className="vh">
        {left
          ? `${left.days} days, ${left.hours} hours and ${left.minutes} minutes until Kickoff.`
          : "Kickoff is Saturday, January 9, 2027 at 12:00 p.m. Eastern."}
      </p>
      <ol
        aria-hidden="true"
        className="grid grid-cols-4 overflow-hidden rounded-l border border-line bg-surface"
      >
        {cells.map((c, i) => (
          <li
            key={c.unit + i}
            className={`flex flex-col items-start px-[clamp(12px,2.4vw,28px)] py-[clamp(16px,2.4vw,28px)] ${
              i > 0 ? "border-l border-line" : ""
            }`}
          >
            <span className="num min-h-[1em] text-[clamp(34px,7vw,88px)]">
              {c.value || " "}
            </span>
            <span className="label mt-2">{c.unit}</span>
          </li>
        ))}
      </ol>
      <p className="small mt-4">
        Saturday, January 9, 2027 at 12:00 p.m. ET.
        {local ? ` That's ${local} where you are.` : ""}
      </p>
    </div>
  );
}
