import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Text controls: 48px, a 1px line, 14px radius; the border goes green with a
 * soft halo on focus and red with `aria-invalid`. Pair with <Field> or a
 * `.field` + `.field-label`. A placeholder is never a label.
 */
export function Input({
  className,
  type,
  ref,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { ref?: React.Ref<HTMLInputElement> }) {
  return <input ref={ref} type={type} className={cn("input", className)} {...props} />;
}

export function Textarea({
  className,
  ref,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: React.Ref<HTMLTextAreaElement> }) {
  return <textarea ref={ref} className={cn("input", className)} {...props} />;
}

export function Select({
  className,
  ref,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { ref?: React.Ref<HTMLSelectElement> }) {
  return <select ref={ref} className={cn("input select", className)} {...props} />;
}

/** A checkbox or radio in a 44px row with its label. */
export function Choice({
  className,
  children,
  type = "checkbox",
  ref,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & {
  type?: "checkbox" | "radio";
  children: React.ReactNode;
  ref?: React.Ref<HTMLInputElement>;
}) {
  return (
    <label className={cn("choice", className)}>
      <input ref={ref} type={type} className="check" {...props} />
      <span>{children}</span>
    </label>
  );
}
