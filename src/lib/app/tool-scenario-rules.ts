/**
 * Saved calculator scenarios: the pure rules.
 *
 * No imports and no `server-only`, so `node --test` runs them and the
 * calculators use the readers at the bottom to apply a saved scenario. The
 * database work is in ./tool-scenarios.ts. The table
 * (supabase/migrations/20261201130000_tool_scenarios.sql) checks the same
 * slugs, the name length, an 8192-byte ceiling on the stored inputs and the
 * cap, as the backstop.
 */

/** The six calculators under /tools, by their URL slug. */
export const TOOL_SLUGS = [
  "frc-tipping-calculator",
  "frc-gear-ratio-calculator",
  "frc-budget-calculator",
  "frc-current-budget",
  "frc-wire-gauge-calculator",
  "frc-deflection-calculator",
] as const;

export type ToolSlug = (typeof TOOL_SLUGS)[number];

/** Per account, per calculator. The table's cap trigger holds the same number. */
export const MAX_SCENARIOS_PER_TOOL = 25;

/** Characters, as Postgres counts them (code points). */
export const SCENARIO_NAME_MAX = 60;

/**
 * UTF-8 bytes of the inputs as JSON text. The table allows 8192 bytes of
 * jsonb, and jsonb spends a few more bytes per value than the text does, so
 * this leaves it room.
 */
export const SCENARIO_INPUTS_MAX_BYTES = 6000;

/**
 * How deep the inputs may nest: an object of lists of objects of lists of
 * objects, which is the current budget's mechanisms and their motors.
 */
const MAX_DEPTH = 5;

export const SCENARIO_SENTENCES = {
  tool: "This calculator can't save scenarios.",
  nameMissing: "Give the scenario a name.",
  nameLong: `Keep the name to ${SCENARIO_NAME_MAX} characters.`,
  inputs: "Those numbers couldn't be saved. Reload the page and try again.",
  tooBig: "That's too much to save as one scenario. Remove a few rows and try again.",
  full: `You've saved ${MAX_SCENARIOS_PER_TOOL} scenarios for this calculator. Delete one to save another.`,
  notFound: "That scenario isn't on your account any more.",
  rate: "That's a lot of saving in an hour. Try again in a bit.",
  list: "Couldn't load your saved scenarios. Reload the page to try again.",
  save: "Couldn't save that. Try again.",
  rename: "Couldn't rename that. Try again.",
  remove: "Couldn't delete that. Try again.",
  signedOut: "Sign in to save scenarios.",
} as const;

/** A JSON value as a calculator stores it. */
export type ScenarioValue =
  | string
  | number
  | boolean
  | null
  | ScenarioValue[]
  | { [key: string]: ScenarioValue };

/** A calculator's inputs: always an object at the top. */
export type ScenarioInputs = { [key: string]: ScenarioValue };

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

/** Whether `value` is one of the six calculator slugs. */
export function isToolSlug(value: unknown): value is ToolSlug {
  return typeof value === "string" && (TOOL_SLUGS as readonly string[]).includes(value);
}

/** A plain object (not null, not an array), or null. */
export function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null ? (value as Record<string, unknown>) : null;
}

/** Control characters out, runs of whitespace to one space, ends trimmed. */
function tidy(text: string): string {
  return text.replace(/\p{Cc}/gu, " ").replace(/\s+/g, " ").trim();
}

/** Length in code points, the way Postgres's char_length counts. */
function chars(text: string): number {
  return Array.from(text).length;
}

/** A scenario name as typed: tidied, then 1 to 60 characters. */
export function checkScenarioName(raw: unknown): Checked<string> {
  if (typeof raw !== "string") return { ok: false, error: SCENARIO_SENTENCES.nameMissing };
  const name = tidy(raw);
  if (!name) return { ok: false, error: SCENARIO_SENTENCES.nameMissing };
  if (chars(name) > SCENARIO_NAME_MAX) return { ok: false, error: SCENARIO_SENTENCES.nameLong };
  return { ok: true, value: name };
}

/**
 * A suggested name that always passes checkScenarioName: tidied and cut to
 * 60 characters, or `fallback` when nothing is left.
 */
export function fitScenarioName(text: string, fallback = "My scenario"): string {
  const name = tidy(text);
  if (!name) return fallback;
  const cut = Array.from(name).slice(0, SCENARIO_NAME_MAX).join("").trim();
  return cut || fallback;
}

/** UTF-8 bytes of a value as JSON text. */
export function scenarioInputBytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value) ?? "").length;
}

