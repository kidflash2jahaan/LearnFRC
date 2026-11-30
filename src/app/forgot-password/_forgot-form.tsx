"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, type ResetState } from "@/app/actions/auth";
import { Led } from "@/components/ui/led";

/**
 * One field, one action, and then a receipt.
 *
 * The success branch replaces the form in place rather than navigating, and it
 * deliberately says the same thing whether or not the address is registered.
 * That is the anti-enumeration rule the server action is written around:
 * telling a stranger "no account here" hands them a way to test addresses one
 * at a time. The copy is worded so the honest reading and the defensive one
 * are the same sentence.
 */
export function ForgotForm({ defaultEmail }: { defaultEmail?: string }) {
  const [state, formAction, isPending] = useActionState<ResetState, FormData>(
    requestPasswordReset,
    undefined
  );

  if (state?.success) {
    return (
      <div role="status">
        <p className="flex items-center gap-3 font-medium">
          <Led on />
          Link sent
        </p>

        <h2 className="h3 mt-4">
          If that address has an account, the link is on its way.
        </h2>

        <p className="mt-3 text-muted">
          Open it on any device, phone included. It signs you in and drops you
          straight on the page where you pick a new password.
        </p>

        <div className="well mt-6">
          <p className="font-medium">It works for one hour</p>
          <p className="mt-1 text-muted">
            Single use, so an older link in your inbox won&rsquo;t work. Nothing
            after ten minutes usually means the spam folder.
          </p>
        </div>

        <p className="mt-6 border-t border-line pt-5">
          <Link href="/login" className="link">
            Back to sign in
          </Link>
        </p>
      </div>
    );
  }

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
        <label htmlFor="email" className="field-label">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          defaultValue={defaultEmail}
          disabled={isPending}
          aria-describedby="email-hint"
          className="input"
        />
        <p id="email-hint" className="hint">
          The address you signed up with. A username won&rsquo;t work here, the
          link needs somewhere to go.
        </p>
      </div>

      <button
        type="submit"
        className="btn btn--go btn--full"
        disabled={isPending}
        aria-busy={isPending}
      >
        {isPending ? "Sending the link" : "Send me a reset link"}
      </button>

      <p className="border-t border-line pt-5 text-[15px] text-muted">
        Remembered it?{" "}
        <Link href="/login" className="link">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
