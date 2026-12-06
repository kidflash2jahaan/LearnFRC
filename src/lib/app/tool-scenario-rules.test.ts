import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  MAX_SCENARIOS_PER_TOOL,
  SCENARIO_INPUTS_MAX_BYTES,
  SCENARIO_NAME_MAX,
  SCENARIO_SENTENCES,
  TOOL_SLUGS,
  checkScenarioInputs,
  checkScenarioName,
  fitScenarioName,
  isToolSlug,
  readBoolean,
  readChoice,
  readController,
  readElectronicsPath,
  readList,
  readNumber,
  readNumberText,
  readSpareSystemcoreQty,
  readText,
  type ToolSlug,
} from "./tool-scenario-rules.ts";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const MIGRATION = "supabase/migrations/20261201130000_tool_scenarios.sql";

// the slugs are the calculators' own folders under /tools
test("every tool slug is a calculator folder, and every calculator has a slug", () => {
  const folders = readdirSync(join(ROOT, "src/app/tools"), { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(ROOT, "src/app/tools", e.name, "_calculator.tsx")))
    .map((e) => e.name)
    .sort();
  assert.deepEqual([...TOOL_SLUGS].sort(), folders);
});

test("isToolSlug takes the six slugs and nothing else", () => {
  assert.ok(isToolSlug("frc-tipping-calculator"));
  assert.ok(isToolSlug("frc-current-budget"));
  assert.equal(isToolSlug("frc-tipping"), false);
  assert.equal(isToolSlug(""), false);
  assert.equal(isToolSlug(null), false);
  assert.equal(isToolSlug(42), false);
});

// the table checks the same limits, so the two can't drift apart quietly
test("the migration checks the same slugs, name length and cap", () => {
  const sql = read(MIGRATION);
  for (const slug of TOOL_SLUGS) assert.match(sql, new RegExp(`'${slug}'`));
  assert.match(sql, new RegExp(`char_length\\(name\\) between 1 and ${SCENARIO_NAME_MAX}`));
  assert.match(sql, new RegExp(`if n >= ${MAX_SCENARIOS_PER_TOOL} then`));
  const dbBytes = Number(/pg_column_size\(inputs\) <= (\d+)/.exec(sql)?.[1]);
  assert.ok(SCENARIO_INPUTS_MAX_BYTES < dbBytes);
});

test("a name is tidied and kept to 1 to 60 characters", () => {
  assert.deepEqual(checkScenarioName("  Week 3   drive  "), { ok: true, value: "Week 3 drive" });
  assert.deepEqual(checkScenarioName("tab\there\nnewline"), { ok: true, value: "tab here newline" });
  assert.deepEqual(checkScenarioName("   "), { ok: false, error: SCENARIO_SENTENCES.nameMissing });
  assert.deepEqual(checkScenarioName(undefined), { ok: false, error: SCENARIO_SENTENCES.nameMissing });
  assert.deepEqual(checkScenarioName(7), { ok: false, error: SCENARIO_SENTENCES.nameMissing });
  assert.equal(checkScenarioName("x".repeat(60)).ok, true);
  assert.deepEqual(checkScenarioName("x".repeat(61)), { ok: false, error: SCENARIO_SENTENCES.nameLong });
});

// Postgres counts code points, so 60 emoji is 60 characters, not 120
test("name length counts characters the way Postgres does", () => {
  assert.equal(checkScenarioName("⚙️".repeat(30)).ok, true);
  assert.equal(checkScenarioName("🤖".repeat(60)).ok, true);
  assert.equal(checkScenarioName("🤖".repeat(61)).ok, false);
});

test("a suggested name always passes the name check", () => {
  assert.equal(fitScenarioName("  27 x 27 in,  CoG 13 in "), "27 x 27 in, CoG 13 in");
  assert.equal(fitScenarioName(""), "My scenario");
  assert.equal(fitScenarioName("   ", "Gear ratio"), "Gear ratio");
  const long = fitScenarioName("a".repeat(80));
  assert.equal(long.length, 60);
  assert.equal(checkScenarioName(long).ok, true);
  assert.equal(checkScenarioName(fitScenarioName("🤖".repeat(90))).ok, true);
});

