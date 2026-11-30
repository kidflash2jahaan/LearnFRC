"use client";

import * as React from "react";
import Link from "next/link";
import { submitContentEdit } from "@/app/actions/content-edits";
import { Led } from "@/components/ui/led";

/**
 * "This is wrong" as a control the reader can actually use.
 *
 * A signed-in reader opens the page's raw markdown, edits it, and submits a
 * proposal an admin reviews. Everyone else is pointed at signup. The trigger
 * is one line of text ("Spotted a mistake? Suggest an edit"); the editor is a
 * floating white panel with the overlay shadow, over a flat ink scrim (no
 * blur, no glass).
 *
 * The panel renders identically on the server (just the trigger row); the editor
 * only mounts on interaction, so the markdown body never ships to a reader who
 * did not ask to edit it.
 */
export function SuggestEdit({
  contentType = "lesson",
  targetId,
  title,
  path,
  content,
  isLoggedIn,
  dense = false,
}: {
  contentType?: "lesson" | "article";
  targetId: string;
  title: string;
  path: string;
  content: string;
  isLoggedIn: boolean;
  /**
   * Tightens the trigger row for use inside the sources block, which already
   * supplies the spacing. Standalone it opens on a 1px rule.
   */
  dense?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [value, setValue] = React.useState(content);
  const [note, setNote] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const editorRef = React.useRef<HTMLTextAreaElement>(null);
  const returnFocusTo = React.useRef<HTMLElement | null>(null);

  const noun = contentType === "article" ? "article" : "lesson";

  React.useEffect(() => {
    if (!open) return;
    // Lock background scroll while the editor is up.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Land the caret in the thing they came here to change.
    editorRef.current?.focus();
    // A dialog you cannot dismiss from the keyboard is a trap. Closing is
    // blocked mid-submit for the same reason the buttons are: the write is
    // already in flight and cancelling it here would lie about the outcome.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, pending]);

  React.useEffect(() => {
    // Hand focus back where it came from, so closing does not dump a keyboard
    // reader at the top of the document.
    if (!open) returnFocusTo.current?.focus();
  }, [open]);

  async function submit() {
    setPending(true);
    setError(null);
    const res = await submitContentEdit({
      contentType,
      targetId,
      title,
      path,
      proposedContent: value,
      note: note.trim() || undefined,
    });
    setPending(false);
    if (res.error) setError(res.error);
    else setDone(true);
  }

  const trigger = (
    <div
      className={
        dense
          ? "mt-4 flex flex-wrap items-center gap-x-4 gap-y-0"
          : "mt-12 flex flex-wrap items-center gap-x-4 gap-y-0 border-t border-line pt-6"
      }
    >
      <span className="small text-[15px]">Spotted a mistake?</span>
      {isLoggedIn ? (
        <button
          type="button"
          onClick={(e) => {
            returnFocusTo.current = e.currentTarget;
            setValue(content);
            setNote("");
            setDone(false);
            setError(null);
            setOpen(true);
          }}
          className="tlink tlink--go text-[15px]"
        >
          <span>Suggest an edit</span>
        </button>
      ) : (
        <Link
          href={`/signup?next=${encodeURIComponent(path)}`}
          className="tlink tlink--go text-[15px]"
        >
          <span>Make a free account to suggest an edit</span>
        </Link>
      )}
    </div>
  );

  if (!open) return trigger;

  return (
    <>
      {trigger}
      <div
        className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgb(20_32_26/0.32)] p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget && !pending) setOpen(false);
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="suggest-edit-title"
          className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-l border border-line bg-surface shadow-overlay"
        >
          <div className="flex min-h-[64px] items-center justify-between gap-4 border-b border-line px-6 py-3 max-sm:px-4">
            <div className="min-w-0">
              <h2 id="suggest-edit-title" className="h4 truncate">
                Suggest an edit
              </h2>
              <p className="small truncate">{title}</p>
            </div>
            <button
              type="button"
              onClick={() => !pending && setOpen(false)}
              disabled={pending}
              className="btn btn--ghost btn--sm shrink-0"
            >
              Close
            </button>
          </div>

          {done ? (
            <div className="flex flex-col items-center px-6 py-14 text-center">
              <Led on />
              <h3 className="h3 mt-4">Thanks, that&rsquo;s in the queue</h3>
              <p className="small mx-auto mt-2 max-w-[42ch] text-[15px]">
                An admin reads every suggestion. If yours is right, the change
                goes live and the fix gets written up in the corrections log.
              </p>
              <button type="button" onClick={() => setOpen(false)} className="btn btn--ink mt-6">
                Done
              </button>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto px-6 py-5 max-sm:px-4">
                <div className="field">
                  <label className="field-label" htmlFor="suggest-edit-body">
                    The {noun}, in Markdown
                  </label>
                  <textarea
                    id="suggest-edit-body"
                    ref={editorRef}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    spellCheck
                    disabled={pending}
                    aria-invalid={error ? true : undefined}
                    aria-describedby="suggest-edit-body-hint"
                    className="input h-[42dvh] resize-none font-code text-[13.5px] leading-relaxed"
                  />
                  <p className="hint" id="suggest-edit-body-hint">
                    Edit it the way you&rsquo;d edit a shared doc. Only what you
                    change is up for review.
                  </p>
                </div>

                <div className="field mt-5">
                  <label className="field-label" htmlFor="suggest-edit-note">
                    What did you change, and why? <span className="opt-tag">(optional)</span>
                  </label>
                  <input
                    id="suggest-edit-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    disabled={pending}
                    placeholder="Kraken X60 mounts with #10-32, not M5"
                    className="input"
                    maxLength={1000}
                  />
                </div>

                {error && (
                  <p role="alert" className="error mt-4">
                    {error}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-line px-6 py-3 max-sm:px-4">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  disabled={pending}
                  className="btn btn--ghost btn--sm"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={submit}
                  disabled={pending}
                  aria-busy={pending}
                  className="btn btn--go btn--sm"
                >
                  {/* The word carries the pending state. */}
                  {pending ? "Sending…" : "Send suggestion"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
