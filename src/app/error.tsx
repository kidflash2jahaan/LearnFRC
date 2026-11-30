"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SIGNED_IN_HOME } from "@/lib/signed-in-routes";
import { useViewerSignedIn } from "@/lib/signed-in-viewer";

/**
 * The route-level error boundary: a plain card that says what happened and
 * gives two ways forward.
 *
 * `unstable_retry` rather than `reset`, per this fork's error.js reference:
 * `reset` only clears the boundary's state and re-renders the same children,
 * while `unstable_retry` re-fetches them, which is what a reader pressing "Try
 * again" after a failed server render actually wants.
 *
 * The digest is printed. It is the one string that lets a report be matched to
 * a server log, and hiding it in the console helps nobody standing in a pit.
 */
export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  const pathname = usePathname();
  // Only a signed-in reader ever gets a /dashboard page, so that counts as
  // signed in even before the navbar's answer comes back.
  const onDashboard = pathname === SIGNED_IN_HOME || pathname.startsWith(`${SIGNED_IN_HOME}/`);
  const signedIn = useViewerSignedIn() || onDashboard;
  // The way out is home: the front page, or the dashboard for a signed-in
  // reader ("/" redirects there, src/lib/signed-in-routes.ts). When home is
  // the page that just threw, it's the guides, which don't depend on who is
  // reading.
  const out =
    onDashboard || (!signedIn && pathname === "/")
      ? { href: "/guides", label: "Go to the guides" }
      : signedIn
        ? { href: SIGNED_IN_HOME, label: "Go to your dashboard" }
        : { href: "/", label: "Go to the home page" };

  React.useEffect(() => {
    console.error(error);

    // Deploy skew: a tab opened before a deploy submits a Server Action id
    // that no longer exists. A hard reload picks up the new build and the
    // user's action works on retry, so recover automatically, once per URL,
    // and skip the error report (it's expected churn right after deploys).
    if (/not found on the server|failed to find server action/i.test(error?.message || "")) {
      const key = "lf_skew_reload_" + window.location.pathname;
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, "1");
        window.location.reload();
        return;
      }
    }

    // Error emails are disabled; the console log above is the record.
  }, [error]);

  return (
    <div className="wrap page flex min-h-[70svh] items-center">
      <div className="card w-full max-w-xl">
        <h1 className="h2">Something on this page broke</h1>

        <p className="mt-4 text-[17px] leading-[1.55] text-[var(--muted)]">
          The rest of the site is fine. Try the page again, and if it keeps failing, the code
          below is what identifies it in the server log.
        </p>

        {error.digest && (
          <p className="small mt-5 border-t border-[var(--line)] pt-4">
            Error code{" "}
            <code className="rounded-md bg-[var(--sunk)] px-1.5 py-0.5 text-[13px] text-[var(--ink)]">
              {error.digest}
            </code>
          </p>
        )}

        <div className="mt-7 flex flex-wrap gap-3">
          <button type="button" className="btn btn--go" onClick={() => unstable_retry()}>
            Try again
          </button>
          <Link href={out.href} className="btn btn--line">
            {out.label}
          </Link>
        </div>
      </div>
    </div>
  );
}
