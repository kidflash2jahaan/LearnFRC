"use client";

import * as React from "react";
import { useActionState } from "react";
import { toast } from "sonner";
import { decideClassAction, type ClassAdminState } from "@/app/actions/class-admin";
import { Led } from "@/components/ui/led";

/**
 * Approve or reject (classes-design.md 7.6). `initial` comes from the email's
 * ?decide= link, which only picks the choice: nothing changes until the
 * confirm button here, because mail scanners follow links.
 */
export function DecisionForm({
  classId,
  initial,
  computed,
  withoutFlagged,
  excluded,
  maxMinutes,
}: {
  classId: string;
  initial: "approve" | "reject" | null;
  computed: number;
  withoutFlagged: number;
  /** "@sam, @lee": students the one-click exclusion leaves out. */
  excluded: string;
  maxMinutes: number;
}) {
  const [state, action, pending] = useActionState<ClassAdminState, FormData>(decideClassAction, undefined);
  const [decision, setDecision] = React.useState<"approve" | "reject" | null>(initial);
  const [note, setNote] = React.useState("");
  const [exclude, setExclude] = React.useState(false);
  const [minutes, setMinutes] = React.useState("");
  const uid = React.useId();

  React.useEffect(() => {
    if (state?.error) toast.error(state.error);
    if (state?.message) toast.success(state.message);
  }, [state]);

  if (state?.message)
    return (
      <p className="flex max-w-xl items-center gap-2.5 font-medium">
        <Led on size="sm" />
        <span>{state.message}</span>
      </p>
    );

  const credited = minutes !== "" ? minutes : String(exclude ? withoutFlagged : computed);
  return (
    <form action={action} className="max-w-2xl">
      <input type="hidden" name="classId" value={classId} />
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="field-label">Your decision</legend>
        <div className="mt-2 flex flex-wrap gap-x-8">
          {(["approve", "reject"] as const).map((d) => (
            <label key={d} className="choice text-[16px]">
              <input
                type="radio"
                name="decision"
                value={d}
                checked={decision === d}
                onChange={() => setDecision(d)}
                disabled={pending}
                className="check"
              />
              {d === "approve" ? "Approve" : "Reject"}
            </label>
          ))}
        </div>
      </fieldset>

      {decision === "approve" ? (
        <div className="mt-5 grid gap-4">
          <p className="well">
            Credits <b className="num text-[18px]">{credited}</b> {credited === "1" ? "minute" : "minutes"} to the teacher.
          </p>
          {excluded ? (
            <label className="choice">
              <input
                type="checkbox"
                name="excludeFlagged"
                checked={exclude}
                onChange={(e) => setExclude(e.target.checked)}
                disabled={pending}
                className="check"
              />
              <span>
                Don&rsquo;t count flagged students ({excluded}): {withoutFlagged} minutes instead of {computed}
              </span>
            </label>
          ) : null}
          <div className="field">
            <label className="field-label" htmlFor={`${uid}-minutes`}>
              Different minutes, optional
            </label>
            <input
              id={`${uid}-minutes`}
              name="minutes"
              type="number"
              inputMode="numeric"
              min={0}
              max={maxMinutes}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              disabled={pending}
              aria-invalid={state?.field === "minutes" || undefined}
              className="input max-w-[10rem]"
            />
            <p className="hint">A different number needs a note saying why.</p>
          </div>
        </div>
      ) : null}

      {decision === "reject" ? (
        <div className="mt-4 grid gap-1">
          <label className="choice">
            <input type="checkbox" name="tellTeacher" disabled={pending} className="check" />
            <span>Tell the teacher why (emails them the note)</span>
          </label>
          <label className="choice">
            <input type="checkbox" name="forSafety" disabled={pending} className="check" />
            <span>Reject for safety (keeps the evidence in a hold)</span>
          </label>
        </div>
      ) : null}

      {decision ? (
        <>
          <div className="field mt-5">
            <label className="field-label" htmlFor={`${uid}-note`}>
              {decision === "reject" ? "Why it's rejected" : "Note, optional"}
            </label>
            <textarea
              id={`${uid}-note`}
              name="note"
              rows={3}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={pending}
              aria-invalid={state?.field === "note" || undefined}
              className="input min-h-[5rem]"
            />
          </div>
          <button
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className={decision === "reject" ? "btn btn--danger mt-5" : "btn btn--ink mt-5"}
          >
            {pending ? "Saving" : decision === "approve" ? "Confirm: approve" : "Confirm: reject"}
          </button>
        </>
      ) : null}

      <div aria-live="polite">{state?.error ? <p className="error mt-3">{state.error}</p> : null}</div>
    </form>
  );
}
