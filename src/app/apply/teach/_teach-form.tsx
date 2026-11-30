"use client";

import * as React from "react";
import { useActionState } from "react";
import Link from "next/link";
import { applyToTeach, type TeachFormState } from "@/app/actions/class-teachers";
import { TEACHER_CODE } from "@/lib/classes/notice";
import { TEACH_DRAFT_MAX_AGE_MS } from "@/lib/classes/teach-draft";
import { useArmed } from "@/components/use-armed";
import { Arrow, Caret, PlusIcon } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import {
  EARLIEST_LISTED_YEAR,
  FIRST_FRC_YEAR,
  FRC_ROLES,
  MAX_SEASONS,
  TEACHER_APPLY_LIMITS,
  TEACH_ANSWERS,
  TEACH_OFTEN,
  wordCount,
  type CatalogGroup,
  type PreviousTeachAnswers,
  type TeachAnswerKey,
} from "@/lib/classes/teacher-rules";

/**
 * The teacher application (the second form, decided Nov 9:
 * teacher-application-spec.md section 3). It asks first whether they've
 * finished a full FRC season; "Not yet" stops it before any writing. Then
 * five sections: FRC experience, what they'd teach, one lesson taught on
 * paper, two situations, and the practical bits and the code.
 *
 * Every question, limit and word floor comes from teacher-rules.ts, the same
 * table submitTeacherApplication checks against, and the server sends every
 * problem at once: they show in a summary at the top (focused, with links to
 * each field) and under each field.
 *
 * EVERY FIELD IS CONTROLLED, and the form is SENT FROM onSubmit inside a
 * transition, not by React's form action. React resets a `<form action={fn}>`
 * after every action it runs, and a reset puts checkboxes, radios and selects
 * back to how they were when they mounted (React keeps only text values in
 * sync with the DOM's defaults), so a refusal would look like it wiped the
 * ticks, the years and the lesson, and a second Send would post the reset
 * DOM. onSubmit calls preventDefault, so React never runs or resets anything;
 * the `action` prop stays only so the form never falls back to a plain GET
 * with the answers in the URL before it hydrates. Enter in a one-line field
 * doesn't send: only the Send button does. One reducer holds the whole form,
 * season rows included.
 *
 * THE DRAFT stays on this device (localStorage, per account), saved 800 ms
 * after a change. Never the name, the reference or the two ticked boxes:
 * family computers are shared, and the boxes are ticked fresh each time. It's
 * read after mount, never during render, so the server's HTML and the first
 * client render match. Storage can be blocked; the form works the same. It's
 * deleted as soon as the server accepts the application (in the action
 * itself: the same answer rebuilds the page without this form, so an effect
 * might never run), and src/lib/classes/teach-draft.ts covers the rest.
 */

const L = TEACHER_APPLY_LIMITS;
const SAVE_MS = 800;

type SeasonRow = { key: number; year: string; earlier: string; team: string; events: string };

type Fields = {
  fullSeason: "" | "yes" | "no";
  seasons: SeasonRow[];
  frcRoles: string[];
  experience: string;
  otherPrograms: string;
  topicIds: string[];
  sampleLessonId: string;
  teachingSample: string;
  samplePlan: string;
  scenarioSafety: string;
  scenarioTeaching: string;
  motivation: string;
  teachOften: string;
  availability: string;
  referenceName: string;
  referenceEmail: string;
  legalName: string;
  codeQuestions: string;
  code: boolean;
  ownWords: boolean;
};

type TextField = Exclude<keyof Fields, "fullSeason" | "seasons" | "frcRoles" | "topicIds" | "code" | "ownWords">;

/** What never goes into the draft. */
const NOT_SAVED = ["legalName", "referenceName", "referenceEmail", "code", "ownWords"] as const;

type Form = {
  fields: Fields;
  nextKey: number;
  /** User edits since load; 0 means nothing to save. */
  rev: number;
  /** A draft is on this device (restored, or saved since). */
  saved: boolean;
  /** The draft was just cleared; false again after the next edit. */
  cleared: boolean;
};

type Action =
  | { type: "text"; name: TextField; value: string }
  | { type: "fullSeason"; value: "yes" | "no" }
  | { type: "box"; name: "code" | "ownWords"; value: boolean }
  | { type: "toggle"; name: "frcRoles" | "topicIds"; id: string; on: boolean }
  | { type: "season"; index: number; part: "year" | "earlier" | "team" | "events"; value: string }
  | { type: "addSeason" }
  | { type: "removeSeason"; index: number }
  | { type: "replace"; fields: Fields; nextKey: number; saved: boolean; cleared?: boolean }
  | { type: "saved" };

/** The module each lesson belongs to, and every module id, from the catalog. */
function catalogIndex(groups: CatalogGroup[]) {
  const lessonModule = new Map<string, string>();
  const modules = new Map<string, { title: string; lessons: { id: string; title: string }[] }>();
  for (const g of groups)
    for (const m of g.modules) {
      modules.set(m.id, { title: m.title, lessons: m.lessons });
      for (const l of m.lessons) lessonModule.set(l.id, m.id);
    }
  return { lessonModule, modules };
}

function reducer(index: ReturnType<typeof catalogIndex>) {
  return (state: Form, a: Action): Form => {
    const f = state.fields;
    const next = (fields: Fields, extra: Partial<Form> = {}): Form => ({
      ...state,
      ...extra,
      fields,
      rev: state.rev + 1,
      cleared: false,
    });
    switch (a.type) {
      case "text":
        return next({ ...f, [a.name]: a.value });
      case "fullSeason":
        return next({ ...f, fullSeason: a.value });
      case "box":
        return next({ ...f, [a.name]: a.value });
      case "toggle": {
        const list = f[a.name];
        if (a.on && a.name === "topicIds" && !list.includes(a.id) && list.length >= L.maxTopicIds) return state;
        const updated = a.on ? (list.includes(a.id) ? list : [...list, a.id]) : list.filter((x) => x !== a.id);
        // Unpicking the sample lesson's module clears the lesson.
        const keepLesson =
          a.name !== "topicIds" || !f.sampleLessonId || updated.includes(index.lessonModule.get(f.sampleLessonId) ?? "");
        return next({ ...f, [a.name]: updated, sampleLessonId: keepLesson ? f.sampleLessonId : "" });
      }
      case "season":
        return next({
          ...f,
          seasons: f.seasons.map((s, i) => (i === a.index ? { ...s, [a.part]: a.value } : s)),
        });
      case "addSeason":
        if (f.seasons.length >= MAX_SEASONS) return state;
        return next(
          { ...f, seasons: [...f.seasons, { key: state.nextKey, year: "", earlier: "", team: "", events: "" }] },
          { nextKey: state.nextKey + 1 }
        );
      case "removeSeason":
        if (f.seasons.length <= 1) return state;
        return next({ ...f, seasons: f.seasons.filter((_, i) => i !== a.index) });
      case "replace":
        // A restore or a clear: not an edit, so it doesn't trigger a save.
        return { fields: a.fields, nextKey: a.nextKey, rev: 0, saved: a.saved, cleared: a.cleared ?? false };
      case "saved":
        return state.saved ? state : { ...state, saved: true };
    }
  };
}

