"use client";

import * as React from "react";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Led } from "@/components/ui/led";
import {
  Disclosure,
  Fact,
  NoteColumn,
  RESULT_BAR,
  RESULT_FRAME,
  SectionHead,
  SourceLink,
  Stat,
  ToolHeader,
} from "@/components/tools/tool-ui";
import { SavedScenarios, type ToolScenario } from "@/components/tools/saved-scenarios";
import { readBoolean, readChoice, readNumberText, type ScenarioInputs } from "@/lib/app/tool-scenario-rules";

/* ------------------------------------------------------------------ *
 * VERIFIED DATA: every number below is sourced in tools_verified.json
 * (FRC Wire Gauge & Voltage-Drop / Breaker Calculator).
 * ------------------------------------------------------------------ */

/**
 * DC resistance of solid annealed copper (100% IACS) at 20 C, ohm / 1000 ft.
 * Confidence "certain": HyperPhysics (GSU) AWG table, independently reproduced
 * from R = rho/A with rho = 1.7241e-8 ohm*m and the AWG diameter definition.
 * https://hyperphysics.gsu.edu/hbase/Tables/wirega.html
 */
const RESISTANCE_OHM_PER_1000FT: Readonly<Record<number, number>> = {
  6: 0.3951,
  8: 0.6282,
  10: 0.9989,
  12: 1.588,
  14: 2.525,
  16: 4.016,
  18: 6.385,
  20: 10.15,
  22: 16.14,
  24: 25.67,
};

/** AWG gauges offered, thick -> thin. */
const AWG_OPTIONS: readonly number[] = [6, 8, 10, 12, 14, 16, 18, 20, 22, 24];

/** Copper resistivity (annealed, 100% IACS) at 20 C, for the diameter/area readout. */
const COPPER_RESISTIVITY_OHM_M = 1.7241e-8; // ohm*m, confidence "certain"

/** Copper temperature coefficient of resistance at 20 C. Confidence "high". */
const DEFAULT_ALPHA_PER_C = 0.00393; // per degree C (IEC 60028 / CRC Handbook)

/** Round-trip conductor factor: supply + return. Physics identity. */
const ROUND_TRIP_FACTOR = 2;

/** Nominal FRC battery / system voltage. R601-A, confidence "high" (editable). */
const DEFAULT_SYSTEM_VOLTAGE = 12; // V nominal

/** Stranded-wire resistance uplift over the solid 20 C table. needs_range. */
const STRANDED_UPLIFT_LOW = 0.02; // +2%
const STRANDED_UPLIFT_HIGH = 0.05; // +5%

/**
 * FRC minimum legal wire gauge per circuit. Numerically SMALLER AWG = thicker.
 * Main path = R609 (6 AWG); branch rows = R622 Table 8-4 (2026 TU22, == 2025 V11).
 */
interface CircuitType {
  id: string;
  label: string;
  minAwg: number;
  rule: string;
}

const CIRCUIT_TYPES: readonly CircuitType[] = [
  {
    id: "main",
    label: "120 A main power path (battery / main breaker / PD board)",
    minAwg: 6,
    rule: "R609: 6 AWG (7 SWG / 16 mm²) or larger",
  },
  {
    id: "b40",
    label: "31-40 A breaker-protected circuit (e.g. drive motor controller)",
    minAwg: 12,
    rule: "R622 Table 8-4: 12 AWG (13 SWG / 4 mm²)",
  },
  {
    id: "b30",
    label: "21-30 A breaker-protected circuit",
    minAwg: 14,
    rule: "R622 Table 8-4: 14 AWG (16 SWG / 2.5 mm²)",
  },
  {
    id: "b20",
    label: "6-20 A breaker / 11-20 A fuse; PD board to VRM-RPM / PCM-PH",
    minAwg: 18,
    rule: "R622 Table 8-4: 18 AWG (19 SWG / 1 mm²)",
  },
  {
    id: "b5",
    label: "≤5 A breaker / ≤10 A fuse / motor power adapter board",
    minAwg: 22,
    rule: "R622 Table 8-4: 22 AWG (22 SWG / 0.5 mm²)",
  },
  {
    id: "vrm2",
    label: "VRM 2 A circuits / ≤2 A fuse-protected circuit",
    minAwg: 24,
    rule: "R622 Table 8-4: 24 AWG (24 SWG / 0.25 mm²)",
  },
];

