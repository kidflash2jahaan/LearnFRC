"use client";

import * as React from "react";
import { Led } from "@/components/ui/led";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Full-page-load redirect. The login page renders this (instead of an RSC
 * redirect()) once a session exists: after the sign-in action sets auth
 * cookies, Next auto-refreshes the route and an RSC redirect would only
 * soft-navigate, leaving the navbar showing "Log in" until a manual refresh.
 * window.location guarantees the whole app reloads with the new session.
 *
 * It is on screen for a fraction of a second, so it says one thing. The LED
 * pulses because this really is a live state (the page is moving on), and
 * the bar is the system's loading block; both hold still under reduced motion.
 */
export function HardRedirect({ to }: { to: string }) {
  React.useEffect(() => {
    window.location.replace(to);
  }, [to]);

  return (
    <div className="wrap grid min-h-[60svh] place-items-center py-16">
      <div className="card w-full max-w-[22rem]" role="status">
        <p className="flex items-center gap-3 font-medium">
          <Led on pulse />
          Signing you in
        </p>
        <p className="small mt-2">Loading your progress. This page moves on by itself.</p>
        <Skeleton className="mt-5 h-2 w-full rounded-full" />
      </div>
    </div>
  );
}
