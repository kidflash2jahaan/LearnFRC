"use client";

import * as React from "react";
import { useActionState } from "react";
import { updatePassword, type AuthState } from "@/app/actions/auth";

/**
 * The new password, and it again.
 *
 * The show/hide control is a real 44px button in the label row, matching the
 * sign-in form, and it toggles BOTH fields, because checking one and not the
 * other is how a mismatch survives to the submit.
 *
 * Behaviour is untouched: same `updatePassword` action, same `useActionState`,
 * same `password` / `confirm` field names, same 8-character floor. The action
 * redirects on success, so there is no success branch to draw here.
 */
export function PasswordForm() {
  const [state, formAction, isPending] = useActionState<AuthState, FormData>(
    updatePassword,
    undefined
  );
  const [show, setShow] = React.useState(false);

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state?.error && (
        <p
          className="error rounded-[var(--r-m)] bg-stop-soft px-4 py-3"
          role="alert"
          aria-live="assertive"
        >
          {state.error}
        </p>
      )}

      <div className="field">
        <div className="-mb-2.5 -mt-2.5 flex items-center justify-between gap-3">
          <label htmlFor="password" className="field-label">
            New password
          </label>
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            disabled={isPending}
            aria-pressed={show}
            aria-controls="password confirm"
            className="tlink tlink--muted text-[14px]"
          >
            <span>{show ? "Hide both" : "Show both"}</span>
          </button>
        </div>
        <input
          id="password"
          name="password"
          type={show ? "text" : "password"}
          autoComplete="new-password"
          required
          minLength={8}
          disabled={isPending}
          aria-describedby="password-hint"
          className="input"
        />
        <p id="password-hint" className="hint">
          At least 8 characters. A phrase you can type fast beats a clever one
          you&rsquo;ll be resetting again next month.
        </p>
      </div>

      <div className="field">
        <label htmlFor="confirm" className="field-label">
          Type it again
        </label>
        <input
          id="confirm"
          name="confirm"
          type={show ? "text" : "password"}
          autoComplete="new-password"
          required
          minLength={8}
          disabled={isPending}
          aria-describedby="confirm-hint"
          className="input"
        />
        <p id="confirm-hint" className="hint">
          Both have to match. Nothing is saved until they do.
        </p>
      </div>

      <button
        type="submit"
        className="btn btn--go btn--full"
        disabled={isPending}
        aria-busy={isPending}
      >
        {isPending ? "Saving it" : "Save it and sign me in"}
      </button>
    </form>
  );
}
