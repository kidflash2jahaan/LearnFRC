"use client";

import * as React from "react";
import { useActionState } from "react";
import { subscribe } from "@/app/actions/subscribe";
import { cn } from "@/lib/utils";

/**
 * The mailing-list form: a visible label over the input, the button beside
 * it, the same `.field` stack every form on the site uses. It adapts to a
 * dark band by itself (the footer).
 *
 * Same server action, same `useActionState` wiring, same `onSuccess` contract.
 */
export function NewsletterForm({
  className,
  compact = false,
  onSuccess,
  submitLabel = "Join",
  // No "check your inbox": the action answers the same whether or not a
  // confirmation went out (src/app/actions/subscribe.ts).
  successNote = "Every email has a one-click way off it.",
}: {
  className?: string;
  /** Slim variant for tight rows (e.g. the post-lesson prompt). */
  compact?: boolean;
  /** Fired exactly once when a subscribe succeeds, letting callers persist a
   *  "don't nag again" flag without owning the form's action state. */
  onSuccess?: () => void;
  /** The button's words. */
  submitLabel?: string;
  /** The line under "Subscribed". */
  successNote?: string;
}) {
  const [state, action, pending] = useActionState(subscribe, undefined);
  const uid = React.useId();
  const inputId = `${uid}-email`;
  const errorId = `${uid}-error`;

  const firedRef = React.useRef(false);
  React.useEffect(() => {
    if (state?.success && !firedRef.current) {
      firedRef.current = true;
      onSuccess?.();
    }
  }, [state?.success, onSuccess]);

  if (state?.success) {
    return (
      <p role="status" className={cn("well", className)}>
        <span className="block font-medium">Subscribed</span>
        <span className="mt-1 block text-[15px]">
          You&rsquo;re on the list. {successNote}
        </span>
      </p>
    );
  }

  return (
    <form
      action={action}
      className={cn(compact ? "w-full sm:max-w-md" : "w-full max-w-sm", className)}
    >
      <div className="field">
        <label htmlFor={inputId} className="field-label">
          Email address
        </label>
        <div className={cn("flex gap-2.5", compact && "flex-row")}>
          <input
            id={inputId}
            type="email"
            name="email"
            required
            placeholder="you@team.org"
            autoComplete="email"
            aria-invalid={state?.error ? true : undefined}
            aria-describedby={state?.error ? errorId : undefined}
            className="input min-w-0 flex-1"
          />
          <button
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className="btn btn--go min-h-12 shrink-0"
          >
            {pending ? "Sending" : submitLabel}
          </button>
        </div>
        {!compact && (
          <p className="hint">
            One email when something worth reading goes up. No other mail, ever.
          </p>
        )}
      </div>

      {state?.error && (
        <p id={errorId} role="alert" className="error mt-3">
          {state.error}
        </p>
      )}
    </form>
  );
}
