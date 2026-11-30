import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * The visible label above a control. No margin of its own: the gap belongs
 * to the `.field` grid around label, control, hint and error.
 */
export function Label({
  className,
  ref,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & { ref?: React.Ref<HTMLLabelElement> }) {
  return <label ref={ref} className={cn("field-label", className)} {...props} />;
}
