"use client";

import * as React from "react";

/**
 * The invite link, written out and copyable.
 *
 * The smallest possible client boundary on an otherwise server-rendered invite
 * panel: everything except the clipboard call renders on the server.
 *
 * The URL sits in a sunk well, shown in full rather than hidden behind a
 * button, so somebody copying it by hand onto a whiteboard can read every
 * character. The Copy button beside it is the one control.
 *
 * Hydration-safe: `copied` starts false on both server and client, so the first
 * client render is identical to the SSR output. The label reports back through
 * a live region, and it holds a fixed minimum width so the row cannot reflow
 * when "Copy" becomes "Copied".
 */
export function CopyLink({
  url,
  label = "Invite link",
}: {
  url: string;
  label?: string;
}) {
  const [copied, setCopied] = React.useState(false);

  // A pending timeout has to be cleared, or a click just before unmount sets
  // state on a component that is already gone.
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the link is written out beside it, and selectable */
    }
  };

  return (
    <div className="flex min-w-0 items-center gap-2 rounded-m bg-sunk p-1.5 pl-4">
      <span
        className="min-w-0 flex-1 truncate text-[15px] tabular-nums text-[var(--text)] select-all"
        aria-label={label}
      >
        {url}
      </span>
      <button
        type="button"
        onClick={copy}
        className="btn btn--line btn--sm shrink-0"
        aria-label={copied ? `${label} copied` : `Copy ${label.toLowerCase()}`}
      >
        <span aria-live="polite" className="min-w-[6ch] text-center">
          {copied ? "Copied" : "Copy"}
        </span>
      </button>
    </div>
  );
}
