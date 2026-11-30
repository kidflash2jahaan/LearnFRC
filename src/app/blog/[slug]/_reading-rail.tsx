"use client";

import * as React from "react";

export interface TocItem {
  id: string;
  text: string;
}

/**
 * "On this page": the article's sections in a quiet column, the one you are
 * reading lit by its LED.
 *
 * Not a second reading-progress bar (the site already draws one across the
 * top of every page) and not a card (a boxed panel beside the article would
 * read as a second document). The one interactive thing is why this is a
 * client leaf: an IntersectionObserver saying which section you are in, and
 * a jump that lands the heading clear of the sticky header and moves focus
 * there, so a keyboard reader ends up where the click pointed.
 *
 * The ids are NOT assigned here. `Markdown` stamps every heading with the id
 * `extractHeadings` derived from the same markdown string, and the page builds
 * this list from that same function, so both sides agree by construction.
 */
export function ReadingRail({ items }: { items: TocItem[] }) {
  const [activeId, setActiveId] = React.useState<string>(items[0]?.id ?? "");

  React.useEffect(() => {
    if (items.length === 0) return;

    // Bottom margin at -66% so a heading counts as "current" only while it is
    // in the top third of the viewport, which is where a reader's eye is.
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-96px 0px -66% 0px", threshold: 0 }
    );
    for (const it of items) {
      const el = document.getElementById(it.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [items]);

  const onJump = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    // `scroll-behavior: smooth` is set on <html> and is already dropped under
    // a reduced-motion preference, so this inherits the right one either way.
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 88 });
    setActiveId(id);
    el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  };

  // One heading is not a contents list, it is a heading.
  if (items.length < 2) return null;

  return (
    <nav aria-label="On this page" className="hidden h-full xl:block">
      <div className="sticky top-[calc(var(--nav)+24px)] max-h-[calc(100dvh-var(--nav)-48px)] overflow-y-auto pb-4">
        <p className="label mb-2">On this page</p>

        <ol>
          {items.map((it) => {
            const active = it.id === activeId;
            return (
              <li key={it.id}>
                <a
                  href={`#${it.id}`}
                  onClick={(e) => onJump(e, it.id)}
                  aria-current={active ? "location" : undefined}
                  className={[
                    "grid min-h-11 grid-cols-[8px_minmax(0,1fr)] items-center gap-x-3 py-1.5 text-[14px] leading-[1.35] no-underline",
                    "transition-colors duration-[var(--m-out)] ease-pit",
                    active ? "font-medium text-[var(--text)]" : "text-muted hover:text-[var(--text)]",
                  ].join(" ")}
                >
                  {/* Lit by aria-current on the link. Kept in the layout when
                      off, so the words never shift sideways. */}
                  <span aria-hidden="true" className={`led led--sm ${active ? "" : "opacity-0"}`} />
                  <span className="min-w-0">{it.text}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
