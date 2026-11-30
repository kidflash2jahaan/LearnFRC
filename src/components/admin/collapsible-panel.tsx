"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Caret } from "@/components/ui/icons";

/**
 * A panel on a staff desk that opens to show its detail: a card whose header
 * row is the toggle. Closed on arrival unless `defaultOpen`, so a desk reads
 * as figures first and detail second.
 *
 * Three things here are load-bearing and should not be "simplified":
 *
 *  1. LAZY MOUNT, THEN KEEP MOUNTED. Children are not rendered until the panel
 *     has been opened once (`hasOpened`), because one child is a chart that
 *     measures its container with a ResizeObserver and would latch onto a
 *     zero-height box if mounted while collapsed. After the first open the
 *     children stay mounted, so re-opening is instant and the chart never
 *     re-measures from scratch.
 *  2. The collapse is the CSS grid 0fr to 1fr trick over an overflow-hidden
 *     inner div: deterministic, no measurement, no hydration branch, and the
 *     content stays in the DOM (so the chart keeps its size and `inert` can
 *     handle tab order instead of unmounting).
 *  3. `inert={!open}` keeps collapsed content out of the tab order and the
 *     accessibility tree without removing it from the document.
 *
 * The state is a WORD as well as a turned caret, so a screenshot of a closed
 * panel next to an open one still says which is which.
 */
export function CollapsiblePanel({
  title,
  badge,
  defaultOpen = false,
  className,
  children,
}: {
  title: string;
  /** A short chip: a count, a window, the worst drop. Kept short: it must not wrap. */
  badge?: string;
  defaultOpen?: boolean;
  className?: string;
  children: React.ReactNode;
}): React.JSX.Element {
  const [open, setOpen] = React.useState(defaultOpen);
  // Mount-once latch. Seeded from the same prop the server rendered with, so
  // the SSR and first-client trees are identical.
  const [hasOpened, setHasOpened] = React.useState(defaultOpen);

  // useId is SSR-stable; strip React's delimiters so the value is a clean,
  // query-selector-safe id for aria-controls.
  const panelId = `admin-drawer-${React.useId().replace(/[^a-zA-Z0-9-]/g, "")}`;

  const toggle = React.useCallback(() => {
    setOpen((prev) => !prev);
    setHasOpened(true); // idempotent; closing implies it was already true
  }, []);

  return (
    <section className={cn("card card--flush min-w-0", className)} data-state={open ? "open" : "closed"}>
      {/* A real heading, so a screen reader can jump panel to panel. The card
          clips its corners, so the focus ring sits just inside the edge. */}
      <h2 className="m-0 font-sans text-[16px] leading-[1.4] tracking-normal">
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-4 px-[var(--card-pad)] py-3 text-left focus-visible:outline-offset-[-3px] transition-colors duration-[var(--m-out)] ease-pit hover:bg-[color-mix(in_srgb,var(--sunk)_45%,transparent)]"
        >
          {/* Title and badge share a wrapping row: at 390px a long title takes
              the line and the badge drops under it. `min-w-0` because a flex
              item's automatic minimum is its longest word. */}
          <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="h4 min-w-0 break-words">{title}</span>
            {badge ? <span className="chip">{badge}</span> : null}
          </span>

          {/* Hidden from the accessibility tree: `aria-expanded` already
              announces the state, and a visible word that is the ACTION
              ("Open") would otherwise be read out as "collapsed, open". */}
          <span aria-hidden="true" className="label flex shrink-0 items-center gap-2">
            {open ? "Close" : "Open"}
            <Caret
              className={cn(
                "text-[var(--text)] transition-transform duration-[var(--m-out)] ease-pit motion-reduce:transition-none",
                open && "rotate-180",
              )}
            />
          </span>
        </button>
      </h2>

      <div
        id={panelId}
        role="region"
        aria-label={title}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-300 ease-arrive motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-w-0 overflow-hidden">
          {/* Padding lives INSIDE the collapsing box, so a closed panel is a
              clean single header row with no leftover gap under it. */}
          <div className="border-t border-line px-[var(--card-pad)] pt-5 pb-[var(--card-pad)]">
            {hasOpened ? children : null}
          </div>
        </div>
      </div>
    </section>
  );
}
