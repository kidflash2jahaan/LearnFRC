"use client";

import * as React from "react";
import { useEffect, useId, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { CloseIcon } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import {
  deleteToolScenarioAction,
  renameToolScenarioAction,
  saveToolScenarioAction,
} from "@/app/actions/tool-scenarios";
import type { ToolScenario } from "@/lib/app/tool-scenarios";
import {
  MAX_SCENARIOS_PER_TOOL,
  SCENARIO_NAME_MAX,
  SCENARIO_SENTENCES,
  fitScenarioName,
  type ScenarioInputs,
  type ToolSlug,
} from "@/lib/app/tool-scenario-rules";

export type { ToolScenario };

/**
 * "Save scenario" on a /tools calculator, for signed-in people (the
 * calculators render nothing here for anyone else).
 *
 * The button opens a small dialog: a name, already filled in from the
 * calculator's own summary of its inputs and editable before saving, and the
 * scenarios this account has saved for this calculator, each with Load,
 * Rename and Delete. "Saved" only shows once the server has the row. The
 * rules are in src/lib/app/tool-scenarios.ts; the calculator owns what its
 * inputs are and how a loaded set is checked and applied.
 *
 *   <SavedScenarios tool="frc-tipping-calculator" initial={scenarios}
 *     inputs={{ track, wheelbase }} suggestedName="27 x 27 in" onLoad={applyScenario} />
 */
export function SavedScenarios({
  tool,
  initial,
  inputs,
  suggestedName,
  onLoad,
  variant = "ghost",
}: {
  tool: ToolSlug;
  /** This account's scenarios for the tool, read by the page. */
  initial: ToolScenario[];
  /** The calculator's current inputs, as plain JSON. */
  inputs: ScenarioInputs;
  /** The name a new scenario starts with. */
  suggestedName: string;
  /** Applies a saved set to the calculator. It must ignore anything it can't use. */
  onLoad: (inputs: ScenarioInputs) => void;
  /** "ghost" in a frame's bar, "line" beside a dark Print button. */
  variant?: "ghost" | "line";
}) {
  const uid = useId();
  const ids = {
    name: `${uid}-name`,
    hint: `${uid}-hint`,
    err: `${uid}-err`,
    list: `${uid}-list`,
    row: (id: string, what: string) => `${uid}-${what}-${id}`,
  };

  const [scenarios, setScenarios] = useState<ToolScenario[]>(initial);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(null);

  // what the button says for a moment after a save or a load
  const [flash, setFlash] = useState<"Saved" | "Loaded" | null>(null);
  // what screen readers hear: `announce` once the dialog has closed (outside
  // it, the page is hidden from them while it's open), `inDialog` inside it
  const [announce, setAnnounce] = useState("");
  const [inDialog, setInDialog] = useState("");
  const flashTimer = useRef<number | undefined>(undefined);
  const announceTimer = useRef<number | undefined>(undefined);
  const nameRef = useRef<HTMLInputElement>(null);

  // focus to move once the next render is on screen (by element id)
  const pendingFocus = useRef<string | null>(null);
  useEffect(() => {
    const id = pendingFocus.current;
    if (!id) return;
    pendingFocus.current = null;
    const el = document.getElementById(id);
    el?.focus();
    if (el instanceof HTMLInputElement) el.select();
  });

  useEffect(
    () => () => {
      window.clearTimeout(flashTimer.current);
      window.clearTimeout(announceTimer.current);
    },
    []
  );

  const count = scenarios.length;
  const full = count >= MAX_SCENARIOS_PER_TOOL;

  // shows "Saved" or "Loaded" on the button, and says it once the dialog is gone
  function showDone(word: "Saved" | "Loaded", sentence: string): void {
    window.clearTimeout(flashTimer.current);
    window.clearTimeout(announceTimer.current);
    setFlash(word);
    setAnnounce("");
    flashTimer.current = window.setTimeout(() => setFlash(null), 2500);
    announceTimer.current = window.setTimeout(() => setAnnounce(sentence), 150);
  }

  // a fresh start each time it opens: today's numbers, today's name
  function onOpenChange(next: boolean): void {
    if (next) {
      setName(fitScenarioName(suggestedName));
      setSaveError(null);
      setInDialog("");
      setRenamingId(null);
      setConfirmId(null);
      setRowError(null);
    }
    setOpen(next);
  }

  async function save(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const r = await saveToolScenarioAction(tool, name, inputs);
      if (!r.ok) {
        setSaveError(r.error);
        nameRef.current?.focus();
        return;
      }
      setScenarios((prev) => [r.scenario, ...prev.filter((s) => s.id !== r.scenario.id)]);
      setOpen(false);
      showDone("Saved", `Saved as ${r.scenario.name}.`);
    } catch {
      setSaveError(SCENARIO_SENTENCES.save);
    } finally {
      setSaving(false);
    }
  }

  function load(s: ToolScenario): void {
    onLoad(s.inputs);
    setOpen(false);
    showDone("Loaded", `Loaded ${s.name}.`);
  }

  function startRename(s: ToolScenario): void {
    setRenamingId(s.id);
    setRenameValue(s.name);
    setConfirmId(null);
    setRowError(null);
    pendingFocus.current = ids.row(s.id, "rename-input");
  }

  function cancelRename(id: string): void {
    setRenamingId(null);
    setRowError(null);
    pendingFocus.current = ids.row(id, "rename");
  }

  async function rename(e: React.FormEvent, s: ToolScenario): Promise<void> {
    e.preventDefault();
    if (busyId) return;
    setBusyId(s.id);
    setRowError(null);
    try {
      const r = await renameToolScenarioAction(s.id, renameValue);
      if (!r.ok) {
        setRowError({ id: s.id, message: r.error });
        pendingFocus.current = ids.row(s.id, "rename-input");
        return;
      }
      setScenarios((prev) => prev.map((x) => (x.id === s.id ? r.scenario : x)));
      setRenamingId(null);
      setInDialog(`Renamed to ${r.scenario.name}.`);
      pendingFocus.current = ids.row(s.id, "rename");
    } catch {
      setRowError({ id: s.id, message: SCENARIO_SENTENCES.rename });
    } finally {
      setBusyId(null);
    }
  }

  async function remove(s: ToolScenario): Promise<void> {
    if (busyId) return;
    setBusyId(s.id);
    setRowError(null);
    try {
      const r = await deleteToolScenarioAction(s.id);
      if (!r.ok) {
        setRowError({ id: s.id, message: r.error });
        return;
      }
      // focus goes to the next row's Load, or the list's heading
      const i = scenarios.findIndex((x) => x.id === s.id);
      const next = scenarios[i + 1] ?? scenarios[i - 1];
      setScenarios((prev) => prev.filter((x) => x.id !== s.id));
      setConfirmId(null);
      setInDialog(`Deleted ${s.name}.`);
      pendingFocus.current = next ? ids.row(next.id, "load") : ids.list;
    } catch {
      setRowError({ id: s.id, message: SCENARIO_SENTENCES.remove });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Trigger asChild>
          <button type="button" className={`btn btn--${variant} btn--sm print:hidden`}>
            {flash ? (
              <>
                <Led on size="sm" />
                {flash}
              </>
            ) : (
              <>
                Save scenario
                {count > 0 ? (
                  <>
                    <span aria-hidden="true" className="chip min-h-[22px] px-2 text-[12px] tabular-nums">
                      {count}
                    </span>
                    <span className="vh">, {count} saved</span>
                  </>
                ) : null}
              </>
            )}
          </button>
        </DialogPrimitive.Trigger>

        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="palette-backdrop print:hidden" />
          <DialogPrimitive.Content
            className="palette print:hidden"
            aria-describedby={ids.hint}
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              nameRef.current?.focus();
              nameRef.current?.select();
            }}
            onEscapeKeyDown={(e) => {
              // Escape backs out of a rename or a delete before it closes the dialog.
              if (renamingId) {
                e.preventDefault();
                cancelRename(renamingId);
              } else if (confirmId) {
                e.preventDefault();
                setConfirmId(null);
              }
            }}
          >
            <div className="flex flex-none items-center justify-between gap-4 border-b border-line py-1 pl-[22px] pr-1.5 max-sm:pl-[18px]">
              <DialogPrimitive.Title className="text-[17px] font-medium">Save scenario</DialogPrimitive.Title>
              <DialogPrimitive.Close asChild>
                <button type="button" className="btn btn--ghost btn--icon" aria-label="Close">
                  <CloseIcon />
                </button>
              </DialogPrimitive.Close>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-[22px] pb-6 pt-5 max-sm:px-[18px]">
              <form onSubmit={save} noValidate>
                <div className="field">
                  <label className="field-label" htmlFor={ids.name}>
                    Name
                  </label>
                  <div className="flex gap-2 max-sm:flex-col">
                    <input
                      ref={nameRef}
                      id={ids.name}
                      className="input min-w-0 flex-1"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={SCENARIO_NAME_MAX}
                      autoComplete="off"
                      enterKeyHint="done"
                      aria-invalid={saveError ? true : undefined}
                      aria-describedby={saveError ? `${ids.hint} ${ids.err}` : ids.hint}
                    />
                    <button
                      type="submit"
                      className="btn btn--ink btn--sm shrink-0"
                      disabled={saving || full}
                      aria-busy={saving || undefined}
                    >
                      {saving ? "Saving" : "Save"}
                    </button>
                  </div>
                  <p id={ids.hint} className="hint">
                    {full
                      ? SCENARIO_SENTENCES.full
                      : "Keeps every number on this page on your account, so you can load it again later."}
                  </p>
                  {saveError ? (
                    <p id={ids.err} className="error" role="alert">
                      {saveError}
                    </p>
                  ) : null}
                </div>
              </form>

              <section className="mt-8" aria-labelledby={ids.list}>
                <h3
                  id={ids.list}
                  tabIndex={-1}
                  className="flex items-baseline justify-between gap-4 border-b border-line pb-3 outline-none"
                >
                  <span className="h4">Saved for this calculator</span>
                  <span className="small shrink-0 tabular-nums">
                    {count} of {MAX_SCENARIOS_PER_TOOL}
                  </span>
                </h3>

                {count === 0 ? (
                  <p className="small mt-4">Nothing saved yet. Your first one will show up here.</p>
                ) : (
                  <ul className="m-0 list-none p-0">
                    {scenarios.map((s) => (
                      <li
                        key={s.id}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-line py-3 max-sm:grid-cols-1"
                      >
                        {renamingId === s.id ? (
                          <form className="col-span-full grid gap-2" onSubmit={(e) => rename(e, s)} noValidate>
                            <label className="field-label" htmlFor={ids.row(s.id, "rename-input")}>
                              New name
                            </label>
                            <div className="flex gap-2 max-sm:flex-col">
                              <input
                                id={ids.row(s.id, "rename-input")}
                                className="input min-w-0 flex-1"
                                value={renameValue}
                                onChange={(e) => setRenameValue(e.target.value)}
                                maxLength={SCENARIO_NAME_MAX}
                                autoComplete="off"
                                enterKeyHint="done"
                                aria-invalid={rowError?.id === s.id ? true : undefined}
                                aria-describedby={rowError?.id === s.id ? ids.row(s.id, "err") : undefined}
                              />
                              <div className="flex shrink-0 gap-1">
                                <button
                                  type="submit"
                                  className="btn btn--ink btn--sm"
                                  disabled={busyId === s.id}
                                  aria-busy={busyId === s.id || undefined}
                                >
                                  Save name
                                </button>
                                <button type="button" className="btn btn--ghost btn--sm" onClick={() => cancelRename(s.id)}>
                                  Cancel
                                </button>
                              </div>
                            </div>
                          </form>
                        ) : (
                          <>
                            <div className="min-w-0">
                              <p className="break-words text-[15px] font-medium leading-snug">{s.name}</p>
                              {s.createdAt ? (
                                <p className="small mt-0.5">
                                  <time dateTime={s.createdAt}>{whenSaved(s.createdAt)}</time>
                                </p>
                              ) : null}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              <button
                                id={ids.row(s.id, "load")}
                                type="button"
                                className="btn btn--line btn--sm"
                                onClick={() => load(s)}
                                aria-label={`Load ${s.name}`}
                              >
                                Load
                              </button>
                              <button
                                id={ids.row(s.id, "rename")}
                                type="button"
                                className="btn btn--ghost btn--sm"
                                onClick={() => startRename(s)}
                                aria-label={`Rename ${s.name}`}
                              >
                                Rename
                              </button>
                              {confirmId === s.id ? (
                                <button
                                  type="button"
                                  className="btn btn--danger btn--sm"
                                  onClick={() => remove(s)}
                                  disabled={busyId === s.id}
                                  aria-busy={busyId === s.id || undefined}
                                  aria-label={`Delete ${s.name} for good`}
                                >
                                  Delete it
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn--ghost btn--sm"
                                  onClick={() => {
                                    setConfirmId(s.id);
                                    setRowError(null);
                                  }}
                                  aria-label={`Delete ${s.name}`}
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </>
                        )}
                        {rowError?.id === s.id ? (
                          <p id={ids.row(s.id, "err")} className="error col-span-full" role="alert">
                            {rowError.message}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <p className="vh" role="status" aria-live="polite">
                {inDialog}
              </p>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      <span className="vh" role="status" aria-live="polite">
        {announce}
      </span>
    </>
  );
}

const WHEN = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** "Dec 1, 2026, 3:42 PM", in the reader's own time zone. */
function whenSaved(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : WHEN.format(d);
}
