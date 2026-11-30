"use client";

import * as React from "react";
import Link from "next/link";
import { submitNewContent } from "@/app/actions/content-submissions";
import { Arrow, CloseIcon } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";

/**
 * Community authoring entry point on a department page. A signed-in reader
 * proposes a whole new lesson, into an existing module or a new one they name;
 * an admin reviews it and, on accept, it becomes a real lesson.
 *
 * The dialog is a floating white panel with the overlay shadow, over a flat
 * ink scrim. No blur, no glass.
 *
 * Three things the old dialog was missing and a dialog has to have: Escape
 * closes it, focus moves into it on open and back to the trigger on close, and
 * the heading it is labelled by is the heading you can actually see.
 */
export function SuggestNewContent({
  departmentId,
  departmentName,
  modules,
  isLoggedIn,
  loginPath,
}: {
  departmentId: string;
  departmentName: string;
  modules: { id: string; title: string }[];
  isLoggedIn: boolean;
  loginPath: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [moduleId, setModuleId] = React.useState<string>(modules[0]?.id ?? "__new");
  const [newModule, setNewModule] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [summary, setSummary] = React.useState("");
  const [content, setContent] = React.useState("");
  const [note, setNote] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const sheetRef = React.useRef<HTMLDivElement>(null);
  const firstFieldRef = React.useRef<HTMLSelectElement>(null);
  const doneRef = React.useRef<HTMLHeadingElement>(null);

  /** Everything inside the sheet a keyboard can land on, in document order. */
  const FOCUSABLE =
    'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

  // Hold the page still behind the sheet, close on Escape, keep Tab inside it,
  // and hand focus in on open and back to the trigger on close. Escape is
  // ignored mid-submit for the same reason the close button is: the request is
  // already in flight.
  //
  // The Tab wrap is not optional decoration. `aria-modal` tells assistive tech
  // the rest of the page is inert, but it does nothing to the tab order, so
  // without this a keyboard user tabs straight out of the dialog and into the
  // department page behind it with no way of knowing they have left.
  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    firstFieldRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (pending) return;
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (e.key !== "Tab") return;

      const sheet = sheetRef.current;
      if (!sheet) return;
      const items = sheet.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (items.length === 0) return;

      const first = items[0];
      const last = items[items.length - 1];
      const here = document.activeElement;
      const inside = here instanceof Node && sheet.contains(here);

      // Wrapping at both ends, and pulling focus back in if it somehow escaped.
      if (e.shiftKey ? here === first || !inside : here === last || !inside) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };

    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, pending]);

  // A successful submit swaps the whole body of the sheet, which unmounts the
  // Submit button focus was sitting on. Focus would land back on <body>, and a
  // screen-reader user would be told nothing about the swap, so move it onto
  // the confirmation heading and let it announce itself.
  React.useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  function close() {
    if (pending) return;
    setOpen(false);
    triggerRef.current?.focus();
  }

  async function submit() {
    setPending(true);
    setError(null);
    const res = await submitNewContent({
      departmentId,
      departmentName,
      moduleId: moduleId === "__new" ? undefined : moduleId,
      newModuleTitle: moduleId === "__new" ? newModule : undefined,
      title,
      summary: summary.trim() || undefined,
      content,
      note: note.trim() || undefined,
    });
    setPending(false);
    if (res.error) setError(res.error);
    else setDone(true);
  }

  // The signed-out form of the trigger. It stands where a button stands, so it
  // gets a 44px target.
  if (!isLoggedIn) {
    return (
      <Link href={loginPath} className="tlink tlink--go text-[15px]">
        <span>Log in to contribute a lesson</span>
        <Arrow />
      </Link>
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setDone(false);
          setError(null);
          setOpen(true);
        }}
        className="btn btn--line btn--sm"
      >
        Contribute a lesson
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgb(20_32_26/0.32)] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="contribute-heading"
            className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-l border border-line bg-surface shadow-overlay"
          >
            <div className="flex min-h-[64px] items-center justify-between gap-3 border-b border-line px-6 py-3 max-sm:px-4">
              <div className="min-w-0">
                <h2 id="contribute-heading" className="h4 truncate">
                  Contribute a lesson
                </h2>
                <p className="small truncate">{departmentName}</p>
              </div>
              <button
                type="button"
                onClick={close}
                disabled={pending}
                className="btn btn--ghost btn--icon shrink-0"
                aria-label="Close"
              >
                <CloseIcon />
              </button>
            </div>

            {done ? (
              <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
                <Led on />
                <h3 ref={doneRef} tabIndex={-1} className="h3 mt-2">
                  Lesson submitted
                </h3>
                <p className="small max-w-[42ch] text-[15px]">
                  An admin reads every submission. If it&rsquo;s accepted it becomes a
                  real lesson in this department, with your name on it.
                </p>
                <button type="button" onClick={close} className="btn btn--ink mt-3">
                  Done
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-6 max-sm:px-4">
                  <div className="field">
                    <label className="field-label" htmlFor="contribute-module">
                      Module
                    </label>
                    <select
                      id="contribute-module"
                      ref={firstFieldRef}
                      value={moduleId}
                      onChange={(e) => setModuleId(e.target.value)}
                      disabled={pending}
                      className="input select"
                    >
                      {modules.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.title}
                        </option>
                      ))}
                      <option value="__new">Propose a new module</option>
                    </select>
                  </div>

                  {moduleId === "__new" && (
                    <div className="field">
                      <label className="field-label" htmlFor="contribute-new-module">
                        New module name
                      </label>
                      <input
                        id="contribute-new-module"
                        value={newModule}
                        onChange={(e) => setNewModule(e.target.value)}
                        disabled={pending}
                        placeholder="Advanced swerve tuning"
                        className="input"
                        maxLength={120}
                      />
                    </div>
                  )}

                  <div className="field">
                    <label className="field-label" htmlFor="contribute-title">
                      Lesson title
                    </label>
                    <input
                      id="contribute-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      disabled={pending}
                      placeholder="Wiring the roboRIO safely"
                      className="input"
                      maxLength={160}
                      aria-describedby="contribute-title-hint"
                    />
                    <p className="hint" id="contribute-title-hint">
                      Name the thing someone would search for, not the topic.
                    </p>
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="contribute-summary">
                      One-line summary <span className="opt-tag">(optional)</span>
                    </label>
                    <input
                      id="contribute-summary"
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      disabled={pending}
                      className="input"
                      maxLength={200}
                    />
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="contribute-content">
                      Lesson content
                    </label>
                    <textarea
                      id="contribute-content"
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      disabled={pending}
                      spellCheck
                      placeholder={"## Overview\n\nWrite the lesson here."}
                      className="input h-[34vh] min-h-[12rem] font-code text-[14px] leading-relaxed"
                      aria-describedby="contribute-content-hint"
                    />
                    <p className="hint" id="contribute-content-hint">
                      Markdown. Headings, lists, tables and code blocks all render.
                    </p>
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="contribute-note">
                      Note to the reviewer <span className="opt-tag">(optional)</span>
                    </label>
                    <input
                      id="contribute-note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      disabled={pending}
                      className="input"
                      maxLength={1000}
                      aria-describedby="contribute-note-hint"
                    />
                    <p className="hint" id="contribute-note-hint">
                      Where the information came from, or what you weren&rsquo;t sure about.
                    </p>
                  </div>

                  {error && (
                    <p className="error" role="alert">
                      {error}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-line px-6 py-3 max-sm:px-4">
                  <button
                    type="button"
                    onClick={close}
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
                    {pending ? "Sending" : "Submit lesson"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
