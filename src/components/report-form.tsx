"use client";

import * as React from "react";
import { Led } from "@/components/ui/led";

/**
 * Anonymous, no-account report / contact form. POSTs to /api/report-error.
 *
 * This exists because the site had no reachable contact path at all: the domain
 * publishes no MX record, so every `mailto:` bounced, and the only "tell us
 * something is wrong" control on the site asks signed-out readers to create an
 * account first. Nothing here requires one: the email field is optional and
 * exists only so someone who wants an answer can get one.
 *
 * Deliberately plain: no motion (nothing to desync at hydration) and no
 * client-side URL sniffing (a value written in after mount would be a hydration
 * mismatch). It is built out of `.field` / `.input` / `.btn` directly, so it
 * is drawn by the same rules as every other form on the site.
 *
 * The submit logic, the focus move on success and the ARIA are unchanged.
 */
export function ReportForm({
  kind = "contact",
  pageLabel = "Page it's on",
  pagePlaceholder = "learnfrc.com/guides/…",
  messageLabel = "What's wrong?",
  messagePlaceholder = "Which page, what it says, and what it should say. A link or rule number helps.",
  submitLabel = "Send",
}: {
  /** Tags the stored row so the admin inbox can tell the two apart. */
  kind?: "error" | "contact";
  pageLabel?: string;
  pagePlaceholder?: string;
  messageLabel?: string;
  messagePlaceholder?: string;
  submitLabel?: string;
}) {
  const uid = React.useId();
  const sentRef = React.useRef<HTMLDivElement>(null);
  const [message, setMessage] = React.useState("");
  const [page, setPage] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // The form is replaced by the confirmation panel, so keyboard focus would
  // otherwise land back at the top of the document. Move it to the panel, which
  // also guarantees the confirmation is announced, which a freshly-inserted
  // live region does not always do.
  React.useEffect(() => {
    if (sent) sentRef.current?.focus();
  }, [sent]);

  const MAX = 4000;
  const msgId = `${uid}-message`;
  const msgCountId = `${uid}-message-count`;
  const pageId = `${uid}-page`;
  const emailId = `${uid}-email`;
  const emailHintId = `${uid}-email-hint`;
  const errorId = `${uid}-error`;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/report-error", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, message, page, email }),
      });
      // The endpoint always answers with JSON, but a proxy or an offline tab
      // can hand back something else, so don't let that surface as a raw crash.
      const data: { ok?: boolean; error?: string } | null = await res
        .json()
        .catch(() => null);
      if (!res.ok) {
        setError(
          data?.error || `Couldn't send that (error ${res.status}). Please try again.`
        );
        return;
      }
      setSent(true);
      setMessage("");
      setPage("");
      setEmail("");
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <div
        ref={sentRef}
        tabIndex={-1}
        role="status"
        className="well grid grid-cols-[12px_minmax(0,1fr)] gap-x-4 p-5"
      >
        <Led on className="mt-1.5" />
        <div>
          <p className="font-medium">Thank you. It arrived.</p>
          <p className="mt-1.5 max-w-[52ch] text-[15px] leading-relaxed text-muted">
            {kind === "error" ? (
              <>
                It goes straight to the maintainer&rsquo;s inbox. If a fact turns
                out to be wrong, the fix gets an entry in the corrections log
                whether or not you left an address.
              </>
            ) : (
              <>
                It goes straight to the maintainer&rsquo;s inbox. If you left an
                email you&rsquo;ll get a reply. If you didn&rsquo;t, the message
                still gets read.
              </>
            )}
          </p>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="btn btn--line btn--sm mt-4"
          >
            Send another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <div className="field">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <label htmlFor={msgId} className="field-label">
            {messageLabel}
          </label>
          <span id={msgCountId} className="label tabular-nums">
            {message.length} / {MAX}
          </span>
        </div>
        <textarea
          id={msgId}
          name="message"
          required
          minLength={10}
          maxLength={MAX}
          rows={5}
          disabled={pending}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={messagePlaceholder}
          aria-describedby={msgCountId}
          className="input"
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="field">
          <label htmlFor={pageId} className="field-label">
            {pageLabel} <span className="opt-tag">(optional)</span>
          </label>
          <input
            id={pageId}
            name="page"
            type="text"
            inputMode="url"
            maxLength={300}
            disabled={pending}
            value={page}
            onChange={(e) => setPage(e.target.value)}
            placeholder={pagePlaceholder}
            className="input"
          />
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
            maxLength={254}
            disabled={pending}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-describedby={emailHintId}
            placeholder="you@example.com"
            className="input"
          />
          <p id={emailHintId} className="hint">
            Only if you want a reply. Leave it blank to stay anonymous, the
            report counts either way.
          </p>
        </div>
      </div>

      {/* Announced without stealing focus; empty until something goes wrong. */}
      <div aria-live="polite">
        {error && (
          <p id={errorId} className="error">
            {error}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {/* full width on phones, the forms-page rule; natural width from 640 */}
        <button type="submit" className="btn btn--go max-sm:w-full" disabled={pending} aria-busy={pending}>
          {pending ? "Sending" : submitLabel}
        </button>
        <span className="hint">
          No account needed. Nothing here is published automatically.
        </span>
      </div>
    </form>
  );
}
