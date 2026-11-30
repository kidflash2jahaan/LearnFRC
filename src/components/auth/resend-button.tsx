"use client";

import * as React from "react";
import { toast } from "sonner";
import { resendConfirmation } from "@/app/actions/auth";

/**
 * Send the confirmation email again.
 *
 * The secondary button, because the thing to do is open your inbox, not
 * press this. Once sent it stays disabled with the label changed: the label
 * is the state, so it needs no spinner.
 */
export function ResendButton({ email }: { email: string }) {
  const [pending, start] = React.useTransition();
  const [sent, setSent] = React.useState(false);

  const onClick = () => {
    start(async () => {
      const r = await resendConfirmation(email);
      if (r?.error) toast.error(r.error);
      else {
        setSent(true);
        toast.success("Verification email sent again.");
      }
    });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending || sent}
      aria-busy={pending}
      className="btn btn--line"
    >
      {pending ? "Sending" : sent ? "Sent again" : "Send it again"}
    </button>
  );
}
