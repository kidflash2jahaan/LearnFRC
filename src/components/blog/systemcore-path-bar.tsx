"use client";

import * as React from "react";
import Link from "next/link";
import { Arrow, CloseIcon } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";

/**
 * The phone bar on the two Systemcore articles: "Start the Systemcore path",
 * one tap from anywhere in the article. 40% of readers are on phones, where
 * the "Start here" card scrolls away after one screen.
 *
 * Same contract as the lesson page's bar (lesson-sticky-cta.tsx):
 * - Phones only (hidden from 768px up, where the card and the end block are
 *   easy to reach).
 * - Always in the tree, starting hidden the same way on the server and the
 *   first client render, so there's no hydration mismatch and no layout
 *   shift. While hidden it's `inert` and `aria-hidden`.
 * - Shows only while the article itself is being read: after the first
 *   screen, and gone once the article's last line is on screen, so it never
 *   sits over the end block, the lessons band or the footer.
 * - Steps aside while the "Start here" card or the end block is on screen,
 *   since those are the same button.
 * - Never covers other fixed UI: it hides while the reminder-email card is
 *   up, and leaves room for the owner's chat button.
 * - Dismissible, and stays dismissed for the rest of the visit. Closing it
 *   from the keyboard moves focus to the section being read, not the top.
 * - Clears the home indicator with the bottom safe area.
 */

/** About one phone screen: appear once the reader is actually reading. */
const SHOW_AFTER_PX = 600;
/** Session flag: closed once, stays closed on both articles. */
const DISMISS_KEY = "lf-systemcore-bar-dismissed";

// read the dismissed flag, if storage allows it
function readDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

// the heading of the section being read, or the article body itself
function readingPlace(): HTMLElement | null {
  const body = document.querySelector<HTMLElement>("[data-article-body]");
  if (!body) return null;
  const above = Array.from(body.querySelectorAll<HTMLElement>("h2, h3")).filter(
    (h) => h.getBoundingClientRect().top < window.innerHeight / 2,
  );
  return above[above.length - 1] ?? body;
}

// focus a spot in the article without scrolling to it
function focusQuietly(el: HTMLElement) {
  if (!el.hasAttribute("tabindex")) {
    el.setAttribute("tabindex", "-1");
    el.addEventListener("blur", () => el.removeAttribute("tabindex"), { once: true });
  }
  el.focus({ preventScroll: true });
}

export function SystemcorePathBar({ href, lessonCount }: { href: string; lessonCount: number }) {
  const [reading, setReading] = React.useState(false);
  const [ctaOnScreen, setCtaOnScreen] = React.useState(false);
  const [otherCard, setOtherCard] = React.useState(false);
  const [launcher, setLauncher] = React.useState(false);
  const [dismissed, setDismissed] = React.useState(readDismissed);

  // scroll position, article end and other fixed UI, once per frame
  React.useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const body = document.querySelector("[data-article-body]");
      const bottom = body ? body.getBoundingClientRect().bottom : Infinity;
      setReading(window.scrollY > SHOW_AFTER_PX && bottom > window.innerHeight);
      setOtherCard(!!document.getElementById("email-choice-title"));
      setLauncher(!!document.querySelector('button[title="Open Hermes"]'));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // the in-page path buttons, watched so the bar steps aside for them
  React.useEffect(() => {
    const targets = Array.from(document.querySelectorAll("[data-systemcore-cta]"));
    if (targets.length === 0) return;
    const showing = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) showing.add(e.target);
        else showing.delete(e.target);
      }
      setCtaOnScreen(showing.size > 0);
    });
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, []);

  const visible = reading && !ctaOnScreen && !otherCard && !dismissed;

  // close it for the rest of the visit
  const dismiss = (e: React.MouseEvent<HTMLButtonElement>) => {
    // The bar goes inert next, so a keyboard user's focus would drop to the
    // top of the page. Hand it to the section they're reading instead.
    if (document.activeElement === e.currentTarget) {
      const place = readingPlace();
      if (place) focusQuietly(place);
    }
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* private mode: closed for this page only */
    }
  };

  return (
    <div
      inert={!visible}
      aria-hidden={!visible}
      className={`fixed inset-x-0 bottom-0 z-40 transition-[opacity,translate] duration-200 ease-pit motion-reduce:transition-none print:hidden md:hidden ${
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"
      }`}
    >
      <div
        className={`wrap pb-[max(12px,env(safe-area-inset-bottom))] ${launcher ? "pr-[60px]" : ""}`}
      >
        <div
          role="region"
          aria-label="Systemcore path"
          className="flex items-center gap-2 rounded-l border border-line bg-surface py-1.5 pl-4 pr-1.5 shadow-overlay"
        >
          <Link
            href={href}
            className="group flex min-h-[48px] min-w-0 flex-1 items-center gap-3 text-[var(--text)] no-underline"
          >
            <Led on className="shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium leading-tight">
                Start the Systemcore path
              </span>
              <span className="small block truncate text-[13px]">
                {lessonCount} free lessons, no account needed
              </span>
            </span>
            <Arrow className="shrink-0 text-muted group-hover:text-[var(--text)]" />
          </Link>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Hide this bar"
            className="btn btn--ghost btn--icon shrink-0"
          >
            <CloseIcon className="size-[18px]" />
          </button>
        </div>
      </div>
    </div>
  );
}
