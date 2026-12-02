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
 * Exact unit conversions (defined constants, not estimates)
 * ------------------------------------------------------------------ */
const M_PER_IN = 0.0254; // NIST exact: 1 in = 0.0254 m
const IN_TO_MM = 25.4; // exact
const LBF_TO_N = 4.4482216; // NIST exact: 1 lbf = 4.4482216 N
const PA_PER_KSI = 6_894_757.293; // 1 ksi = 6894.757293 kPa (defined)

/* ------------------------------------------------------------------ *
 * VERIFIED MATERIAL DATA: Young's modulus E from primary datasheets.
 * These are physical constants and do not change season to season.
 *   6061-T6  E = 68.9 GPa (10,000 ksi)   MatWeb / ASM   [high]
 *   6061-T6  yield = 276 MPa (40 ksi)    MatWeb / ASM   [high]
 *   7075-T6  E = 71.7 GPa (10,400 ksi)   MatWeb / ASM   [high]
 *   Steel    E = 200 GPa (~29,000 ksi)   ASM 1018/4130  [high]
 *   Polycarb E = 2.3 GPa (~0.33 Msi)     MatWeb/Lexan   [medium, 2.0 to 2.4]
 * Yield strength is only in the verified dataset for 6061-T6. For every
 * other material yield is a USER-EDITABLE input, never a hardcoded
 * authoritative number.
 * ------------------------------------------------------------------ */
type Material = {
  key: string;
  label: string;
  eGPa: number; // Young's modulus, GPa (verified)
  eKsi: string; // display of the same value
  eSource: string;
  eConfidence: "high" | "medium";
  yieldMPa: number | null; // verified yield (6061-T6 only); null = not in dataset
  yieldNote: string; // guidance printed under the yield field
  note: string;
  custom?: boolean; // user enters E
};

const MATERIALS: Material[] = [
  {
    key: "6061",
    label: "6061-T6 aluminum",
    eGPa: 68.9,
    eKsi: "10,000 ksi",
    eSource: "MatWeb / ASM 6061-T6 datasheet",
    eConfidence: "high",
    yieldMPa: 276,
    yieldNote:
      "276 MPa (40 ksi), MatWeb and ASM. This one is verified, and still editable.",
    note: "The most common FRC structural aluminum, in tube and plate.",
  },
  {
    key: "7075",
    label: "7075-T6 aluminum",
    eGPa: 71.7,
    eKsi: "10,400 ksi",
    eSource: "MatWeb / ASM 7075-T6 datasheet",
    eConfidence: "high",
    yieldMPa: null,
    yieldNote:
      "Not in the verified dataset. Enter your datasheet yield to get a safety factor.",
    note: "Stronger and pricier aluminum. E is verified, the yield is yours to enter.",
  },
  {
    key: "steel",
    label: "Steel (mild 1018 or 4130)",
    eGPa: 200,
    eKsi: "about 29,000 ksi",
    eSource: "ASM material data (1018 about 200, 4130 about 205 GPa)",
    eConfidence: "high",
    yieldMPa: null,
    yieldNote:
      "Yield depends heavily on grade and heat treat. Enter the number for your grade.",
    note: "1018 sits near 200 GPa, 4130 near 205 GPa.",
  },
  {
    key: "polycarb",
    label: "Polycarbonate (Lexan)",
    eGPa: 2.3,
    eKsi: "about 0.33 Msi",
    eSource: "MatWeb Polycarbonate plus Lexan datasheets",
    eConfidence: "medium",
    yieldMPa: null,
    yieldNote:
      "Grade and temperature dependent. Enter your grade's yield if you know it.",
    note: "Varies from 2.0 to 2.4 GPa by grade, and it creeps under a sustained load.",
  },
  {
    key: "custom",
    label: "Custom, enter E and yield",
    eGPa: 68.9,
    eKsi: "your value",
    eSource: "user-entered",
    eConfidence: "high",
    yieldMPa: null,
    yieldNote: "Enter the yield strength for your material.",
    note: "Modulus and yield straight off your own material datasheet.",
    custom: true,
  },
];

/* ------------------------------------------------------------------ *
 * Cross-section presets. Default dimensions are FRC stock in INCHES
 * (1x1 and 2x1 in, 1/16 in wall; 1/8 and 3/16 in polycarbonate plate).
 * The area moment of inertia I is COMPUTED LIVE from the standard section
 * formula, so nothing is pre-baked and it stays exact for the geometry
 * you actually enter.
 * ------------------------------------------------------------------ */
type Shape = "tube" | "round" | "solid" | "customI";

type SectionPreset = {
  key: string;
  label: string;
  shape: Shape;
  bIn?: number; // outer width (in)
  hIn?: number; // outer height / thickness (in), the bending direction
  wallIn?: number; // wall thickness (in)
  dIn?: number; // outer diameter (in)
  iIn4?: number; // for customI: default I (in^4)
  note: string;
};

