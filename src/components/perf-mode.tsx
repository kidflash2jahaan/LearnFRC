"use client";

import * as React from "react";

const KEY = "perf-mode";

/* ------------------------------------------------------------------ */
/*  State                                                              */
/*  The flag lives on <html data-perf> so the inline script in the root */
/*  layout can set it before first paint. localStorage is the record;   */
/*  the dataset is the thing components read.                           */
/* ------------------------------------------------------------------ */

function setPerfMode(on: boolean) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.perf = on ? "on" : "off";
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* storage unavailable (private mode, or blocked) */
  }
  window.dispatchEvent(new Event("perf-mode-change"));
}

function subscribePerf(cb: () => void) {
  window.addEventListener("perf-mode-change", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("perf-mode-change", cb);
    window.removeEventListener("storage", cb);
  };
}

const readPerf = () => document.documentElement.dataset.perf === "on";

function usePerfMode(): boolean {
  // useSyncExternalStore, not useState + useEffect: the server has no dataset
  // to read, so it renders the `false` snapshot, and React swaps to the real
  // one after hydration without us hand-rolling a `mounted` flag.
  return React.useSyncExternalStore(subscribePerf, readPerf, () => false);
}

const MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeMotion(cb: () => void) {
  const mq = window.matchMedia(MOTION_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

const readMotion = () => window.matchMedia(MOTION_QUERY).matches;

/**
 * Skip animation when Performance mode is on OR the OS asks for reduced motion.
 *
 * Reads the media query directly rather than pulling framer-motion in for it,
 * which is the whole animation runtime imported into a settings page to answer
 * one boolean.
 */
export function useStaticMotion(): boolean {
  const perf = usePerfMode();
  const reduce = React.useSyncExternalStore(
    subscribeMotion,
    readMotion,
    () => false
  );
  return perf || reduce;
}

/**
 * `scrollIntoView` that obeys the same preference.
 *
 * This helper exists because `behavior: "smooth"` passed from JS beats the
 * `scroll-behavior: auto !important` that the reduced-motion block in
 * globals.css sets, so a scroll started from a click handler is the one piece
 * of motion on the site the stylesheet cannot switch off. Read imperatively
 * rather than through the hook: the answer that matters is the one at the
 * moment of the click, not the one captured at the last render.
 */
export function scrollToElement(
  el: Element | null | undefined,
  options: Omit<ScrollIntoViewOptions, "behavior"> = {}
) {
  if (!el) return;
  const still =
    typeof window !== "undefined" && (readPerf() || readMotion());
  el.scrollIntoView({ ...options, behavior: still ? "auto" : "smooth" });
}

/* ------------------------------------------------------------------ */
/*  The control                                                        */
/* ------------------------------------------------------------------ */

/**
 * The performance-mode switch on the Settings page. The state is said twice
 * on purpose: the knob moves and turns green, and the word beside it reads
 * On or Off, so it never depends on seeing the colour.
 *
 * With it on, `html[data-perf="on"]` stills every transition and animation
 * (globals.css), the same as the device's reduced-motion setting.
 */
export function PerfModeCard() {
  const on = usePerfMode();

  return (
    <section className="card">
      <h2 className="h3">Motion and effects</h2>
      <p className="mt-2 max-w-[56ch] text-[var(--muted)]">
        Hover lifts and the few animations are small, but on an older laptop in the shop they
        still cost frames. Turn this on to keep everything still.
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--line)] pt-4">
        <span className="min-w-0">
          <span className="block font-medium">Performance mode</span>
          <span className="hint mt-0.5 block">
            Also turns itself on when your device asks for reduced motion.
          </span>
        </span>

        <span className="switch-row">
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label="Performance mode"
            onClick={() => setPerfMode(!on)}
            className="switch"
          />
          <span className="w-[3ch] font-medium" aria-hidden="true">
            {on ? "On" : "Off"}
          </span>
        </span>
      </div>
    </section>
  );
}
