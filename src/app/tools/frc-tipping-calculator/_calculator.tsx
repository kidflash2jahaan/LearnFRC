"use client";

import * as React from "react";
import { useMemo, useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { Led } from "@/components/ui/led";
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
import { readChoice, readNumberText, type ScenarioInputs } from "@/lib/app/tool-scenario-rules";

/* ------------------------------------------------------------------ *
 * VERIFIED CONSTANTS: sourced, exact or defined. Do not edit.
 * ------------------------------------------------------------------ */
// NIST CODATA standard acceleration of gravity, exact.
const G_MS2 = 9.80665;
// Exact: 9.80665 / 0.3048 = 32.17405 ft/s^2.
const G_FTS2 = 32.17405;
// NIST exact: 1 lbf = 4.4482216 N.
const LBF_TO_N = 4.4482216;
// NIST exact: 1 in = 25.4 mm.
const IN_TO_MM = 25.4;
// NIST exact: 1 lb = 0.45359237 kg.
const LB_TO_KG = 0.45359237;

/* ------------------------------------------------------------------ *
 * Coefficient-of-friction presets.
 *
 * These are unverifiable: they come from a personal blog and Chief Delphi
 * threads, not from current vendor spec pages. They are presented ONLY as
 * user-editable estimates. Each preset seeds the LOW end of its
 * community-reported range and prints the full range beside it. None of
 * them is a vendor-certified constant, and the page never pretends
 * otherwise.
 * ------------------------------------------------------------------ */
type MuPreset = {
  key: string;
  label: string;
  seed: number; // low end of the community range
  range: string;
  note: string;
};

const MU_PRESETS: MuPreset[] = [
  {
    key: "roughtop",
    label: "Roughtop or wedgetop",
    seed: 1.1,
    range: "1.1 to 1.3",
    note: "The highest-traction common FRC tread. Community values cluster from 1.1 to 1.3. The AndyMark blue-nitrile page lists no number at all.",
  },
  {
    key: "higrip",
    label: "AndyMark HiGrip",
    seed: 0.95,
    range: "0.95 to 1.0, community 1.07",
    note: "AndyMark's historical spec was 0.95 to 1.0 static. The current HiGrip product page no longer lists a coefficient. Community measurements sit near 1.07 for the 4 in wheel.",
  },
  {
    key: "colson",
    label: "Colson or smooth traction",
    seed: 0.9,
    range: "0.9 to 1.1",
    note: "WCP and Chief Delphi consensus: slightly below roughtop on tight-pile carpet.",
  },
  {
    key: "pneumatic",
    label: "Pneumatic, fore and aft",
    seed: 1.27,
    range: "about 1.27 inflated",
    note: "A blog-cited AndyMark figure of 1.27 forwards and backwards, fully inflated, and lower sideways. Not on the current product page.",
  },
  {
    key: "omni",
    label: "Omni or mecanum roller, sideways",
    seed: 0.4,
    range: "0.4 to 0.6",
    note: "Rollers present low lateral friction by design, so the free-rolling direction lands near 0.4 to 0.6.",
  },
  {
    key: "custom",
    label: "Your own measurement",
    seed: 1.1,
    range: "your value",
    note: "Measure your own wheels on Shaw Neyland II 20 competition carpet. That beats every number on this list.",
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

/* ------------------------------------------------------------------ *
 * Component
 * ------------------------------------------------------------------ */

/**
 * The stability calculator.
 *
 * Two failure modes matter to a drive team: the robot goes over, or the
 * robot slips. Both come out of the same few numbers, so the verdict sits
 * beside the inputs and stays in view while you edit. Under it, the
 * cross-section drawn beside what gives out first, and every formula with
 * the entered numbers in it.
 */
export default function TippingCalculator({
  authed,
  scenarios = [],
}: {
  authed: boolean;
  /** This account's saved scenarios for the tool (empty when signed out). */
  scenarios?: ToolScenario[];
}): React.JSX.Element {
  // Lengths are held in the currently-selected display unit.
  const [lengthUnit, setLengthUnit] = useState<"in" | "mm">("in");
  const [massUnit, setMassUnit] = useState<"lb" | "kg">("lb");

  // Defaults are the verified engineering estimates, in inches and pounds.
  const [track, setTrack] = useState("27"); // R104-bounded estimate
  const [wheelbase, setWheelbase] = useState("27"); // R104-bounded estimate
  const [cog, setCog] = useState("13"); // uncertain, the dominant error source
  const [weight, setWeight] = useState("125"); // estimate, override required

  const [muPresetKey, setMuPresetKey] = useState("roughtop");
  const [mu, setMu] = useState("1.1");
  const [drivenFrac, setDrivenFrac] = useState("1.0"); // f, all-wheel drive

  const [yOff, setYOff] = useState("0"); // lateral CoG offset
  const [xOff, setXOff] = useState("0"); // fore and aft CoG offset

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);

  function convertLengths(from: "in" | "mm", to: "in" | "mm"): void {
    if (from === to) return;
    const factor = from === "in" ? IN_TO_MM : 1 / IN_TO_MM;
    const round = (v: string): string => {
      const n = parseNum(v) * factor;
      return to === "mm" ? String(Math.round(n)) : String(Math.round(n * 100) / 100);
    };
    setTrack(round(track));
    setWheelbase(round(wheelbase));
    setCog(round(cog));
    setYOff(round(yOff));
    setXOff(round(xOff));
  }

  function convertMass(from: "lb" | "kg", to: "lb" | "kg"): void {
    if (from === to) return;
    const factor = from === "lb" ? LB_TO_KG : 1 / LB_TO_KG;
    setWeight(String(Math.round(parseNum(weight) * factor * 10) / 10));
  }

  function selectPreset(key: string): void {
    setMuPresetKey(key);
    const p = MU_PRESETS.find((x) => x.key === key);
    if (p && key !== "custom") setMu(String(p.seed));
  }

  function resetAll(): void {
    setLengthUnit("in");
    setMassUnit("lb");
    setTrack("27");
    setWheelbase("27");
    setCog("13");
    setWeight("125");
    setMuPresetKey("roughtop");
    setMu("1.1");
    setDrivenFrac("1.0");
    setYOff("0");
    setXOff("0");
  }

  const activePreset =
    MU_PRESETS.find((p) => p.key === muPresetKey) ?? MU_PRESETS[0];

  /* ------------------------ saved scenarios ------------------------ */
  // Lengths and weight are stored in the units they were typed in, so a
  // length or weight only loads alongside a unit it can be read in. A loaded
  // unit converts the current numbers first, so any it doesn't overwrite
  // still mean the same thing.
  const scenarioInputs: ScenarioInputs = {
    lengthUnit,
    massUnit,
    track,
    wheelbase,
    cog,
    weight,
    muPresetKey,
    mu,
    drivenFrac,
    yOff,
    xOff,
  };
  const scenarioName = `Track ${track} ${lengthUnit}, base ${wheelbase} ${lengthUnit}, CoG ${cog} ${lengthUnit}`;

  function applyScenario(src: ScenarioInputs): void {
    const lu = readChoice(src, "lengthUnit", ["in", "mm"] as const);
    if (lu) {
      convertLengths(lengthUnit, lu);
      setLengthUnit(lu);
      const len = (key: string, min: number) => readNumberText(src, key, min, 10000);
      const t = len("track", 0);
      const wb = len("wheelbase", 0);
      const h = len("cog", 0);
      const y = len("yOff", -10000);
      const x = len("xOff", -10000);
      if (t !== undefined) setTrack(t);
      if (wb !== undefined) setWheelbase(wb);
      if (h !== undefined) setCog(h);
      if (y !== undefined) setYOff(y);
      if (x !== undefined) setXOff(x);
      // the offsets live in the advanced panel, so show them if they're set
      if ((y && parseNum(y) !== 0) || (x && parseNum(x) !== 0)) setShowAdvanced(true);
    }
    const mu_ = readChoice(src, "massUnit", ["lb", "kg"] as const);
    if (mu_) {
      convertMass(massUnit, mu_);
      setMassUnit(mu_);
      const w = readNumberText(src, "weight", 0, 10000);
      if (w !== undefined) setWeight(w);
    }
    const preset = readChoice(src, "muPresetKey", MU_PRESETS.map((p) => p.key));
    if (preset) setMuPresetKey(preset);
    const m = readNumberText(src, "mu", 0, 5);
    if (m !== undefined) setMu(m);
    const f = readNumberText(src, "drivenFrac", 0, 1);
    if (f !== undefined) setDrivenFrac(f);
  }

  /* --------------------------- maths ------------------------------ */
  const r = useMemo(() => {
    const t = parseNum(track);
    const wb = parseNum(wheelbase);
    const h = parseNum(cog);
    const y = Math.abs(parseNum(yOff));
    const x = Math.abs(parseNum(xOff));
    const muN = parseNum(mu);
    const f = Math.min(Math.max(parseNum(drivenFrac), 0), 1);

    const valid = h > 0 && t > 0 && wb > 0;

    // Worst-case restoring lever arms: an offset always cuts the margin.
    const dSide = t / 2 - y; // half-track minus lateral offset
    const dPitch = wb / 2 - x; // half-wheelbase minus fore/aft offset

    // Tier 1, exact rigid-body statics. These ratios are unit-independent.
    const ssf = valid ? t / (2 * h) : NaN; // Static Stability Factor
    const aLatG = valid ? dSide / h : NaN; // lateral tip acceleration, g
    const aLongG = valid ? dPitch / h : NaN; // longitudinal tip acceleration, g
    const thetaSide = valid ? (Math.atan(dSide / h) * 180) / Math.PI : NaN;
    const thetaRamp = valid ? (Math.atan(dPitch / h) * 180) / Math.PI : NaN;

    const tanSide = valid ? dSide / h : NaN;
    const tanPitch = valid ? dPitch / h : NaN;
    // It slides first when mu is under the tip tangent, and tips first when
    // mu is at or above it.
    const sideSlides = valid ? muN < tanSide : false;
    const pitchSlides = valid ? muN < tanPitch : false;

    // Tier 2, friction-dependent. An estimate and a range, never a promise.
    const weightLbf =
      massUnit === "lb" ? parseNum(weight) : parseNum(weight) / LB_TO_KG;
    const pushLbf = muN * f * weightLbf;
    const pushN = pushLbf * LBF_TO_N;

    return {
      valid,
      t,
      wb,
      h,
      y,
      x,
      f,
      dSide,
      dPitch,
      ssf,
      aLatG,
      aLatMs2: aLatG * G_MS2,
      aLatFts2: aLatG * G_FTS2,
      aLongG,
      aLongMs2: aLongG * G_MS2,
      aLongFts2: aLongG * G_FTS2,
      thetaSide,
      thetaRamp,
      sideSlides,
      pitchSlides,
      tanSide,
      tanPitch,
      weightLbf,
      pushLbf,
      pushN,
      muN,
    };
  }, [track, wheelbase, cog, yOff, xOff, mu, drivenFrac, weight, massUnit]);

  // Plain-language read-out from the Static Stability Factor.
  const tippiness = useMemo(() => {
    if (!r.valid) return "not enough numbers";
    if (r.ssf >= 1.2) return "very stable";
    if (r.ssf >= 1.0) return "stable";
    if (r.ssf >= 0.85) return "moderate, watch hard turns";
    return "tippy";
  }, [r.valid, r.ssf]);

  const lu = lengthUnit;
  const mnu = massUnit;

  /* --------------------------- diagram ---------------------------- */
  // Front-view cross-section. Every ratio is unit-independent, so we scale
  // whatever unit is on screen into the same box.
  const diagram = useMemo(() => {
    const W = 320;
    const H = 210;
    const floorY = 168;
    const cx = W / 2;
    const t = r.t;
    const h = r.h;
    const y = parseNum(yOff);
    if (!r.valid) return { W, H, floorY, cx, ok: false as const };

    // One scale for both axes, chosen so the drawing fills the box whichever
    // dimension is the binding one. A tall narrow robot is limited by the CoG
    // height, a wide low one by the track.
    const px = Math.min((W - 90) / Math.max(t, 1), (H - 70) / Math.max(h * 1.5, 1));
    const halfTrackPx = (t / 2) * px;
    const cogPx = h * px;
    const bodyTop = floorY - Math.max(cogPx * 1.5, cogPx + 14);
    const cogX = cx + y * px;
    const cogY = floorY - cogPx;
    // The tipping edge is the side the CoG leans toward, which is the worst
    // case for that offset.
    const tipX = y >= 0 ? cx + halfTrackPx : cx - halfTrackPx;

    return {
      W,
      H,
      floorY,
      cx,
      ok: true as const,
      halfTrackPx,
      bodyTop,
      cogX,
      cogY,
      tipX,
    };
  }, [r.valid, r.t, r.h, yOff]);

  const verdictLine = !r.valid
    ? "Not enough numbers yet."
    : r.ssf < 0.85
      ? "This robot goes over in a hard turn."
      : r.ssf < 1.0
        ? "It stays up, but not through a hard turn."
        : r.sideSlides
          ? "It slips before it tips, which is the good failure."
          : "It stands up to anything a driver can ask.";

  const verdictBody = !r.valid
    ? "Enter a track width, a wheelbase and a center-of-gravity height and the results fill in."
    : r.ssf < 0.85
      ? `A Static Stability Factor of ${fmt(r.ssf, 2)} means two wheels lift at ${fmt(r.aLatG, 2)} g sideways. Widen the track or get the battery lower before you tune the drive code.`
      : r.ssf < 1.0
        ? `Two wheels lift at ${fmt(r.aLatG, 2)} g sideways, so a fast direction change or a bump under one wheel is enough. There is no margin for a raised elevator.`
        : r.sideSlides
          ? `On a cross-slope the wheels break loose at a coefficient of ${fmt(r.tanSide, 2)} before the robot reaches ${fmt(r.thetaSide, 1)} degrees, and your tread is ${fmt(r.muN, 2)}. It scrubs instead of falling over.`
          : `${fmt(r.aLatG, 2)} g sideways and ${fmt(r.thetaSide, 1)} degrees of cross-slope before two wheels lift. The tread grips harder than the geometry, so it tips before it slides.`;

  // The LED on the verdict: green when it stands up to a hard turn, red
  // when it goes over in one, off in between and while numbers are missing.
  const verdictLed = !r.valid ? "off" : r.ssf < 0.85 ? "stop" : r.ssf < 1.0 ? "off" : "go";
  const stability = tippiness.charAt(0).toUpperCase() + tippiness.slice(1);

  return (
    <>
      <ToolHeader
        crumb="Tip-over"
        title="Tip-over and stability calculator"
        lead="How hard can you turn before it goes over? Rigid-body statics give the sideways acceleration that lifts two wheels, the cross-slope and ramp angles that do the same, whether it slides or tips first, and how hard it can push."
        note="Geometry and weight defaults track the 2026 REBUILT manual, R103, R104 and R408. Friction figures are community estimates, not vendor specs, so overwrite them with your own."
        still="robotOnField"
      />

      {/* The calculator: the robot on the left, the verdict on the right. */}
      <section aria-labelledby="tp-robot-h">
        <div className="wrap g12 items-start">
          <div className="col-span-7 max-lg:col-span-12">
            <div className="frame">
              <div className="frame__bar">
                <b id="tp-robot-h">The robot</b>
                <span>Measure the drivetrain you built</span>
              </div>

              <div className="frame__body">
                <p className="field-label">What&rsquo;s on the wheels</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {MU_PRESETS.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => selectPreset(p.key)}
                      aria-pressed={muPresetKey === p.key}
                      className="chip"
                    >
                      <Led size="sm" />
                      {p.label}
                    </button>
                  ))}
                </div>
                <p className="small mt-3 max-w-[62ch]">{activePreset.note}</p>

                <div className="mt-8 grid gap-x-5 gap-y-5 border-t border-line pt-7 sm:grid-cols-2">
                  <div className="field">
                    <p className="field-label">Lengths in</p>
                    <Segmented
                      id="tp-lu"
                      label="Length unit"
                      mode="radio"
                      value={lengthUnit}
                      onChange={(v) => {
                        const u = v as "in" | "mm";
                        convertLengths(lengthUnit, u);
                        setLengthUnit(u);
                      }}
                      options={[
                        { value: "in", label: "in" },
                        { value: "mm", label: "mm" },
                      ]}
                    />
                  </div>
                  <div className="field">
                    <p className="field-label">Weight in</p>
                    <Segmented
                      id="tp-mu-unit"
                      label="Mass unit"
                      mode="radio"
                      value={massUnit}
                      onChange={(v) => {
                        const u = v as "lb" | "kg";
                        convertMass(massUnit, u);
                        setMassUnit(u);
                      }}
                      options={[
                        { value: "lb", label: "lb" },
                        { value: "kg", label: "kg" },
                      ]}
                    />
                  </div>
                </div>

                <div className="mt-7 grid gap-x-5 gap-y-6 sm:grid-cols-2">
                  <NumberField
                    id="tp-track"
                    label={`Track width (${lu})`}
                    hint="Side to side, wheel contact patch to wheel contact patch."
                    value={track}
                    onChange={setTrack}
                  />
                  <NumberField
                    id="tp-wheelbase"
                    label={`Wheelbase (${lu})`}
                    hint="Front to back, wheel contact patch to wheel contact patch."
                    value={wheelbase}
                    onChange={setWheelbase}
                  />
                  <NumberField
                    id="tp-cog"
                    label={`Center of gravity height (${lu})`}
                    hint="The number that dominates every result. Two inches out moves everything by 10 to 20%, so run a balance test."
                    value={cog}
                    onChange={setCog}
                  />
                  <NumberField
                    id="tp-weight"
                    label={`Weight on the wheels (${mnu})`}
                    hint="Robot, bumpers and battery. 125 lb is a starting estimate, so weigh yours."
                    value={weight}
                    onChange={setWeight}
                  />
                  <div className="field">
                    <label className="field-label" htmlFor="tp-mu">
                      Wheel on carpet, coefficient
                    </label>
                    <input
                      id="tp-mu"
                      className="input"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      value={mu}
                      onChange={(e) => {
                        setMu(e.target.value);
                        setMuPresetKey("custom");
                      }}
                    />
                    <p className="hint">
                      {activePreset.label} sits at {activePreset.range}. Editing this
                      switches to your own measurement.
                    </p>
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="tp-f">
                      Weight on driven wheels
                    </label>
                    <input
                      id="tp-f"
                      className="input"
                      type="number"
                      inputMode="decimal"
                      step="0.05"
                      min="0"
                      max="1"
                      value={drivenFrac}
                      onChange={(e) => setDrivenFrac(e.target.value)}
                    />
                    <p className="hint">
                      1.0 for all-wheel drive. Lower it when some wheels are omnis or free
                      casters.
                    </p>
                  </div>
                </div>

                {/* The dominant error source, said plainly. */}
                <p className="well mt-7 text-muted">
                  <strong className="font-medium text-[var(--text)]">
                    CoG height is an estimate, not a rule value.
                  </strong>{" "}
                  Find yours with a balance-point or tip-angle test before you trust
                  anything on this page.
                </p>
              </div>

              {/* Offsets. Most robots are centered, so this stays folded away. */}
              <div className="border-t border-line px-7 max-sm:px-[18px]">
                <Disclosure
                  id="tp-advanced"
                  size="small"
                  className="border-0"
                  open={showAdvanced}
                  onToggle={() => setShowAdvanced((v) => !v)}
                  title="Advanced: a center of gravity that isn't centered"
                >
                  <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
                    <NumberField
                      id="tp-yoff"
                      label={`Sideways offset (${lu})`}
                      hint="How far the CoG sits off the centerline. It always cuts the margin on that side."
                      value={yOff}
                      onChange={setYOff}
                    />
                    <NumberField
                      id="tp-xoff"
                      label={`Fore and aft offset (${lu})`}
                      hint="How far the CoG sits off center front to back. It cuts the pitch margin the same way."
                      value={xOff}
                      onChange={setXOff}
                    />
                  </div>
                </Disclosure>
              </div>
            </div>
          </div>

          {/* The verdict. It stays in view while you edit the robot. */}
          <div className="col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1 max-lg:mt-6 lg:sticky lg:top-[calc(var(--nav)+24px)]">
            <div className={RESULT_FRAME}>
              <div className={RESULT_BAR}>
                <b>Verdict</b>
                <span>{stability}</span>
              </div>
              <div className="frame__body" aria-live="polite">
                <p className="flex items-start gap-3.5">
                  <Led
                    on={verdictLed !== "off"}
                    tone={verdictLed === "stop" ? "stop" : "go"}
                    className="mt-[9px]"
                  />
                  <span className="h3">{verdictLine}</span>
                </p>
                <p className="small mt-3 pl-[26px]">{verdictBody}</p>

                <div className="mt-7 grid gap-6 border-t border-line pt-6">
                  <Stat size="xl" value={fmt(r.aLatG, 2)} unit="g" label="Sideways before two wheels lift" />
                  <div className="grid grid-cols-2 gap-6">
                    <Stat value={fmt(r.ssf, 2)} label="Static stability factor" />
                    <Stat value={`${fmt(r.thetaSide, 1)}°`} label="Of cross-slope before it goes" />
                  </div>
                </div>
              </div>

              <dl className="m-0 border-t border-line px-7 py-2 max-sm:px-[18px]">
                <Fact term="Sideways lever">
                  {fmt(r.dSide, 2)} {lu}, half the track minus {fmt(r.y, 2)} {lu}
                </Fact>
                <Fact term="Pitch lever">
                  {fmt(r.dPitch, 2)} {lu}, half the wheelbase minus {fmt(r.x, 2)} {lu}
                </Fact>
                <Fact term="Ramp angle">{fmt(r.thetaRamp, 1)}&deg; before it goes over backwards</Fact>
                <Fact term="Pushing force">
                  About {fmt(r.pushLbf, 0)} lbf, {fmt(r.pushN, 0)} N
                </Fact>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* The geometry, drawn from the front, beside what gives out first. */}
      <section className="section" aria-labelledby="tp-geo-h">
        <div className="wrap">
          <SectionHead
            id="tp-geo-h"
            title="The lever holding it up, and the one tipping it over"
            lead="The dashed line is the restoring lever. Shorten the track or raise the center of gravity and it swings upright. Once it passes vertical, the robot is already going over."
          />

          <div className="g12 items-stretch">
            <div className="frame flex flex-col col-span-6 max-lg:col-span-12">
              <div className="frame__bar">
                <b>Front view</b>
                <span>To scale with your numbers</span>
              </div>
              <div className="flex flex-1 items-center bg-sunk px-4 py-6">
                <svg
                  viewBox={`0 0 ${diagram.W} ${diagram.H}`}
                  className="mx-auto h-auto w-full max-w-[520px]"
                  role="img"
                  aria-label={`Front view of the robot showing the wheels, the center of gravity ${fmt(r.h, 1)} ${lu} above the floor, and the tipping edge at the outside of the ${fmt(r.t, 1)} ${lu} track.`}
                >
                  <defs>
                    <marker
                      id="tp-arrow"
                      markerWidth="8"
                      markerHeight="8"
                      refX="4"
                      refY="4"
                      orient="auto"
                    >
                      <path d="M0,0 L8,4 L0,8 Z" fill="var(--ink)" />
                    </marker>
                  </defs>

                  {/* the floor */}
                  <line
                    x1={16}
                    y1={diagram.floorY}
                    x2={diagram.W - 16}
                    y2={diagram.floorY}
                    stroke="var(--ink)"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />

                  {diagram.ok ? (
                    <>
                      {/* the body */}
                      <rect
                        x={diagram.cx - diagram.halfTrackPx}
                        y={diagram.bodyTop}
                        width={diagram.halfTrackPx * 2}
                        height={diagram.floorY - diagram.bodyTop}
                        rx={6}
                        fill="var(--surface)"
                        stroke="var(--ink)"
                        strokeWidth={1.6}
                      />
                      {/* the wheels */}
                      <circle
                        cx={diagram.cx - diagram.halfTrackPx}
                        cy={diagram.floorY}
                        r={7}
                        fill="var(--surface)"
                        stroke="var(--ink)"
                        strokeWidth={1.6}
                      />
                      <circle
                        cx={diagram.cx + diagram.halfTrackPx}
                        cy={diagram.floorY}
                        r={7}
                        fill="var(--surface)"
                        stroke="var(--ink)"
                        strokeWidth={1.6}
                      />
                      {/* the restoring lever, tipping edge to center of gravity */}
                      <line
                        x1={diagram.tipX}
                        y1={diagram.floorY}
                        x2={diagram.cogX}
                        y2={diagram.cogY}
                        stroke="var(--go-ink)"
                        strokeWidth={2}
                        strokeDasharray="5 4"
                      />
                      {/* weight, straight down */}
                      <line
                        x1={diagram.cogX}
                        y1={diagram.cogY}
                        x2={diagram.cogX}
                        y2={diagram.floorY + 9}
                        stroke="var(--ink)"
                        strokeWidth={1.6}
                        markerEnd="url(#tp-arrow)"
                      />
                      {/* the center of gravity */}
                      <circle
                        cx={diagram.cogX}
                        cy={diagram.cogY}
                        r={5.5}
                        fill="var(--go)"
                        stroke="var(--ink)"
                        strokeWidth={1.4}
                      />
                      <text
                        x={diagram.cogX + 10}
                        y={diagram.cogY - 6}
                        fontSize={11}
                        fontWeight={500}
                        fill="var(--ink)"
                        style={{ fontFamily: "var(--f-text)" }}
                      >
                        CoG
                      </text>
                      <text
                        x={diagram.cx}
                        y={diagram.floorY + 26}
                        fontSize={11}
                        textAnchor="middle"
                        fill="var(--muted)"
                        style={{ fontFamily: "var(--f-text)" }}
                      >
                        track {fmt(r.t, 1)} {lu} · CoG {fmt(r.h, 1)} {lu} · {fmt(r.thetaSide, 1)}°
                      </text>
                    </>
                  ) : (
                    <text
                      x={diagram.cx}
                      y={diagram.floorY - 40}
                      fontSize={12}
                      textAnchor="middle"
                      fill="var(--muted)"
                      style={{ fontFamily: "var(--f-text)" }}
                    >
                      Enter a track and a CoG height
                    </text>
                  )}
                </svg>
              </div>
            </div>

            <div className="frame col-span-6 max-lg:col-span-12 max-lg:mt-6">
              <div className="frame__bar">
                <b>What gives out first</b>
              </div>
              <div className="frame__body">
                <dl className="m-0 [&>div:first-child]:pt-0">
                  <FailureRow
                    label="On a cross-slope"
                    slides={r.sideSlides}
                    valid={r.valid}
                    mu={r.muN}
                    tan={r.tanSide}
                    angle={r.thetaSide}
                  />
                  <FailureRow
                    label="Driving up a ramp"
                    slides={r.pitchSlides}
                    valid={r.valid}
                    mu={r.muN}
                    tan={r.tanPitch}
                    angle={r.thetaRamp}
                  />
                </dl>

                <div className="mt-7">
                  <Stat size="xl" value={fmt(r.pushLbf, 0)} unit={`lbf, ${fmt(r.pushN, 0)} N`} label="How hard it can push" />
                  <p className="small mt-4 max-w-[48ch]">
                    Force is the coefficient times the driven fraction times weight, so
                    it&rsquo;s only as good as a number nobody publishes. Treat it as a
                    range across {activePreset.range}, not a figure to quote.
                  </p>
                </div>
              </div>
              <div className="frame__foot">
                <span className="small max-sm:hidden">Changed too much?</span>
                <button type="button" onClick={resetAll} className="btn btn--ghost btn--sm max-sm:-ml-3">
                  Back to the defaults
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The working: every formula with your numbers substituted in. */}
      <section className="pb-[var(--padb)]" aria-labelledby="tp-work-h">
        <div className="wrap">
          <SectionHead
            id="tp-work-h"
            title="Every line, with your numbers in it"
            lead="Tip accelerations, angles and the stability factor are exact statics. The push figure and the slide or tip verdict hang on a friction coefficient that varies with carpet age, wheel wear and dust, so read those as a range."
          />

          <WorkingTable
            caption="Every formula this calculator uses, with the entered values substituted in."
            actions={
              <>
                <button type="button" onClick={() => window.print()} className="btn btn--ghost btn--sm">
                  Print this sheet
                </button>
                {authed ? (
                  <SavedScenarios
                    tool="frc-tipping-calculator"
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
              title="Static stability factor"
              formula="SSF = track / (2 h)"
              work={`${fmt(r.t, 2)} / (2 x ${fmt(r.h, 2)}) = ${fmt(r.ssf, 3)}`}
            />
            <MathRow
              title="Sideways lever arm"
              formula="d = track/2 - sideways offset"
              work={`${fmt(r.t / 2, 2)} - ${fmt(r.y, 2)} = ${fmt(r.dSide, 2)} ${lu}`}
            />
            <MathRow
              title="Tip acceleration, sideways"
              formula="a = g d / h"
              work={`${fmt(r.aLatG, 3)} g = ${fmt(r.aLatMs2, 2)} m/s² = ${fmt(r.aLatFts2, 1)} ft/s²`}
            />
            <MathRow
              title="Tip acceleration, fore and aft"
              formula="a = g (wheelbase/2 - offset) / h"
              work={`${fmt(r.aLongG, 3)} g = ${fmt(r.aLongMs2, 2)} m/s² = ${fmt(r.aLongFts2, 1)} ft/s²`}
            />
            <MathRow
              title="Cross-slope tip angle"
              formula="theta = arctan(d / h)"
              work={`arctan(${fmt(r.dSide, 2)} / ${fmt(r.h, 2)}) = ${fmt(r.thetaSide, 2)} degrees`}
            />
            <MathRow
              title="Ramp tip angle"
              formula="theta = arctan(d / h)"
              work={`arctan(${fmt(r.dPitch, 2)} / ${fmt(r.h, 2)}) = ${fmt(r.thetaRamp, 2)} degrees`}
            />
            <MathRow
              title="Slide or tip, sideways"
              formula="slides when mu < d / h"
              work={`${fmt(r.muN, 2)} ${r.sideSlides ? "<" : "is at or above"} ${fmt(r.tanSide, 2)}, so it ${r.sideSlides ? "slides" : "tips"} first`}
            />
            <MathRow
              title="Traction-limited push"
              formula="F = mu x driven fraction x weight"
              work={`${fmt(r.muN, 2)} x ${fmt(r.f, 2)} x ${fmt(r.weightLbf, 1)} lb = ${fmt(r.pushLbf, 1)} lbf`}
            />
          </WorkingTable>

          {!authed ? (
            <EmptyState
              className="mt-8"
              title="Save named robot presets"
              action={
                <Link href="/signup?next=/tools/frc-tipping-calculator" className="btn btn--line btn--sm">
                  Create a free account
                </Link>
              }
            >
              An account saves named robot presets so you can put last year&rsquo;s
              drivetrain next to this one. Reading and calculating never needs one.
            </EmptyState>
          ) : null}
        </div>
      </section>

      {/* Every default, and how much to trust it. */}
      <section className="pb-[var(--padb)]">
        <div className="wrap">
          <Disclosure
            id="tp-notes"
            open={notesOpen}
            onToggle={() => setNotesOpen((v) => !v)}
            title="Every default, and how much to trust it"
          >
            <div className="grid gap-10 lg:grid-cols-3">
              <NoteColumn title="Where it stops being true">
                <li>
                  Tip angles, tip accelerations and the stability factor are exact statics
                  for the geometry you enter, so they&rsquo;re as correct as your inputs.
                  The dominant error is CoG height, so measure it rather than guessing.
                </li>
                <li>
                  Real robots tip a little differently than ideal statics. Wheel scrub,
                  tread squish, a bumper catching the floor, suspension travel and the
                  fact that a real maneuver is not steady state all move the threshold.
                </li>
                <li>
                  The push figure and the slide or tip verdict depend on the
                  wheel-on-carpet coefficient, which varies with carpet age, wheel wear,
                  dust and downforce. It&rsquo;s shown as a range and never as a
                  certified value.
                </li>
                <li>
                  Friction presets assume the official Shaw Philadelphia Commercial
                  Neyland II 20 competition carpet. Shop floor, tile and other carpet all
                  behave differently.
                </li>
                <li>
                  Weight and size defaults are the 2026 REBUILT limits and they change
                  most seasons, so check them against the current manual and enter your
                  own measured numbers either way.
                </li>
              </NoteColumn>

              <NoteColumn title="Formulas used">
                <li>
                  Static Stability Factor = track divided by twice the CoG height.
                  It&rsquo;s NHTSA&rsquo;s rollover metric, and for a centered CoG it
                  equals the tip threshold in g.
                </li>
                <li>
                  Tip acceleration = g times the restoring lever divided by CoG height,
                  where the lever is half the track or half the wheelbase minus any
                  offset.
                </li>
                <li>Tip angle = arctangent of the lever over the CoG height.</li>
                <li>
                  It slides before it tips whenever the friction coefficient is below
                  that same tangent.
                </li>
                <li>
                  Traction-limited push = coefficient times the driven-weight fraction
                  times weight on the wheels.
                </li>
              </NoteColumn>

              <NoteColumn title="Sources for every default">
                <li>
                  g = 9.80665 m/s², which is 32.17405 ft/s², from the{" "}
                  <SourceLink href="https://physics.nist.gov/cgi-bin/cuu/Value?gn">
                    NIST CODATA standard acceleration of gravity
                  </SourceLink>
                  . Defined, not measured.
                </li>
                <li>
                  Robot weight at or under 115.0 lb (52.16 kg) excluding bumpers and
                  battery, R103, and robot plus bumpers at or under 135.0 lb, R408, from
                  the{" "}
                  <SourceLink href="https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf">
                    2026 REBUILT Game Manual
                  </SourceLink>
                  .
                </li>
                <li>
                  Perimeter at or under 110.0 in and height at or under 30 in, R104,
                  which is what bounds the geometry inputs.
                </li>
                <li>
                  Defaults of 27 in track and wheelbase, 13 in CoG height and 125 lb on
                  the wheels are engineering estimates inside those bounds. CoG height is
                  not a published spec anywhere and is the dominant error source.
                </li>
                <li>
                  Friction presets and the 1.1 default are community and historical
                  estimates from the{" "}
                  <SourceLink href="https://mrmctavish.wordpress.com/2021/12/20/coefficient-of-friction-for-wheels-in-frc-and-acceleration/">
                    mrmctavish write-up
                  </SourceLink>
                  , Chief Delphi threads and old WCP and AndyMark pages. None of them is
                  currently vendor-published.
                </li>
                <li>
                  Field carpet is Shaw Philadelphia Commercial Neyland II 20, per the{" "}
                  <SourceLink href="https://firstfrc.blob.core.windows.net/frc2026/FieldAssets/2026-field-dimension-dwgs.pdf">
                    2026 field dimension drawings
                  </SourceLink>
                  .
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

/* ------------------------------------------------------------------ *
 * Presentational helpers
 * ------------------------------------------------------------------ */

function NumberField({
  id,
  label,
  hint,
  value,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
}): React.JSX.Element {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="input"
        type="number"
        inputMode="decimal"
        step="any"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <p className="hint">{hint}</p>
    </div>
  );
}

/**
 * One failure mode, stated as a sentence. Sliding is the good outcome and
 * tipping is the bad one: the LED is green for a slip and red for a tip, and
 * the words and the comparison beside it say the same thing.
 */
function FailureRow({
  label,
  slides,
  valid,
  mu,
  tan,
  angle,
}: {
  label: string;
  slides: boolean;
  valid: boolean;
  mu: number;
  tan: number;
  angle: number;
}): React.JSX.Element {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 border-b border-line py-4">
      <dt className="font-medium">{label}</dt>
      <dd className="col-start-2 row-start-1 m-0 inline-flex items-center gap-2 text-[15px] font-medium">
        <Led on={valid} tone={slides ? "go" : "stop"} size="sm" />
        {valid ? (slides ? "Slips first" : "Goes over first") : "n/a"}
      </dd>
      <dd className="small col-span-2 m-0">
        {valid
          ? `Tread ${fmt(mu, 2)} against a tip tangent of ${fmt(tan, 2)}, tipping at ${fmt(angle, 1)} degrees`
          : "Enter a track, a wheelbase and a CoG height"}
      </dd>
    </div>
  );
}
