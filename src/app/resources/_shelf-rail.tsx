"use client";

import * as React from "react";

export type RailItem = { id: string; label: string; count: number };

/**
 * The shelf index beside the toolbox.
 *
 * From 1024px up it is a quiet sticky column, the shelf you are looking at
 * lit by its LED. Below that the same links wrap as a row of 44px chips
 * above the shelves, so every shelf is one tap away at every width.
 *
 * This is the one leaf on the page that needs the client: which shelf you are
 * looking at is a fact about the scroll position. The observer's rootMargin
 * ignores the top 100px (the sticky header) and the bottom 65% of the
 * viewport, so the "current" shelf is the one under the reader's eye rather
 * than whichever one happens to be entering from below.
 */
export function ShelfRail({ items }: { items: RailItem[] }) {
  const [active, setActive] = React.useState<string>(items[0]?.id ?? "");

  React.useEffect(() => {
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-100px 0px -65% 0px", threshold: 0 },
    );
    sections.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  return (
    <nav aria-label="Shelves" className="lg:sticky lg:top-[calc(var(--nav)+24px)]">
      <p className="label mb-2 max-lg:hidden">Shelves</p>
      <ul className="flex flex-wrap gap-2 lg:block">
        {items.map((item) => {
          const isActive = item.id === active;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={isActive ? "true" : undefined}
                className={[
                  "items-center text-[14px] font-medium no-underline transition-colors duration-[var(--m-out)] ease-pit",
                  // phones and tablets: a 44px chip
                  "max-lg:inline-flex max-lg:min-h-11 max-lg:gap-2 max-lg:rounded-full max-lg:border max-lg:border-line max-lg:bg-surface max-lg:px-4 max-lg:text-[var(--text)] max-lg:hover:border-line-strong",
                  // 1024 and up: a quiet row with its LED
                  "lg:grid lg:min-h-11 lg:grid-cols-[8px_minmax(0,1fr)_auto] lg:gap-x-3 lg:py-1.5",
                  isActive ? "lg:text-[var(--text)]" : "lg:text-muted lg:hover:text-[var(--text)]",
                ].join(" ")}
              >
                <span aria-hidden="true" className="led led--sm max-lg:hidden" />
                <span className="min-w-0 leading-snug">{item.label}</span>
                <span className="tabular-nums text-muted">{item.count}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
