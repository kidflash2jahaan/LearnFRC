"use client";

import * as React from "react";
import { useActionState } from "react";
import { agreeTeacherCode, type TeachFormState } from "@/app/actions/class-teachers";
import { TEACHER_CODE } from "@/lib/classes/notice";
import { Led } from "@/components/ui/led";

/**
 * A teacher agreeing to a new version of the teacher code. Scheduling waits
 * for it (teachingGate in src/lib/app/class-teachers.ts), and the agreement
 * is kept as a consent record. On success the page revalidates and shows the
 * teacher card instead.
 */
export function CodeAgreeForm({ codeVersion }: { codeVersion: string }) {
  const [state, formAction, isPending] = useActionState<TeachFormState, FormData>(agreeTeacherCode, undefined);
  const [agreed, setAgreed] = React.useState(false);
  return (
    <form action={formAction} className="mt-5">
      <div className="prose text-[16px]">
        <ul>
          {TEACHER_CODE.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </div>
      <label className="choice mt-5 font-medium">
        <input
          type="checkbox"
          name="code"
          value={codeVersion}
          className="check"
          checked={agreed}
          disabled={isPending}
          onChange={(e) => setAgreed(e.target.checked)}
          aria-invalid={state?.field === "code" || undefined}
        />
        I&rsquo;ve read the teacher code and agree to it.
      </label>
      {state?.error && (
        <p className="error mt-2" role="alert" aria-live="assertive">
          {state.error}
        </p>
      )}
      {state?.success && (
        <p className="small mt-2 flex items-center gap-2.5" role="status">
          <Led on size="sm" />
          Saved. You can schedule classes again.
        </p>
      )}
      <button type="submit" className="btn btn--go btn--sm mt-4" disabled={isPending} aria-busy={isPending}>
        {isPending ? "Saving" : "Agree to the code"}
      </button>
    </form>
  );
}
