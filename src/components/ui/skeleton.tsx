import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A loading block: a flat sunk shape that pulses gently, and holds still
 * under reduced motion. Size it to the thing it stands in for, so nothing
 * jumps when the real content arrives.
 *
 * Hidden from assistive tech: the loading state belongs on the region that
 * is waiting (aria-busy), not on each block.
 */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden="true" className={cn("skel", className)} {...props} />;
}
