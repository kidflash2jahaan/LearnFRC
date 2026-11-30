"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * A one-time card saying what changed. Dismissed, it never comes back until
 * the version below is bumped.
 *
 * HYDRATION CONTRACT, unchanged from the version this replaced and still the
 * reason the component is shaped this way: localStorage never influences SSR.
 * It renders `null` on the server AND on the first client render (`mounted`
 * starts false), so the two trees match exactly. Only after mount does an
 * effect read the dismissed flag and reveal the card. There is no entrance
 * animation to reduce-motion around: nothing enters but a page's hero.
 *
 * The dismissal key is VERSIONED: bump `WHATS_NEW_VERSION` to resurface the
 * card for a future announcement without touching the storage key.
 */
const STORAGE_KEY = "lf_whatsnew";
const WHATS_NEW_VERSION = "2026-07-redesign";

export function WhatsNew({
  inviteHref,
  className,
}: {
  /** Where "Invite teammates" goes: "#invite-card" to scroll to the invite
   *  card below, or a route (e.g. "/settings") when there's no invite link yet. */
  inviteHref: string;
  className?: string;
}) {
  const [mounted, setMounted] = React.useState(false);
  const [dismissed, setDismissed] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    try {
      if (localStorage.getItem(STORAGE_KEY) === WHATS_NEW_VERSION) {
        setDismissed(true);
      }
    } catch {
      /* localStorage unavailable, show the card */
    }
  }, []);

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(STORAGE_KEY, WHATS_NEW_VERSION);
    } catch {
      /* ignore */
    }
  };

  const isAnchor = inviteHref.startsWith("#");
  const onInviteClick = (e: React.MouseEvent) => {
    if (!isAnchor) return;
    const el = document.getElementById(inviteHref.slice(1));
    if (!el) return; // fall back to the native anchor jump
    e.preventDefault();
    el.scrollIntoView({ block: "start" });
  };

  if (!mounted || dismissed) return null;

  return (
    <section
      aria-labelledby="whats-new-heading"
      className={cn("card flex flex-wrap items-center justify-between gap-x-8 gap-y-5", className)}
    >
      <div className="min-w-0 max-w-[60ch]">
        <h2 id="whats-new-heading" className="h4">
          You can send your team the link now
        </h2>
        <p className="small mt-1.5">
          The whole site was rebuilt, and invites came with it. Every teammate
          who signs up through your link is worth{" "}
          <b className="font-medium text-ink">25 XP</b> to you.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {isAnchor ? (
          <a href={inviteHref} onClick={onInviteClick} className="btn btn--ink btn--sm">
            Invite teammates
          </a>
        ) : (
          <Link href={inviteHref} className="btn btn--ink btn--sm">
            Invite teammates
          </Link>
        )}

        {/* A written "Dismiss", not a floating x: a word reads as one of the
            two things you can do with this card, and it has a real target. */}
        <button type="button" onClick={dismiss} className="btn btn--ghost btn--sm">
          Dismiss
        </button>
      </div>
    </section>
  );
}
