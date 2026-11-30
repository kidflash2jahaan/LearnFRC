import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A form field: the visible label, the control, a hint, an error. It wires
 * the ids so the control can point `aria-describedby` at the hint and the
 * error. Pass the control as a render function to receive them:
 *
 *   <Field id="team" label="Team number" hint="Four digits, like 5835" error={err}>
 *     {(a) => <input id="team" name="team" className="input" {...a} />}
 *   </Field>
 *
 * Or pass a plain element and wire it yourself. Keep every existing `name`
 * and `id` exactly as it was: forms and tests depend on them.
 */
export function Field({
  id,
  label,
  hint,
  error,
  optional,
  className,
  children,
}: {
  id: string;
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  /** Adds a quiet "optional" after the label. */
  optional?: boolean;
  className?: string;
  children:
    | React.ReactNode
    | ((aria: { "aria-describedby"?: string; "aria-invalid"?: true }) => React.ReactNode);
}) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  const aria = {
    ...(describedBy ? { "aria-describedby": describedBy } : {}),
    ...(error ? { "aria-invalid": true as const } : {}),
  };
  return (
    <div className={cn("field", className)}>
      <label htmlFor={id} className="field-label">
        {label}
        {optional ? <span className="opt-tag"> (optional)</span> : null}
      </label>
      {typeof children === "function" ? children(aria) : children}
      {hint ? (
        <p id={hintId} className="hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