/** A season as the row's two year controls hold it. */
function yearParts(year: number): { year: string; earlier: string } {
  return year >= EARLIEST_LISTED_YEAR ? { year: String(year), earlier: "" } : { year: "earlier", earlier: String(year) };
}

/**
 * What the form opens with: the last application's answers in `again` mode,
 * else the profile's team in row 1. A last application with seasons already
 * answered the full-season question, so its answers show straight away (the
 * server still needs fullSeason=yes on send).
 */
function prefill(
  props: { teamNumber: number | null; previous: PreviousTeachAnswers | null },
  index: ReturnType<typeof catalogIndex>
): Form {
  const p = props.previous;
  const seasons: SeasonRow[] = p?.seasons.length
    ? p.seasons.slice(0, MAX_SEASONS).map((s, i) => ({ key: i, ...yearParts(s.year), team: String(s.team), events: s.events }))
    : [{ key: 0, year: "", earlier: "", team: props.teamNumber ? String(props.teamNumber) : "", events: "" }];
  const topicIds = (p?.topicIds ?? []).filter((id) => index.modules.has(id)).slice(0, L.maxTopicIds);
  const lessonModule = p?.sampleLessonId ? index.lessonModule.get(p.sampleLessonId) : undefined;
  return {
    nextKey: seasons.length,
    rev: 0,
    saved: false,
    cleared: false,
    fields: {
      fullSeason: p?.seasons.length ? "yes" : "",
      seasons,
      frcRoles: (p?.roles ?? []).filter((id) => FRC_ROLES.some((r) => r.id === id)),
      experience: p?.experience ?? "",
      otherPrograms: p?.otherPrograms ?? "",
      topicIds,
      sampleLessonId: p?.sampleLessonId && lessonModule && topicIds.includes(lessonModule) ? p.sampleLessonId : "",
      teachingSample: p?.teachingSample ?? "",
      samplePlan: p?.samplePlan ?? "",
      scenarioSafety: p?.scenarioSafety ?? "",
      scenarioTeaching: p?.scenarioTeaching ?? "",
      motivation: p?.motivation ?? "",
      teachOften: TEACH_OFTEN.some((t) => t.id === p?.teachOften) ? (p?.teachOften as string) : "",
      availability: p?.availability ?? "",
      referenceName: "",
      referenceEmail: "",
      legalName: "",
      codeQuestions: p?.codeQuestions ?? "",
      code: false,
      ownWords: false,
    },
  };
}

/** The saved draft over the prefill. Anything malformed is ignored, field by field. */
function withDraft(base: Form, raw: unknown, index: ReturnType<typeof catalogIndex>): Form | null {
  if (!raw || typeof raw !== "object") return null;
  const d = (raw as { fields?: unknown }).fields;
  if (!d || typeof d !== "object") return null;
  const r = d as Record<string, unknown>;
  const s = (k: string, max = 5000) => (typeof r[k] === "string" ? (r[k] as string).slice(0, max) : undefined);
  const ids = (k: string) => (Array.isArray(r[k]) ? (r[k] as unknown[]).filter((x): x is string => typeof x === "string") : undefined);
  const f: Fields = { ...base.fields };
  const fullSeason = s("fullSeason");
  if (fullSeason === "yes" || fullSeason === "no" || fullSeason === "") f.fullSeason = fullSeason;
  if (Array.isArray(r.seasons) && r.seasons.length) {
    f.seasons = (r.seasons as unknown[]).slice(0, MAX_SEASONS).map((row, i) => {
      const o = (row && typeof row === "object" ? row : {}) as Record<string, unknown>;
      const t = (k: string) => (typeof o[k] === "string" ? (o[k] as string).slice(0, 300) : "");
      return { key: i, year: t("year"), earlier: t("earlier"), team: t("team"), events: t("events") };
    });
  }
  const roles = ids("frcRoles");
  if (roles) f.frcRoles = roles.filter((id) => FRC_ROLES.some((x) => x.id === id));
  const topics = ids("topicIds");
  if (topics) f.topicIds = topics.filter((id) => index.modules.has(id)).slice(0, L.maxTopicIds);
  const lesson = s("sampleLessonId");
  if (lesson !== undefined)
    f.sampleLessonId = f.topicIds.includes(index.lessonModule.get(lesson) ?? "") ? lesson : "";
  for (const k of [
    "experience",
    "otherPrograms",
    "teachingSample",
    "samplePlan",
    "scenarioSafety",
    "scenarioTeaching",
    "motivation",
    "availability",
    "codeQuestions",
  ] as const) {
    const v = s(k);
    if (v !== undefined) f[k] = v;
  }
  const often = s("teachOften");
  if (often !== undefined && (often === "" || TEACH_OFTEN.some((t) => t.id === often))) f.teachOften = often;
  return { fields: f, nextKey: f.seasons.length, rev: 0, saved: true, cleared: false };
}

/** A stored draft whose `savedAt` is older than TEACH_DRAFT_MAX_AGE_MS. */
function staleDraft(raw: unknown, now: number): boolean {
  if (!raw || typeof raw !== "object") return false;
  const at = Date.parse(String((raw as { savedAt?: unknown }).savedAt));
  return Number.isFinite(at) && now - at > TEACH_DRAFT_MAX_AGE_MS;
}

function draftOf(f: Fields) {
  const out: Record<string, unknown> = {
    ...f,
    seasons: f.seasons.map((s) => ({ year: s.year, earlier: s.earlier, team: s.team, events: s.events })),
  };
  for (const k of NOT_SAVED) delete out[k];
  return out;
}

