"use client";

import * as React from "react";
import { useActionState } from "react";
import { toast } from "sonner";
import {
  extendHoldAction,
  holdRecordingLinksAction,
  releaseHoldAction,
  retryHoldCopyAction,
  saveHoldNote,
  type HoldFormState,
} from "./actions";
import { useArmed } from "@/components/use-armed";
import { Led } from "@/components/ui/led";

/**
 * The answers on one hold. Every check is made again on the server
 * (src/lib/classes/holds.ts); these controls are not authorisation.
 */

function useToasts(state: HoldFormState) {
  React.useEffect(() => {
    if (state?.error) toast.error(state.error);
    if (state?.message) toast.success(state.message);
  }, [state]);
}

function Feedback({ state, id }: { state: HoldFormState; id: string }) {
  return (
    <div aria-live="polite">
      {state?.error ? (
        <p id={id} className="error mt-2">
          {state.error}
        </p>
      ) : state?.message ? (
        <p className="small mt-2 flex items-center gap-2.5">
          <Led on size="sm" />
          <span>{state.message}</span>
        </p>
      ) : null}
    </div>
  );
}

/** A dated note, and the CyberTipline report number. */
export function HoldNoteForm({ holdId, ncmecReportId }: { holdId: string; ncmecReportId: string | null }) {
  const [state, dispatch, pending] = useActionState<HoldFormState, FormData>(saveHoldNote, undefined);
  // Controlled, so a refusal never wipes what was typed.
  const [note, setNote] = React.useState("");
  const [ncmec, setNcmec] = React.useState(ncmecReportId ?? "");
  const uid = React.useId();
  useToasts(state);
  // Clear the note once it's saved: adjust state while rendering, when the
  // action's answer changes (React's pattern; no effect needed).
  const [answered, setAnswered] = React.useState(state);
  if (state !== answered) {
    setAnswered(state);
    if (state?.message) setNote("");
  }

  return (
    <form action={dispatch} className="max-w-2xl">
      <input type="hidden" name="holdId" value={holdId} />
      <div className="field">
        <label className="field-label" htmlFor={`${uid}-note`}>
          What you did
        </label>
        <textarea
          id={`${uid}-note`}
          name="note"
          rows={3}
          maxLength={1000}
          disabled={pending}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-invalid={state?.field === "note" || undefined}
          aria-describedby={state?.field === "note" ? `${uid}-error` : undefined}
          className="input min-h-[5rem]"
        />
        <p className="hint">Dated and signed with your handle. Notes can&rsquo;t be edited later.</p>
      </div>
      <div className="field mt-5">
        <label className="field-label" htmlFor={`${uid}-ncmec`}>
          CyberTipline report number
        </label>
        <input
          id={`${uid}-ncmec`}
          name="ncmecReportId"
          inputMode="numeric"
          autoComplete="off"
          maxLength={40}
          disabled={pending}
          value={ncmec}
          onChange={(e) => setNcmec(e.target.value)}
          aria-invalid={state?.field === "ncmecReportId" || undefined}
          aria-describedby={state?.field === "ncmecReportId" ? `${uid}-error` : undefined}
          className="input max-w-xs"
        />
      </div>
      <Feedback state={state} id={`${uid}-error`} />
      <button type="submit" disabled={pending} aria-busy={pending} className="btn btn--ink btn--sm mt-4">
        {pending ? "Saving" : "Save to the hold"}
      </button>
    </form>
  );
}

/** Keep it a year from today, with the reason. */
export function ExtendHoldForm({ holdId }: { holdId: string }) {
  const [state, dispatch, pending] = useActionState<HoldFormState, FormData>(extendHoldAction, undefined);
  const [note, setNote] = React.useState("");
  const uid = React.useId();
  useToasts(state);
  return (
    <form action={dispatch} className="max-w-2xl">
      <input type="hidden" name="holdId" value={holdId} />
      <div className="field">
        <label className="field-label" htmlFor={`${uid}-why`}>
          Why keep it longer
        </label>
        <input
          id={`${uid}-why`}
          name="note"
          maxLength={1000}
          disabled={pending}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-invalid={state?.field === "note" || undefined}
          aria-describedby={state?.field === "note" ? `${uid}-error ${uid}-why-hint` : `${uid}-why-hint`}
          className="input"
        />
        <p id={`${uid}-why-hint`} className="hint">For example, law enforcement asked, or an NCMEC report was filed.</p>
      </div>
      <Feedback state={state} id={`${uid}-error`} />
      <button type="submit" disabled={pending} aria-busy={pending} className="btn btn--line btn--sm mt-4">
        {pending ? "Extending" : "Keep it a year from today"}
      </button>
    </form>
  );
}

