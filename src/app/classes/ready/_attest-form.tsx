"use client";

import * as React from "react";
import { useActionState } from "react";
import { confirmParentKnows, type ConsentFormState } from "@/app/actions/class-consent";
import { PARENT_ATTESTATION_TEXT, PARENT_ATTESTATION_VERSION } from "@/lib/classes/notice";

/**
 * Step two for students (since Dec 1): one box saying a parent or guardian
 * knows they're taking live classes, and that every class is recorded and
 * reviewed. Ticking it and pressing the button opens classes for them as a
 * student. The words and their version come from src/lib/classes/notice.ts;
 * the version goes with the form, so the server records the wording that
 * was on screen and refuses an old one. Teachers still need the parent's OK
 * by email (the ParentForm, further down the page for them).
 */
export function AttestForm() {
  const [state, formAction, isPending] = useActionState<ConsentFormState, FormData>(
    confirmParentKnows,
    undefined
  );
  const [ticked, setTicked] = React.useState(false);
  const uid = React.useId();
  const boxId = `${uid}-confirm`;
  const errorId = `${uid}-error`;

  return (
    <form action={formAction} noValidate className="mt-6 flex flex-col gap-5">
      <input type="hidden" name="version" value={PARENT_ATTESTATION_VERSION} />
      <label htmlFor={boxId} className="choice items-start py-2 font-medium">
        <input
          id={boxId}
          name="confirmed"
          type="checkbox"
          value="yes"
          checked={ticked}
          onChange={(e) => setTicked(e.target.checked)}
          disabled={isPending}
          aria-describedby={state?.error ? errorId : undefined}
          aria-invalid={(!!state?.error && state.field === "confirmed") || undefined}
          className="check mt-px"
        />
        <span>{PARENT_ATTESTATION_TEXT}</span>
      </label>

      {state?.error && (
        <p id={errorId} className="error" role="alert" aria-live="assertive">
          {state.error}
        </p>
      )}
      {!state?.error && state?.message && (
        <p className="well" role="status">
          {state.message}
        </p>
      )}

      <div>
        <button type="submit" className="btn btn--go" disabled={isPending || !ticked} aria-busy={isPending}>
          {isPending ? "Saving" : "Confirm and continue"}
        </button>
      </div>
    </form>
  );
}
