"use client";

import * as React from "react";
import { useActionState } from "react";
import { toast } from "sonner";
import { replyToFeedback, type ReplyState } from "@/app/actions/feedback";
import type { FeedbackItem } from "@/lib/feedback";
import { EmptyState } from "@/components/ui/empty-state";
import { Led } from "@/components/ui/led";

/** Rows rendered before the "+N more" tail. */
const MAX_ROWS = 12;

function timeAgo(iso: string): string {
  const d = Date.now() - new Date(iso).getTime();
  const m = Math.round(d / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.round(h / 24);
  return `${days}d ago`;
}

/**
 * What people wrote in, and the box to write back from.
 *
 * One message per row: whether it can be answered, the page it came from and
 * when, then the message itself in reading type. No heading, because the
 * panel above supplies it. Every state is a WORD in a chip ("Can be
 * answered", "Anonymous", "Replied"), unambiguous read aloud or in greyscale.
 *
 * The sender's email never reaches this component: an admin answering
 * feedback needs to know that a reply will arrive, not who they are writing
 * to, and `replyToFeedback` re-reads the address server-side from the id in
 * the form.
 */
export function FeedbackInbox({ items }: { items: FeedbackItem[] }) {
  const shown = items.slice(0, MAX_ROWS);
  const more = items.length - shown.length;

  if (items.length === 0) {
    return (
      <EmptyState title="No feedback yet">
        Messages land here the moment someone sends one.
      </EmptyState>
    );
  }

  return (
    <div className="min-w-0">
      <ul className="min-w-0 divide-y divide-line">
        {shown.map((item) => (
          <FeedbackRow key={item.id} item={item} />
        ))}
      </ul>
      {more > 0 ? (
        <p className="small mt-4">
          {more} older {more === 1 ? "message" : "messages"} not shown
        </p>
      ) : null}
    </div>
  );
}

function FeedbackRow({ item }: { item: FeedbackItem }) {
  const [state, action, pending] = useActionState<ReplyState, FormData>(
    replyToFeedback,
    undefined
  );
  const [composing, setComposing] = React.useState(false);
  const formId = React.useId();
  const fieldId = `${formId}-reply`;

  React.useEffect(() => {
    if (state?.error) toast.error(state.error);
    if (state?.success) toast.success("Reply sent");
  }, [state]);

  const replied = item.status === "replied" || state?.success;
  const canReply = !replied && item.hasReplyAddress;

  return (
    <li className="py-5 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          {/* Whether it can be answered, where it came from, when, and whether
              it has been answered already. The state, not the mechanism: what
              this line answers is whether the Reply button will appear. */}
          <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            {replied ? (
              <span className="chip chip--go">
                <Led on size="sm" />
                Replied
              </span>
            ) : item.hasReplyAddress ? (
              <span className="chip chip--line">Can be answered</span>
            ) : (
              <span className="chip">Anonymous, no reply possible</span>
            )}
            {item.page ? (
              <span className="min-w-0 max-w-full truncate text-[14px] text-muted" title={item.page}>
                From {item.page}
              </span>
            ) : null}
            <span className="whitespace-nowrap text-[14px] text-muted">{timeAgo(item.createdAt)}</span>
          </p>

          {/* Capped at the reading measure: a message set 140 characters to
              the line is a message nobody finishes. */}
          <p className="mt-2.5 max-w-[68ch] break-words text-[16px] leading-[1.55]" title={item.message}>
            {item.message}
          </p>
        </div>

        {canReply ? (
          <button
            type="button"
            onClick={() => setComposing((v) => !v)}
            aria-expanded={composing}
            aria-controls={formId}
            className="btn btn--line btn--sm shrink-0"
          >
            {composing ? "Cancel" : "Reply"}
          </button>
        ) : null}
      </div>

      {replied && item.replyBody ? (
        <div className="well mt-4 max-w-[68ch]">
          <p className="label">What you sent back</p>
          <p className="mt-1.5 break-words text-[15px] leading-[1.5]">{item.replyBody}</p>
        </div>
      ) : null}

      {canReply && composing ? (
        <form id={formId} action={action} className="field mt-4 max-w-2xl">
          <input type="hidden" name="id" value={item.id} />
          <label className="field-label" htmlFor={fieldId}>
            Reply to the sender
          </label>
          <textarea
            id={fieldId}
            name="reply"
            required
            minLength={2}
            rows={3}
            aria-invalid={state?.error ? true : undefined}
            className="input min-h-[6rem]"
          />
          <p className="hint">
            It goes straight to their inbox from LearnFRC. There&rsquo;s no
            thread on the site, so this row is the whole conversation.
          </p>
          {/* The toast is easy to miss if the panel has scrolled: the failure
              is also printed against the field that caused it. */}
          {state?.error ? <p className="error">{state.error}</p> : null}
          {/* One button, and no Cancel beside it: the control that opened this
              form is still on the row above and already reads "Cancel". */}
          <div className="mt-2">
            <button
              type="submit"
              disabled={pending}
              aria-busy={pending}
              className="btn btn--ink btn--sm"
            >
              {pending ? "Sending" : "Send reply"}
            </button>
          </div>
        </form>
      ) : null}
    </li>
  );
}
