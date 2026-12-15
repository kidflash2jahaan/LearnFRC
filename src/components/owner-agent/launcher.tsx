"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useViewerOwnerAgent } from "@/lib/signed-in-viewer";
import type { OwnerAgentMe } from "@/lib/owner-agent-shared";
import { Led } from "@/components/ui/led";

/**
 * The owner's Hermes launcher, mounted once in the root layout.
 *
 * For everyone else it costs nothing past this file: it renders null until the
 * navbar's /api/me answer carries ownerAgent, which the server only puts in
 * the owner's own answer (src/lib/signed-in-viewer.ts), so the page code names
 * no account. Only then does it ask GET /api/owner-agent/me, the real check (a
 * bare 404 for anyone else). The drawer is a separate chunk that loads on the
 * first hover, focus or click. Its code is public like any chunk: the gate is
 * the owner's session plus his password, not secrecy.
 */

// the drawer chunk, on demand
const loadPanel = () => import("./panel").then((m) => m.OwnerAgentPanel);
const OwnerAgentPanel = dynamic(loadPanel, { ssr: false });

/** The bottom-right button that opens Hermes. */
export function OwnerAgentLauncher() {
  const candidate = useViewerOwnerAgent();
  const [me, setMe] = React.useState<OwnerAgentMe | null>(null);
  const [open, setOpen] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);
  const [working, setWorking] = React.useState(false);
  const buttonRef = React.useRef<HTMLButtonElement>(null);

  // the real owner check, once the username matches
  React.useEffect(() => {
    if (!candidate) return;
    let alive = true;
    fetch("/api/owner-agent/me", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<OwnerAgentMe>) : null))
      .then((d) => {
        if (alive && d?.owner === true) setMe(d);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [candidate]);

  if (!candidate || !me) return null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={working ? "Open Hermes, Hermes is working" : "Open Hermes"}
        title="Open Hermes"
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerEnter={() => void loadPanel()}
        onFocus={() => void loadPanel()}
        onClick={() => {
          setLoaded(true);
          setOpen(true);
        }}
        className="btn btn--ink btn--icon fixed right-4 bottom-4 z-[55] shadow-overlay print:hidden sm:right-5 sm:bottom-5"
      >
        <svg
          viewBox="0 0 18 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 4.5A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5v6a1.5 1.5 0 0 1-1.5 1.5H8l-3.5 3v-3h0A1.5 1.5 0 0 1 3 10.5Z" />
          <path d="M6.25 7.5h5.5" />
        </svg>
        {working && <Led on pulse size="sm" className="absolute -top-0.5 -right-0.5" />}
      </button>
      {loaded && (
        <OwnerAgentPanel
          open={open}
          onOpenChange={setOpen}
          initialMe={me}
          onWorkingChange={setWorking}
          returnFocusTo={buttonRef}
        />
      )}
    </>
  );
}
