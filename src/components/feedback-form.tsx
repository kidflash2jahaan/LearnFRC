"use client";

import * as React from "react";
import { useActionState } from "react";
import { toast } from "sonner";
import { sendFeedback } from "@/app/actions/feedback";
import { Led } from "@/components/ui/led";

/**
 * The suggestion form: what should be on LearnFRC that isn't.
 *
 * Both fields get a visible label rather than a placeholder standing in for
 * one, and the optional field says it is optional in its own label instead of
 * hiding that in grey placeholder text a screen reader announces last.
 *
 * The action wiring is unchanged: same server action, same error toast, same
 * success swap.
 */
export function FeedbackForm({ page = "/" }: { page?: string }) {
  const [state, action, pending] = useActionState(sendFeedback, undefined);
  const uid = React.useId();
  const messageId = `${uid}-message`;
  const emailId = `${uid}-email`;

  React.useEffect(() => {
    if (state?.error) toast.error(state.error);
  }, [state]);

  if (state?.success) {
    return (
      <div className="well grid grid-cols-[12px_minmax(0,1fr)] gap-x-4 p-5" role="status">
        <Led on className="mt-1.5" />
        <p className="text-[15px]">
          <span className="font-medium">Sent.</span> Thanks. Every one of these
          gets read, and the ones that turn into lessons get read twice.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="page" value={page} />

      <div className="field">
        <label htmlFor={messageId} className="field-label">
          Your suggestion
        </label>
        <textarea
          id={messageId}
          name="message"
          required
          minLength={5}
          rows={5}
          disabled={pending}
          placeholder="A topic that isn't covered, a resource worth linking, or something that reads wrong."
          aria-describedby={`${messageId}-hint`}
          className="input"
        />
        <p className="hint" id={`${messageId}-hint`}>
          Be specific. &ldquo;Nothing on chain tensioning&rdquo; is more useful
          than &ldquo;more mechanical please&rdquo;.
        </p>
      </div>

      <div className="field">
        <label htmlFor={emailId} className="field-label">
          Email <span className="opt-tag">(optional)</span>
        </label>
        <input
          id={emailId}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          disabled={pending}
          placeholder="you@team.org"
          aria-describedby={`${emailId}-hint`}
          className="input"
        />
        <p className="hint" id={`${emailId}-hint`}>
          Only if you want an answer back.
        </p>
      </div>

      <div>
        <button type="submit" className="btn btn--go" disabled={pending} aria-busy={pending}>
          {pending ? "Sending" : "Send suggestion"}
        </button>
      </div>
    </form>
  );
}
