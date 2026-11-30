"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Led } from "@/components/ui/led";

/**
 * Silently re-runs the admin server components on an interval so every figure
 * (online count, signups, completions, chart, tables) stays current without a
 * manual refresh. `router.refresh()` preserves client state, so open panels
 * and scroll position survive. Pauses while the tab is hidden, and catches up
 * the moment it comes back, because a background tab polling every 30 seconds
 * is just a bill.
 *
 * Shown as a live LED with the interval printed: a reading taken
 * automatically is a live state, which is the one thing the LED's pulse is
 * for. `role="status"` keeps the announcement.
 */
export function AutoRefresh({ seconds = 30 }: { seconds?: number }) {
  const router = useRouter();

  React.useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const id = setInterval(refreshIfVisible, seconds * 1000);
    // Also refresh immediately when the tab is re-focused after being away.
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [router, seconds]);

  return (
    <span role="status" className="small inline-flex items-center gap-2.5 whitespace-nowrap">
      <Led on pulse size="sm" />
      Updates every {seconds} seconds
    </span>
  );
}
