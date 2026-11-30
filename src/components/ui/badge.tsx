import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A chip: a small pill label for a topic, a difficulty or a status.
 *
 *   default  sunk pill
 *   line     white pill with a 1px line, for a sunk or busy ground
 *   go       earned or done (pale green, ink text): put a <Led on size="sm" /> first
 *   stop     failed or blocked
 *   ink      the one you must not miss
 *
 * The old variant names still resolve.
 */
const VARIANTS: Record<string, string> = {
  default: "",
  line: "chip--line",
  go: "chip--go",
  stop: "chip--stop",
  ink: "chip--ink",
  // old names
  accent: "chip--go",
  success: "chip--go",
  outline: "chip--line",
  secondary: "chip--line",
  warning: "chip--stop",
  destructive: "chip--stop",
};

export function Badge({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: keyof typeof VARIANTS | (string & {});
}) {
  return <span className={cn("chip", VARIANTS[variant] ?? VARIANTS.default, className)} {...props} />;
}
