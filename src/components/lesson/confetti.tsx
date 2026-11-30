"use client";

import * as React from "react";

/**
 * The "enabled" pop when a lesson is done: a green disc springs in, an ink
 * check draws across it, and a few small green lights fly off and fade. It is
 * the same robot-enabled light the rest of the page uses for "done", just for
 * a moment bigger.
 *
 * It runs on the Web Animations API rather than a motion library: a handful of
 * transforms fired once from an event, so it needs no runtime and no
 * re-render per frame.
 *
 * Motion rules it holds to: one shot, never a loop, triggered only by
 * something the reader just did, and completely absent under reduced motion
 * (nothing here carries information the panel doesn't also say in words).
 */

/** Fixed positions, so the burst reads as placed rather than as noise. */
const TICKS = [
  { x: -84, y: -46 },
  { x: -38, y: -74 },
  { x: 30, y: -78 },
  { x: 86, y: -40 },
  { x: -66, y: 22 },
  { x: 62, y: 30 },
  { x: 8, y: 46 },
  { x: -14, y: -100 },
];

export function Confetti({
  trigger,
  count = 6,
}: {
  /** Any change to this number fires the mark once. */
  trigger: number;
  /** How many small lights fly off the disc. Clamped to the table. */
  count?: number;
}) {
  const root = React.useRef<HTMLDivElement>(null);
  const check = React.useRef<SVGPathElement>(null);

  React.useEffect(() => {
    if (trigger === 0) return;
    const host = root.current;
    if (!host) return;
    // Read the preference at fire time, not at mount: a reader can flip it in
    // the OS while the page is open, and this is the only chance to honour it.
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    host.hidden = false;
    const animations: Animation[] = [];

    // The disc springs in, then the check draws across it.
    const disc = host.querySelector<HTMLElement>("[data-disc]");
    if (disc) {
      animations.push(
        disc.animate(
          [
            { transform: "scale(0.4)", opacity: 0 },
            { transform: "scale(1.08)", opacity: 1, offset: 0.6 },
            { transform: "scale(1)", opacity: 1 },
          ],
          { duration: 320, easing: "cubic-bezier(.34,1.56,.64,1)", fill: "both" }
        )
      );
    }
    const path = check.current;
    if (path) {
      const len = path.getTotalLength();
      path.style.strokeDasharray = `${len}`;
      animations.push(
        path.animate(
          [{ strokeDashoffset: len }, { strokeDashoffset: 0 }],
          { duration: 260, delay: 120, easing: "cubic-bezier(.22,1,.36,1)", fill: "both" }
        )
      );
    }

    for (const el of Array.from(host.querySelectorAll<HTMLElement>("[data-tick]"))) {
      const x = Number(el.dataset.x);
      const y = Number(el.dataset.y);
      animations.push(
        el.animate(
          [
            { transform: "translate(0,0) scale(0.4)", opacity: 1 },
            { transform: `translate(${x}px,${y}px) scale(1)`, opacity: 1, offset: 0.45 },
            { transform: `translate(${x * 1.18}px,${y * 1.18}px) scale(0.6)`, opacity: 0 },
          ],
          { duration: 620, delay: 140, easing: "cubic-bezier(.22,1,.36,1)", fill: "both" }
        )
      );
    }

    const fade = host.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 240,
      delay: 660,
      fill: "both",
    });
    animations.push(fade);
    fade.finished
      .then(() => {
        host.hidden = true;
      })
      .catch(() => {
        /* cancelled by a re-fire or unmount, nothing to clean up */
      });

    return () => {
      for (const a of animations) a.cancel();
      host.hidden = true;
    };
  }, [trigger]);

  return (
    <div
      ref={root}
      hidden
      aria-hidden="true"
      // Centred on the panel that fired it, above its content.
      className="pointer-events-none absolute left-1/2 top-1/2 z-10 h-0 w-0"
    >
      <span
        data-disc=""
        className="absolute -left-7 -top-7 block size-14 rounded-full bg-go shadow-[0_0_0_8px_var(--go-soft)]"
      />
      <svg
        viewBox="0 0 56 56"
        fill="none"
        className="absolute -left-7 -top-7 size-14"
      >
        <path
          ref={check}
          d="M17 29l7.5 7.5L40 21"
          stroke="var(--ink)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {TICKS.slice(0, Math.max(0, Math.min(count, TICKS.length))).map((t, i) => (
        <span
          key={i}
          data-tick=""
          data-x={t.x}
          data-y={t.y}
          className="absolute -left-1 -top-1 block size-2 rounded-full bg-go"
        />
      ))}
    </div>
  );
}
