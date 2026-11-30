"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { signedInHref } from "@/lib/signed-in-routes";
import { useViewerSignedIn } from "@/lib/signed-in-viewer";

/**
 * The LearnFRC wordmark: "learn" in Funnel Display 700, then "FRC" in ink
 * inside the rounded green box, the robot-enabled light switched on. The box
 * springs a little on hover. Size it with a font-size on `className` (the
 * header uses 23px, the footer the same) or on `textClassName`.
 *
 * Home is the dashboard for a signed-in reader (src/lib/signed-in-routes.ts).
 * The middleware would redirect "/" there anyway; pointing straight at it once
 * the navbar knows saves the hop.
 *
 * Never prefetched. The logo is in view on every page, so Next would fetch
 * its target on every page view, and for a signed-in reader that's a dynamic
 * /dashboard render instead of a cached page. A click still works.
 */
export function Logo({
  className,
  textClassName,
}: {
  className?: string;
  /** Applied to the wordmark itself, so a caller can resize it without
   *  disturbing the link box that holds the focus ring. */
  textClassName?: string;
}) {
  const signedIn = useViewerSignedIn();
  return (
    <Link
      href={signedIn ? signedInHref("/") : "/"}
      prefetch={false}
      aria-label="LearnFRC, home"
      className={cn("wordmark text-[23px]", className)}
    >
      <span className={cn("inline-flex items-center gap-[5px]", textClassName)}>
        <span className="wordmark__learn">learn</span>
        <span className="wordmark__frc">FRC</span>
      </span>
    </Link>
  );
}