// true when `value` is plain JSON no deeper than MAX_DEPTH
function isPlainJson(value: unknown, depth: number): boolean {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (depth >= MAX_DEPTH) return false;
  if (Array.isArray(value)) return value.every((v) => isPlainJson(v, depth + 1));
  const rec = asRecord(value);
  if (!rec) return false;
  return Object.values(rec).every((v) => isPlainJson(v, depth + 1));
}

/**
 * A calculator's inputs as sent: an object of plain JSON (strings, finite
 * numbers, booleans, null, lists and objects, five levels at most), no more
 * than 6000 bytes as JSON. Returns a fresh copy.
 */
export function checkScenarioInputs(raw: unknown): Checked<ScenarioInputs> {
  if (!asRecord(raw) || !isPlainJson(raw, 0)) return { ok: false, error: SCENARIO_SENTENCES.inputs };
  if (scenarioInputBytes(raw) > SCENARIO_INPUTS_MAX_BYTES) {
    return { ok: false, error: SCENARIO_SENTENCES.tooBig };
  }
  return { ok: true, value: JSON.parse(JSON.stringify(raw)) as ScenarioInputs };
}

/* ------------------------------------------------------------------ *
 * Readers, for applying a saved scenario to a calculator.
 *
 * Saved data can be old (a field renamed since), or not from this page at
 * all, so every reader returns undefined for anything missing, of the wrong
 * kind or out of range, and the calculator keeps its current value for that
 * field. None of them throws.
 * ------------------------------------------------------------------ */

/** A finite number within [min, max], from a number or a numeric string. */
export function readNumber(src: unknown, key: string, min: number, max: number): number | undefined {
  const v = asRecord(src)?.[key];
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
}

/**
 * A number held as typed text (most calculator fields are), within
 * [min, max]. An empty string comes back as is, since a cleared field is a
 * state the calculator already handles.
 */
export function readNumberText(src: unknown, key: string, min: number, max: number): string | undefined {
  const v = asRecord(src)?.[key];
  if (typeof v === "string") {
    const t = v.trim();
    if (t === "") return "";
    if (t.length > 24) return undefined;
    const n = Number(t);
    return Number.isFinite(n) && n >= min && n <= max ? t : undefined;
  }
  if (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max) return String(v);
  return undefined;
}

/** One of `allowed`, exactly. */
export function readChoice<T extends string | number>(
  src: unknown,
  key: string,
  allowed: readonly T[],
): T | undefined {
  const v = asRecord(src)?.[key];
  return (allowed as readonly unknown[]).includes(v) ? (v as T) : undefined;
}

/** A true or a false. */
export function readBoolean(src: unknown, key: string): boolean | undefined {
  const v = asRecord(src)?.[key];
  return typeof v === "boolean" ? v : undefined;
}

/** A string of at most `maxLength` characters. */
export function readText(src: unknown, key: string, maxLength: number): string | undefined {
  const v = asRecord(src)?.[key];
  return typeof v === "string" && chars(v) <= maxLength ? v : undefined;
}

/** A list, cut to its first `maxItems` entries. */
export function readList(src: unknown, key: string, maxItems: number): unknown[] | undefined {
  const v = asRecord(src)?.[key];
  return Array.isArray(v) ? v.slice(0, maxItems) : undefined;
}

/* ------------------------------------------------------------------ *
 * Saved keys that changed with the 2027 control system. They live here,
 * not in the calculators, so node --test can check old scenarios load.
 * ------------------------------------------------------------------ */

/**
 * The budget calculator's control system choice. "bundle3230" was the
 * AndyMark bundle with a roboRIO, which isn't legal as the main controller
 * at official 2027 events, so it loads as the bundle without one.
 */
export function readElectronicsPath(src: unknown): "fullNew" | "bundle2750" | "own" | undefined {
  const v = readChoice(src, "electronicsPath", ["fullNew", "bundle3230", "bundle2750", "own"] as const);
  return v === "bundle3230" ? "bundle2750" : v;
}

/** Spare Systemcores in the budget. Scenarios saved before 2027 have none, so it's 0. */
export function readSpareSystemcoreQty(src: unknown): number {
  return readNumber(src, "spareSystemcoreQty", 0, 200) ?? 0;
}

/**
 * The current budget's robot controller. The key stays "rorio" so older
 * scenarios ("2.0", "1.0") still load; "systemcore" was added for 2027.
 */
export function readController(src: unknown): "systemcore" | "2.0" | "1.0" | undefined {
  return readChoice(src, "rorio", ["systemcore", "2.0", "1.0"] as const);
}