/** One-way length units -> feet. Standard exact conversions (1 in = 1/12 ft, 1 ft = 0.3048 m). */
type LengthUnit = "in" | "ft" | "m";
const LENGTH_TO_FEET: Readonly<Record<LengthUnit, number>> = {
  in: 1 / 12,
  ft: 1,
  m: 1 / 0.3048,
};

/* ------------------------------------------------------------------ *
 * Small pure helpers
 * ------------------------------------------------------------------ */

/** AWG diameter definition d(in) = 0.005 * 92^((36-n)/39). Exact. */
function awgDiameterInch(n: number): number {
  return 0.005 * Math.pow(92, (36 - n) / 39);
}

/** Conductor cross-sectional area in mm^2 from the AWG diameter. */
function awgAreaMm2(n: number): number {
  const dMm = awgDiameterInch(n) * 25.4;
  return (Math.PI / 4) * dMm * dMm;
}

const num = (v: string, fallback: number): number => {
  const p = parseFloat(v);
  return Number.isFinite(p) ? p : fallback;
};

const fmt = (v: number, digits: number): string =>
  v.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

interface DropResult {
  rCircuit: number; // ohms, round-trip
  vDrop: number;
  percent: number;
  vLoad: number;
}

/**
 * Voltage drop for a single gauge at a given resistance-per-1000ft.
 * V_drop = I * (2 * L_oneway_ft * R_per_1000ft / 1000).
 */
function computeDrop(
  current: number,
  lengthFt: number,
  rPer1000: number,
  systemVoltage: number
): DropResult {
  const rCircuit = (ROUND_TRIP_FACTOR * lengthFt * rPer1000) / 1000;
  const vDrop = current * rCircuit;
  return {
    rCircuit,
    vDrop,
    percent: systemVoltage > 0 ? (vDrop / systemVoltage) * 100 : 0,
    vLoad: systemVoltage - vDrop,
  };
}

/** Effective ohm/1000ft after temperature + optional stranded uplift. */
function effectiveResistance(
  base20C: number,
  tempC: number,
  alpha: number,
  uplift: number
): number {
  const tempFactor = 1 + alpha * (tempC - 20);
  return base20C * tempFactor * (1 + uplift);
}

/**
 * The three drop bands, as words rather than as hues.
 *
 * The old build painted these emerald / amber / red, which is a fourth, fifth
 * and sixth colour the palette does not own, and it left the state carried by
 * colour alone. The band is a sentence, so it never depends on a hue.
 */
function percentBand(pct: number): {
  tone: "ok" | "warn" | "bad";
  label: string;
} {
  if (pct < 3) return { tone: "ok", label: "under 3%" };
  if (pct <= 5) return { tone: "warn", label: "3 to 5%" };
  return { tone: "bad", label: "over 5%" };
}

/* ------------------------------------------------------------------ *
 * Component
 * ------------------------------------------------------------------ */

/**
 * The wire gauge and voltage drop checker.
 *
 * This page answers a yes or no question an inspector will also ask, so the
 * verdict sits beside the inputs and stays in view while you edit. Under it,
 * the whole decision space as a table of every gauge, because the number a
 * team actually needs is "which gauge should I have used", not "what did
 * this one gauge do".
 */