test("inputs must be an object of plain JSON", () => {
  const ok = checkScenarioInputs({ track: "27", unit: "in", on: true, n: 2, none: null, list: [{ a: "1" }] });
  assert.equal(ok.ok, true);
  for (const bad of [null, [], "x", 3, [{ a: 1 }], new Date(), { f: () => 1 }, { n: Number.NaN }, { n: Infinity }, { u: undefined }]) {
    assert.deepEqual(checkScenarioInputs(bad), { ok: false, error: SCENARIO_SENTENCES.inputs }, String(bad));
  }
});

test("inputs nest five levels at most", () => {
  assert.equal(checkScenarioInputs({ a: [{ b: ["deep"] }] }).ok, true);
  assert.equal(checkScenarioInputs({ a: [{ b: [{ c: "deepest" }] }] }).ok, true);
  assert.equal(checkScenarioInputs({ a: [{ b: [{ c: ["too deep"] }] }] }).ok, false);
  assert.equal(checkScenarioInputs({ a: [{ b: [{ c: { d: 1 } }] }] }).ok, false);
});

// a calculator's scenarioInputs block, as written in its source
function scenarioBlock(slug: ToolSlug): string {
  const src = read(`src/app/tools/${slug}/_calculator.tsx`);
  const start = src.indexOf("const scenarioInputs: ScenarioInputs = {");
  assert.ok(start >= 0, `${slug} has no scenarioInputs`);
  let depth = 0;
  for (let i = src.indexOf("{", start); i < src.length; i++) {
    if ("([{".includes(src[i])) depth++;
    if (")]}".includes(src[i]) && --depth === 0) return src.slice(start, i + 1);
  }
  throw new Error(`${slug}: scenarioInputs never closes`);
}

// the top-level keys of that block
function topKeys(block: string): string[] {
  const keys: string[] = [];
  let depth = 0;
  let item = "";
  for (const ch of block.slice(block.indexOf("{") + 1)) {
    if (depth === 0 && (ch === "," || ch === "}")) {
      const key = /^\s*([A-Za-z_$][\w$]*)/.exec(item)?.[1];
      if (key) keys.push(key);
      item = "";
      if (ch === "}") break;
      continue;
    }
    if ("([{".includes(ch)) depth++;
    if (")]}".includes(ch)) depth--;
    item += ch;
  }
  return keys.sort();
}

// every key of the objects inside a value, at any depth
function nestedKeys(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(nestedKeys);
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) => [k, ...nestedKeys(v)]);
  }
  return [];
}

// a motor in the current budget, as its scenarioInputs writes one
const motor = (motorKey: string, limit: string, branch: number) => ({ motorKey, mode: "limit", limit, branch });

