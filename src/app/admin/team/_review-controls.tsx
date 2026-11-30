"use client";

import * as React from "react";
import { useActionState } from "react";
import { toast } from "sonner";
import { reviewAdminApplication, type ReviewState } from "@/app/actions/admin-team";
import { useArmed } from "@/components/use-armed";
import { Led } from "@/components/ui/led";

/**
 * The one answer an old application can get, plus the note that rides along
 * in the email. Applying on /apply closed on 2026-11-09, so there is no
 * Accept: the server refuses one anyway.
 *
 * THE REJECT IS A TWO-CLICK CONTROL, not a `confirm()`. A browser dialog is a
 * different visual language and cannot be styled. So the button arms
 * itself instead: the first click changes the word and prints what is about to
 * happen and to whom, the second sends it. It is literally `type="button"`
 * until it is armed, so an unarmed click cannot submit the form even if the
 * state and the DOM ever disagreed. The decision is re-checked server-side in
 * `reviewAdminApplication`; the shape of this control is not authorisation.
 */
export function ReviewControls({ id, handle }: { id: string; handle: string }) {
  const [state, action, pending] = useActionState<ReviewState, FormData>(
    reviewAdminApplication,
    undefined
  );
  // Stays armed until a click elsewhere, Escape or 10 seconds (useArmed).
  const [armed, setArmed, armScope] = useArmed(false);
  // CONTROLLED, and that is load-bearing. React calls `requestFormReset` on
  // every `<form action={fn}>` dispatch, before the action runs, and commits it
  // whichever way the action answers. An uncontrolled textarea would therefore
  // be wiped by a refusal, so somebody who wrote a long note and got "Keep the
  // note under 1000 characters" back would have nothing left to shorten.
  const [note, setNote] = React.useState("");

  const uid = React.useId();
  const noteId = `${uid}-note`;
  const armedId = `${uid}-armed`;
  const errorId = `${uid}-error`;

  // Only errors ABOUT the note mark the note. Most refusals here ("that one
  // has already been decided", a lapsed session) have nothing to do with what
  // is in the box.
  const noteError = state?.field === "note";

  React.useEffect(() => {
    if (state?.error) toast.error(state.error);
    if (state?.success) toast.success("Turned down. They’ll get an email.");
  }, [state]);

  // The server revalidates this route on success, so the whole entry is about
  // to disappear from the list. This is the bridge until it does. No
  // `role="status"`, because the toast above already announced it.
  if (state?.success) {
    return (
      <p className="small mt-5 flex items-center gap-2.5">
        <Led on size="sm" />
        <span>
          <b className="font-medium text-[var(--text)]">Turned down.</b> The email is on its way.
        </span>
      </p>
    );
  }

  return (
    <form action={action} className="mt-6 max-w-2xl border-t border-line pt-5">
      <input type="hidden" name="id" value={id} />

      <div className="field">
        {/* The handle rides along where only a screen reader hears it, so
            tabbing through several entries says which one you are on. */}
        <label className="field-label" htmlFor={noteId}>
          Note to them, optional; it goes in the email
          <span className="sr-only"> to {handle}</span>
        </label>
        <textarea
          id={noteId}
          name="note"
          rows={2}
          maxLength={1000}
          disabled={pending}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-invalid={noteError || undefined}
          aria-describedby={noteError ? errorId : undefined}
          className="input min-h-[5rem]"
        />
        <p className="hint">Leave it blank and the email still goes.</p>
      </div>

      {/* Always in the document and empty until it has something to say: a
          live region inserted at the same moment as its text is announced
          unreliably. */}
      <div aria-live="polite">
        {state?.error ? (
          <p id={errorId} className="error mt-2">
            {state.error}
          </p>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <button
          type={armed ? "submit" : "button"}
          name="decision"
          value="reject"
          onClick={() => {
            if (!armed) setArmed(true);
          }}
          disabled={pending}
          aria-busy={pending}
          aria-describedby={armed ? armedId : undefined}
          className="btn btn--danger btn--sm"
          {...armScope}
        >
          {pending ? "Rejecting" : armed ? "Yes, reject" : "Reject"}
          <span className="sr-only"> {handle}</span>
        </button>
      </div>

      <p id={armedId} role="status" className="hint mt-2 max-w-[48ch] empty:mt-0" {...armScope}>
        {armed ? `One more click turns down ${handle}. You can’t take it back here.` : null}
      </p>
    </form>
  );
}