/**
 * The safety lead releases a restricted hold to the super admins. Arms
 * first, and stays armed until a click elsewhere, Escape or 10 seconds.
 */
export function ReleaseHoldForm({ holdId }: { holdId: string }) {
  const [state, dispatch, pending] = useActionState<HoldFormState, FormData>(releaseHoldAction, undefined);
  const [armed, setArmed, armScope] = useArmed(false);
  const [note, setNote] = React.useState("");
  const uid = React.useId();
  useToasts(state);
  if (state?.message)
    return (
      <p className="small flex items-center gap-2.5">
        <Led on size="sm" />
        <span>{state.message}</span>
      </p>
    );
  return (
    <form action={dispatch} className="max-w-2xl">
      <input type="hidden" name="holdId" value={holdId} />
      <div className="field">
        <label className="field-label" htmlFor={`${uid}-note`}>
          Note, optional
        </label>
        <input
          id={`${uid}-note`}
          name="note"
          maxLength={1000}
          disabled={pending}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="input"
        />
      </div>
      <Feedback state={state} id={`${uid}-error`} />
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        aria-describedby={armed ? `${uid}-armed` : undefined}
        onClick={(e) => {
          if (!armed) {
            e.preventDefault();
            setArmed(true);
          }
        }}
        className="btn btn--line btn--sm mt-4"
        {...armScope}
      >
        {pending ? "Releasing" : armed ? "Release it" : "Release to reviewers"}
      </button>
      {armed ? (
        <p id={`${uid}-armed`} className="hint mt-2" {...armScope}>
          Super admins will see this hold&rsquo;s transcript, chat and recording. Press again to release.
        </p>
      ) : null}
    </form>
  );
}

export function RetryCopyForm({ holdId }: { holdId: string }) {
  const [state, dispatch, pending] = useActionState<HoldFormState, FormData>(retryHoldCopyAction, undefined);
  useToasts(state);
  return (
    <form action={dispatch}>
      <input type="hidden" name="holdId" value={holdId} />
      <button type="submit" disabled={pending} aria-busy={pending} className="btn btn--line btn--sm">
        {pending ? "Starting" : "Try the copy again"}
      </button>
      <Feedback state={state} id={`retry-${holdId}`} />
    </form>
  );
}

/**
 * The held recording, only when someone asks for it ("watch only as much as
 * you need"). The 15-minute links live in this component's memory: never in
 * the address bar, history or a download.
 */
export function HeldRecordingPlayer({ holdId }: { holdId: string }) {
  const [links, setLinks] = React.useState<{ sessionId: string; url: string }[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();
  return (
    <div>
      {links ? (
        <ul className="grid gap-4">
          {links.map((l, i) => (
            <li key={l.sessionId}>
              <p className="small">
                {links.length > 1 ? `Part ${i + 1} of ${links.length}. The link` : "The link"} lasts 15 minutes.
              </p>
              <video
                controls
                preload="metadata"
                controlsList="nodownload noremoteplayback"
                disablePictureInPicture
                onContextMenu={(e) => e.preventDefault()}
                src={l.url}
                className="mt-2 w-full max-w-3xl rounded-m bg-ink"
              />
            </li>
          ))}
        </ul>
      ) : (
        <button
          type="button"
          disabled={pending}
          aria-busy={pending}
          className="btn btn--ink btn--sm"
          onClick={() =>
            startTransition(async () => {
              setError(null);
              const r = await holdRecordingLinksAction(holdId);
              if (r.error) setError(r.error);
              else setLinks(r.links ?? []);
            })
          }
        >
          {pending ? "Opening" : "Watch the kept recording"}
        </button>
      )}
      <div aria-live="polite">{error ? <p className="error mt-2">{error}</p> : null}</div>
    </div>
  );
}