/** Each calculator's inputs at its defaults, in the shape it saves them. */
const CALCULATOR_INPUTS: Record<ToolSlug, Record<string, unknown>> = {
  "frc-tipping-calculator": {
    lengthUnit: "in",
    massUnit: "lb",
    track: "27",
    wheelbase: "27",
    cog: "13",
    weight: "125",
    muPresetKey: "roughtop",
    mu: "1.1",
    drivenFrac: "1.0",
    yOff: "0",
    xOff: "0",
  },
  "frc-gear-ratio-calculator": {
    mode: "drivetrain",
    presetKey: "kop",
    motorKey: "cim",
    count: "2",
    stageInput: "teeth",
    stages: [
      { driving: "14", driven: "50", ratio: "3.57" },
      { driving: "16", driven: "48", ratio: "3" },
    ],
    eff: "90",
    wheel: "6",
    weight: "120",
    mu: "1.1",
    weightFrac: "100",
    derate: "85",
    arm: "24",
    limit: "40",
    voc: "12.5",
    rInt: "0.015",
  },
  "frc-budget-calculator": {
    teamType: "rookie",
    programModel: "regional",
    addlRegionals: 0,
    districtEvents: 2,
    districtFee: 3000,
    attendDistrictChamps: false,
    districtChampsFee: 0,
    attendFirstChamps: false,
    champsFee: 5000,
    grants: 0,
    drivetrainChoice: "kop",
    swerveCost: 0,
    electronicsPath: "fullNew",
    spareSystemcoreQty: 0,
    batteryQty: 2,
    consumables: 500,
    neoQty: 4,
    krakenQty: 0,
    otherMotorQty: 0,
    otherMotorUnit: 0,
    toolsCost: 0,
    travelPerEvent: 0,
    sparesOther: 0,
    teamSize: 0,
  },
  "frc-current-budget": {
    rorio: "systemcore",
    brownout2: "6.75",
    vOc: "12.5",
    rInt: 0.015,
    mechanisms: [
      { name: "Drivetrain", running: true, motors: [1, 2, 3, 4].map(() => motor("kraken-trap", "40", 40)) },
      { name: "Intake", running: false, motors: [motor("neo", "30", 30)] },
      { name: "Elevator", running: false, motors: [motor("falcon500", "40", 40), motor("falcon500", "40", 40)] },
    ],
  },
  "frc-wire-gauge-calculator": {
    current: "40",
    length: "10",
    lengthUnit: "ft",
    gauge: 12,
    circuitId: "b40",
    strandedWarm: true,
    targetPct: "5",
    tempC: "20",
    systemVoltage: "12",
    alpha: "0.00393",
    upliftLowPct: "2",
    upliftHighPct: "5",
  },
  "frc-deflection-calculator": {
    lengthUnit: "in",
    forceUnit: "lb",
    materialKey: "6061",
    customE: "68.9",
    yieldMPa: "276",
    support: "cantilever",
    loadType: "point",
    length: "20",
    load: "15",
    sectionKey: "1x1",
    secB: "1",
    secH: "1",
    secWall: "0.0625",
    secD: "1",
    secI: "0.05",
  },
};

// the samples above must match what each calculator really sends
test("each calculator's sample has the keys its scenarioInputs writes", () => {
  for (const slug of TOOL_SLUGS) {
    const block = scenarioBlock(slug);
    const sample = CALCULATOR_INPUTS[slug];
    assert.deepEqual(Object.keys(sample).sort(), topKeys(block), slug);
    for (const key of nestedKeys(Object.values(sample))) {
      assert.match(block, new RegExp(`\\b${key}\\b`), `${slug}: ${key}`);
    }
  }
});

test("every calculator's own inputs pass the inputs check", () => {
  for (const slug of TOOL_SLUGS) {
    const sample = CALCULATOR_INPUTS[slug];
    assert.deepEqual(checkScenarioInputs(sample), { ok: true, value: sample }, slug);
  }
});

// a big robot still fits: 10 mechanisms of 4 motors, every name at the cap
test("a full current budget fits in one scenario", () => {
  const mechanisms = Array.from({ length: 10 }, () => ({
    name: "m".repeat(60),
    running: true,
    motors: [1, 2, 3, 4].map(() => motor("kraken-trap", "40", 40)),
  }));
  const r = checkScenarioInputs({ ...CALCULATOR_INPUTS["frc-current-budget"], mechanisms });
  assert.equal(r.ok, true);
});

test("inputs over the byte limit are refused as too big", () => {
  const fits = { s: "x".repeat(SCENARIO_INPUTS_MAX_BYTES - 8) };
  assert.equal(checkScenarioInputs(fits).ok, true);
  const over = { s: "x".repeat(SCENARIO_INPUTS_MAX_BYTES) };
  assert.deepEqual(checkScenarioInputs(over), { ok: false, error: SCENARIO_SENTENCES.tooBig });
  // bytes, not characters: three bytes each in UTF-8
  const wide = { s: "€".repeat(Math.ceil(SCENARIO_INPUTS_MAX_BYTES / 3)) };
  assert.equal(checkScenarioInputs(wide).ok, false);
});

test("checked inputs are a copy, not the object sent", () => {
  const sent = { list: [{ a: "1" }] };
  const r = checkScenarioInputs(sent);
  assert.ok(r.ok);
  if (r.ok) {
    assert.deepEqual(r.value, sent);
    assert.notEqual(r.value, sent);
  }
});