const SECTIONS: SectionPreset[] = [
  {
    key: "1x1",
    label: "1x1 tube",
    shape: "tube",
    bIn: 1,
    hIn: 1,
    wallIn: 0.0625,
    note: "1x1 in square tube with a 0.0625 in (1/16) wall. WCP MaxTube, TheThriftyBot, 80-20 stock.",
  },
  {
    key: "2x1-strong",
    label: "2x1 tube, standing tall",
    shape: "tube",
    bIn: 1,
    hIn: 2,
    wallIn: 0.0625,
    note: "2x1 in tube with the 2 in dimension in the bending direction, the stiff orientation, 1/16 in wall.",
  },
  {
    key: "2x1-weak",
    label: "2x1 tube, laid flat",
    shape: "tube",
    bIn: 2,
    hIn: 1,
    wallIn: 0.0625,
    note: "The same 2x1 tube laid flat, so only 1 in is in the bending direction. Much floppier for no weight saved.",
  },
  {
    key: "round",
    label: "Round tube",
    shape: "round",
    dIn: 1,
    wallIn: 0.0625,
    note: "Round tube. Enter your outer diameter and wall thickness, no stock size assumed.",
  },
  {
    key: "plate",
    label: "Solid bar or polycarb plate",
    shape: "solid",
    bIn: 2,
    hIn: 0.125,
    note: "Solid rectangle, width by thickness. Polycarb plate is usually 1/8 in (0.125) or 3/16 in (0.1875), and it bends about the thin dimension.",
  },
  {
    key: "customI",
    label: "Enter I directly",
    shape: "customI",
    iIn4: 0.05,
    hIn: 1,
    note: "For a section this tool does not draw: enter a known area moment of inertia and the section height, which sets c = height over 2.",
  },
];

/* ------------------------------------------------------------------ *
 * Support and load cases: exact Euler-Bernoulli beam formulas.
 *  cantilever + point (tip):   d = P L^3/(3EI)      M = P L
 *  cantilever + distributed:   d = W L^3/(8EI)      M = W L/2   (W = total)
 *  simply-supp + point (mid):  d = P L^3/(48EI)     M = P L/4
 *  simply-supp + distributed:  d = 5 W L^3/(384EI)  M = W L/8   (W = total)
 * Source: Roark's Formulas for Stress and Strain, Table 8.1; Hibbeler.
 * ------------------------------------------------------------------ */
type Support = "cantilever" | "simple";
type LoadType = "point" | "distributed";

function deflectionCoeff(support: Support, load: LoadType): number {
  if (support === "cantilever") return load === "point" ? 1 / 3 : 1 / 8;
  return load === "point" ? 1 / 48 : 5 / 384;
}
/** Max bending moment as M = k x Load x L. */
function momentCoeff(support: Support, load: LoadType): number {
  if (support === "cantilever") return load === "point" ? 1 : 1 / 2;
  return load === "point" ? 1 / 4 : 1 / 8;
}

const DELTA_FORMULA: Record<string, string> = {
  "cantilever-point": "d = P L^3 / (3 E I)",
  "cantilever-distributed": "d = W L^3 / (8 E I)",
  "simple-point": "d = P L^3 / (48 E I)",
  "simple-distributed": "d = 5 W L^3 / (384 E I)",
};

const MOMENT_FORMULA: Record<string, string> = {
  "cantilever-point": "M = P L",
  "cantilever-distributed": "M = W L / 2",
  "simple-point": "M = P L / 4",
  "simple-distributed": "M = W L / 8",
};

const SECTION_FORMULA: Record<Shape, string> = {
  tube: "I = (b h^3 - bi hi^3) / 12",
  round: "I = pi (D^4 - d^4) / 64",
  solid: "I = b h^3 / 12",
  customI: "I entered directly",
};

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
 * The deflection calculator.
 *
 * Someone opens this holding a length of tube and one worry: will it sag, and
 * will it stay bent. So the verdict answers both beside the inputs and stays
 * in view while you edit, then the page shows its working: the load case
 * drawn, the section's own numbers, and every formula with the entered
 * numbers substituted in.
 */