/** Every localStorage call, wrapped: blocked storage just means no draft. */
const store = {
  get(key: string): unknown {
    try {
      const v = window.localStorage.getItem(key);
      return v ? JSON.parse(v) : null;
    } catch {
      return null;
    }
  },
  set(key: string, value: unknown): boolean {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
  remove(key: string) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* storage blocked: nothing was saved */
    }
  },
};

/* ── Where each problem points ─────────────────────────────────────── */

const fieldId = (field: string) => `teach-${field}`;

const SUMMARY_LABELS: Record<string, string> = {
  fullSeason: "Full FRC season",
  seasons: "Your FRC seasons",
  frcRoles: "What you worked on",
  otherPrograms: "Other robotics programs",
  topicIds: "Modules you could teach",
  sampleLessonId: "The lesson you’d teach",
  teachOften: "How often you could teach",
  availability: "When you’re usually free",
  referenceName: "Mentor or coach",
  referenceEmail: "Their email",
  legalName: "Name as your school knows it",
  codeQuestions: "Questions about the code",
  code: "The teacher code",
  ownWords: "Your own words",
  // The written answers by the question the form prints, not the desk's label.
  ...Object.fromEntries(Object.entries(TEACH_ANSWERS).map(([k, a]) => [k, a.question.replace(/\?$/, "")])),
};

/** "Season 2: pick the year." already says where it is. */
const summaryLine = (p: { field: string; error: string }) =>
  p.field.startsWith("season-") || !SUMMARY_LABELS[p.field] ? p.error : `${SUMMARY_LABELS[p.field]}: ${p.error}`;

/** What can take focus inside a group: the module picker's first department, or the first live control. */
const FOCUSABLE_IN_GROUP =
  "summary, input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled])";

/**
 * Focuses a field from the summary: the control itself, or a group's first
 * focusable part (for the module picker, its first department). The lesson
 * select stays disabled until a module is picked, so its link goes to the
 * module picker. A control in a closed drawer can't take focus, so the drawer
 * opens first, and if focus still doesn't land, the group itself takes it.
 */
function jumpTo(e: React.MouseEvent, id: string) {
  let el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  if (id === fieldId("sampleLessonId") && el.matches(":disabled")) el = document.getElementById(fieldId("topicIds")) ?? el;
  const target =
    el.matches("input, select, textarea, button") && !el.matches(":disabled")
      ? el
      : (el.querySelector<HTMLElement>(FOCUSABLE_IN_GROUP) ?? el);
  const drawer = target.tagName === "SUMMARY" ? null : target.closest("details");
  if (drawer && !drawer.open) drawer.open = true;
  el.scrollIntoView({ block: "center" });
  target.focus({ preventScroll: true });
  if (document.activeElement !== target) el.focus({ preventScroll: true });
}

/** Enter in a one-line field would send a half-written form: only the Send button sends. */
function noEnterSend(e: React.KeyboardEvent<HTMLFormElement>) {
  const t = e.target;
  if (
    e.key === "Enter" &&
    !e.nativeEvent.isComposing &&
    t instanceof HTMLInputElement &&
    !["submit", "button", "reset", "image"].includes(t.type)
  )
    e.preventDefault();
}

/* ── Pieces ────────────────────────────────────────────────────────── */

function FieldError({ id, text }: { id: string; text: string | null }) {
  return text ? (
    <p id={`${id}-error`} className="error">
      {text}
    </p>
  ) : null;
}

const describedBy = (...ids: (string | false | null | undefined)[]) => ids.filter(Boolean).join(" ") || undefined;

/**
 * A section's title, as its fieldset's legend. The card around it is the
 * section. A rendered legend sits outside the fieldset's flex box, so the
 * space under it is its own margin, not the fieldset's gap.
 */
function SectionLegend({ title }: { title: string }) {
  return (
    <legend className="mb-6 w-full p-0">
      <h3 className="h3">{title}</h3>
    </legend>
  );
}

/** One section of the form: a card around a borderless fieldset. */
const SECTION = "card";
const SECTION_SET = "m-0 flex min-w-0 flex-col gap-7 border-0 p-0";

function LongAnswer({
  name,
  value,
  onChange,
  onBlur,
  left,
  serverError,
}: {
  name: TeachAnswerKey;
  value: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  left: boolean;
  serverError: string | null;
}) {
  const a = TEACH_ANSWERS[name];
  const id = fieldId(name);
  const n = wordCount(value);
  const under = n < a.minWords;
  // Only once they've started: tabbing past an empty box to read ahead isn't
  // a mistake. The counter shows the floor all along, and the server lists
  // empty answers on send.
  const error =
    serverError ?? (left && under && value.trim() !== "" ? `Write at least ${a.minWords} words. You’re at ${n}.` : null);
  return (
    <div className="field">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <label htmlFor={id} className="field-label max-w-[56ch]">
          {a.question}
        </label>
        <span id={`${id}-count`} className="label inline-flex items-center gap-2 tabular-nums">
          <Led on={!under} size="sm" />
          {under ? `${n} / ${a.minWords} words` : `${n} words, aim for ${a.minWords} to ${a.aimWords}`}
        </span>
      </div>
      {a.situation ? (
        <p id={`${id}-situation`} className="well max-w-[64ch]">
          {a.situation}
        </p>
      ) : null}
      <textarea
        id={id}
        name={name}
        rows={a.rows}
        maxLength={a.maxChars}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-describedby={describedBy(
          a.situation && `${id}-situation`,
          a.hint && `${id}-hint`,
          `${id}-count`,
          error && `${id}-error`
        )}
        aria-invalid={error ? true : undefined}
        className="input"
      />
      {a.hint ? (
        <p id={`${id}-hint`} className="hint max-w-[70ch]">
          {a.hint}
        </p>
      ) : null}
      <FieldError id={id} text={error} />
    </div>
  );
}