test("readNumber takes in-range numbers and numeric strings only", () => {
  const src = { a: 4, b: "12.5", c: "abc", d: 500, e: "", f: true, g: Number.NaN };
  assert.equal(readNumber(src, "a", 0, 10), 4);
  assert.equal(readNumber(src, "b", 0, 20), 12.5);
  assert.equal(readNumber(src, "c", 0, 20), undefined);
  assert.equal(readNumber(src, "d", 0, 100), undefined);
  assert.equal(readNumber(src, "e", 0, 100), undefined);
  assert.equal(readNumber(src, "f", 0, 100), undefined);
  assert.equal(readNumber(src, "g", 0, 100), undefined);
  assert.equal(readNumber(src, "missing", 0, 100), undefined);
});

test("readNumberText keeps the typed text when it's an in-range number", () => {
  const src = { a: "27", b: " 1.10 ", c: "1e3", d: "-5", e: "", f: 13, g: "12abc", h: "9".repeat(30) };
  assert.equal(readNumberText(src, "a", 0, 100), "27");
  assert.equal(readNumberText(src, "b", 0, 5), "1.10");
  assert.equal(readNumberText(src, "c", 0, 5000), "1e3");
  assert.equal(readNumberText(src, "d", 0, 100), undefined);
  assert.equal(readNumberText(src, "e", 0, 100), "");
  assert.equal(readNumberText(src, "f", 0, 100), "13");
  assert.equal(readNumberText(src, "g", 0, 100), undefined);
  assert.equal(readNumberText(src, "h", 0, Infinity), undefined);
});

test("readChoice, readBoolean, readText and readList", () => {
  const src = { unit: "mm", bad: "yd", gauge: 12, on: false, s: "Intake", list: [1, 2, 3, 4] };
  assert.equal(readChoice(src, "unit", ["in", "mm"] as const), "mm");
  assert.equal(readChoice(src, "bad", ["in", "mm"] as const), undefined);
  assert.equal(readChoice(src, "gauge", [10, 12, 14]), 12);
  assert.equal(readChoice(src, "gauge", ["12"]), undefined);
  assert.equal(readBoolean(src, "on"), false);
  assert.equal(readBoolean(src, "unit"), undefined);
  assert.equal(readText(src, "s", 10), "Intake");
  assert.equal(readText(src, "s", 3), undefined);
  assert.deepEqual(readList(src, "list", 2), [1, 2]);
  assert.equal(readList(src, "s", 2), undefined);
});

// old or hand-made saved data must never crash a calculator
test("the readers never throw on junk", () => {
  for (const junk of [null, undefined, 5, "x", [], [1], { a: { b: 1 } }]) {
    assert.equal(readNumber(junk, "a", 0, 1), undefined);
    assert.equal(readNumberText(junk, "a", 0, 1), undefined);
    assert.equal(readChoice(junk, "a", ["x"]), undefined);
    assert.equal(readBoolean(junk, "a"), undefined);
    assert.equal(readText(junk, "a", 5), undefined);
    assert.equal(readList(junk, "a", 5), undefined);
  }
});

// scenarios saved before the 2027 control system still load
test("old budget and current budget scenarios load under the 2027 control system", () => {
  assert.equal(readElectronicsPath({ electronicsPath: "bundle3230" }), "bundle2750");
  assert.equal(readElectronicsPath({ electronicsPath: "bundle2750" }), "bundle2750");
  assert.equal(readElectronicsPath({ electronicsPath: "own" }), "own");
  assert.equal(readElectronicsPath({ electronicsPath: "bundle9999" }), undefined);
  assert.equal(readElectronicsPath({}), undefined);
  assert.equal(readSpareSystemcoreQty({}), 0);
  assert.equal(readSpareSystemcoreQty({ spareSystemcoreQty: 2 }), 2);
  assert.equal(readSpareSystemcoreQty({ spareSystemcoreQty: -1 }), 0);
  assert.equal(readSpareSystemcoreQty(null), 0);
  assert.equal(readController({ rorio: "systemcore" }), "systemcore");
  assert.equal(readController({ rorio: "2.0" }), "2.0");
  assert.equal(readController({ rorio: "1.0" }), "1.0");
  assert.equal(readController({ rorio: "3.0" }), undefined);
  assert.equal(readController({}), undefined);
});