export default function DeflectionCalculator({
  authed,
  scenarios = [],
}: {
  authed: boolean;
  /** This account's saved scenarios for the tool (empty when signed out). */
  scenarios?: ToolScenario[];
}): React.JSX.Element {
  const [lengthUnit, setLengthUnit] = useState<"in" | "mm">("in");
  const [forceUnit, setForceUnit] = useState<"lb" | "N">("lb");

  const [materialKey, setMaterialKey] = useState("6061");
  const [customE, setCustomE] = useState("68.9"); // GPa, custom material only
  const [yieldMPa, setYieldMPa] = useState("276"); // editable; 276 verified for 6061

  const [support, setSupport] = useState<Support>("cantilever");
  const [loadType, setLoadType] = useState<LoadType>("point");
  const [length, setLength] = useState("20"); // in
  const [load, setLoad] = useState("15"); // lb

  const [sectionKey, setSectionKey] = useState("1x1");
  const [secB, setSecB] = useState("1"); // outer width
  const [secH, setSecH] = useState("1"); // outer height / thickness (bending dir)
  const [secWall, setSecWall] = useState("0.0625");
  const [secD, setSecD] = useState("1"); // outer diameter (round)
  const [secI, setSecI] = useState("0.05"); // custom I, in display-unit^4

  const [notesOpen, setNotesOpen] = useState(false);

  const material = MATERIALS.find((m) => m.key === materialKey) ?? MATERIALS[0];
  const sectionPreset = SECTIONS.find((s) => s.key === sectionKey) ?? SECTIONS[0];
  const shape = sectionPreset.shape;
  const lu = lengthUnit;

  /** Print a length that is defined in inches, in the selected unit. */
  function fromIn(inches: number, digits: number): string {
    const v = lengthUnit === "in" ? inches : inches * IN_TO_MM;
    return String(Math.round(v * 10 ** digits) / 10 ** digits);
  }

  function selectMaterial(key: string): void {
    setMaterialKey(key);
    const m = MATERIALS.find((x) => x.key === key);
    if (m) setYieldMPa(m.yieldMPa != null ? String(m.yieldMPa) : "");
  }

  function selectSection(key: string): void {
    setSectionKey(key);
    const s = SECTIONS.find((x) => x.key === key);
    if (!s) return;
    if (s.bIn != null) setSecB(fromIn(s.bIn, 4));
    if (s.hIn != null) setSecH(fromIn(s.hIn, 4));
    if (s.wallIn != null) setSecWall(fromIn(s.wallIn, 4));
    if (s.dIn != null) setSecD(fromIn(s.dIn, 4));
    if (s.iIn4 != null) {
      // I converts with the 4th power of the length factor.
      const disp = lengthUnit === "in" ? s.iIn4 : s.iIn4 * IN_TO_MM ** 4;
      setSecI(String(Math.round(disp * 10000) / 10000));
    }
  }

  function switchLengthUnit(next: "in" | "mm"): void {
    if (next === lengthUnit) return;
    const f = next === "mm" ? IN_TO_MM : 1 / IN_TO_MM;
    const lin = (s: string): string =>
      String(Math.round(parseNum(s) * f * 10000) / 10000);
    setSecB(lin(secB));
    setSecH(lin(secH));
    setSecWall(lin(secWall));
    setSecD(lin(secD));
    setLength(String(Math.round(parseNum(length) * f * 100) / 100));
    setSecI(String(Math.round(parseNum(secI) * f ** 4 * 10000) / 10000));
    setLengthUnit(next);
  }

  function switchForceUnit(next: "lb" | "N"): void {
    if (next === forceUnit) return;
    const f = next === "N" ? LBF_TO_N : 1 / LBF_TO_N;
    setLoad(String(Math.round(parseNum(load) * f * 100) / 100));
    setForceUnit(next);
  }

  /* ------------------------ saved scenarios ------------------------ */
  // Lengths and the load are stored in the units they were typed in, so they
  // only load alongside a unit they can be read in. A loaded unit converts the
  // current numbers first, so any it doesn't overwrite still mean the same thing.
  const scenarioInputs: ScenarioInputs = {
    lengthUnit,
    forceUnit,
    materialKey,
    customE,
    yieldMPa,
    support,
    loadType,
    length,
    load,
    sectionKey,
    secB,
    secH,
    secWall,
    secD,
    secI,
  };
  const scenarioName = `${length} ${lengthUnit} ${support === "cantilever" ? "cantilever" : "beam"}, ${load} ${forceUnit}, ${sectionPreset.label}, ${material.label}`;

  function applyScenario(src: ScenarioInputs): void {
    const mk = readChoice(src, "materialKey", MATERIALS.map((x) => x.key));
    if (mk) setMaterialKey(mk);
    const e = readNumberText(src, "customE", 0, 1000);
    if (e !== undefined) setCustomE(e);
    const y = readNumberText(src, "yieldMPa", 0, 10000);
    if (y !== undefined) setYieldMPa(y);
    const sup = readChoice(src, "support", ["cantilever", "simple"] as const);
    if (sup) setSupport(sup);
    const lt = readChoice(src, "loadType", ["point", "distributed"] as const);
    if (lt) setLoadType(lt);
    const sk = readChoice(src, "sectionKey", SECTIONS.map((x) => x.key));
    if (sk) setSectionKey(sk);

    const lu = readChoice(src, "lengthUnit", ["in", "mm"] as const);
    if (lu) {
      switchLengthUnit(lu);
      const lengths: [string, number, (v: string) => void][] = [
        ["length", 100000, setLength],
        ["secB", 10000, setSecB],
        ["secH", 10000, setSecH],
        ["secWall", 10000, setSecWall],
        ["secD", 10000, setSecD],
        ["secI", 1e12, setSecI],
      ];
      for (const [key, max, set] of lengths) {
        const v = readNumberText(src, key, 0, max);
        if (v !== undefined) set(v);
      }
    }
    const fu = readChoice(src, "forceUnit", ["lb", "N"] as const);
    if (fu) {
      switchForceUnit(fu);
      const l = readNumberText(src, "load", 0, 1e6);
      if (l !== undefined) setLoad(l);
    }
  }

  function resetAll(): void {
    setLengthUnit("in");
    setForceUnit("lb");
    setMaterialKey("6061");
    setCustomE("68.9");
    setYieldMPa("276");
    setSupport("cantilever");
    setLoadType("point");
    setLength("20");
    setLoad("15");
    setSectionKey("1x1");
    setSecB("1");
    setSecH("1");
    setSecWall("0.0625");
    setSecD("1");
    setSecI("0.05");
  }

  /* ------------------------------ maths ---------------------------- */
  const r = useMemo(() => {
    const toM = (v: number): number =>
      lengthUnit === "in" ? v * M_PER_IN : v / 1000;

    // Section geometry to I (m^4) and c (m), from the exact standard formulas.
    let I = NaN;
    let c = NaN;
    if (shape === "tube") {
      const b = toM(parseNum(secB));
      const h = toM(parseNum(secH));
      const t = toM(parseNum(secWall));
      const bi = b - 2 * t;
      const hi = h - 2 * t;
      if (b > 0 && h > 0 && t > 0 && bi > 0 && hi > 0) {
        I = (b * h ** 3 - bi * hi ** 3) / 12; // about the horizontal neutral axis
        c = h / 2;
      }
    } else if (shape === "round") {
      const D = toM(parseNum(secD));
      const t = toM(parseNum(secWall));
      const d = D - 2 * t;
      if (D > 0 && t > 0 && d > 0) {
        I = (Math.PI * (D ** 4 - d ** 4)) / 64;
        c = D / 2;
      }
    } else if (shape === "solid") {
      const b = toM(parseNum(secB));
      const h = toM(parseNum(secH));
      if (b > 0 && h > 0) {
        I = (b * h ** 3) / 12;
        c = h / 2;
      }
    } else {
      // customI: I entered in display-unit^4, height in display unit for c
      const iDisp = parseNum(secI);
      const h = toM(parseNum(secH));
      const factor = lengthUnit === "in" ? M_PER_IN ** 4 : (1 / 1000) ** 4;
      if (iDisp > 0 && h > 0) {
        I = iDisp * factor;
        c = h / 2;
      }
    }

    const eGPa = material.custom ? parseNum(customE) : material.eGPa;
    const E = eGPa * 1e9; // Pa
    const L = toM(parseNum(length));
    const loadN =
      forceUnit === "lb" ? parseNum(load) * LBF_TO_N : parseNum(load);
    const yldPa = parseNum(yieldMPa) > 0 ? parseNum(yieldMPa) * 1e6 : NaN;

    const valid =
      Number.isFinite(I) && I > 0 && Number.isFinite(c) && E > 0 && L > 0 && loadN > 0;

    const kDelta = deflectionCoeff(support, loadType);
    const kM = momentCoeff(support, loadType);

    const deltaM = valid ? (kDelta * loadN * L ** 3) / (E * I) : NaN; // m
    const momentNm = valid ? kM * loadN * L : NaN; // N*m
    const sigmaPa = valid ? (momentNm * c) / I : NaN; // Pa
    const sf = valid && Number.isFinite(yldPa) ? yldPa / sigmaPa : NaN;
    const ratio = valid && deltaM > 0 ? L / deltaM : NaN; // span over deflection

    return {
      valid,
      I_m4: I,
      I_in4: I / M_PER_IN ** 4,
      I_cm4: I * 1e8,
      c_m: c,
      c_in: c / M_PER_IN,
      L_m: L,
      L_in: L / M_PER_IN,
      loadN,
      momentNm,
      deltaIn: deltaM / M_PER_IN,
      deltaMm: deltaM * 1000,
      sigmaMPa: sigmaPa / 1e6,
      sigmaKsi: sigmaPa / PA_PER_KSI,
      sf,
      ratio,
      eGPa,
      hasYield: Number.isFinite(yldPa),
    };
  }, [
    shape,
    secB,
    secH,
    secWall,
    secD,
    secI,
    material,
    customE,
    length,
    load,
    yieldMPa,
    support,
    loadType,
    lengthUnit,
    forceUnit,
  ]);

  // Stiffness band from the span-over-deflection ratio. General structural
  // guidance, phrased as words rather than as a colour.
  const defBand = useMemo(() => {
    if (!r.valid) return "not enough numbers";
    if (r.ratio >= 360) return "very stiff";
    if (r.ratio >= 180) return "stiff";
    if (r.ratio >= 90) return "noticeable flex";
    return "excessive flex";
  }, [r.valid, r.ratio]);

  const caseKey = `${support}-${loadType}`;
  const loadPos = support === "cantilever" ? "at the free tip" : "at mid-span";
  const loadWord = loadType === "point" ? "Point load" : "Total distributed load";

  const verdictLine = !r.valid
    ? "Not enough numbers yet."
    : r.hasYield && r.sf < 1
      ? "This member is predicted to yield."
      : r.ratio < 90
        ? "It survives, but it flexes badly."
        : r.hasYield && r.sf < 2
          ? "It holds, with thinner margin than most teams want."
          : "Stiff enough, with margin left over.";

  const verdictBody = !r.valid
    ? "Enter a span, a load and a section with real wall thickness and the results fill in."
    : r.hasYield && r.sf < 1
      ? `Bending stress reaches ${fmt(r.sigmaMPa, 1)} MPa against a ${fmt(parseNum(yieldMPa), 0)} MPa yield, so the part takes a permanent set. Add height in the bending direction before you add wall.`
      : r.ratio < 90
        ? `${fmt(r.deltaIn, 3)} in of sag over ${fmt(r.L_in, 1)} in of span is L/${fmt(r.ratio, 0)}. Nothing breaks, but the mechanism at the end of it will not repeat.`
        : r.hasYield && r.sf < 2
          ? `Safety factor of ${fmt(r.sf, 2)} against yield. Two is the usual FRC target for a static load, and a drilled or notched member yields below the plain-section figure.`
          : r.hasYield
            ? `${fmt(r.deltaIn, 3)} in of sag and ${fmt(r.sf, 2)} times margin against yield, on an ideal beam with no joints in it.`
            : `${fmt(r.deltaIn, 3)} in of sag, which is L/${fmt(r.ratio, 0)}. Enter a yield strength to get a safety factor as well.`;

  // The verdict LED: red when it yields, off when it flexes badly or the
  // margin is thin, green when it's stiff with margin left over.
  const verdictLed = !r.valid
    ? "off"
    : r.hasYield && r.sf < 1
      ? "stop"
      : r.ratio < 90 || (r.hasYield && r.sf < 2)
        ? "off"
        : "go";

  return (
    <>
      <ToolHeader
        crumb="Deflection"
        title="Structural deflection calculator"
        lead="How far does it bend, and does it come back? Get deflection, bending stress and a safety factor for an arm tube, an elevator rail or a plate. Every number updates as you type."
        note="Moduli are physical constants from primary datasheets, so they don't change by season. This is an ideal single-piece beam: real parts with bolted joints deflect more."
        still="robotMechanism"
      />

      {/* The calculator: the member on the left, the verdict on the right. */}
      <section aria-labelledby="df-member-h">
        <div className="wrap g12 items-start">
          <div className="col-span-7 max-lg:col-span-12">
            <div className="frame">
              <div className="frame__bar">
                <b id="df-member-h">The member</b>
                <span>Height in the bending direction is cubed</span>
              </div>

              <div className="frame__body">
                <p className="field-label">Start from stock you own</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {SECTIONS.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => selectSection(s.key)}
                      aria-pressed={sectionKey === s.key}
                      className="chip"
                    >
                      <Led size="sm" />
                      {s.label}
                    </button>
                  ))}
                </div>
                <p className="small mt-3 max-w-[62ch]">{sectionPreset.note}</p>

                <div className="mt-8 grid gap-x-5 gap-y-5 border-t border-line pt-7 sm:grid-cols-2">
                  <div className="field">
                    <p className="field-label">Lengths in</p>
                    <Segmented
                      id="df-lu"
                      label="Length unit"
                      mode="radio"
                      value={lengthUnit}
                      onChange={(v) => switchLengthUnit(v as "in" | "mm")}
                      options={[
                        { value: "in", label: "in" },
                        { value: "mm", label: "mm" },
                      ]}
                    />
                  </div>
                  <div className="field">
                    <p className="field-label">Force in</p>
                    <Segmented
                      id="df-fu"
                      label="Force unit"
                      mode="radio"
                      value={forceUnit}
                      onChange={(v) => switchForceUnit(v as "lb" | "N")}
                      options={[
                        { value: "lb", label: "lb" },
                        { value: "N", label: "N" },
                      ]}
                    />
                  </div>
                </div>

                <div className="mt-7 grid gap-x-5 gap-y-6 sm:grid-cols-2">
                  <div className="field">
                    <label className="field-label" htmlFor="df-material">
                      Material
                    </label>
                    <select
                      id="df-material"
                      className="input select"
                      value={materialKey}
                      onChange={(e) => selectMaterial(e.target.value)}
                    >
                      {MATERIALS.map((m) => (
                        <option key={m.key} value={m.key}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <p className="hint">
                      {material.custom
                        ? "Enter Young's modulus next to this."
                        : `E = ${fmt(material.eGPa, 1)} GPa (${material.eKsi}). ${material.note}`}
                    </p>
                  </div>

                  {material.custom ? (
                    <div className="field">
                      <label className="field-label" htmlFor="df-customE">
                        Young&rsquo;s modulus E (GPa)
                      </label>
                      <input
                        id="df-customE"
                        className="input"
                        type="number"
                        inputMode="decimal"
                        step="any"
                        value={customE}
                        onChange={(e) => setCustomE(e.target.value)}
                      />
                      <p className="hint">Straight off your material datasheet.</p>
                    </div>
                  ) : null}

                  <div className="field">
                    <label className="field-label" htmlFor="df-yield">
                      Yield strength (MPa)
                    </label>
                    <input
                      id="df-yield"
                      className="input"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      placeholder="276"
                      value={yieldMPa}
                      onChange={(e) => setYieldMPa(e.target.value)}
                    />
                    <p className="hint">{material.yieldNote}</p>
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="df-support">
                      How it&rsquo;s held
                    </label>
                    <select
                      id="df-support"
                      className="input select"
                      value={support}
                      onChange={(e) => setSupport(e.target.value as Support)}
                    >
                      <option value="cantilever">Cantilever, fixed at one end</option>
                      <option value="simple">Simply supported at both ends</option>
                    </select>
                    <p className="hint">
                      {support === "cantilever"
                        ? "An arm bolted to a gearbox plate at one end and free at the other."
                        : "A rail resting on a bearing block at each end."}
                    </p>
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="df-loadtype">
                      How the load arrives
                    </label>
                    <select
                      id="df-loadtype"
                      className="input select"
                      value={loadType}
                      onChange={(e) => setLoadType(e.target.value as LoadType)}
                    >
                      <option value="point">One point load {loadPos}</option>
                      <option value="distributed">Spread evenly along the span</option>
                    </select>
                    <p className="hint">
                      {loadType === "point"
                        ? `A single force ${loadPos}.`
                        : "The total load spread along the beam, not a per-inch figure."}
                    </p>
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="df-length">
                      Span ({lu})
                    </label>
                    <input
                      id="df-length"
                      className="input"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={length}
                      onChange={(e) => setLength(e.target.value)}
                    />
                    <p className="hint">
                      {support === "cantilever"
                        ? "Free length from the fixed end to the tip."
                        : "Clear span between the two supports."}
                    </p>
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="df-load">
                      {loadWord} ({forceUnit})
                    </label>
                    <input
                      id="df-load"
                      className="input"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={load}
                      onChange={(e) => setLoad(e.target.value)}
                    />
                    <p className="hint">
                      Self weight isn&rsquo;t added for you. Include it here if it matters.
                    </p>
                  </div>
                </div>
              </div>

              {/* The section's own dimensions, by shape. */}
              <div className="border-t border-line px-7 py-6 max-sm:px-[18px]">
                <p className="field-label">Dimensions: {sectionPreset.label}</p>
                <div className="mt-4 grid gap-x-5 gap-y-6 sm:grid-cols-2">
                  {shape === "tube" ? (
                    <>
                      <NumberField
                        id="df-b"
                        label={`Outer width b (${lu})`}
                        hint="The horizontal outer dimension."
                        value={secB}
                        onChange={setSecB}
                      />
                      <NumberField
                        id="df-h"
                        label={`Outer height h (${lu})`}
                        hint="The bending direction. This one is cubed, so it's the number that matters."
                        value={secH}
                        onChange={setSecH}
                      />
                      <NumberField
                        id="df-wall"
                        label={`Wall thickness (${lu})`}
                        hint="FRC stock is usually 1/16 in, which is 0.0625."
                        value={secWall}
                        onChange={setSecWall}
                      />
                    </>
                  ) : null}

                  {shape === "round" ? (
                    <>
                      <NumberField
                        id="df-d"
                        label={`Outer diameter D (${lu})`}
                        hint="Outside diameter of the round tube."
                        value={secD}
                        onChange={setSecD}
                      />
                      <NumberField
                        id="df-wall"
                        label={`Wall thickness (${lu})`}
                        hint="Tube wall thickness."
                        value={secWall}
                        onChange={setSecWall}
                      />
                    </>
                  ) : null}

                  {shape === "solid" ? (
                    <>
                      <NumberField
                        id="df-b"
                        label={`Width b (${lu})`}
                        hint="Width across the plate or bar."
                        value={secB}
                        onChange={setSecB}
                      />
                      <NumberField
                        id="df-h"
                        label={`Thickness h (${lu})`}
                        hint="The bending direction. On flat plate this is the thin dimension."
                        value={secH}
                        onChange={setSecH}
                      />
                    </>
                  ) : null}

                  {shape === "customI" ? (
                    <>
                      <NumberField
                        id="df-i"
                        label={`Area moment I (${lu} to the fourth)`}
                        hint="Bending area moment about the neutral axis."
                        value={secI}
                        onChange={setSecI}
                      />
                      <NumberField
                        id="df-h"
                        label={`Section height h (${lu})`}
                        hint="Full height, used for c = h over 2."
                        value={secH}
                        onChange={setSecH}
                      />
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* The verdict. It stays in view while you edit the member. */}
          <div className="col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1 max-lg:mt-6 lg:sticky lg:top-[calc(var(--nav)+24px)]">
            <div className={RESULT_FRAME}>
              <div className={RESULT_BAR}>
                <b>Verdict</b>
                <span>
                  {support === "cantilever" ? "Cantilever" : "Simply supported"},{" "}
                  {loadType === "point" ? "point load" : "distributed load"}
                </span>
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
                  <Stat
                    size="xl"
                    value={fmt(r.deltaIn, 3)}
                    unit={`in, ${fmt(r.deltaMm, 2)} mm`}
                    label="Of sag"
                  />
                  <div className="grid grid-cols-2 gap-6">
                    <Stat
                      value={r.valid ? `L/${fmt(r.ratio, 0)}` : "n/a"}
                      label={`Span over deflection, ${defBand}`}
                    />
                    <Stat
                      value={r.valid && r.hasYield ? `${fmt(r.sf, 2)}x` : "n/a"}
                      label={r.hasYield ? "Margin against yield" : "Enter a yield to get margin"}
                    />
                  </div>
                </div>
              </div>

              <dl className="m-0 border-t border-line px-7 py-2 max-sm:px-[18px]">
                <Fact term="Modulus">
                  E = {fmt(r.eGPa, 1)} GPa, {material.eConfidence} confidence
                </Fact>
                <Fact term="Load case">
                  <code className="font-code text-[13px]">{DELTA_FORMULA[caseKey]}</code>
                </Fact>
                <Fact term="Worst moment">
                  {fmt(r.momentNm, 2)} N&middot;m ({MOMENT_FORMULA[caseKey]})
                </Fact>
                <Fact term="Bending stress">
                  {fmt(r.sigmaMPa, 1)} MPa, {fmt(r.sigmaKsi, 2)} ksi
                </Fact>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* The section and the load case, drawn. */}
      <section className="section" aria-labelledby="df-geo-h">
        <div className="wrap">
          <SectionHead
            id="df-geo-h"
            title="The shape doing the work, and the load bending it"
            lead={
              support === "cantilever"
                ? "Fixed at the left, free at the right. The tip carries the whole moment back to the mount, which is why an arm fails where it bolts on."
                : "Pinned at both ends. The worst moment sits at mid-span, so that's where the holes hurt most."
            }
          />

          <div className="g12 items-stretch">
            <div className="frame flex flex-col col-span-7 max-lg:col-span-12">
              <div className="frame__bar">
                <b>Load case</b>
                <span>Sag drawn far larger than it is</span>
              </div>
              <div className="flex flex-1 items-center bg-sunk px-4 py-6">
                <BeamDiagram support={support} loadType={loadType} />
              </div>
              <div className="frame__foot">
                <span className="small max-sm:hidden">Changed too much?</span>
                <button type="button" onClick={resetAll} className="btn btn--ghost btn--sm max-sm:-ml-3">
                  Back to the 1x1 default
                </button>
              </div>
            </div>

            <div className="frame col-span-5 max-lg:col-span-12 max-lg:mt-6">
              <div className="frame__bar">
                <b>The section</b>
                <span>{sectionPreset.label}</span>
              </div>
              <div className="frame__body">
                <Stat value={fmt(r.I_in4, 4)} unit={`in⁴, ${fmt(r.I_cm4, 3)} cm⁴`} label="Area moment of inertia" />
                <dl className="m-0 mt-6 border-t border-line">
                  <Fact term="Formula">
                    <code className="font-code text-[13px]">{SECTION_FORMULA[shape]}</code>
                  </Fact>
                  <Fact term="Outer fiber">c = {fmt(r.c_in, 3)} in</Fact>
                  <Fact term="Modulus from">{material.eSource}</Fact>
                </dl>
                <p className="small mt-5">
                  Computed live from your dimensions, never read out of a stored table.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The working: every formula with your numbers substituted in. */}
      <section className="pb-[var(--padb)]" aria-labelledby="df-work-h">
        <div className="wrap">
          <SectionHead
            id="df-work-h"
            title="Every line, with your numbers in it"
            lead="Two against yield is the usual FRC target for a static load. It says nothing about impact, vibration or fatigue, and a lightening hole or notch concentrates stress well above the plain-section figure."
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
                    tool="frc-deflection-calculator"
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
              title="Area moment of inertia"
              formula={SECTION_FORMULA[shape]}
              work={`I = ${fmt(r.I_in4, 4)} in⁴ = ${r.I_m4.toExponential(3)} m⁴`}
            />
            <MathRow
              title="Outer fiber distance"
              formula="c = h / 2"
              work={`c = ${fmt(r.c_in, 3)} in = ${fmt(r.c_m * 1000, 2)} mm`}
            />
            <MathRow
              title="Span and load, in SI"
              formula="L in meters, P or W in newtons"
              work={`L = ${fmt(r.L_m, 4)} m, load = ${fmt(r.loadN, 2)} N`}
            />
            <MathRow
              title="Max deflection"
              formula={DELTA_FORMULA[caseKey]}
              work={`d = ${fmt(r.deltaIn, 4)} in = ${fmt(r.deltaMm, 3)} mm`}
            />
            <MathRow
              title="Deflection against span"
              formula="L / d"
              work={r.valid ? `L/${fmt(r.ratio, 0)}, ${defBand}` : "n/a"}
            />
            <MathRow
              title="Max bending moment"
              formula={MOMENT_FORMULA[caseKey]}
              work={`M = ${fmt(r.momentNm, 3)} N·m`}
            />
            <MathRow
              title="Max bending stress"
              formula="sigma = M c / I"
              work={`sigma = ${fmt(r.sigmaMPa, 2)} MPa = ${fmt(r.sigmaKsi, 3)} ksi`}
            />
            <MathRow
              title="Safety factor"
              formula="SF = yield / sigma"
              work={
                r.valid && r.hasYield
                  ? `SF = ${fmt(parseNum(yieldMPa), 0)} / ${fmt(r.sigmaMPa, 2)} = ${fmt(r.sf, 2)}`
                  : "enter a yield strength above"
              }
            />
          </WorkingTable>

          {!authed ? (
            <EmptyState
              className="mt-8"
              title="Save named member presets"
              action={
                <Link href="/signup?next=/tools/frc-deflection-calculator" className="btn btn--line btn--sm">
                  Create a free account
                </Link>
              }
            >
              An account saves named member presets so you can put two sections side by
              side. Reading and calculating never needs one.
            </EmptyState>
          ) : null}
        </div>
      </section>

      {/* Where every material number came from. */}
      <section className="pb-[var(--padb)]">
        <div className="wrap">
          <Disclosure
            id="df-notes"
            open={notesOpen}
            onToggle={() => setNotesOpen((v) => !v)}
            title="Where every material number came from"
          >
            <div className="grid gap-10 lg:grid-cols-3">
              <NoteColumn title="Formulas used">
                <li>Cantilever, point at the tip: d = P L³/(3EI), M = P L.</li>
                <li>Cantilever, distributed total W: d = W L³/(8EI), M = W L/2.</li>
                <li>Simply supported, point at mid-span: d = P L³/(48EI), M = P L/4.</li>
                <li>Simply supported, distributed total W: d = 5 W L³/(384EI), M = W L/8.</li>
                <li>
                  Rectangular tube I = (b h³ - bi hi³)/12, round tube I = pi(D⁴ - d⁴)/64,
                  solid I = b h³/12.
                </li>
                <li>
                  Bending stress sigma = M c / I with c = h/2, and safety factor = yield /
                  sigma.
                </li>
                <li>
                  Source: Euler-Bernoulli beam theory. Hibbeler, &ldquo;Mechanics of
                  Materials&rdquo;, and &ldquo;Roark&rsquo;s Formulas for Stress and
                  Strain&rdquo;, Table 8.1.
                </li>
              </NoteColumn>

              <NoteColumn title="Where it stops being true">
                <li>
                  This is an idealized straight, uniform, single-piece beam on a perfect
                  fixed or pinned support.
                </li>
                <li>
                  Real FRC structures deflect more than this predicts, because bolted and
                  riveted joints, gussets, bearing mounts and gearbox plates all flex.
                  Joint compliance often dominates the real sag and none of it is
                  modeled here.
                </li>
                <li>
                  Transverse shear deflection is ignored. That&rsquo;s minor for a long
                  slender beam and larger for a short stubby one.
                </li>
                <li>
                  Stress concentrations at lightening holes, bends and welds are ignored,
                  so drilled tube yields below the plain-section safety factor shown.
                </li>
                <li>
                  Polycarbonate modulus varies by grade and temperature, and the material
                  creeps under a sustained load, so treat those results as approximate
                  and design conservatively.
                </li>
                <li>
                  Check member dimensions and wall thickness against your actual vendor
                  stock. Nominal tube sizes vary by supplier.
                </li>
              </NoteColumn>

              <NoteColumn title="Sources for every default">
                <li>
                  6061-T6: E = 68.9 GPa (10,000 ksi), yield 276 MPa (40 ksi), from the{" "}
                  <SourceLink href="https://asm.matweb.com/search/SpecificMaterial.asp?bassnum=ma6061t6">
                    MatWeb and ASM 6061-T6 datasheet
                  </SourceLink>
                  .
                </li>
                <li>
                  7075-T6: E = 71.7 GPa (10,400 ksi), MatWeb and ASM. Yield isn&rsquo;t in
                  the verified set, so enter your own.
                </li>
                <li>
                  Steel, mild 1018 or 4130: E = 200 GPa, about 29,000 ksi, from ASM
                  material data. 4130 sits nearer 205 GPa.
                </li>
                <li>
                  Polycarbonate: E = 2.3 GPa, about 0.33 Msi, grade-dependent across 2.0
                  to 2.4, from MatWeb plus the Lexan datasheets.
                </li>
                <li>
                  Stock sections: 1x1 and 2x1 in tube with a 1/16 in (0.0625) wall, and
                  1/8 and 3/16 in polycarbonate plate, from{" "}
                  <SourceLink href="https://www.westcoastproducts.com/">
                    WestCoast Products
                  </SourceLink>
                  , TheThriftyBot and 80-20. I is computed from those dimensions, never
                  stored.
                </li>
                <li>
                  Unit constants: 1 in = 25.4 mm exactly, 1 lbf = 4.4482216 N, 1 ksi =
                  6.894757293 MPa. All defined, not measured.
                </li>
              </NoteColumn>
            </div>
            <p className="small mt-10">
              For reference only. Not a substitute for physical load testing, and not
              affiliated with or endorsed by FIRST.
            </p>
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
 * The load case, drawn.
 *
 * Schematic only: the sag is drawn far larger than any real deflection, so it
 * reads as a diagram of what is happening rather than as a measurement.
 */
function BeamDiagram({
  support,
  loadType,
}: {
  support: Support;
  loadType: LoadType;
}): React.JSX.Element {
  const W = 320;
  const H = 132;
  const y0 = 56; // undeflected beam line
  const x1 = 42;
  const x2 = W - 24;
  const span = x2 - x1;
  const sag = 34; // visual amplitude, not to scale

  const path =
    support === "cantilever"
      ? `M ${x1} ${y0} Q ${x1 + span * 0.6} ${y0 + sag * 0.35} ${x2} ${y0 + sag}`
      : `M ${x1} ${y0} Q ${(x1 + x2) / 2} ${y0 + sag * 1.6} ${x2} ${y0}`;

  const arrows: number[] =
    loadType === "point"
      ? support === "cantilever"
        ? [x2]
        : [(x1 + x2) / 2]
      : [
          x1 + span * 0.15,
          x1 + span * 0.325,
          x1 + span * 0.5,
          x1 + span * 0.675,
          x1 + span * 0.85,
        ];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="mx-auto h-auto w-full max-w-[560px]"
      role="img"
      aria-label={`${
        support === "cantilever" ? "Cantilever" : "Simply supported"
      } beam carrying ${
        loadType === "point" ? "a single point load" : "a distributed load"
      }, drawn with the deflection exaggerated.`}
    >
      <defs>
        <marker
          id="df-arrow"
          markerWidth="8"
          markerHeight="8"
          refX="4"
          refY="7"
          orient="auto"
        >
          <path d="M0,0 L8,0 L4,7 Z" fill="var(--ink)" />
        </marker>
      </defs>

      {/* the load */}
      {arrows.map((ax, i) => (
        <line
          key={i}
          x1={ax}
          y1={y0 - 32}
          x2={ax}
          y2={y0 - 7}
          stroke="var(--ink)"
          strokeWidth={1.6}
          markerEnd="url(#df-arrow)"
        />
      ))}
      {loadType === "distributed" ? (
        <line
          x1={x1}
          y1={y0 - 32}
          x2={x2}
          y2={y0 - 32}
          stroke="var(--ink)"
          strokeWidth={1.4}
        />
      ) : null}

      {/* the beam at rest */}
      <line
        x1={x1}
        y1={y0}
        x2={x2}
        y2={y0}
        stroke="var(--line-strong)"
        strokeWidth={3}
        strokeLinecap="round"
      />

      {/* the beam under load */}
      <path d={path} fill="none" stroke="var(--go-ink)" strokeWidth={2.4} strokeLinecap="round" />

      {/* the supports */}
      {support === "cantilever" ? (
        <>
          <line
            x1={x1}
            y1={y0 - 24}
            x2={x1}
            y2={y0 + 24}
            stroke="var(--ink)"
            strokeWidth={2.2}
          />
          {[0, 1, 2, 3, 4].map((i) => (
            <line
              key={i}
              x1={x1}
              y1={y0 - 24 + i * 12}
              x2={x1 - 9}
              y2={y0 - 17 + i * 12}
              stroke="var(--ink)"
              strokeWidth={1.4}
            />
          ))}
        </>
      ) : (
        <>
          <path
            d={`M ${x1} ${y0} l -9 17 l 18 0 Z`}
            fill="var(--surface)"
            stroke="var(--ink)"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <path
            d={`M ${x2} ${y0} l -9 17 l 18 0 Z`}
            fill="var(--surface)"
            stroke="var(--ink)"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
        </>
      )}

      {/* the sag, called out */}
      {support === "cantilever" ? (
        <line
          x1={x2}
          y1={y0}
          x2={x2}
          y2={y0 + sag}
          stroke="var(--go-ink)"
          strokeWidth={1.2}
          strokeDasharray="3 3"
        />
      ) : (
        <line
          x1={(x1 + x2) / 2}
          y1={y0}
          x2={(x1 + x2) / 2}
          y2={y0 + sag * 1.6}
          stroke="var(--go-ink)"
          strokeWidth={1.2}
          strokeDasharray="3 3"
        />
      )}
      <text
        x={x2}
        y={H - 8}
        fontSize={11}
        textAnchor="end"
        fill="var(--muted)"
        style={{ fontFamily: "var(--f-text)" }}
      >
        d = max deflection
      </text>
    </svg>
  );
}