function ShortField({
  name,
  label,
  hint,
  placeholder,
  maxLength,
  value,
  onChange,
  error,
  type = "text",
  autoComplete,
  hintId,
}: {
  name: TextField;
  label: string;
  hint?: string;
  placeholder?: string;
  maxLength: number;
  value: string;
  onChange: (v: string) => void;
  error: string | null;
  type?: "text" | "email";
  autoComplete?: string;
  /** A hint shared with another field, printed elsewhere. */
  hintId?: string;
}) {
  const id = fieldId(name);
  return (
    <div className="field content-start">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        maxLength={maxLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-describedby={describedBy(hint && `${id}-hint`, hintId, error && `${id}-error`)}
        aria-invalid={error ? true : undefined}
        className="input"
      />
      {hint ? (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      ) : null}
      <FieldError id={id} text={error} />
    </div>
  );
}

/* ── The form ──────────────────────────────────────────────────────── */

export function TeachForm({
  username,
  teamNumber,
  teamRole,
  again,
  groups,
  codeVersion,
  draftKey,
  previous,
  thisYear,
}: {
  username: string;
  teamNumber: number | null;
  teamRole: string | null;
  again: boolean;
  groups: CatalogGroup[];
  codeVersion: string;
  /** `lf-teach-draft:v2:<user id>`, so two accounts on one computer don't share a draft. */
  draftKey: string;
  /** In `again` mode, the last application's answers (never the name or reference). */
  previous: PreviousTeachAnswers | null;
  /** The server's year, so the year list renders the same on both sides. */
  thisYear: number;
}) {
  const index = React.useMemo(() => catalogIndex(groups), [groups]);
  const reduce = React.useMemo(() => reducer(index), [index]);
  const initial = React.useCallback(() => prefill({ teamNumber, previous }, index), [teamNumber, previous, index]);
  const [form, dispatch] = React.useReducer(reduce, undefined, initial);
  const f = form.fields;

  // Set once the server accepts it, so a save timer still pending can't
  // write the draft back.
  const sent = React.useRef(false);
  const submit = React.useCallback(
    async (prev: TeachFormState, data: FormData): Promise<TeachFormState> => {
      const r = await applyToTeach(prev, data);
      // Here, not in an effect: the same answer rebuilds /apply/teach in its
      // "pending" state, without this form, and an unmounted form runs no
      // effects.
      if (r?.success) {
        sent.current = true;
        store.remove(draftKey);
      }
      return r;
    },
    [draftKey]
  );
  const [state, formAction, isPending] = useActionState<TeachFormState, FormData>(submit, undefined);
  /** Sends without React's form action, which would reset the boxes and selects (see the top). */
  const send = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    React.startTransition(() => formAction(data));
  };
  // "Clear draft" asks twice: armed until a click elsewhere, Escape or 10 seconds.
  const [clearArmed, setClearArmed, clearScope] = useArmed(false);
  const [left, setLeft] = React.useState<string[]>([]);
  // Fields typed in since the last answer from the server: their server
  // error is cleared. Keyed on that answer, so a new one starts fresh.
  const [edited, setEdited] = React.useState<{ for: TeachFormState; fields: string[] }>({ for: undefined, fields: [] });
  const sentRef = React.useRef<HTMLDivElement>(null);
  const summaryRef = React.useRef<HTMLDivElement>(null);

  const problems = React.useMemo(() => state?.problems ?? [], [state]);
  const editedFields = edited.for === state ? edited.fields : [];
  const serverError = (field: string) =>
    editedFields.includes(field) ? null : (problems.find((p) => p.field === field)?.error ?? null);
  const touch = (...fields: string[]) =>
    setEdited((e) => {
      const base = e.for === state ? e.fields : [];
      return { for: state, fields: [...new Set([...base, ...fields])] };
    });
  const leave = (field: string) => setLeft((l) => (l.includes(field) ? l : [...l, field]));
  const text = (name: TextField) => (v: string) => {
    dispatch({ type: "text", name, value: v });
    touch(name);
  };

  // The draft, read once after mount (once per account), never again on a re-render.
  const restoredFor = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (restoredFor.current === draftKey) return;
    restoredFor.current = draftKey;
    const raw = store.get(draftKey);
    if (staleDraft(raw, Date.now())) {
      store.remove(draftKey);
      return;
    }
    const restored = withDraft(initial(), raw, index);
    if (restored) {
      dispatch({ type: "replace", fields: restored.fields, nextKey: restored.nextKey, saved: true });
    }
  }, [draftKey, index, initial]);

  // Saved 800 ms after an edit, while the form is open.
  React.useEffect(() => {
    if (form.rev === 0 || f.fullSeason !== "yes" || state?.success) return;
    const t = window.setTimeout(() => {
      if (sent.current) return;
      if (store.set(draftKey, { savedAt: new Date().toISOString(), fields: draftOf(f) })) dispatch({ type: "saved" });
    }, SAVE_MS);
    return () => window.clearTimeout(t);
  }, [form.rev, f, draftKey, state?.success]);

  React.useEffect(() => {
    if (state?.success) {
      store.remove(draftKey); // already gone (submit); kept as a fallback
      sentRef.current?.focus();
    } else if (state?.error) {
      summaryRef.current?.focus();
    }
  }, [state, draftKey]);

  if (state?.success) {
    return (
      <div ref={sentRef} tabIndex={-1} role="status" className="card">
        <p className="label flex items-center gap-2.5">
          <Led on size="sm" />
          Sent, waiting on a decision
        </p>
        <p className="h3 mt-3">Thank you. It&rsquo;s in.</p>
        <p className="mt-2 max-w-[56ch] text-[16px] leading-[1.6] text-muted">
          A person reads every application, and you&rsquo;ll get an email either way. Until then this page
          says where it stands, and you can withdraw it from here.
        </p>
      </div>
    );
  }

  const record = [teamNumber ? `Team ${teamNumber}` : "Team not set", teamRole || null].filter(Boolean).join(", ");
  const years = Array.from({ length: thisYear - EARLIEST_LISTED_YEAR + 1 }, (_, i) => String(thisYear - i));
  const pickedModules = f.topicIds
    .map((id) => ({ id, ...index.modules.get(id) }))
    .filter((m): m is { id: string; title: string; lessons: { id: string; title: string }[] } => !!m.title);
  const full = f.topicIds.length >= L.maxTopicIds;
  const generalError = state?.error && problems.length === 0 ? state.error : null;

  const clearDraft = () => {
    if (!clearArmed) {
      setClearArmed(true);
      return;
    }
    store.remove(draftKey);
    const fresh = initial();
    // The form stays open (they've already said yes), so this button, which
    // has focus, stays on the page; "Draft cleared." is announced next to it.
    dispatch({
      type: "replace",
      fields: { ...fresh.fields, fullSeason: "yes" },
      nextKey: fresh.nextKey,
      saved: false,
      cleared: true,
    });
    setClearArmed(false);
    setLeft([]);
  };

  return (
    <>
      <div className="card">
        <h3 className="h4">Before you start</h3>
        <p className="mt-3 max-w-[64ch] text-[16px] leading-[1.6]">
          This takes about 30 to 45 minutes. Most of it is writing, and that&rsquo;s on purpose: it&rsquo;s how we
          see how you&rsquo;d teach. Your answers save on this device as you go, so you can stop and come back.
        </p>
        <p className="mt-2 max-w-[64ch] text-[16px] leading-[1.6]">
          Nothing you write here is shown to students or on your profile. Only LearnFRC&rsquo;s reviewers read it.
        </p>
        <p className="mt-5 font-medium">Have these ready:</p>
        <div className="prose mt-2 text-[16px]">
          <ul>
            <li>The FRC seasons you&rsquo;ve done, your team number each year, and the official events you went to.</li>
            <li>One LearnFRC lesson you know well enough to teach.</li>
            <li>If you like, the name and email of a mentor or coach on your team.</li>
          </ul>
        </div>

        <div className="well mt-6">
          <p className="label">What the reviewer sees</p>
          <p className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-[17px] font-medium">@{username}</span>
            <span className="text-[14px] text-muted">{record}</span>
          </p>
          <p className="mt-2 max-w-[60ch] text-muted">
            That line, your answers below and your age group. Your seasons and your reference are seen only by
            LearnFRC&rsquo;s reviewers. Your name goes on your hours letters, which a school can check with the
            letter&rsquo;s code.
          </p>
        </div>
      </div>

      <form action={formAction} onSubmit={send} onKeyDown={noEnterSend} className="mt-6" noValidate>
        {state?.error ? (
          <div
            ref={summaryRef}
            tabIndex={-1}
            role="alert"
            className="mb-6 rounded-l border border-stop bg-stop-soft p-[var(--card-pad)]"
          >
            {generalError ? (
              <p className="flex items-center gap-2.5 font-medium">
                <Led on tone="stop" size="sm" />
                {generalError}
              </p>
            ) : (
              <>
                <p className="flex items-center gap-2.5 font-medium">
                  <Led on tone="stop" size="sm" />
                  Fix {problems.length} {problems.length === 1 ? "thing" : "things"} before sending
                </p>
                <ul className="mt-3 flex flex-col gap-2 pl-[22px]">
                  {problems.map((p) => (
                    <li key={`${p.field}:${p.error}`}>
                      <a
                        href={`#${fieldId(p.field)}`}
                        onClick={(e) => jumpTo(e, fieldId(p.field))}
                        className="link link--ink text-[15px]"
                      >
                        {summaryLine(p)}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        ) : null}

        <fieldset disabled={isPending} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
          <div className={SECTION}>
            <fieldset
              id={fieldId("fullSeason")}
              tabIndex={-1}
              className="field m-0 min-w-0 border-0 p-0"
              aria-describedby={describedBy(`${fieldId("fullSeason")}-hint`, serverError("fullSeason") && `${fieldId("fullSeason")}-error`)}
            >
              <legend className="mb-1.5 p-0">
                <h3 className="h3">Have you finished at least one full FRC season?</h3>
              </legend>
              <p id={`${fieldId("fullSeason")}-hint`} className="hint max-w-[70ch]">
                A full season is a build season plus at least one official event: a regional, a district event, a
                district championship or the FIRST Championship. Off-season events and scrimmages don&rsquo;t count.
                FTC and FLL are great background, but teaching needs at least one FRC season.
              </p>
              <div className="mt-2 flex flex-wrap gap-x-8">
                {(
                  [
                    { value: "yes", label: "Yes" },
                    { value: "no", label: "Not yet" },
                  ] as const
                ).map((o) => (
                  <label key={o.value} className="choice text-[16px] font-medium">
                    <input
                      type="radio"
                      name="fullSeason"
                      value={o.value}
                      className="check"
                      checked={f.fullSeason === o.value}
                      onChange={() => {
                        dispatch({ type: "fullSeason", value: o.value });
                        touch("fullSeason");
                      }}
                    />
                    {o.label}
                  </label>
                ))}
              </div>
              <FieldError id={fieldId("fullSeason")} text={serverError("fullSeason")} />
            </fieldset>
          </div>

          {f.fullSeason === "no" ? (
            <div className="card">
              <h3 className="h4">Not yet</h3>
              <p className="mt-2 max-w-[60ch] text-[16px] leading-[1.6]">
                Teaching opens after your first full FRC season. Come back after your first official event, and
                we&rsquo;d love to hear from you then. Every lesson on LearnFRC is still yours in the meantime.
              </p>
              <Link href="/guides" className="btn btn--line mt-6">
                Browse the guides
              </Link>
            </div>
          ) : null}

          {f.fullSeason === "yes" ? (
            <>
              {/* ── 1. FRC experience ── */}
              <div className={SECTION}>
                <fieldset className={SECTION_SET}>
                  <SectionLegend title="Your FRC experience" />
                  <p className="hint -mt-3 max-w-[70ch]">
                    Only LearnFRC&rsquo;s reviewers see this section. We check your seasons against official event
                    results. None of it shows next to your classes, and your team doesn&rsquo;t have to be on your
                    profile.
                  </p>

                  <fieldset id={fieldId("seasons")} tabIndex={-1} className="field m-0 min-w-0 border-0 p-0">
                    <legend className="field-label mb-1.5 p-0">Your FRC seasons</legend>
                    <p id="teach-events-hint" className="hint">
                      For each season: the year, your team number that year, and the official events you competed
                      at. Name them the way The Blue Alliance does. Leave out off-season events.
                    </p>
                    <FieldError id={fieldId("seasons")} text={serverError("seasons")} />
                    <ol className="mt-2 flex list-none flex-col gap-3 p-0">
                      {f.seasons.map((s, i) => {
                        const n = i + 1;
                        const yid = fieldId(`season-${n}-year`);
                        const tid = fieldId(`season-${n}-team`);
                        const eid = fieldId(`season-${n}-events`);
                        const yErr = serverError(`season-${n}-year`);
                        const tErr = serverError(`season-${n}-team`);
                        const eErr = serverError(`season-${n}-events`);
                        const set = (part: "year" | "earlier" | "team" | "events", field: string) => (value: string) => {
                          dispatch({ type: "season", index: i, part, value });
                          touch(field);
                        };
                        return (
                          <li key={s.key} className="well p-4 sm:p-5">
                            <div className="flex min-h-11 items-center justify-between gap-3">
                              <p className="font-medium">Season {n}</p>
                              {i > 0 ? (
                                <button
                                  type="button"
                                  className="btn btn--ghost btn--sm"
                                  onClick={() => {
                                    dispatch({ type: "removeSeason", index: i });
                                    touch(
                                      ...f.seasons.flatMap((_, j) =>
                                        ["year", "team", "events"].map((p) => `season-${j + 1}-${p}`)
                                      )
                                    );
                                    // This button goes with its row: focus the row above's year.
                                    const above = fieldId(`season-${i}-year`);
                                    window.requestAnimationFrame(() => document.getElementById(above)?.focus());
                                  }}
                                >
                                  Remove<span className="sr-only"> season {n}</span>
                                </button>
                              ) : null}
                            </div>
                            <input type="hidden" name="seasonYear" value={s.year === "earlier" ? s.earlier : s.year} />
                            <div className="mt-2 grid gap-4 sm:grid-cols-[minmax(0,9rem)_minmax(0,9rem)_minmax(0,1fr)]">
                              <div className="field content-start">
                                <label htmlFor={yid} className="field-label">
                                  Year<span className="sr-only">, season {n}</span>
                                </label>
                                <select
                                  id={yid}
                                  value={s.year}
                                  onChange={(e) => set("year", `season-${n}-year`)(e.target.value)}
                                  aria-invalid={yErr ? true : undefined}
                                  aria-describedby={describedBy(yErr && `${yid}-error`)}
                                  className="input select"
                                >
                                  <option value="">Pick</option>
                                  {years.map((y) => (
                                    <option key={y} value={y}>
                                      {y}
                                    </option>
                                  ))}
                                  <option value="earlier">Earlier</option>
                                </select>
                                {s.year === "earlier" ? (
                                  <>
                                    <label htmlFor={`${yid}-earlier`} className="sr-only">
                                      Which year, season {n}
                                    </label>
                                    <input
                                      id={`${yid}-earlier`}
                                      type="number"
                                      inputMode="numeric"
                                      min={FIRST_FRC_YEAR}
                                      max={EARLIEST_LISTED_YEAR - 1}
                                      placeholder="year"
                                      value={s.earlier}
                                      onChange={(e) => set("earlier", `season-${n}-year`)(e.target.value)}
                                      aria-invalid={yErr ? true : undefined}
                                      className="input"
                                    />
                                  </>
                                ) : null}
                                <FieldError id={yid} text={yErr} />
                              </div>
                              <div className="field content-start">
                                <label htmlFor={tid} className="field-label">
                                  Team number<span className="sr-only">, season {n}</span>
                                </label>
                                <input
                                  id={tid}
                                  name="seasonTeam"
                                  type="number"
                                  inputMode="numeric"
                                  min={1}
                                  max={L.teamNumberMax}
                                  value={s.team}
                                  onChange={(e) => set("team", `season-${n}-team`)(e.target.value)}
                                  aria-invalid={tErr ? true : undefined}
                                  aria-describedby={describedBy(tErr && `${tid}-error`)}
                                  className="input"
                                />
                                <FieldError id={tid} text={tErr} />
                              </div>
                              <div className="field content-start">
                                <label htmlFor={eid} className="field-label">
                                  Official events you competed at<span className="sr-only">, season {n}</span>
                                </label>
                                <input
                                  id={eid}
                                  name="seasonEvents"
                                  type="text"
                                  maxLength={L.seasonEventsMax}
                                  placeholder="regionals, districts, championships, by name"
                                  value={s.events}
                                  onChange={(e) => set("events", `season-${n}-events`)(e.target.value)}
                                  aria-invalid={eErr ? true : undefined}
                                  aria-describedby={describedBy("teach-events-hint", eErr && `${eid}-error`)}
                                  className="input"
                                />
                                <FieldError id={eid} text={eErr} />
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                    {f.seasons.length < MAX_SEASONS ? (
                      <div>
                        <button
                          type="button"
                          className="btn btn--line btn--sm mt-1"
                          onClick={() => dispatch({ type: "addSeason" })}
                        >
                          <PlusIcon className="size-4" />
                          Add another season
                        </button>
                      </div>
                    ) : null}
                  </fieldset>

                  <fieldset
                    id={fieldId("frcRoles")}
                    tabIndex={-1}
                    className="field m-0 min-w-0 border-0 p-0"
                    aria-describedby={describedBy(`${fieldId("frcRoles")}-hint`, serverError("frcRoles") && `${fieldId("frcRoles")}-error`)}
                  >
                    <legend className="field-label mb-1.5 p-0">What you worked on</legend>
                    <p id={`${fieldId("frcRoles")}-hint`} className="hint">
                      Tick everything you did a real share of.
                    </p>
                    <ul className="mt-1 grid list-none gap-x-6 p-0 sm:grid-cols-2">
                      {FRC_ROLES.map((r) => (
                        <li key={r.id} className="min-w-0">
                          <label className="choice">
                            <input
                              type="checkbox"
                              name="frcRoles"
                              value={r.id}
                              className="check"
                              checked={f.frcRoles.includes(r.id)}
                              onChange={(e) => {
                                dispatch({ type: "toggle", name: "frcRoles", id: r.id, on: e.target.checked });
                                touch("frcRoles");
                              }}
                            />
                            <span className="min-w-0">{r.label}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                    <FieldError id={fieldId("frcRoles")} text={serverError("frcRoles")} />
                  </fieldset>

                  <LongAnswer
                    name="experience"
                    value={f.experience}
                    onChange={text("experience")}
                    onBlur={() => leave("experience")}
                    left={left.includes("experience")}
                    serverError={serverError("experience")}
                  />

                  <ShortField
                    name="otherPrograms"
                    label="Other robotics programs, optional"
                    hint="FLL, FTC, VEX or anything else. It’s useful background, though it doesn’t count toward the FRC season."
                    maxLength={L.otherProgramsMax}
                    value={f.otherPrograms}
                    onChange={text("otherPrograms")}
                    error={serverError("otherPrograms")}
                  />
                </fieldset>
              </div>

              {/* ── 2. What you'd teach ── */}
              <div className={SECTION}>
                <fieldset className={SECTION_SET}>
                  <SectionLegend title="What you’d teach" />
                  <fieldset
                    id={fieldId("topicIds")}
                    tabIndex={-1}
                    className="field m-0 min-w-0 border-0 p-0"
                    aria-describedby={describedBy(
                      `${fieldId("topicIds")}-hint`,
                      `${fieldId("topicIds")}-count`,
                      serverError("topicIds") && `${fieldId("topicIds")}-error`
                    )}
                  >
                    <legend className="field-label mb-1.5 p-0">Pick 1 to {L.maxTopicIds} LearnFRC modules you could teach</legend>
                    <p id={`${fieldId("topicIds")}-hint`} className="hint">
                      Pick what you know well enough to answer questions on, not everything you&rsquo;ve read.
                    </p>
                    <p id={`${fieldId("topicIds")}-count`} className="label mt-1 flex items-center gap-2.5 tabular-nums">
                      <Led on={f.topicIds.length > 0} size="sm" />
                      {f.topicIds.length} of {L.maxTopicIds} picked{full ? ", untick one to pick another" : ""}
                    </p>
                    <div className="mt-3 rounded-m border border-line">
                      {groups.map((g) => {
                        const inGroup = g.modules.filter((m) => f.topicIds.includes(m.id)).length;
                        return (
                          <details key={g.department} className="group border-t border-line first:border-t-0">
                            <summary className="disclosure min-h-12 gap-3 px-4 text-[15px] focus-visible:outline-offset-[-3px]">
                              <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                                {g.department}
                                {inGroup ? (
                                  <span className="chip chip--go">
                                    <Led on size="sm" />
                                    {inGroup} picked
                                  </span>
                                ) : null}
                              </span>
                              <Caret />
                            </summary>
                            <ul className="grid list-none gap-x-6 px-4 pb-3 sm:grid-cols-2">
                              {g.modules.map((m) => {
                                const on = f.topicIds.includes(m.id);
                                return (
                                  <li key={m.id} className="min-w-0">
                                    <label className="choice">
                                      <input
                                        type="checkbox"
                                        name="topicIds"
                                        value={m.id}
                                        className="check"
                                        checked={on}
                                        disabled={!on && full}
                                        onChange={(e) => {
                                          dispatch({ type: "toggle", name: "topicIds", id: m.id, on: e.target.checked });
                                          touch("topicIds", "sampleLessonId");
                                        }}
                                      />
                                      <span className="min-w-0">{m.title}</span>
                                    </label>
                                  </li>
                                );
                              })}
                            </ul>
                          </details>
                        );
                      })}
                    </div>
                    <FieldError id={fieldId("topicIds")} text={serverError("topicIds")} />
                  </fieldset>
                </fieldset>
              </div>

              {/* ── 3. Teach one lesson ── */}
              <div className={SECTION}>
                <fieldset className={SECTION_SET}>
                  <SectionLegend title="Teach one lesson" />
                  <div className="field">
                    <label htmlFor={fieldId("sampleLessonId")} className="field-label">
                      The lesson you&rsquo;d teach
                    </label>
                    <select
                      id={fieldId("sampleLessonId")}
                      name="sampleLessonId"
                      value={f.sampleLessonId}
                      disabled={pickedModules.length === 0}
                      onChange={(e) => {
                        dispatch({ type: "text", name: "sampleLessonId", value: e.target.value });
                        touch("sampleLessonId");
                      }}
                      aria-invalid={serverError("sampleLessonId") ? true : undefined}
                      aria-describedby={describedBy(
                        `${fieldId("sampleLessonId")}-hint`,
                        serverError("sampleLessonId") && `${fieldId("sampleLessonId")}-error`
                      )}
                      className="input select"
                    >
                      <option value="">{pickedModules.length ? "Pick a lesson" : "Pick a module above first"}</option>
                      {pickedModules.map((m) => (
                        <optgroup key={m.id} label={m.title}>
                          {m.lessons.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.title}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    <p id={`${fieldId("sampleLessonId")}-hint`} className="hint">
                      One lesson from a module you picked. The next two answers are about this lesson.
                    </p>
                    <FieldError id={fieldId("sampleLessonId")} text={serverError("sampleLessonId")} />
                  </div>

                  <LongAnswer
                    name="teachingSample"
                    value={f.teachingSample}
                    onChange={text("teachingSample")}
                    onBlur={() => leave("teachingSample")}
                    left={left.includes("teachingSample")}
                    serverError={serverError("teachingSample")}
                  />
                  <LongAnswer
                    name="samplePlan"
                    value={f.samplePlan}
                    onChange={text("samplePlan")}
                    onBlur={() => leave("samplePlan")}
                    left={left.includes("samplePlan")}
                    serverError={serverError("samplePlan")}
                  />
                </fieldset>
              </div>

              {/* ── 4. Two situations ── */}
              <div className={SECTION}>
                <fieldset className={SECTION_SET}>
                  <SectionLegend title="Two situations" />
                  <div className="well">
                    <p className="font-medium">The teacher code</p>
                    <div className="prose mt-2.5 text-[15px]">
                      <ul>
                        {TEACHER_CODE.map((rule) => (
                          <li key={rule}>{rule}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <p className="max-w-[64ch] text-[16px] leading-[1.6]">
                    There&rsquo;s no single right answer. Tell us what you&rsquo;d actually do and say.
                  </p>
                  <LongAnswer
                    name="scenarioSafety"
                    value={f.scenarioSafety}
                    onChange={text("scenarioSafety")}
                    onBlur={() => leave("scenarioSafety")}
                    left={left.includes("scenarioSafety")}
                    serverError={serverError("scenarioSafety")}
                  />
                  <LongAnswer
                    name="scenarioTeaching"
                    value={f.scenarioTeaching}
                    onChange={text("scenarioTeaching")}
                    onBlur={() => leave("scenarioTeaching")}
                    left={left.includes("scenarioTeaching")}
                    serverError={serverError("scenarioTeaching")}
                  />
                </fieldset>
              </div>

              {/* ── 5. Why, when, and sign it ── */}
              <div className={SECTION}>
                <fieldset className={SECTION_SET}>
                  <SectionLegend title="Why, when, and sign it" />
                  <LongAnswer
                    name="motivation"
                    value={f.motivation}
                    onChange={text("motivation")}
                    onBlur={() => leave("motivation")}
                    left={left.includes("motivation")}
                    serverError={serverError("motivation")}
                  />

                  <fieldset
                    id={fieldId("teachOften")}
                    tabIndex={-1}
                    className="field m-0 min-w-0 border-0 p-0"
                    aria-describedby={describedBy(
                      `${fieldId("teachOften")}-hint`,
                      serverError("teachOften") && `${fieldId("teachOften")}-error`
                    )}
                  >
                    <legend className="field-label mb-1.5 p-0">About how often could you teach?</legend>
                    <p id={`${fieldId("teachOften")}-hint`} className="hint">
                      You pick your own class times. This just helps us plan.
                    </p>
                    <div className="mt-1 flex flex-col">
                      {TEACH_OFTEN.map((t) => (
                        <label key={t.id} className="choice">
                          <input
                            type="radio"
                            name="teachOften"
                            value={t.id}
                            className="check"
                            checked={f.teachOften === t.id}
                            onChange={() => {
                              dispatch({ type: "text", name: "teachOften", value: t.id });
                              touch("teachOften");
                            }}
                          />
                          {t.label}
                        </label>
                      ))}
                    </div>
                    <FieldError id={fieldId("teachOften")} text={serverError("teachOften")} />
                  </fieldset>

                  <ShortField
                    name="availability"
                    label="When you’re usually free, optional"
                    placeholder="weekday evenings, Pacific time"
                    maxLength={L.availabilityMax}
                    value={f.availability}
                    onChange={text("availability")}
                    error={serverError("availability")}
                  />

                  <div className="flex flex-col gap-2">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <ShortField
                        name="referenceName"
                        label="A mentor or coach on your team, optional"
                        maxLength={L.referenceNameMax}
                        value={f.referenceName}
                        onChange={text("referenceName")}
                        error={serverError("referenceName")}
                        hintId="teach-reference-hint"
                      />
                      <ShortField
                        name="referenceEmail"
                        type="email"
                        label="Their email, optional"
                        maxLength={L.referenceEmailMax}
                        value={f.referenceEmail}
                        onChange={text("referenceEmail")}
                        error={serverError("referenceEmail")}
                        hintId="teach-reference-hint"
                      />
                    </div>
                    <p id="teach-reference-hint" className="hint max-w-[70ch]">
                      An adult on your FRC team, not a parent. It helps if your seasons are hard to check. We&rsquo;d
                      only email them if we can&rsquo;t confirm your seasons from event results, and only to ask
                      whether you were on the team. Students never see this.
                    </p>
                  </div>

                  <ShortField
                    name="legalName"
                    label="Name as your school knows it"
                    hint="This goes on your hours letters, and you can’t change it yourself later. Students never see it. They see your username."
                    maxLength={L.legalNameMax}
                    value={f.legalName}
                    onChange={text("legalName")}
                    error={serverError("legalName")}
                    autoComplete="name"
                  />

                  <div className="field">
                    <label htmlFor={fieldId("codeQuestions")} className="field-label">
                      Anything in the teacher code you&rsquo;d find hard to follow, or a question about it? Optional
                    </label>
                    <textarea
                      id={fieldId("codeQuestions")}
                      name="codeQuestions"
                      rows={3}
                      maxLength={L.codeQuestionsMax}
                      value={f.codeQuestions}
                      onChange={(e) => text("codeQuestions")(e.target.value)}
                      aria-invalid={serverError("codeQuestions") ? true : undefined}
                      aria-describedby={describedBy(
                        `${fieldId("codeQuestions")}-hint`,
                        serverError("codeQuestions") && `${fieldId("codeQuestions")}-error`
                      )}
                      className="input min-h-[5.5rem]"
                    />
                    <p id={`${fieldId("codeQuestions")}-hint`} className="hint">
                      Asking won&rsquo;t count against you.
                    </p>
                    <FieldError id={fieldId("codeQuestions")} text={serverError("codeQuestions")} />
                  </div>

                  <div className="field border-t border-line pt-6">
                    <label className="choice font-medium">
                      <input
                        id={fieldId("code")}
                        type="checkbox"
                        name="code"
                        value={codeVersion}
                        className="check"
                        checked={f.code}
                        onChange={(e) => {
                          dispatch({ type: "box", name: "code", value: e.target.checked });
                          touch("code");
                        }}
                        aria-invalid={serverError("code") ? true : undefined}
                        aria-describedby={describedBy(serverError("code") && `${fieldId("code")}-error`)}
                      />
                      I&rsquo;ve read the teacher code and agree to it.
                    </label>
                    <FieldError id={fieldId("code")} text={serverError("code")} />
                  </div>

                  <div className="field -mt-4">
                    <label className="choice font-medium">
                      <input
                        id={fieldId("ownWords")}
                        type="checkbox"
                        name="ownWords"
                        value="yes"
                        className="check"
                        checked={f.ownWords}
                        onChange={(e) => {
                          dispatch({ type: "box", name: "ownWords", value: e.target.checked });
                          touch("ownWords");
                        }}
                        aria-invalid={serverError("ownWords") ? true : undefined}
                        aria-describedby={describedBy(
                          `${fieldId("ownWords")}-hint`,
                          serverError("ownWords") && `${fieldId("ownWords")}-error`
                        )}
                      />
                      I wrote these answers myself.
                    </label>
                    <p id={`${fieldId("ownWords")}-hint`} className="hint max-w-[70ch] pl-[34px]">
                      Checking facts in lessons or the docs is fine. We don&rsquo;t run AI detectors. We read for how
                      you explain things.
                    </p>
                    <FieldError id={fieldId("ownWords")} text={serverError("ownWords")} />
                  </div>
                </fieldset>
              </div>

              <div className="flex flex-col gap-4 pt-4">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  <button type="submit" className="btn btn--go btn--lg" disabled={isPending} aria-busy={isPending}>
                    {isPending ? "Sending" : again ? "Send it again" : "Send the application"}
                    {isPending ? null : <Arrow />}
                  </button>
                  <span className="small">You&rsquo;ll get an email when it&rsquo;s decided.</span>
                </div>
                <p className="small max-w-[62ch]">
                  We keep it 180 days if it&rsquo;s turned down or withdrawn, and while your account exists if
                  it&rsquo;s accepted. A reference&rsquo;s name and email are deleted once it&rsquo;s decided or
                  withdrawn.
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4">
                  {form.saved ? (
                    <span className="label flex items-center gap-2.5">
                      <Led on size="sm" />
                      Saved on this device.
                    </span>
                  ) : null}
                  <button
                    type="button"
                    className={clearArmed ? "btn btn--danger btn--sm" : "btn btn--ghost btn--sm"}
                    onClick={clearDraft}
                    {...clearScope}
                  >
                    {clearArmed ? "Press again to clear" : "Clear draft"}
                  </button>
                  <span role="status" className="label">
                    {form.cleared ? "Draft cleared." : ""}
                  </span>
                </div>
              </div>
            </>
          ) : null}
        </fieldset>
      </form>
    </>
  );
}
