"use client";

import * as React from "react";
import Link from "next/link";
import { DayStrip } from "@/components/progress/day-strip";
import { Led } from "@/components/ui/led";
import { rhythmMicrocopy, type Rhythm } from "@/lib/streaks";
import type { TocHeading } from "@/components/markdown";
import { cn } from "@/lib/utils";
import { undash } from "@/components/guides/undash";

export type RailLesson = { id: string; title: string; href: string };

/**
 * The module rail: the quiet zone to the left of the reading column.
 *
 * It says three things a reader mid-lesson wants, top to bottom:
 *   1. where you are in THIS module: its lessons, the current one lit and
 *      `aria-current`, the done ones lit too (with a hidden "done");
 *   2. where you are in the DEPARTMENT: the meter with its figure printed;
 *   3. how the week has gone: the seven days.
 *
 * Under 1024 the page moves the rail after the article, where the module list
 * is still useful; the department and week blocks are desktop only there,
 * exactly as before, and the article carries its own progress strip instead.
 *
 * HYDRATION: `rhythm` arrives already computed from the SERVER's clock inside
 * the /api/me/progress payload. It is null on the server render and on the
 * first client render, so first paint matches. Nothing here reads a clock, a
 * locale or `window` during render. The week block sits LAST so that, when it
 * appears late, it pushes nothing down under the reader's cursor.
 */
