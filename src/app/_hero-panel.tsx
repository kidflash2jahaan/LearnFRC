"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Led } from "@/components/ui/led";
import { Still } from "@/components/ui/still";
import { Arrow } from "@/components/ui/icons";
import type { StillName } from "@/components/ui/stills";
import { useStaticMotion } from "@/components/perf-mode";
import s from "./_home.module.css";

/** One answer to "Where do I start?" and the path card it slides in. */
export type HeroPath = {
  slug: string;
  title: string;
  /** The answer button's words. */
  answer: string;
  /** The card's main button. */
  cta: string;
  /** The one line a phone shows instead of the steps. */
  first: string;
  still: StillName;
  focus: string;
  steps: { label: string; dept: string }[];
};

// the card's spring, a touch softer than --spring
const SPRING = "cubic-bezier(.3,1.25,.5,1)";
const ENTER = "cubic-bezier(.22,1,.36,1)";

// chevron inside an answer
function Chevron() {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 4.5 11.5 9 7 13.5" />
    </svg>
  );
}

/**
 * The hero's two halves: the words and the "Where do I start?" chooser on
 * columns 1-7, the chosen path's card on 8-12. Picking an answer lights its
 * LED, slides the old card out to the left and springs the new one in, its
 * steps arriving one by one with step one's LED switching on. Under reduced
 * motion or Performance mode the card just swaps.
 *
 * The three cards share one grid cell, so the cell is always as tall as the
 * tallest card and the page never jumps when you pick. Cards that aren't
 * showing are visibility:hidden, out of the tab order and the a11y tree.
 *
 * `intro` is the h1 and the lead (server-rendered, with the hero entrance),
 * `more` sits under the chooser at 1024+, `note` sits under it everywhere.
 */
export function HeroPanel({
  intro,
  more,
  note,
  paths,
}: {
  intro: React.ReactNode;
  more?: React.ReactNode;
  note?: React.ReactNode;
  paths: HeroPath[];
}) {
  const [view, setView] = React.useState<{ current: number; leaving: number | null }>({
    current: 0,
    leaving: null,
  });
  const still = useStaticMotion();
  const cards = React.useRef<(HTMLElement | null)[]>([]);
  const buttons = React.useRef<(HTMLButtonElement | null)[]>([]);
  const picked = React.useRef(false);

  // pick an answer: swap the card, keep the old one up while it leaves
  const pick = (i: number) => {
    if (i === view.current) return;
    picked.current = true;
    // a pick mid-slide restarts cleanly
    cards.current.forEach((c) => c?.getAnimations({ subtree: true }).forEach((a) => a.cancel()));
    setView({ current: i, leaving: still ? null : view.current });
  };

  // the moment: old card out, new card in
  React.useLayoutEffect(() => {
    if (!picked.current || still) return;
    const { current, leaving } = view;
    const next = cards.current[current];
    const prev = leaving === null ? null : cards.current[leaving];
    if (!next) return;

    buttons.current[current]
      ?.querySelector(".led")
      ?.animate([{ transform: "scale(.5)" }, { transform: "scale(1.35)", offset: 0.55 }, { transform: "scale(1.1)" }], {
        duration: 460,
        easing: "ease-out",
      });

    if (prev) {
      const out = prev.animate(
        [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: "translateX(-36px) scale(.985)" },
        ],
        { duration: 200, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" },
      );
      out.finished
        .then(() => setView((v) => (v.leaving === leaving ? { ...v, leaving: null } : v)))
        .catch(() => {});
    }

    next.animate(
      [
        { opacity: 0, transform: "translateX(64px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 640, delay: 80, easing: SPRING, fill: "backwards" },
    );
    next
      .querySelector("img")
      ?.animate([{ transform: "scale(1.08)" }, { transform: "none" }], { duration: 1000, delay: 80, easing: ENTER });
    next.querySelectorAll<HTMLElement>("[data-step]").forEach((li, k) => {
      li.animate(
        [
          { opacity: 0, transform: "translateX(22px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 480, delay: 220 + k * 55, easing: SPRING, fill: "backwards" },
      );
    });
    next
      .querySelector("[data-step] .led")
      ?.animate([{ transform: "scale(0)" }, { transform: "scale(1.4)", offset: 0.6 }, { transform: "none" }], {
        duration: 560,
        delay: 300,
        easing: "ease-out",
        fill: "backwards",
      });
    // only a pick runs this; the leaving card clearing itself does not
    picked.current = false;
  }, [view, still]);

  return (
    <>
      <div className="col-span-7 pt-1 max-lg:col-span-12">
        {intro}
        <div className={s.chooser} role="group" aria-labelledby="chooser-q" data-enter-item="2">
          <p className={s.chooserQ} id="chooser-q">
            Where do I start?
          </p>
          <div className={s.answers}>
            {paths.map((p, i) => (
              <button
                key={p.slug}
                ref={(el) => {
                  buttons.current[i] = el;
                }}
                type="button"
                className={s.ans}
                aria-pressed={i === view.current}
                aria-controls="path-panels"
                onClick={() => pick(i)}
              >
                <Led />
                <span>{p.answer}</span>
                <Chevron />
              </button>
            ))}
          </div>
        </div>
        {more ? (
          <div className={s.more} data-enter-item="3">
            {more}
          </div>
        ) : null}
        {note ? (
          <div className="mt-3" data-enter-item="4">
            {note}
          </div>
        ) : null}
      </div>

      <div
        id="path-panels"
        className={cn(
          "col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1 max-lg:mt-6 max-sm:mt-4",
          s.stack,
        )}
        aria-live="polite"
        data-enter-media
      >
        {paths.map((p, i) => {
          const showing = i === view.current;
          const leaving = i === view.leaving;
          return (
            <article
              key={p.slug}
              ref={(el) => {
                cards.current[i] = el;
              }}
              className={s.card}
              data-active={showing || leaving ? "true" : "false"}
              aria-label={`${p.title} path`}
              aria-hidden={leaving ? true : undefined}
              inert={leaving || undefined}
            >
              <div className={s.photo} data-enter-photo>
                <Still
                  name={p.still}
                  ratio="16 / 7.2"
                  focus={p.focus}
                  sizes="(min-width: 1280px) 520px, (min-width: 1024px) 40vw, (min-width: 640px) 100vw, 1px"
                  preload={i === 0}
                />
              </div>
              <div className={s.body}>
                <p className={cn("label", s.stepCount)}>{p.steps.length} steps</p>
                <p className={s.cardTitle}>{p.title}</p>
                <p className={cn("small", s.first)}>{p.first}</p>
                <ol className={cn("lane", s.steps)}>
                  {p.steps.map((st, k) => (
                    <li key={`${st.label}-${k}`} data-step className={k === 0 ? "is-on" : undefined}>
                      <Led />
                      <span>
                        <b>{st.label}</b>
                        <small>{st.dept}</small>
                      </span>
                    </li>
                  ))}
                </ol>
                <Link className={cn("btn btn--go btn--full", s.cardBtn)} href={`/paths/${p.slug}`}>
                  {p.cta}
                  <Arrow />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
