"use client";

import * as React from "react";

export type TocItem = { id: string; title: string };

/**
 * "On this page" for the policy: its sections in a quiet column, the one you
 * are reading lit by its LED.
 *
 * The observer logic is unchanged. It tracks which section is nearest the top
 * of the reading band and marks it; the first item is the deterministic
 * initial state so server and client markup agree on mount and nothing
 * flashes. The mark is the LED plus ink text, never colour on its own.
 */
export function PrivacyToc({ items }: { items: TocItem[] }) {
  const [active, setActive] = React.useState(items[0]?.id ?? "");

  React.useEffect(() => {
    const sections = items
      .map((it) => document.getElementById(it.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (sections.length === 0) return;

    const visible = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            visible.set(entry.target.id, entry.boundingClientRect.top);
          } else {
            visible.delete(entry.target.id);
          }
        }
        if (visible.size > 0) {
          const top = [...visible.entries()].sort((a, b) => a[1] - b[1])[0];
          setActive(top[0]);
        }
      },
      { rootMargin: "-112px 0px -55% 0px", threshold: [0, 1] }
    );

    sections.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  return (
    <nav aria-label="On this page">
      <p className="label mb-2">On this page</p>
      <ol>
        {items.map((it) => {
          const isActive = it.id === active;
          return (
            <li key={it.id}>
              <a
                href={`#${it.id}`}
                aria-current={isActive ? "true" : undefined}
                className={[
                  "grid min-h-11 grid-cols-[8px_minmax(0,1fr)] items-center gap-x-3 py-1.5 text-[14px] leading-[1.35] no-underline",
                  "transition-colors duration-[var(--m-out)] ease-pit",
                  isActive ? "font-medium text-[var(--text)]" : "text-muted hover:text-[var(--text)]",
                ].join(" ")}
              >
                {/* Lit by aria-current on the link. Kept in the layout when
                    off, so the words never shift sideways. */}
                <span aria-hidden="true" className={`led led--sm ${isActive ? "" : "opacity-0"}`} />
                <span className="min-w-0">{it.title}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