export function ReadingRail({
  deptName,
  deptSlug,
  moduleTitle,
  moduleHref,
  lessons,
  currentId,
  completed,
  authed,
  guest = false,
  pct,
  doneInDept,
  totalInDept,
  lessonPath,
  rhythm = null,
  toc,
}: {
  deptName: string;
  deptSlug: string;
  moduleTitle: string;
  moduleHref: string;
  /** This module's lessons, in order. */
  lessons: RailLesson[];
  currentId: string;
  completed: Set<string>;
  authed: boolean;
  /** No account, but has finished lessons in this browser. They get the real
      meter, they earned it, plus a line saying where that progress lives. */
  guest?: boolean;
  pct: number;
  doneInDept: number;
  totalInDept: number;
  lessonPath: string;
  /** Server-computed week rhythm. Null means the week block is simply absent. */
  rhythm?: Rhythm | null;
  /** "On this page", when the page shows it in the rail (1024 to 1279). */
  toc?: React.ReactNode;
}) {
  // The rows hang 10px into the gutter, so their LEDs line up with the
  // labels above them and only the current row's fill reaches past the edge.
  const row =
    "-ml-2.5 grid min-h-11 grid-cols-[12px_minmax(0,1fr)] items-start gap-3 rounded-[12px] px-2.5 py-2.5 text-[15px] leading-[1.35]";

  return (
    <div>
      {/* ---- 1. this module ---- */}
      <p className="label">Module</p>
      <p className="mt-1">
        <Link
          href={moduleHref}
          className="font-display text-[19px] font-medium leading-[1.25] tracking-[-0.01em] hover:text-go-ink"
        >
          {moduleTitle}
        </Link>
      </p>

      <ol className="mt-3.5 grid list-none gap-0.5 p-0">
        {lessons.map((l) => {
          const done = completed.has(l.id);
          if (l.id === currentId) {
            return (
              <li key={l.id}>
                <span
                  aria-current="page"
                  className={cn(row, "bg-surface font-medium text-ink shadow-[inset_0_0_0_1px_var(--line)]")}
                >
                  <Led className="mt-[3px]" />
                  <span>
                    {l.title}
                    {done && <span className="sr-only"> (done)</span>}
                  </span>
                </span>
              </li>
            );
          }
          return (
            <li key={l.id}>
              <Link
                href={l.href}
                className={cn(
                  row,
                  "text-muted transition-colors duration-[var(--m-out)] ease-pit hover:bg-sunk hover:text-ink hover:duration-[var(--m-in)]"
                )}
              >
                <Led on={done} className="mt-[3px]" />
                <span>
                  {l.title}
                  {done && <span className="sr-only"> (done)</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>

      <p className="mt-3">
        <Link href={`/guides/${deptSlug}`} className="link text-[15px]">
          All {totalInDept} {deptName} lessons
        </Link>
      </p>

      {toc}

      {/* ---- 2. this department (desktop) ---- */}
      <div className="mt-8 border-t border-line pt-6 max-lg:hidden">
        <p className="label">Your progress</p>
        {authed || guest ? (
          <>
            {/* The bar never travels alone: the figure beside it is the
                thing that is actually readable. */}
            <div className="mt-3 flex items-center gap-3">
              <span className="meter block flex-1" aria-hidden="true">
                <span className="meter__bar" style={{ width: `${pct}%` }} />
              </span>
              <span className="num text-[15px]">{pct}%</span>
            </div>
            <p className="small mt-2">
              {doneInDept} of {totalInDept} done in {deptName}
            </p>
            {guest && (
              <p className="small mt-2">
                Saved in this browser.{" "}
                <Link
                  href={`/signup?next=${encodeURIComponent(lessonPath)}&ref=reading-rail`}
                  className="link"
                >
                  Give it a permanent home
                </Link>
                .
              </p>
            )}
          </>
        ) : (
          <p className="small mt-2">
            Finish a lesson and it gets counted here. No account needed.
          </p>
        )}
      </div>

      {/* ---- 3. the week (desktop) ----
          What this will NOT do: count down, print how long it has been, mark
          an empty day as missed, or claim anything expires. A day with
          nothing in it and a day that hasn't happened yet look the same,
          because they mean the same thing. */}
      {rhythm && (
        <div className="mt-6 border-t border-line pt-6 max-lg:hidden">
          <div className="flex items-baseline justify-between gap-2">
            <p className="label">
              {rhythm.windowKind === "first-week" ? "Your first week" : "This week"}
            </p>
            <p className="num text-[15px]">
              {rhythm.windowCount}
              <span className="text-muted"> of {rhythm.goal}</span>
            </p>
          </div>
          <DayStrip days={rhythm.days} className="mt-3" />
          <p className="small mt-2.5">{rhythmMicrocopy(rhythm)}</p>
        </div>
      )}
    </div>
  );
}

/**
 * "On this page": the article's headings plus the blocks after the prose
 * (takeaways, the quiz, the sources), with the one the reader is on marked
 * twice (ink weight and an ink bar over the line), and a 2px green readout
 * down the line as far as the page has been read. The readout is the CSS
 * scroll timeline (`.nb-progress-y`): it answers the scroll, it never
 * animates on its own, and a screen reader is spared it.
 */
const NO_EXTRAS: { id: string; text: string }[] = [];

export function OnThisPage({
  headings,
  extras = NO_EXTRAS,
  labelId,
}: {
  headings: TocHeading[];
  /** Anchors after the prose: takeaways, quiz, sources. */
  extras?: { id: string; text: string }[];
  /** Unique id for the label, since the page can render this twice. */
  labelId: string;
}) {
  const items = React.useMemo(
    () => [
      ...headings.map((h) => ({ id: h.id, text: h.text, level: h.level })),
      ...extras.map((e) => ({ id: e.id, text: e.text, level: 2 as const })),
    ],
    [headings, extras]
  );
  const [activeId, setActiveId] = React.useState<string | null>(items[0]?.id ?? null);

  React.useEffect(() => {
    if (items.length === 0) return;
    const els = items
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => !!el);
    if (els.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-96px 0px -70% 0px", threshold: 0 }
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  if (items.length === 0) return null;

  return (
    <nav aria-labelledby={labelId}>
      <p className="label" id={labelId}>
        On this page
      </p>
      <div className="relative mt-3 pl-4">
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-px bg-line" />
        <span
          aria-hidden="true"
          className="nb-progress-y absolute inset-y-0 left-0 w-0.5 -translate-x-[0.5px] bg-go"
        />
        <ul className="m-0 grid list-none p-0">
          {items.map((h) => {
            const active = h.id === activeId;
            return (
              <li key={h.id}>
                <a
                  href={`#${h.id}`}
                  aria-current={active ? "location" : undefined}
                  className={cn(
                    "relative flex min-h-11 items-center py-1 text-[14px] leading-[1.35] transition-[color,translate] duration-[var(--m-out)] ease-pit hover:translate-x-[3px] hover:text-ink",
                    h.level === 3 && "pl-3 text-[13.5px]",
                    active ? "font-medium text-ink" : "text-muted"
                  )}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute -left-4 top-2 bottom-2 w-0.5 -translate-x-[0.5px] rounded-full bg-ink"
                    />
                  )}
                  <span className="min-w-0 break-words">{undash(h.text)}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
