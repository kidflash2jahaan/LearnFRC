"use client";

import * as React from "react";
import { useMemo, useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { MinusIcon, PlusIcon } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { Progress } from "@/components/ui/progress";
import { Segmented } from "@/components/ui/segmented";
import {
  Disclosure,
  Fact,
  MathRow,
  NoteColumn,
  RESULT_BAR,
  RESULT_FRAME,
  SectionHead,
  SourceLink,
  Stat,
  ToolHeader,
  WorkingTable,
} from "@/components/tools/tool-ui";
import { SavedScenarios, type ToolScenario } from "@/components/tools/saved-scenarios";
import {
  asRecord,
  readChoice,
  readList,
  readNumberText,
  type ScenarioInputs,
} from "@/lib/app/tool-scenario-rules";


/* ------------------------------------------------------------------ *
 * Exact unit conversions (defined constants, not estimates)
 * ------------------------------------------------------------------ */
const M_PER_IN = 0.0254; // NIST exact: 1 in = 0.0254 m
const LBF_TO_N = 4.4482216; // NIST exact: 1 lbf = 4.4482216 N
const NM_TO_FTLB = 1 / (LBF_TO_N * 0.3048); // 1 N*m = 0.737562... ft*lbf (derived, exact)
const G_FT_S2 = 32.17405; // standard gravity, ft/s^2 (CODATA 9.80665 m/s^2)
const FPS_TO_MPS = 0.3048; // exact

/* ------------------------------------------------------------------ *
 * Electrical limits, the same verified constants this site's Current &
 * Brownout tool uses, so the two calculators never disagree.
 *   120 A main breaker            Cooper Bussmann CB285-120
 *   Systemcore brownout   6.75 V  alpha/beta firmware default, configurable (Limelight Systemcore OS)
 *   roboRIO 2.0 brownout  6.75 V  WPILib (software-settable default)
 *   roboRIO 1.0 brownout  6.3 V   WPILib (fixed)
 *   6.8 V                         roboRIO 6 V PWM rail begins to droop (WPILib)
 *   R_int 0.015 ohm / V_oc 12.5 V conservative pack defaults (WPILib range)
 * ------------------------------------------------------------------ */
const MAIN_BREAKER_A = 120;
const BROWNOUT_V = 6.75;
const RAIL_DROOP_V = 6.8;
const DEFAULT_VOC_V = 12.5;
const DEFAULT_RINT_OHM = 0.015;

/* ------------------------------------------------------------------ *
 * VERIFIED motor data. Every figure below was checked against the
 * motor's OWN manufacturer's currently-published spec (the exact URLs
 * are printed on the back of the sheet at the bottom of this tool).
 *
 * Deliberately EXCLUDED because no current first-party spec page could
 * be verified: Mini CIM (dropped by AndyMark and CTRE, only third-party
 * mirrors remain) and CTRE Minion (its store page publishes stall torque
 * and peak power but not free speed or stall current). Guessing those
 * would make every number downstream of them wrong, so they are out.
 * ------------------------------------------------------------------ */
type Motor = {
  key: string;
  label: string;
  freeRpm: number; // no-load speed at 12 V
  stallNm: number; // stall torque at 12 V
  stallA: number; // stall current at 12 V
  freeA: number; // no-load current
  vendor: string;
  note: string;
};

const MOTORS: Motor[] = [
  {
    key: "neo",
    label: "REV NEO V1.1",
    freeRpm: 5676,
    stallNm: 2.6,
    stallA: 105,
    freeA: 1.8,
    vendor: "REV Robotics",
    note: "REV's published empirical figures, measured with a SPARK MAX on FRC hardware. The same set WPILib's simulation uses.",
  },
  {
    key: "vortex",
    label: "REV NEO Vortex",
    freeRpm: 6784,
    stallNm: 3.6,
    stallA: 211,
    freeA: 3.6,
    vendor: "REV Robotics",
    note: "565 Kv. Faster and stronger than a NEO, but note the much higher stall current when you set limits.",
  },
  {
    key: "krakenx60",
    label: "Kraken X60 (trapezoidal)",
    freeRpm: 6000,
    stallNm: 7.09,
    stallA: 366,
    freeA: 2,
    vendor: "WCP / CTR Electronics",
    note: "Default commutation, what you get without a Phoenix Pro FOC licence.",
  },
  {
    key: "krakenx60foc",
    label: "Kraken X60 (FOC)",
    freeRpm: 5800,
    stallNm: 9.37,
    stallA: 483,
    freeA: 2,
    vendor: "WCP / CTR Electronics",
    note: "Field-oriented control trades a little free speed for a lot of torque. Requires a Phoenix Pro licence.",
  },
  {
    key: "krakenx44",
    label: "Kraken X44 (trapezoidal)",
    freeRpm: 7530,
    stallNm: 4.05,
    stallA: 275,
    freeA: 1.4,
    vendor: "WCP / CTR Electronics",
    note: "The compact Kraken, smaller and faster, for intakes, hoods and shooters.",
  },
  {
    key: "krakenx44foc",
    label: "Kraken X44 (FOC)",
    freeRpm: 7368,
    stallNm: 5.01,
    stallA: 329,
    freeA: 3,
    vendor: "WCP / CTR Electronics",
    note: "X44 with field-oriented control. Requires a Phoenix Pro licence.",
  },
  {
    key: "falcon500",
    label: "Falcon 500",
    freeRpm: 6380,
    stallNm: 4.69,
    stallA: 257,
    freeA: 1.5,
    vendor: "VEX / CTR Electronics",
    note: "Discontinued but still everywhere. Figures are CTRE's published trapezoidal numbers.",
  },
  {
    key: "cim",
    label: "CIM (2.5 in)",
    freeRpm: 5310,
    stallNm: 2.425,
    stallA: 133,
    freeA: 2.7,
    vendor: "AndyMark (am-0255)",
    note: "The classic brushed KOP motor. Heavy and no built-in encoder, but nearly indestructible.",
  },
];

/* ------------------------------------------------------------------ *
 * Presets. Every ratio below is a real, published vendor number.
 * ------------------------------------------------------------------ */
type Mode = "drivetrain" | "mechanism";
type StageInput = "teeth" | "ratio";

type PresetStage = { driving: string; driven: string; ratio: string };

type Preset = {
  key: string;
  label: string;
  blurb: string;
  mode: Mode;
  motor: string;
  count: string;
  stageInput: StageInput;
  stages: PresetStage[];
  eff: string;
  wheel: string;
  weight: string;
  mu: string;
  weightFrac: string;
  derate: string;
  limit: string;
  arm: string;
};

const PRESETS: Preset[] = [
  {
    key: "kop",
    label: "KOP tank",
    blurb:
      "Kit-of-Parts chassis: 2 CIMs through a ToughBox Mini at 8.45:1 (AndyMark's real gearset, a 14T pinion into 50T, then 19T into 45T), 6 in wheels.",
    mode: "drivetrain",
    motor: "cim",
    count: "2",
    stageInput: "teeth",
    stages: [
      { driving: "14", driven: "50", ratio: "3.571" },
      { driving: "19", driven: "45", ratio: "2.368" },
    ],
    eff: "90",
    wheel: "6",
    weight: "120",
    mu: "1.1",
    weightFrac: "100",
    derate: "85",
    limit: "40",
    arm: "24",
  },
  {
    key: "neotank",
    label: "Brushless tank",
    blurb:
      "The common modern rebuild of the same chassis: 4 NEOs on the same 8.45:1 ToughBox gearset and 6 in wheels. Compare its pushing force to the CIM preset.",
    mode: "drivetrain",
    motor: "neo",
    count: "4",
    stageInput: "teeth",
    stages: [
      { driving: "14", driven: "50", ratio: "3.571" },
      { driving: "19", driven: "45", ratio: "2.368" },
    ],
    eff: "90",
    wheel: "6",
    weight: "125",
    mu: "1.1",
    weightFrac: "100",
    derate: "85",
    limit: "40",
    arm: "24",
  },
  {
    key: "swerve",
    label: "Swerve (MK4i L2)",
    blurb:
      "Four modules, one Kraken X60 driving each: SDS MK4i in the L2 gearing (6.75:1) on 4 in wheels. The module is three reductions, so efficiency starts near 0.95 cubed.",
    mode: "drivetrain",
    motor: "krakenx60",
    count: "4",
    stageInput: "ratio",
    stages: [{ driving: "1", driven: "6.75", ratio: "6.75" }],
    eff: "86",
    wheel: "4",
    weight: "125",
    mu: "1.1",
    weightFrac: "100",
    derate: "85",
    limit: "40",
    arm: "24",
  },
  {
    key: "arm",
    label: "Arm / mechanism",
    blurb:
      "A single NEO through a 100:1 planetary driving a 24 in arm, the starting point for most FRC arm and elevator ratio questions.",
    mode: "mechanism",
    motor: "neo",
    count: "1",
    stageInput: "ratio",
    stages: [{ driving: "1", driven: "100", ratio: "100" }],
    eff: "86",
    wheel: "4",
    weight: "125",
    mu: "1.1",
    weightFrac: "100",
    derate: "85",
    limit: "40",
    arm: "24",
  },
];

/* ------------------------------------------------------------------ *
 * Helpers
 * ------------------------------------------------------------------ */
function parseNum(v: string): number {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function fmt(n: number, digits: number): string {
  if (!Number.isFinite(n)) return "n/a";
  return n.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/**
 * React key only. This counter is module-level and therefore NOT stable
 * between a server render and the client's hydration render, so `id` must
 * never reach the DOM. Every rendered id/htmlFor below is derived from the
 * stage's array index instead, which is deterministic on both sides.
 */
let stageSeq = 0;
function newStage(driving: string, driven: string, ratio: string): Stage {
  stageSeq += 1;
  return { id: stageSeq, driving, driven, ratio };
}
type Stage = { id: number; driving: string; driven: string; ratio: string };

/* ------------------------------------------------------------------ *
 * Component
 * ------------------------------------------------------------------ */
export default function GearRatioCalculator({
  authed,
  scenarios = [],
}: {
  authed: boolean;
  /** This account's saved scenarios for the tool (empty when signed out). */
  scenarios?: ToolScenario[];
}): React.JSX.Element {
  const [mode, setMode] = useState<Mode>("drivetrain");
  const [presetKey, setPresetKey] = useState("kop");

  const [motorKey, setMotorKey] = useState("cim");
  const [count, setCount] = useState("2");

  const [stageInput, setStageInput] = useState<StageInput>("teeth");
  const [stages, setStages] = useState<Stage[]>(() => [
    newStage("14", "50", "3.571"),
    newStage("19", "45", "2.368"),
  ]);
  const [eff, setEff] = useState("90");

  const [wheel, setWheel] = useState("6");
  const [weight, setWeight] = useState("120");
  const [mu, setMu] = useState("1.1");
  const [weightFrac, setWeightFrac] = useState("100");
  const [derate, setDerate] = useState("85");
  const [arm, setArm] = useState("24");

  const [limit, setLimit] = useState("40");
  const [voc, setVoc] = useState(String(DEFAULT_VOC_V));
  const [rInt, setRInt] = useState(String(DEFAULT_RINT_OHM));

  const [notesOpen, setNotesOpen] = useState(false);

  const motor = MOTORS.find((m) => m.key === motorKey) ?? MOTORS[0];

  function applyPreset(p: Preset): void {
    setPresetKey(p.key);
    setMode(p.mode);
    setMotorKey(p.motor);
    setCount(p.count);
    setStageInput(p.stageInput);
    setStages(p.stages.map((s) => newStage(s.driving, s.driven, s.ratio)));
    setEff(p.eff);
    setWheel(p.wheel);
    setWeight(p.weight);
    setMu(p.mu);
    setWeightFrac(p.weightFrac);
    setDerate(p.derate);
    setLimit(p.limit);
    setArm(p.arm);
  }

  function switchStageInput(next: StageInput): void {
    if (next === stageInput) return;
    if (next === "ratio") {
      // Teeth carry all the information, so collapse each mesh into its ratio.
      setStages((prev) =>
        prev.map((s) => {
          const dr = parseNum(s.driving);
          const dn = parseNum(s.driven);
          return dr > 0 && dn > 0
            ? { ...s, ratio: String(Math.round((dn / dr) * 1000) / 1000) }
            : s;
        }),
      );
    }
    setStageInput(next);
  }

  function updateStage(id: number, patch: Partial<Stage>): void {
    setStages((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  function addStage(): void {
    setStages((prev) => [...prev, newStage("1", "3", "3")]);
  }

  function removeStage(id: number): void {
    setStages((prev) => (prev.length > 1 ? prev.filter((s) => s.id !== id) : prev));
  }

  function resetAll(): void {
    applyPreset(PRESETS[0]);
  }

  /* ------------------------------ math ------------------------------ */
  const r = useMemo(() => {
    const stageRatios = stages.map((s) => {
      if (stageInput === "teeth") {
        const dr = parseNum(s.driving);
        const dn = parseNum(s.driven);
        return dr > 0 && dn > 0 ? dn / dr : NaN;
      }
      const v = parseNum(s.ratio);
      return v > 0 ? v : NaN;
    });

    // Running product down the stack. The train multiplies stage by stage, so
    // printing the total after each row is what makes the log readable: you
    // watch the reduction build instead of being handed one opaque number.
    const cumulative: number[] = [];
    let acc = 1;
    for (const v of stageRatios) {
      acc = Number.isFinite(v) && v > 0 ? acc * v : NaN;
      cumulative.push(acc);
    }

    const stagesValid = stageRatios.every((v) => Number.isFinite(v) && v > 0);
    const G = stagesValid ? stageRatios.reduce((a, b) => a * b, 1) : NaN;

    const n = Math.max(1, Math.round(parseNum(count)));
    const etaTotal = parseNum(eff) / 100;

    // --- Speed: pure kinematics, exact. -----------------------------
    const outRpm = Number.isFinite(G) && G > 0 ? motor.freeRpm / G : NaN;
    const wheelIn = parseNum(wheel);
    const vFreeFps = (outRpm * Math.PI * wheelIn) / 12 / 60;
    const vAdjFps = vFreeFps * (parseNum(derate) / 100);

    // --- Torque: linear DC-motor model at the current limit. --------
    // t(I) = t_stall * (I - I_free) / (I_stall - I_free)
    // The free current is the current the motor burns just spinning
    // itself, so it produces no useful torque. Subtracting it is what
    // makes the line pass through (I_free, 0) and (I_stall, t_stall).
    const iLim = parseNum(limit);
    const span = motor.stallA - motor.freeA;
    const tauMotorRaw =
      span > 0 ? (motor.stallNm * (iLim - motor.freeA)) / span : NaN;
    const tauMotor = Number.isFinite(tauMotorRaw)
      ? Math.min(Math.max(tauMotorRaw, 0), motor.stallNm)
      : NaN;
    const currentLimited = iLim < motor.stallA;

    const tauOut =
      Number.isFinite(G) && Number.isFinite(tauMotor)
        ? n * tauMotor * G * etaTotal
        : NaN;

    // --- Drivetrain force vs traction. ------------------------------
    const rWheelM = (wheelIn / 2) * M_PER_IN;
    const fPushN = rWheelM > 0 ? tauOut / rWheelM : NaN;
    const fPushLb = fPushN / LBF_TO_N;

    const weightLb = parseNum(weight);
    const fracOnDriven = parseNum(weightFrac) / 100;
    const fTracLb = parseNum(mu) * weightLb * fracOnDriven;

    const usableLb = Math.min(fPushLb, fTracLb);
    const tractionLimited = fPushLb > fTracLb;
    const accelG = weightLb > 0 ? usableLb / weightLb : NaN;
    const accelFtS2 = accelG * G_FT_S2;

    // --- Mechanism: force at the end of a lever. --------------------
    const armIn = parseNum(arm);
    const fArmLb = armIn > 0 ? tauOut / (armIn * M_PER_IN) / LBF_TO_N : NaN;

    // --- Electrical. ------------------------------------------------
    const iTotal = n * iLim;
    // The linear sag model would happily report a negative bus voltage at
    // absurd draws, so floor it at 0 and keep the readout physical.
    const vBus = Math.max(0, parseNum(voc) - iTotal * parseNum(rInt));

    let power: "ok" | "warn" | "over";
    if (iTotal > MAIN_BREAKER_A) power = "over";
    else if (iTotal > MAIN_BREAKER_A * 0.85) power = "warn";
    else power = "ok";

    let brownout: "safe" | "marginal" | "brownout";
    if (vBus <= BROWNOUT_V) brownout = "brownout";
    else if (vBus <= RAIL_DROOP_V) brownout = "marginal";
    else brownout = "safe";

    return {
      stageRatios,
      cumulative,
      stagesValid,
      G,
      n,
      etaTotal,
      outRpm,
      vFreeFps,
      vAdjFps,
      tauMotor,
      tauOut,
      currentLimited,
      fPushLb,
      fTracLb,
      usableLb,
      tractionLimited,
      accelG,
      accelFtS2,
      fArmLb,
      iTotal,
      vBus,
      power,
      brownout,
      wheelIn,
      armIn,
      iLim,
    };
  }, [
    stages,
    stageInput,
    count,
    eff,
    motor,
    wheel,
    derate,
    limit,
    weight,
    mu,
    weightFrac,
    arm,
    voc,
    rInt,
  ]);

  // Suggested efficiency from the number of meshes actually entered.
  const suggestedEff = Math.round(0.95 ** stages.length * 1000) / 10;

  const isDrive = mode === "drivetrain";
  const activePreset = PRESETS.find((p) => p.key === presetKey);

  /* ------------------------ saved scenarios ------------------------ */
  const scenarioInputs: ScenarioInputs = {
    mode,
    presetKey,
    motorKey,
    count,
    stageInput,
    stages: stages.map((s) => ({ driving: s.driving, driven: s.driven, ratio: s.ratio })),
    eff,
    wheel,
    weight,
    mu,
    weightFrac,
    derate,
    arm,
    limit,
    voc,
    rInt,
  };
  const scenarioName = `${count} x ${motor.label}, ${
    Number.isFinite(r.G) ? `${fmt(r.G, 2)}:1` : "no ratio yet"
  }${isDrive ? `, ${wheel} in wheel` : ""}`;

  function applyScenario(src: ScenarioInputs): void {
    const m = readChoice(src, "mode", ["drivetrain", "mechanism"] as const);
    if (m) setMode(m);
    const p = readChoice(src, "presetKey", PRESETS.map((x) => x.key));
    if (p) setPresetKey(p);
    const mk = readChoice(src, "motorKey", MOTORS.map((x) => x.key));
    if (mk) setMotorKey(mk);
    const si = readChoice(src, "stageInput", ["teeth", "ratio"] as const);
    if (si) setStageInput(si);

    // A stage loads only whole: all three numbers readable.
    const loaded = (readList(src, "stages", 12) ?? []).flatMap((raw) => {
      const st = asRecord(raw);
      const driving = readNumberText(st, "driving", 0, 1000);
      const driven = readNumberText(st, "driven", 0, 1000);
      const ratio = readNumberText(st, "ratio", 0, 10000);
      return driving !== undefined && driven !== undefined && ratio !== undefined
        ? [newStage(driving, driven, ratio)]
        : [];
    });
    if (loaded.length > 0) setStages(loaded);

    const fields: [string, number, number, (v: string) => void][] = [
      ["count", 1, 12, setCount],
      ["eff", 0, 100, setEff],
      ["wheel", 0, 100, setWheel],
      ["weight", 0, 10000, setWeight],
      ["mu", 0, 5, setMu],
      ["weightFrac", 0, 100, setWeightFrac],
      ["derate", 0, 100, setDerate],
      ["arm", 0, 1000, setArm],
      ["limit", 0, 1000, setLimit],
      ["voc", 0, 30, setVoc],
      ["rInt", 0, 1, setRInt],
    ];
    for (const [key, min, max, set] of fields) {
      const v = readNumberText(src, key, min, max);
      if (v !== undefined) set(v);
    }
  }

  // The push-vs-traction meter reads as a fraction of whichever limit is
  // higher, so a short bar always means "something else is stopping you".
  const pushPct = Math.max(
    0,
    Math.min(100, (r.usableLb / Math.max(r.fPushLb, r.fTracLb, 1e-9)) * 100),
  );

  return (
    <>
      <ToolHeader
        crumb="Gear ratio"
        title="Gear ratio calculator"
        lead="Is this ratio fast enough, and can it still push? Stack your reductions, pick the motor and set the current limit. You get speed, torque at the wheel, pushing force against the traction limit, and whether the draw browns you out."
        note="Motor figures are each manufacturer's own published spec at 12 V, cited at the bottom of the page. Every formula is shown with your numbers in it."
      />

      {/* The train: a real gearbox to start from, the motor, every mesh. The
          reduction they multiply out to stays in view on the right. */}
      <section aria-labelledby="gr-train-h">
        <div className="wrap g12 items-start">
          <div className="col-span-7 max-lg:col-span-12">
            <div className="frame">
              <div className="frame__bar">
                <b id="gr-train-h">The gear train</b>
                <span>Picking a gearbox rewrites every field</span>
              </div>

              <div className="frame__body">
                <p className="field-label">Start from a gearbox that exists</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {PRESETS.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => applyPreset(p)}
                      aria-pressed={presetKey === p.key}
                      className="chip"
                    >
                      <Led size="sm" />
                      {p.label}
                    </button>
                  ))}
                </div>
                {activePreset ? <p className="small mt-3 max-w-[62ch]">{activePreset.blurb}</p> : null}

                <div className="mt-8 grid gap-x-5 gap-y-6 border-t border-line pt-7 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                  <div className="field sm:col-span-2">
                    <p className="field-label">
                      What you&rsquo;re gearing
                    </p>
                    <Segmented
                      id="gr-mode"
                      label="What is being geared"
                      mode="radio"
                      className="max-w-[360px]"
                      value={mode}
                      onChange={(v) => setMode(v as Mode)}
                      options={[
                        { value: "drivetrain", label: "Drivetrain" },
                        { value: "mechanism", label: "Mechanism" },
                      ]}
                    />
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="gr-motor">
                      Motor at the input
                    </label>
                    <select
                      id="gr-motor"
                      className="input select"
                      value={motorKey}
                      onChange={(e) => setMotorKey(e.target.value)}
                    >
                      {MOTORS.map((m) => (
                        <option key={m.key} value={m.key}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <p className="hint">{motor.note}</p>
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="gr-count">
                      How many of them
                    </label>
                    <input
                      id="gr-count"
                      className="input"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      value={count}
                      onChange={(e) => setCount(e.target.value)}
                    />
                    <p className="hint">Motors driving this one output. Four swerve modules is 4.</p>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line pt-7">
                  <p className="field-label">
                    {stages.length} {stages.length === 1 ? "reduction" : "reductions"}, entered as
                  </p>
                  <Segmented
                    id="gr-input"
                    label="How to enter each stage"
                    mode="radio"
                    className="w-full max-w-[300px]"
                    value={stageInput}
                    onChange={(v) => switchStageInput(v as StageInput)}
                    options={[
                      { value: "teeth", label: "Tooth counts" },
                      { value: "ratio", label: "A ratio" },
                    ]}
                  />
                </div>

                <ol className="m-0 mt-4 list-none border-t border-line p-0">
                  {stages.map((s, i) => {
                    const ratio = r.stageRatios[i];
                    const running = r.cumulative[i];
                    return (
                      <li
                        key={s.id}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-4 gap-y-3 border-b border-line py-5 md:grid-cols-[4.25rem_minmax(0,1fr)_minmax(0,8.5rem)_2.75rem]"
                      >
                        <p className="label col-span-2 md:col-span-1 md:pb-3.5">Stage {i + 1}</p>

                        {stageInput === "teeth" ? (
                          <div className="col-span-2 grid grid-cols-2 gap-3 md:col-span-1">
                            <div className="field">
                              <label className="field-label" htmlFor={`gr-driving-${i}`}>
                                Driving (T)
                              </label>
                              <input
                                id={`gr-driving-${i}`}
                                className="input"
                                type="number"
                                inputMode="numeric"
                                step="1"
                                min="1"
                                value={s.driving}
                                onChange={(e) => updateStage(s.id, { driving: e.target.value })}
                              />
                            </div>
                            <div className="field">
                              <label className="field-label" htmlFor={`gr-driven-${i}`}>
                                Driven (T)
                              </label>
                              <input
                                id={`gr-driven-${i}`}
                                className="input"
                                type="number"
                                inputMode="numeric"
                                step="1"
                                min="1"
                                value={s.driven}
                                onChange={(e) => updateStage(s.id, { driven: e.target.value })}
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="field col-span-2 md:col-span-1">
                            <label className="field-label" htmlFor={`gr-ratio-${i}`}>
                              Reduction (x:1)
                            </label>
                            <input
                              id={`gr-ratio-${i}`}
                              className="input"
                              type="number"
                              inputMode="decimal"
                              step="any"
                              min="0"
                              value={s.ratio}
                              onChange={(e) => updateStage(s.id, { ratio: e.target.value })}
                            />
                          </div>
                        )}

                        <div className="md:pb-1 md:text-right">
                          <p className="small">
                            {Number.isFinite(ratio) ? `${fmt(ratio, 3)}:1 here` : "Check this stage"}
                          </p>
                          <p className="num mt-1 text-[22px]">
                            {Number.isFinite(running) ? fmt(running, 2) : "n/a"}
                            <span className="ml-1 text-[14px] tracking-normal text-muted">:1 so far</span>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeStage(s.id)}
                          disabled={stages.length <= 1}
                          className="btn btn--line btn--icon justify-self-end md:mb-0.5"
                        >
                          <MinusIcon />
                          <span className="sr-only">Remove stage {i + 1}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>

                <div className="mt-6 grid gap-6 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-start">
                  <button type="button" onClick={addStage} className="btn btn--line btn--sm justify-self-start">
                    <PlusIcon />
                    Add another mesh
                  </button>

                  <div className="field">
                    <label className="field-label" htmlFor="gr-eff">
                      Total drivetrain efficiency (%)
                    </label>
                    <input
                      id="gr-eff"
                      className="input"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={eff}
                      onChange={(e) => setEff(e.target.value)}
                    />
                    <p className="hint">
                      Roughly 95% per spur mesh and 97% per chain or belt run. With{" "}
                      {stages.length} {stages.length === 1 ? "stage" : "stages"} entered, 0.95
                      to the {stages.length} is{" "}
                      <button
                        type="button"
                        onClick={() => setEff(String(suggestedEff))}
                        className="link inline-flex min-h-[28px] items-center"
                      >
                        {fmt(suggestedEff, 1)}%
                      </button>
                      . If one line above is really a whole gearbox, use its own figure.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1 max-lg:mt-6 lg:sticky lg:top-[calc(var(--nav)+24px)]">
            <div className={RESULT_FRAME}>
              <div className={RESULT_BAR}>
                <b>Overall reduction</b>
                <span>Every mesh multiplied</span>
              </div>
              <div className="frame__body" aria-live="polite">
                <p className="num text-[clamp(56px,6vw,84px)]">
                  {r.stagesValid ? fmt(r.G, 2) : "n/a"}
                  <span className="ml-1 text-[0.36em] tracking-normal text-muted">:1</span>
                </p>
                <p className="small mt-4">
                  {r.stagesValid
                    ? `${r.n} x ${motor.label}, ${stages.length} ${stages.length === 1 ? "stage" : "stages"}, ${fmt(r.etaTotal * 100, 0)}% efficient`
                    : "One of the stages isn't a usable number yet."}
                </p>
              </div>
              <dl className="m-0 border-t border-line px-7 py-2 max-sm:px-[18px]">
                <Fact term="Motor free speed">{fmt(motor.freeRpm, 0)} RPM</Fact>
                <Fact term="Stall torque">{fmt(motor.stallNm, 2)} N&middot;m</Fact>
                <Fact term="Stall current">{fmt(motor.stallA, 0)} A</Fact>
                <Fact term="Free current">{fmt(motor.freeA, 1)} A</Fact>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* What comes out: speed and force are two questions with two fixes,
          so they get two frames, each with the inputs it depends on. */}
      <section className="section" aria-labelledby="gr-out-h">
        <div className="wrap">
          <SectionHead
            id="gr-out-h"
            title={isDrive ? "How fast it goes, and how hard it pushes" : "How fast the shaft turns, and what it can lift"}
            lead={
              isDrive
                ? "Speed comes from the ratio and the wheel. Push comes from torque, and the carpet caps it."
                : "Speed comes from the ratio. Force at the end of the lever comes from torque and the lever's length."
            }
          />

          <div className="g12 items-start">
            <div className="frame col-span-6 max-lg:col-span-12">
              <div className="frame__bar">
                <b>{isDrive ? "Speed on carpet" : "Speed at the output shaft"}</b>
              </div>
              <div className="frame__body">
                <Stat
                  size="xl"
                  value={isDrive ? fmt(r.vAdjFps, 2) : fmt(r.outRpm, 1)}
                  unit={isDrive ? "ft/s" : "RPM"}
                  label={isDrive ? "Adjusted for drag and scrub" : "At the output shaft"}
                />
                <dl className="m-0 mt-6 border-t border-line">
                  {isDrive ? (
                    <>
                      <Fact term="Free speed">
                        {fmt(r.vFreeFps, 2)} ft/s, {fmt(r.vFreeFps * FPS_TO_MPS, 2)} m/s
                      </Fact>
                      <Fact term="Adjusted">
                        {fmt(r.vAdjFps * FPS_TO_MPS, 2)} m/s at {fmt(parseNum(derate), 0)}%
                      </Fact>
                      <Fact term="Wheel speed">{fmt(r.outRpm, 1)} RPM</Fact>
                    </>
                  ) : (
                    <>
                      <Fact term="That is">{fmt(r.outRpm / 60, 2)} rev/s</Fact>
                      <Fact term="At the lever">
                        {fmt(r.fArmLb, 1)} lbf at {fmt(r.armIn, 1)} in
                      </Fact>
                    </>
                  )}
                </dl>
              </div>
              <div className="grid gap-x-5 gap-y-6 border-t border-line px-7 py-6 max-sm:px-[18px] sm:grid-cols-2">
                {isDrive ? (
                  <>
                    <div className="field">
                      <label className="field-label" htmlFor="gr-wheel">
                        Wheel diameter (in)
                      </label>
                      <input
                        id="gr-wheel"
                        className="input"
                        type="number"
                        inputMode="decimal"
                        step="any"
                        value={wheel}
                        onChange={(e) => setWheel(e.target.value)}
                      />
                      <p className="hint">
                        Tread squashes under a loaded robot, so the rolling diameter is a
                        little under nominal.
                      </p>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="gr-derate">
                        Speed derate (%)
                      </label>
                      <input
                        id="gr-derate"
                        className="input"
                        type="number"
                        inputMode="decimal"
                        step="any"
                        value={derate}
                        onChange={(e) => setDerate(e.target.value)}
                      />
                      <p className="hint">
                        80 to 85% is the long-standing FRC allowance for drag and scrub. It&rsquo;s
                        a convention, not physics.
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="field sm:col-span-2">
                    <label className="field-label" htmlFor="gr-arm">
                      Lever or pulley radius (in)
                    </label>
                    <input
                      id="gr-arm"
                      className="input"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={arm}
                      onChange={(e) => setArm(e.target.value)}
                    />
                    <p className="hint">
                      Output shaft center to where the load acts: an arm&rsquo;s length to its
                      center of mass, or a pulley&rsquo;s radius.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="frame col-span-6 max-lg:col-span-12 max-lg:mt-6">
              <div className="frame__bar">
                <b>{isDrive ? "Force at the wheel" : "Torque at the output"}</b>
                {isDrive ? (
                  <span className="flex items-center gap-2">
                    <Led on={!r.tractionLimited} size="sm" />
                    {r.tractionLimited ? "Traction-limited" : "Torque-limited"}
                  </span>
                ) : null}
              </div>
              <div className="frame__body">
                <Stat
                  size="xl"
                  value={isDrive ? fmt(r.usableLb, 1) : fmt(r.tauOut, 2)}
                  unit={isDrive ? "lbf" : "N·m"}
                  label={isDrive ? "Of push you can use" : "Peak torque at the output"}
                />
                <dl className="m-0 mt-6 border-t border-line">
                  <Fact term="Torque out">
                    {fmt(r.tauOut, 2)} N&middot;m, {fmt(r.tauOut * NM_TO_FTLB, 2)}{" "}ft&middot;lbf
                  </Fact>
                  {isDrive ? (
                    <>
                      <Fact term="Wheels could push">{fmt(r.fPushLb, 1)} lbf</Fact>
                      <Fact term="Carpet allows">{fmt(r.fTracLb, 1)} lbf</Fact>
                      <Fact term="Acceleration">
                        {fmt(r.accelG, 2)} g, {fmt(r.accelFtS2, 1)}{" "}ft/s&sup2;
                      </Fact>
                    </>
                  ) : (
                    <>
                      <Fact term="Per motor">
                        {fmt(r.tauMotor, 3)} N&middot;m at {fmt(r.iLim, 0)} A
                      </Fact>
                      <Fact term="Force at lever">{fmt(r.fArmLb, 1)} lbf</Fact>
                    </>
                  )}
                </dl>

                {isDrive ? (
                  <>
                    {/* The meter never stands alone: the figure and the
                        sentence under it say the same thing in words. */}
                    <div className="mt-6">
                      <Progress
                        value={pushPct}
                        label={`Using ${fmt(r.usableLb, 1)} of ${fmt(Math.max(r.fPushLb, r.fTracLb), 1)} lbf available`}
                      />
                      <p className="small mt-2.5">
                        Using {fmt(r.usableLb, 1)} of {fmt(Math.max(r.fPushLb, r.fTracLb), 1)}{" "}lbf
                        available, so you&rsquo;re{" "}
                        <strong className="font-medium text-[var(--text)]">
                          {r.tractionLimited ? "traction-limited" : "torque-limited"}
                        </strong>
                        .
                      </p>
                    </div>
                    <p className="well mt-5 text-muted">
                      {r.tractionLimited
                        ? "The gearing can make more force than the carpet will hold, so the wheels spin before the motors stall. More reduction buys nothing here. Grippier tread, more weight over the driven wheels, or a lower current limit is the real fix."
                        : "The carpet would hold more than the motors can deliver, so the wheels grip and the motors bog down. More reduction, more motors, or a higher current limit would let you push harder, if the breakers allow it."}
                    </p>
                  </>
                ) : (
                  <p className="well mt-6 text-muted">
                    {r.currentLimited
                      ? `Each motor is capped at ${fmt(r.tauMotor, 3)} N·m by your ${fmt(r.iLim, 0)} A limit, which is ${fmt((r.tauMotor / motor.stallNm) * 100, 0)}% of its ${fmt(motor.stallNm, 2)} N·m stall torque. This is peak torque at zero speed, not a number you hold while moving.`
                      : `Your ${fmt(r.iLim, 0)} A limit is at or above this motor's ${fmt(motor.stallA, 0)} A stall current, so torque sits at the full ${fmt(motor.stallNm, 2)} N·m stall value and the limit is doing nothing.`}
                  </p>
                )}
              </div>

              {isDrive ? (
                <div className="grid gap-x-4 gap-y-6 border-t border-line px-7 py-6 max-sm:px-[18px] sm:grid-cols-3">
                  <div className="field">
                    <label className="field-label" htmlFor="gr-weight">
                      Weight (lb)
                    </label>
                    <input
                      id="gr-weight"
                      className="input"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="gr-mu">
                      Wheel grip &mu;
                    </label>
                    <input
                      id="gr-mu"
                      className="input"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={mu}
                      onChange={(e) => setMu(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="gr-frac">
                      On driven wheels (%)
                    </label>
                    <input
                      id="gr-frac"
                      className="input"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={weightFrac}
                      onChange={(e) => setWeightFrac(e.target.value)}
                    />
                  </div>
                  <p className="hint sm:col-span-3">
                    Competition weight with battery and bumpers. &mu; is community measured,
                    not a vendor spec: roughly 0.8 to 1.0 for smooth or Colson, 1.1 to 1.4
                    for nitrile or roughtop. Drop the percentage if some weight rides on
                    undriven omnis.
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* The electrical ceiling over every gearing choice. */}
      <section className="pb-[var(--padb)]" aria-labelledby="gr-power-h">
        <div className="wrap split">
          <div className="split__text">
            <h2 className="h2" id="gr-power-h">
              Current draw against the main breaker
            </h2>
            <p className="lead mt-5">
              {r.power === "over" ? (
                <>
                  {fmt(r.iTotal, 0)} A is past the {MAIN_BREAKER_A} A main breaker. The
                  breaker is thermal, so a spike while you shove another robot is fine.
                  Sustained draw at this level trips it and kills the whole robot.{" "}
                </>
              ) : r.power === "warn" ? (
                <>
                  You&rsquo;re close to the {MAIN_BREAKER_A}{" "}A main breaker before you&rsquo;ve
                  added an intake, a shooter or an elevator.{" "}
                </>
              ) : (
                <>
                  The drivetrain leaves {fmt(MAIN_BREAKER_A - r.iTotal, 0)} A under the main
                  breaker for your other mechanisms.{" "}
                </>
              )}
              {r.brownout === "brownout"
                ? `At this draw the pack sags to about ${fmt(r.vBus, 2)} V, at or below the ${BROWNOUT_V} V line where the roboRIO 2.0 disables your outputs by default (so does Systemcore's alpha/beta firmware, as of Dec 2026).`
                : r.brownout === "marginal"
                  ? `The pack sags to about ${fmt(r.vBus, 2)} V, under the ${RAIL_DROOP_V} V point where a roboRIO's 6 V rail starts to droop but still above the brownout line.`
                  : `Estimated sag to ${fmt(r.vBus, 2)} V keeps you clear of the brownout line.`}
            </p>
            <p className="small mt-6 max-w-[52ch]">
              The current limit is the single biggest lever you have. Use your Battery
              Beak reading for internal resistance: near 0.011 &#8486; new, under 0.015
              &#8486; healthy, over 0.020 &#8486; means retire it. Add up the rest of the
              robot in the{" "}
              <Link href="/tools/frc-current-budget" className="link">
                current and brownout calculator
              </Link>
              , or read{" "}
              <Link
                href="/guides/getting-started/common-mistakes-troubleshooting/brownouts"
                className="link"
              >
                how to stop browning out
              </Link>
              .
            </p>
          </div>

          <div className="split__ui">
            <div className="frame">
              <div className="frame__bar">
                <b>At full push</b>
                <span className="flex items-center gap-2">
                  <Led
                    on={r.power !== "warn"}
                    tone={r.power === "over" ? "stop" : "go"}
                    size="sm"
                  />
                  Against the {MAIN_BREAKER_A} A main
                </span>
              </div>
              <div className="frame__body">
                <Stat size="xl" value={fmt(r.iTotal, 0)} unit="A" label="Drawn by these motors" />
                <div className="mt-6">
                  <Progress
                    value={Math.min(100, (r.iTotal / MAIN_BREAKER_A) * 100)}
                    label={`${fmt(r.iTotal, 0)} A of the ${MAIN_BREAKER_A} A main breaker`}
                  />
                  <p className="small mt-2.5">
                    {r.iTotal <= MAIN_BREAKER_A
                      ? `${fmt(MAIN_BREAKER_A - r.iTotal, 0)} A of headroom left for everything else`
                      : `${fmt(r.iTotal - MAIN_BREAKER_A, 0)} A over the main breaker`}
                  </p>
                </div>
                <dl className="m-0 mt-5 border-t border-line">
                  <Fact term="Estimated bus voltage">
                    <span className="inline-flex items-center gap-2">
                      <Led
                        on={r.brownout !== "marginal"}
                        tone={r.brownout === "brownout" ? "stop" : "go"}
                        size="sm"
                      />
                      {fmt(r.vBus, 2)} V
                    </span>
                  </Fact>
                  <Fact term="Brownout line">{BROWNOUT_V} V</Fact>
                </dl>
              </div>
              <div className="grid gap-x-4 gap-y-6 border-t border-line px-7 py-6 max-sm:px-[18px] sm:grid-cols-3">
                <div className="field">
                  <label className="field-label" htmlFor="gr-limit">
                    Limit per motor (A)
                  </label>
                  <input
                    id="gr-limit"
                    className="input"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    value={limit}
                    onChange={(e) => setLimit(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="gr-voc">
                    Pack resting (V)
                  </label>
                  <input
                    id="gr-voc"
                    className="input"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    value={voc}
                    onChange={(e) => setVoc(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="gr-rint">
                    Internal R (&#8486;)
                  </label>
                  <input
                    id="gr-rint"
                    className="input"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    value={rInt}
                    onChange={(e) => setRInt(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The working: every formula with your numbers substituted in. */}
      <section className="section" aria-labelledby="gr-work-h">
        <div className="wrap">
          <SectionHead
            id="gr-work-h"
            title="Every line, with your numbers in it"
            lead="Nothing is hidden. Each row is a formula this calculator uses, then the same formula with what you entered."
          />

          <WorkingTable
            caption="Every formula this calculator uses, with your entered values substituted in."
            actions={
              <>
                <button type="button" onClick={() => window.print()} className="btn btn--ghost btn--sm">
                  Print this sheet
                </button>
                <button type="button" onClick={resetAll} className="btn btn--ghost btn--sm">
                  Back to the KOP preset
                </button>
                {authed ? (
                  <SavedScenarios
                    tool="frc-gear-ratio-calculator"
                    initial={scenarios}
                    inputs={scenarioInputs}
                    suggestedName={scenarioName}
                    onLoad={applyScenario}
                  />
                ) : null}
              </>
            }
          >
            <MathRow
              title="Overall reduction"
              formula="G = product of (driven / driving)"
              work={
                // With a single stage the product expansion would just
                // restate the answer, so skip it.
                r.stageRatios.length > 1
                  ? `G = ${r.stageRatios
                      .map((v) => (Number.isFinite(v) ? fmt(v, 3) : "n/a"))
                      .join(" x ")} = ${r.stagesValid ? fmt(r.G, 4) : "n/a"}`
                  : `G = ${r.stagesValid ? fmt(r.G, 4) : "n/a"}`
              }
            />
            <MathRow
              title={isDrive ? "Wheel speed" : "Output speed"}
              formula="n_out = n_free / G"
              work={`n_out = ${fmt(motor.freeRpm, 0)} RPM / ${fmt(r.G, 4)} = ${fmt(r.outRpm, 1)} RPM`}
            />
            {isDrive ? (
              <>
                <MathRow
                  title="Free speed"
                  formula="v = n_out x pi x D"
                  work={`v = ${fmt(r.outRpm, 1)} rev/min x pi x ${fmt(r.wheelIn, 2)} in / 12 / 60 = ${fmt(r.vFreeFps, 2)} ft/s`}
                />
                <MathRow
                  title="Adjusted speed"
                  formula="v_adj = v x derate"
                  work={`v_adj = ${fmt(r.vFreeFps, 2)} ft/s x ${fmt(parseNum(derate), 0)}% = ${fmt(r.vAdjFps, 2)} ft/s`}
                />
              </>
            ) : null}
            <MathRow
              title="Torque from one motor at your limit"
              formula="t_m = t_stall x (I_limit - I_free) / (I_stall - I_free)"
              work={`t_m = ${fmt(motor.stallNm, 2)} x (${fmt(r.iLim, 0)} - ${fmt(motor.freeA, 1)}) / (${fmt(motor.stallA, 0)} - ${fmt(motor.freeA, 1)}) = ${fmt(r.tauMotor, 3)} N·m`}
            />
            <MathRow
              title={isDrive ? "Torque at the wheels" : "Torque at the output"}
              formula="t_out = N x t_m x G x eta"
              work={`t_out = ${r.n} x ${fmt(r.tauMotor, 3)} x ${fmt(r.G, 4)} x ${fmt(r.etaTotal, 2)} = ${fmt(r.tauOut, 2)} N·m`}
            />
            {isDrive ? (
              <>
                <MathRow
                  title="Pushing force"
                  formula="F = t_out / (D / 2)"
                  work={`F = ${fmt(r.tauOut, 2)} N·m / ${fmt((r.wheelIn / 2) * M_PER_IN, 4)} m = ${fmt(r.fPushLb * LBF_TO_N, 1)} N = ${fmt(r.fPushLb, 1)} lbf`}
                />
                <MathRow
                  title="Traction limit"
                  formula="F_max = mu x W x (weight on driven wheels)"
                  work={`F_max = ${fmt(parseNum(mu), 2)} x ${fmt(parseNum(weight), 0)} lb x ${fmt(parseNum(weightFrac), 0)}% = ${fmt(r.fTracLb, 1)} lbf`}
                />
                <MathRow
                  title="Acceleration"
                  formula="a = F_usable / W x g"
                  work={`a = ${fmt(r.usableLb, 1)} lbf / ${fmt(parseNum(weight), 0)} lb x 32.17 = ${fmt(r.accelFtS2, 1)} ft/s2 (${fmt(r.accelG, 2)} g)`}
                />
              </>
            ) : (
              <MathRow
                title="Force at the lever"
                formula="F = t_out / radius"
                work={`F = ${fmt(r.tauOut, 2)} N·m / ${fmt(r.armIn * M_PER_IN, 4)} m = ${fmt(r.fArmLb * LBF_TO_N, 1)} N = ${fmt(r.fArmLb, 1)} lbf`}
              />
            )}
            <MathRow
              title="Current and sag"
              formula="I = N x I_limit, V_bus = V_oc - I x R_int"
              work={`I = ${r.n} x ${fmt(r.iLim, 0)} = ${fmt(r.iTotal, 0)} A, V_bus = ${fmt(parseNum(voc), 2)} - ${fmt(r.iTotal, 0)} x ${fmt(parseNum(rInt), 3)} = ${fmt(r.vBus, 2)} V`}
            />
          </WorkingTable>

          {!authed ? (
            <EmptyState
              className="mt-8"
              title="Save named gearbox setups"
              action={
                <Link href="/signup?next=/tools/frc-gear-ratio-calculator" className="btn btn--line btn--sm">
                  Create a free account
                </Link>
              }
            >
              An account saves named gearbox setups so you can put two ratios side by
              side. Reading and calculating never needs one.
            </EmptyState>
          ) : null}
        </div>
      </section>

      {/* Where every motor number came from. */}
      <section className="pb-[var(--padb)]">
        <div className="wrap">
          <Disclosure
            id="gr-notes"
            open={notesOpen}
            onToggle={() => setNotesOpen((v) => !v)}
            title="Where every motor number came from"
          >
            <div className="grid gap-10 lg:grid-cols-3">
              <div className="min-w-0">
                <NoteColumn title="Motor specifications">
                  <li className="!pl-0 before:!hidden">
                    Each motor uses figures published by its own manufacturer, at 12 V. That
                    matters: vendors dyno each other&rsquo;s motors under their own conditions
                    and get different answers. REV&rsquo;s comparison page lists the Kraken X60
                    at 6,271 RPM and 4.21 N&middot;m from REV&rsquo;s bench, while WCP publishes
                    6,000 RPM and 7.09 N&middot;m for the same motor. Assume a real motor lands
                    near, not on, any of them.
                  </li>
                  <li>
                    NEO V1.1, 5,676 RPM, 2.6 N&middot;m, 105 A stall, 1.8 A free, from{" "}
                    <SourceLink href="https://docs.revrobotics.com/brushless/neo/v1.1">
                      REV Robotics
                    </SourceLink>
                    .
                  </li>
                  <li>
                    NEO Vortex, 6,784 RPM, 3.6 N&middot;m, 211 A stall, 3.6 A free, from{" "}
                    <SourceLink href="https://docs.revrobotics.com/brushless/neo/vortex">
                      REV Robotics
                    </SourceLink>
                    .
                  </li>
                  <li>
                    Kraken X60, 6,000 RPM / 7.09 N&middot;m / 366 A trapezoidal and 5,800 RPM
                    / 9.37 N&middot;m / 483 A FOC, from{" "}
                    <SourceLink href="https://docs.wcproducts.com/kraken-x60">
                      WestCoast Products
                    </SourceLink>
                    .
                  </li>
                  <li>
                    Kraken X44, 7,530 RPM / 4.05 N&middot;m / 275 A trapezoidal and 7,368 RPM
                    / 5.01 N&middot;m / 329 A FOC, from{" "}
                    <SourceLink href="https://docs.wcproducts.com/kraken-x44">
                      WestCoast Products
                    </SourceLink>
                    .
                  </li>
                  <li>
                    Falcon 500, 6,380 RPM, 4.69 N&middot;m, 257 A stall, 1.5 A free, from{" "}
                    <SourceLink href="https://store.ctr-electronics.com/products/falcon-500-powered-by-talon-fx">
                      CTR Electronics
                    </SourceLink>
                    .
                  </li>
                  <li>
                    CIM, 5,310 RPM, 2.425 N&middot;m, 133 A stall, 2.7 A free, from{" "}
                    <SourceLink href="https://andymark.com/products/2-5-in-cim-motor">
                      AndyMark am-0255
                    </SourceLink>
                    .
                  </li>
                  <li>
                    Left out on purpose: the Mini CIM, because AndyMark and CTR Electronics
                    no longer carry it and only third-party mirrors of its spec sheet
                    survive, and the CTRE Minion, whose store page publishes stall torque
                    and peak power but not free speed or stall current.
                  </li>
                </NoteColumn>
              </div>

              <NoteColumn title="Preset gearboxes and limits">
                <li>
                  ToughBox Mini 8.45:1 is AndyMark&rsquo;s published gearset for that option:
                  a 14T CIM pinion into a 50T cluster gear, then a 19T cluster into a 45T
                  output. (50 / 14) x (45 / 19) = 8.459, which the vendor rounds to
                  8.45:1.{" "}
                  <SourceLink href="https://www.andymark.com/products/toughbox-mini-options-angled-8-45-1">
                    AndyMark
                  </SourceLink>
                </li>
                <li>
                  SDS MK4i drive gearing is L1 8.14:1, L2 6.75:1, L3 6.12:1, on the
                  module&rsquo;s 4 in wheel.{" "}
                  <SourceLink href="https://andymark.com/products/sds-mk4i-swerve-modules">
                    Swerve Drive Specialties
                  </SourceLink>
                </li>
                <li>
                  Electrical limits: 120 A main breaker (Cooper Bussmann CB285-120),
                  brownout at 6.75 V (the default on Systemcore, from Limelight&rsquo;s
                  alpha/beta Systemcore OS notes, and on the roboRIO 2.0; the roboRIO 1.0 is fixed at
                  6.3 V), and the roboRIO&rsquo;s 6 V rail droop near 6.8 V, from WPILib.
                  These match the constants in the{" "}
                  <Link href="/tools/frc-current-budget" className="link">
                    current and brownout calculator
                  </Link>
                  .
                </li>
                <li>
                  Battery model V_bus = V_oc &minus; I x R_int. A healthy pack reads 12.7 to
                  13.5 V open with internal resistance near 0.011 &#8486; new. Over 0.020
                  &#8486; means retire it.
                </li>
              </NoteColumn>

              <NoteColumn title="Assumptions worth arguing with">
                <li>
                  Coefficient of friction is not a vendor spec. The 0.8 to 1.4 range comes
                  from community measurements and swings with tread wear, carpet type,
                  dust and test method. If grip decides your design, drag your own robot
                  across carpet on a scale.
                </li>
                <li>
                  The speed derate is a convention, not physics. Free speed is exact
                  kinematics, the 80 to 85% multiplier is the long-standing FRC allowance
                  for rolling resistance, gearbox drag and scrub.
                </li>
                <li>
                  Torque here is peak, near-stall torque. A DC motor makes maximum torque
                  at zero speed. Once the wheels turn, back-EMF pulls current below your
                  limit and torque with it, so this is the shove at the moment of contact,
                  not a number you hold at speed.
                </li>
                <li>
                  Efficiency is applied to torque, not speed. Gearbox losses barely slow
                  the no-load output, they eat the force you get out of it.
                </li>
                <li>
                  Wheel diameter is nominal. Tread compresses under a loaded robot, so
                  effective rolling diameter runs a couple of percent under the number
                  printed on the wheel.
                </li>
                <li>
                  Traction assumes weight shared evenly across driven wheels on level
                  carpet. Weight transfer under hard acceleration, a defended pin, or a
                  ramp all change the answer.
                </li>
                <li>
                  This is a steady-state, first-order model. It doesn&rsquo;t simulate
                  acceleration curves, motor heating over a match, wheel scrub in a turn,
                  or a sagging battery&rsquo;s effect on torque. Prototype and measure
                  before you commit to a ratio.
                </li>
              </NoteColumn>
            </div>
            <p className="small mt-10">Not affiliated with or endorsed by FIRST.</p>
          </Disclosure>
        </div>
      </section>
    </>
  );
}