export default function WireGaugeCalculator({
  authed,
  scenarios = [],
}: {
  authed: boolean;
  /** This account's saved scenarios for the tool (empty when signed out). */
  scenarios?: ToolScenario[];
}): React.JSX.Element {
  // Core inputs
  const [current, setCurrent] = useState("40");
  const [length, setLength] = useState("10");
  const [lengthUnit, setLengthUnit] = useState<LengthUnit>("ft");
  const [gauge, setGauge] = useState(12);
  const [circuitId, setCircuitId] = useState<string>("b40");
  const [strandedWarm, setStrandedWarm] = useState(true);
  const [targetPct, setTargetPct] = useState("5");

  // Advanced (sourced defaults, editable)
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [tempC, setTempC] = useState("20");
  const [systemVoltage, setSystemVoltage] = useState(String(DEFAULT_SYSTEM_VOLTAGE));
  const [alpha, setAlpha] = useState(String(DEFAULT_ALPHA_PER_C));
  const [upliftLowPct, setUpliftLowPct] = useState(String(STRANDED_UPLIFT_LOW * 100));
  const [upliftHighPct, setUpliftHighPct] = useState(String(STRANDED_UPLIFT_HIGH * 100));

  const [notesOpen, setNotesOpen] = useState(false);

  const circuit = useMemo(
    () => CIRCUIT_TYPES.find((c) => c.id === circuitId) ?? CIRCUIT_TYPES[0],
    [circuitId]
  );

  const derived = useMemo(() => {
    const I = num(current, 0);
    const Lft = num(length, 0) * LENGTH_TO_FEET[lengthUnit];
    const V = num(systemVoltage, DEFAULT_SYSTEM_VOLTAGE);
    const T = num(tempC, 20);
    const a = num(alpha, DEFAULT_ALPHA_PER_C);
    const upLow = strandedWarm ? num(upliftLowPct, 0) / 100 : 0;
    const upHigh = strandedWarm ? num(upliftHighPct, 0) / 100 : 0;

    const rBase = RESISTANCE_OHM_PER_1000FT[gauge];

    // Low bound = solid @ 20 C (the exact table anchor).
    // High bound = warm + stranded (only when strandedWarm mode is on).
    const rLow = rBase;
    const rHigh = strandedWarm ? effectiveResistance(rBase, T, a, upHigh) : rBase;
    const rTypical = strandedWarm ? effectiveResistance(rBase, T, a, upLow) : rBase;

    const low = computeDrop(I, Lft, rLow, V);
    const typical = computeDrop(I, Lft, rTypical, V);
    const high = computeDrop(I, Lft, rHigh, V);

    // FRC compliance: smaller AWG number = thicker = compliant.
    const compliant = gauge <= circuit.minAwg;

    // Thinnest FRC-legal gauge that also keeps the (worst-case) drop under target.
    const tgt = num(targetPct, 0);
    let recommendedGauge: number | null = null;
    for (const g of AWG_OPTIONS) {
      if (g > circuit.minAwg) continue; // legal gauges only: the minimum or thicker (smaller AWG)
      const rr = strandedWarm
        ? effectiveResistance(RESISTANCE_OHM_PER_1000FT[g], T, a, upHigh)
        : RESISTANCE_OHM_PER_1000FT[g];
      const d = computeDrop(I, Lft, rr, V);
      if (d.percent <= tgt) recommendedGauge = g; // keep the thinnest that passes
    }

    // The whole decision space, one row per gauge. Same maths as the headline
    // figure, so the row for the selected gauge always agrees with the slab.
    const ladder = AWG_OPTIONS.map((g) => {
      const base = RESISTANCE_OHM_PER_1000FT[g];
      const rr = strandedWarm ? effectiveResistance(base, T, a, upHigh) : base;
      const d = computeDrop(I, Lft, rr, V);
      return {
        gauge: g,
        base,
        drop: d.vDrop,
        percent: d.percent,
        legal: g <= circuit.minAwg,
        underTarget: d.percent <= tgt,
      };
    });

    return {
      I,
      Lft,
      V,
      rBase,
      rHighPer1000: rHigh,
      low,
      typical,
      high,
      compliant,
      recommendedGauge,
      ladder,
      diameterIn: awgDiameterInch(gauge),
      areaMm2: awgAreaMm2(gauge),
    };
  }, [
    current,
    length,
    lengthUnit,
    gauge,
    circuit,
    strandedWarm,
    targetPct,
    tempC,
    systemVoltage,
    alpha,
    upliftLowPct,
    upliftHighPct,
  ]);

  const band = percentBand(derived.high.percent);
  const rangeMode = strandedWarm;

  /* ------------------------ saved scenarios ------------------------ */
  // The length is stored in the unit it was typed in, so it only loads
  // alongside a unit it can be read in.
  const scenarioInputs: ScenarioInputs = {
    current,
    length,
    lengthUnit,
    gauge,
    circuitId,
    strandedWarm,
    targetPct,
    tempC,
    systemVoltage,
    alpha,
    upliftLowPct,
    upliftHighPct,
  };
  const scenarioName = `${current} A, ${length} ${lengthUnit}, ${gauge} AWG`;

  function applyScenario(src: ScenarioInputs): void {
    const lu = readChoice(src, "lengthUnit", ["in", "ft", "m"] as const);
    if (lu) {
      setLengthUnit(lu);
      const l = readNumberText(src, "length", 0, 100000);
      if (l !== undefined) setLength(l);
    }
    const g = readChoice(src, "gauge", AWG_OPTIONS);
    if (g !== undefined) setGauge(g);
    const c = readChoice(src, "circuitId", CIRCUIT_TYPES.map((x) => x.id));
    if (c) setCircuitId(c);
    const sw = readBoolean(src, "strandedWarm");
    if (sw !== undefined) setStrandedWarm(sw);

    const fields: [string, number, number, (v: string) => void][] = [
      ["current", 0, 1000, setCurrent],
      ["targetPct", 0, 100, setTargetPct],
    ];
    // The rest live in the advanced panel, so show it when one isn't the default.
    const advanced: [string, number, number, (v: string) => void, string][] = [
      ["tempC", -60, 250, setTempC, "20"],
      ["systemVoltage", 0, 100, setSystemVoltage, String(DEFAULT_SYSTEM_VOLTAGE)],
      ["alpha", 0, 1, setAlpha, String(DEFAULT_ALPHA_PER_C)],
      ["upliftLowPct", 0, 100, setUpliftLowPct, String(STRANDED_UPLIFT_LOW * 100)],
      ["upliftHighPct", 0, 100, setUpliftHighPct, String(STRANDED_UPLIFT_HIGH * 100)],
    ];
    for (const [key, min, max, set] of fields) {
      const v = readNumberText(src, key, min, max);
      if (v !== undefined) set(v);
    }
    for (const [key, min, max, set, fallback] of advanced) {
      const v = readNumberText(src, key, min, max);
      if (v === undefined) continue;
      set(v);
      if (v !== fallback) setShowAdvanced(true);
    }
  }

  return (
    <>
      <ToolHeader
        crumb="Wire gauge"
        title="Wire gauge and voltage drop calculator"
        lead={
          <>
            Is this wire thick enough, and is it legal? You get the round-trip
            voltage drop from Ohm&rsquo;s law, checked against the minimum gauge
            the manual sets for your breaker.
          </>
        }
        note="Figures track the 2026 REBUILT Game Manual (TU22) and the AWG and IACS copper constants. Check the current manual before an event."
        still="canWiring"
        zoom={1.5}
        origin="60% 92%"
      />

      {/* The calculator: the run on the left, the verdict on the right. */}
      <section aria-labelledby="wg-run-h">
        <div className="wrap g12 items-start">
          <div className="col-span-7 max-lg:col-span-12">
            <div className="frame">
              <div className="frame__bar">
                <b id="wg-run-h">The run</b>
                <span>Supply and return both count</span>
              </div>

              <div className="frame__body grid gap-x-5 gap-y-6 sm:grid-cols-2">
                <div className="field">
                  <label className="field-label" htmlFor="wg-current">
                    Load current (A)
                  </label>
                  <input
                    id="wg-current"
                    className="input"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    value={current}
                    onChange={(e) => setCurrent(e.target.value)}
                  />
                  <p className="hint">Continuous current the circuit carries.</p>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="wg-length">
                    One-way run length
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="wg-length"
                      className="input min-w-0"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      value={length}
                      onChange={(e) => setLength(e.target.value)}
                    />
                    <select
                      aria-label="Length unit"
                      className="input select w-[7.5rem] shrink-0"
                      value={lengthUnit}
                      onChange={(e) => setLengthUnit(e.target.value as LengthUnit)}
                    >
                      <option value="in">inches</option>
                      <option value="ft">feet</option>
                      <option value="m">meters</option>
                    </select>
                  </div>
                  <p className="hint">
                    PD board to the device. The tool doubles it for supply and return.
                  </p>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="wg-gauge">
                    Wire gauge (AWG)
                  </label>
                  <select
                    id="wg-gauge"
                    className="input select"
                    value={gauge}
                    onChange={(e) => setGauge(Number(e.target.value))}
                  >
                    {AWG_OPTIONS.map((g) => (
                      <option key={g} value={g}>
                        {g} AWG
                      </option>
                    ))}
                  </select>
                  <p className="hint">A smaller number means thicker wire.</p>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="wg-target">
                    Voltage drop target (%)
                  </label>
                  <input
                    id="wg-target"
                    className="input"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="0.5"
                    value={targetPct}
                    onChange={(e) => setTargetPct(e.target.value)}
                  />
                  <p className="hint">Sets the gauge table below. Common guidance, not an FRC rule.</p>
                </div>

                <div className="field sm:col-span-2">
                  <label className="field-label" htmlFor="wg-circuit">
                    Circuit type and protection
                  </label>
                  <select
                    id="wg-circuit"
                    className="input select"
                    value={circuitId}
                    onChange={(e) => setCircuitId(e.target.value)}
                  >
                    {CIRCUIT_TYPES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <p className="hint">Sets the minimum gauge check. {circuit.rule}.</p>
                </div>
              </div>

              <div className="border-t border-line px-7 py-4 max-sm:px-[18px]">
                <label className="choice items-start py-1">
                  <input
                    type="checkbox"
                    className="check mt-0.5"
                    checked={strandedWarm}
                    onChange={(e) => setStrandedWarm(e.target.checked)}
                  />
                  <span>
                    <span className="block font-medium">Stranded and warm, the realistic range</span>
                    <span className="hint mt-1 block">
                      Real FRC wire is stranded and runs warm. Adds{" "}
                      {fmt(num(upliftLowPct, 0), 0)} to {fmt(num(upliftHighPct, 0), 0)}%
                      plus temperature and shows a range. Turn it off for the exact
                      solid copper 20&deg;C figure.
                    </span>
                  </span>
                </label>
              </div>

              <div className="border-t border-line px-7 max-sm:px-[18px]">
                <Disclosure
                  id="wg-advanced"
                  size="small"
                  className="border-0"
                  open={showAdvanced}
                  onToggle={() => setShowAdvanced((v) => !v)}
                  title="Advanced: temperature, system voltage, stranded uplift"
                >
                  <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
                    <div className="field">
                      <label className="field-label" htmlFor="wg-temp">
                        Conductor temp (&deg;C)
                      </label>
                      <input
                        id="wg-temp"
                        className="input"
                        type="number"
                        inputMode="decimal"
                        value={tempC}
                        onChange={(e) => setTempC(e.target.value)}
                      />
                      <p className="hint">20&deg;C is the table reference.</p>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="wg-voltage">
                        System voltage (V)
                      </label>
                      <input
                        id="wg-voltage"
                        className="input"
                        type="number"
                        inputMode="decimal"
                        value={systemVoltage}
                        onChange={(e) => setSystemVoltage(e.target.value)}
                      />
                      <p className="hint">12 V nominal, R601-A.</p>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="wg-alpha">
                        Copper &alpha; (/&deg;C)
                      </label>
                      <input
                        id="wg-alpha"
                        className="input"
                        type="number"
                        inputMode="decimal"
                        step="0.0001"
                        value={alpha}
                        onChange={(e) => setAlpha(e.target.value)}
                      />
                      <p className="hint">0.00393, IEC 60028.</p>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="wg-uplift">
                        Stranded uplift (% low to high)
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="wg-uplift"
                          aria-label="Stranded uplift low percent"
                          className="input min-w-0"
                          type="number"
                          inputMode="decimal"
                          value={upliftLowPct}
                          onChange={(e) => setUpliftLowPct(e.target.value)}
                        />
                        <input
                          aria-label="Stranded uplift high percent"
                          className="input min-w-0"
                          type="number"
                          inputMode="decimal"
                          value={upliftHighPct}
                          onChange={(e) => setUpliftHighPct(e.target.value)}
                        />
                      </div>
                      <p className="hint">A 2 to 5% estimate. Check it for your wire.</p>
                    </div>
                  </div>
                </Disclosure>
              </div>
            </div>
          </div>

          {/* The verdict. It stays in view while you edit the run. */}
          <div className="col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1 max-lg:mt-6 lg:sticky lg:top-[calc(var(--nav)+24px)]">
            <div className={RESULT_FRAME}>
              <div className={RESULT_BAR}>
                <b>Verdict</b>
                <span>{derived.compliant ? "Passes the gauge rule" : "Fails the gauge rule"}</span>
              </div>
              <div className="frame__body" aria-live="polite">
                <p className="flex items-start gap-3.5">
                  <Led on tone={derived.compliant ? "go" : "stop"} className="mt-[9px]" />
                  <span className="h3">
                    {derived.compliant
                      ? `${gauge} AWG is legal on this circuit.`
                      : `${gauge} AWG is too thin for this circuit.`}
                  </span>
                </p>
                <p className="small mt-3 pl-[26px]">
                  Minimum here is {circuit.minAwg} AWG. {circuit.rule}.
                </p>

                <div className="mt-7 grid gap-6 border-t border-line pt-6">
                  <Stat
                    size="xl"
                    value={
                      rangeMode
                        ? `${fmt(derived.low.vDrop, 2)}-${fmt(derived.high.vDrop, 2)}`
                        : fmt(derived.low.vDrop, 2)
                    }
                    unit="V"
                    label="Dropped over the run"
                  />
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                    <Stat
                      value={
                        rangeMode
                          ? `${fmt(derived.low.percent, 1)}-${fmt(derived.high.percent, 1)}`
                          : fmt(derived.low.percent, 1)
                      }
                      unit="%"
                      label={`Of ${fmt(derived.V, 0)} V nominal, ${band.label}`}
                    />
                    <Stat
                      value={
                        rangeMode
                          ? `${fmt(derived.high.vLoad, 2)}-${fmt(derived.low.vLoad, 2)}`
                          : fmt(derived.low.vLoad, 2)
                      }
                      unit="V"
                      label="Left at the load"
                    />
                  </div>
                </div>
              </div>

              <dl className="m-0 border-t border-line px-7 py-2 max-sm:px-[18px]">
                <Fact term="Conductor">
                  {gauge} AWG, {fmt(derived.diameterIn, 4)} in dia, {fmt(derived.areaMm2, 2)}{" "}mm&sup2;
                </Fact>
                <Fact term="Resistance">
                  {fmt(derived.rBase, derived.rBase < 1 ? 4 : 3)}{" "}&#8486;/1000 ft, solid Cu at 20&deg;C
                </Fact>
                <Fact term="Circuit">
                  {fmt(derived.low.rCircuit * 1000, 1)}
                  {rangeMode ? ` to ${fmt(derived.high.rCircuit * 1000, 1)}` : ""}{" "}m&#8486; round trip
                </Fact>
                <Fact term="Electrical length">
                  {fmt(derived.Lft * ROUND_TRIP_FACTOR, 2)} ft, {fmt(derived.Lft, 2)} ft each way
                </Fact>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* Every gauge against this run: the number a team needs is usually
          "which gauge should I have used", not "what did this one do". */}
      <section className="section" aria-labelledby="wg-ladder-h">
        <div className="wrap">
          <SectionHead
            id="wg-ladder-h"
            title="What every gauge would do on this run"
            lead={
              <>
                {fmt(derived.I, 0)} A over {fmt(derived.Lft, 2)} ft one way,{" "}
                {rangeMode ? "worst case, stranded and warm" : "solid copper at 20°C"}. A
                gauge only works if it&rsquo;s legal on this circuit and under your{" "}
                {fmt(num(targetPct, 0), 1)}% target.
              </>
            }
          />

          <div className="frame">
            <div className="frame__bar">
              {derived.recommendedGauge !== null ? (
                <b className="flex items-center gap-2.5">
                  <Led on size="sm" />
                  Thinnest gauge that works: {derived.recommendedGauge} AWG
                </b>
              ) : (
                <b className="flex items-center gap-2.5">
                  <Led on size="sm" tone="stop" />
                  Nothing down to 6 AWG holds this target. Shorten the run or split the load.
                </b>
              )}
              <span className="max-sm:hidden">Selected: {gauge} AWG</span>
            </div>
            {/* `tabIndex` because this table is 46rem wide and holds no links:
                below that width the scroller is reachable by pointer only, and
                the right-hand columns cannot be read from a keyboard at all.
                Under 640 it stacks instead (.table--stack): one small card per
                gauge, every figure under its own label. */}
            <div className="scroll-x" tabIndex={0}>
              <table
                className="table table--boxed table--stack sm:min-w-[46rem]"
                style={{ "--stack-cols": 3 } as React.CSSProperties}
              >
                <caption className="sr-only">
                  Voltage drop and legality for every offered wire gauge on the run
                  described above.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Gauge</th>
                    <th scope="col" className="num-col">&#8486;/1000 ft</th>
                    <th scope="col" className="num-col">Volts dropped</th>
                    <th scope="col" className="num-col">% of {fmt(derived.V, 0)} V</th>
                    <th scope="col">Rule</th>
                    <th scope="col">Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {derived.ladder.map((r) => {
                    const chosen = r.gauge === gauge;
                    const pick = r.gauge === derived.recommendedGauge;
                    return (
                      <tr key={r.gauge} className={chosen ? "font-medium" : ""}>
                        <th scope="row" className="!border-b-line !py-3 !text-[15px] !font-medium !text-[var(--text)] max-sm:col-span-1 max-sm:self-center">
                          <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
                            <Led on={chosen} size="sm" />
                            {r.gauge} AWG
                            {chosen ? <span className="sr-only">(selected)</span> : null}
                          </span>
                        </th>
                        <td data-label={"\u2126/1000 ft"} className="num-col">{fmt(r.base, r.base < 1 ? 4 : 3)}</td>
                        <td data-label="Volts dropped" className="num-col">{fmt(r.drop, 2)} V</td>
                        <td data-label={`% of ${fmt(derived.V, 0)} V`} className="num-col">{fmt(r.percent, 1)}%</td>
                        <td data-label="Rule" className="text-muted max-sm:col-span-3">
                          {r.legal ? "Meets the minimum" : `Below ${circuit.minAwg} AWG`}
                        </td>
                        {/* on a phone the verdict sits on the gauge's own line */}
                        <td className="max-sm:col-start-2 max-sm:col-end-4 max-sm:row-start-1 max-sm:self-center max-sm:justify-self-end">
                          {!r.legal ? (
                            <span className="chip chip--stop">Not legal here</span>
                          ) : !r.underTarget ? (
                            <span className="chip">Legal, over target</span>
                          ) : pick ? (
                            <span className="chip chip--go">
                              <Led on size="sm" />
                              Use this one
                            </span>
                          ) : (
                            <span className="chip chip--line">Works</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="g12 mt-8 items-start">
            <div className="well col-span-7 max-lg:col-span-12">
              <p className="font-medium text-[var(--text)]">What &ldquo;legal&rdquo; doesn&rsquo;t mean</p>
              <p className="mt-1 text-muted">
                Table 8-4 and R609 set the minimum safe size, not the size that keeps
                voltage where you want it. A gauge can pass inspection and still drop
                most of a volt on a long drive run, so read the drop column, not just
                the rule column.
              </p>
            </div>

            <div className="col-span-4 col-start-9 flex flex-wrap items-center justify-end gap-3 max-lg:col-span-12 max-lg:col-start-1 max-lg:mt-6 max-lg:justify-start">
              <button type="button" className="btn btn--ink btn--sm" onClick={() => window.print()}>
                Print this sheet
              </button>
              {authed ? (
                <SavedScenarios
                  tool="frc-wire-gauge-calculator"
                  initial={scenarios}
                  inputs={scenarioInputs}
                  suggestedName={scenarioName}
                  onLoad={applyScenario}
                  variant="line"
                />
              ) : (
                <Link href="/signup?next=/tools/frc-wire-gauge-calculator" className="btn btn--line btn--sm">
                  Save this run to an account
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Every formula and every source, folded away until someone asks. */}
      <section className="pb-[var(--padb)]">
        <div className="wrap">
          <Disclosure
            id="wg-notes"
            open={notesOpen}
            onToggle={() => setNotesOpen((v) => !v)}
            title="Every formula and every source"
          >
            <div className="grid gap-10 lg:grid-cols-3">
              <NoteColumn title="Formulas used">
                <li>
                  AWG diameter, by definition: d(in) = 0.005 &times; 92
                  <sup>((36&minus;n)/39)</sup>, area A = (&pi;/4)d&sup2;.
                </li>
                <li>
                  Round-trip resistance: R = 2 &times; L<sub>one-way (ft)</sub>{" "}&times; R
                  <sub>/1000ft</sub>{" "}/ 1000. The &times;2 is not optional.
                </li>
                <li>Voltage drop, Ohm&rsquo;s law: V = I &times; R.</li>
                <li>Percent drop: V / 12 V nominal &times; 100.</li>
                <li>
                  Temperature: R<sub>T</sub> = R<sub>20</sub>(1 + &alpha;(T&minus;20)),
                  &alpha; = 0.00393/&deg;C for copper.
                </li>
              </NoteColumn>

              <NoteColumn title="Where it stops being true">
                <li>
                  The table is DC resistance for solid annealed copper at 20&deg;C. Real
                  wire is stranded and warm, so actual drop runs 2 to 8% higher. That is
                  what the stranded mode is for.
                </li>
                <li>
                  Percent is measured against 12 V nominal. A rested pack sits near 12.7
                  to 13.1 V and sags under load, so this is a design reference, not a
                  live reading.
                </li>
                <li>
                  The 3% and 5% bands are engineering guidance. FRC sets no maximum drop,
                  only a minimum gauge.
                </li>
                <li>
                  Wiring attached or specified by a manufacturer, like the leads already
                  on a motor controller, is exempt from R622. This checker is for wire
                  your team runs.
                </li>
                <li>
                  Gauges and rule numbers are 2026 (TU22) and match 2025 V11, but FRC
                  revises wiring rules. This is not a substitute for inspection.
                </li>
              </NoteColumn>

              <NoteColumn title="Sources for every default">
                <li>
                  Per-gauge resistance (&#8486;/1000 ft, solid Cu, 20&deg;C): 6=0.3951,
                  8=0.6282, 10=0.9989, 12=1.588, 14=2.525, 16=4.016, 18=6.385, 20=10.15,
                  22=16.14, 24=25.67, from the{" "}
                  <SourceLink href="https://hyperphysics.gsu.edu/hbase/Tables/wirega.html">
                    HyperPhysics AWG table
                  </SourceLink>
                  , reproduced from R = &rho;/A.
                </li>
                <li>
                  Copper resistivity &rho; = 1.7241&times;10<sup>&minus;8</sup>{" "}&#8486;&middot;m
                  at 20&deg;C, 100% IACS ({COPPER_RESISTIVITY_OHM_M.toExponential(4)}), IEC
                  60028.
                </li>
                <li>Copper &alpha; = 0.00393/&deg;C at 20&deg;C, IEC 60028.</li>
                <li>Round-trip factor &times;2, a series-circuit identity.</li>
                <li>
                  12 V nominal, 6 AWG main path, 120 A main breaker, and the Table 8-4
                  minimums (31 to 40 A gives 12, 21 to 30 A gives 14, 6 to 20 A gives 18,
                  5 A and under gives 22, VRM 2 A gives 24), from the{" "}
                  <SourceLink href="https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf">
                    2026 REBUILT Game Manual, R601-A, R609, R622
                  </SourceLink>
                  .
                </li>
                <li>
                  Stranded uplift of 2 to 5% over the solid table is an estimate you can
                  edit, not an exact figure.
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
