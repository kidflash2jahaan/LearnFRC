"use client";

import * as React from "react";
import { useMemo, useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { CloseIcon, MinusIcon, PlusIcon } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import {
  Disclosure,
  Fact,
  NoteColumn,
  RESULT_BAR,
  RESULT_FRAME,
  SectionHead,
  Stat,
  ToolHeader,
} from "@/components/tools/tool-ui";
import { SavedScenarios, type ToolScenario } from "@/components/tools/saved-scenarios";
import {
  asRecord,
  readBoolean,
  readChoice,
  readController,
  readList,
  readNumber,
  readNumberText,
  readText,
  type ScenarioInputs,
} from "@/lib/app/tool-scenario-rules";

/* ------------------------------------------------------------------ *
 * VERIFIED CONSTANTS: every number below is sourced in tools_verified
 * and printed with its citation on the back of the sheet.
 * ------------------------------------------------------------------ */

const MAIN_BREAKER_A = 120; // Cooper Bussmann CB285-120
const BRANCH_RATINGS = [40, 30, 20, 10] as const; // Snap-Action MX5/VB3
const SYSTEMCORE_BROWNOUT_DEFAULT_V = 6.75; // Systemcore alpha/beta firmware default as of Dec 2026, configurable (Limelight Systemcore OS)
const RORIO1_BROWNOUT_V = 6.3; // roboRIO 1.0, fixed (WPILib)
const RORIO2_BROWNOUT_DEFAULT_V = 6.75; // roboRIO 2.0 default, software-settable
const STAGE1_RAIL_V = 6.8; // roboRIO 6V PWM rail begins to droop (WPILib)
const BLACKOUT_V = 4.5; // possible device blackout (WPILib)
const RECOVERY_V = 7.5; // brownout recovery (WPILib)
const BATTERY_BRIEF_MAX_A = 180; // battery can briefly supply >180 A (WPILib)

// Battery sag-model defaults (needs_range, user-adjustable).
const DEFAULT_VOC_V = 12.5; // conservative resting default
const DEFAULT_RINT_OHM = 0.015; // ideal ceiling; 0.011 mfr to 0.020 retire
const RINT_MIN_OHM = 0.011;
const RINT_MAX_OHM = 0.02;

type Motor = {
  key: string;
  name: string;
  freeRpm: number;
  stallA: number;
  freeA: number;
  stallNm: number;
  legacy?: boolean;
  note?: string;
  source: string;
};

// Motor library: FIRST 2017 Motor Information sheet plus vendor spec pages.
const MOTORS: Motor[] = [
  {
    key: "kraken-trap",
    name: "Kraken X60 (Trapezoidal)",
    freeRpm: 6000,
    stallA: 366,
    freeA: 2,
    stallNm: 7.09,
    note: "WCP Trapezoidal at 12 V",
    source: "WCP Kraken X60 motor-performance (Trap)",
  },
  {
    key: "kraken-foc",
    name: "Kraken X60 (FOC)",
    freeRpm: 5800,
    stallA: 483,
    freeA: 2,
    stallNm: 9.37,
    note: "WCP Field-Oriented Control at 12 V, higher stall than Trap mode",
    source: "WCP Kraken X60 motor-performance (FOC)",
  },
  {
    key: "falcon500",
    name: "Falcon 500",
    freeRpm: 6380,
    stallA: 257,
    freeA: 1.5,
    stallNm: 4.69,
    legacy: true,
    note: "Discontinued but still legal and common",
    source: "CTRE Falcon 500 (Talon FX) User Guide",
  },
  {
    key: "neo",
    name: "REV NEO (V1.1)",
    freeRpm: 5676,
    stallA: 105,
    freeA: 1.8,
    stallNm: 2.6,
    source: "REV-21-1650 data sheet",
  },
  {
    key: "neo-vortex",
    name: "REV NEO Vortex",
    freeRpm: 6784,
    stallA: 211,
    freeA: 3.6,
    stallNm: 3.6,
    source: "REV NEO Vortex specs",
  },
  {
    key: "neo550",
    name: "REV NEO 550",
    freeRpm: 11000,
    stallA: 100,
    freeA: 1.4,
    stallNm: 0.97,
    source: "REV NEO 550 specs",
  },
  {
    key: "cim",
    name: "CIM",
    freeRpm: 5310,
    stallA: 133,
    freeA: 2.7,
    stallNm: 2.43,
    note: "FIRST 2017 sheet: 5310 rpm and 133 A. VEX/AndyMark sheets list 5330 rpm and 131 A.",
    source: "FIRST 2017 Motor Information",
  },
  {
    key: "minicim",
    name: "MiniCIM",
    freeRpm: 6200,
    stallA: 86,
    freeA: 1.5,
    stallNm: 1.4,
    source: "FIRST 2017 Motor Information",
  },
  {
    key: "bag",
    name: "BAG",
    freeRpm: 14000,
    stallA: 41,
    freeA: 1.8,
    stallNm: 0.4,
    source: "FIRST 2017 Motor Information",
  },
  {
    key: "775pro",
    name: "775pro",
    freeRpm: 18700,
    stallA: 134,
    freeA: 0.7,
    stallNm: 0.71,
    source: "FIRST 2017 Motor Information",
  },
];

const MOTOR_BY_KEY: Record<string, Motor> = MOTORS.reduce<Record<string, Motor>>(
  (acc, m) => {
    acc[m.key] = m;
    return acc;
  },
  {},
);

type CurrentMode = "limit" | "running" | "worst";

type MechMotor = {
  id: number;
  motorKey: string;
  mode: CurrentMode;
  limit: string; // amps as free text, only used in "limit" mode
  branch: number; // branch breaker rating, one breaker PER motor controller
};

type Mechanism = {
  id: number;
  name: string;
  running: boolean; // counted in the simultaneous total?
  motors: MechMotor[];
};

/* ------------------------------------------------------------------ *
 * Helpers
 * ------------------------------------------------------------------ */

function toNum(s: string, fallback: number): number {
  const v = Number.parseFloat(s);
  return Number.isFinite(v) ? v : fallback;
}

function fmt(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return "n/a";
  return n.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Current a single motor contributes in the selected mode. */
function motorCurrent(mm: MechMotor): number {
  const motor = MOTOR_BY_KEY[mm.motorKey];
  if (!motor) return 0;
  if (mm.mode === "worst") return motor.stallA;
  if (mm.mode === "running") return motor.freeA;
  const lim = toNum(mm.limit, 0);
  return lim > 0 ? lim : 0;
}

const MODE_WORD: Record<CurrentMode, string> = {
  limit: "smart limit",
  running: "free running",
  worst: "stalled",
};

// Seeded high so post-mount additions never collide with the deterministic
// initial-preset ids (1..N) below. nextId() is only ever called from client
// event handlers, so mutating this module counter is SSR-safe.
let idSeed = 1000;
function nextId(): number {
  idSeed += 1;
  return idSeed;
}

function makeMotor(
  id: number,
  motorKey: string,
  mode: CurrentMode,
  limit: string,
  branch: number,
): MechMotor {
  return { id, motorKey, mode, limit, branch };
}

// The initial preset renders during SSR, so its ids MUST be deterministic: a
// module-level counter diverges between the server and client render and trips
// a hydration mismatch. This local counter yields the same 1..N every call.
function typicalDrive(): Mechanism[] {
  let s = 0;
  const id = () => (s += 1);
  // Each motor controller sits on its OWN branch breaker, so a four-motor
  // drivetrain is four 40 A breakers, never one.
  return [
    {
      id: id(),
      name: "Drivetrain",
      running: true,
      motors: [
        makeMotor(id(), "kraken-trap", "limit", "40", 40),
        makeMotor(id(), "kraken-trap", "limit", "40", 40),
        makeMotor(id(), "kraken-trap", "limit", "40", 40),
        makeMotor(id(), "kraken-trap", "limit", "40", 40),
      ],
    },
    {
      id: id(),
      name: "Intake",
      running: false,
      motors: [makeMotor(id(), "neo", "limit", "30", 30)],
    },
    {
      id: id(),
      name: "Elevator",
      running: false,
      motors: [
        makeMotor(id(), "falcon500", "limit", "40", 40),
        makeMotor(id(), "falcon500", "limit", "40", 40),
      ],
    },
  ];
}

function fullSend(): Mechanism[] {
  return typicalDrive().map((m) => ({
    ...m,
    running: true,
    motors: m.motors.map((mm) => ({
      ...mm,
      id: nextId(),
      mode: "worst" as CurrentMode,
    })),
  }));
}

/* ------------------------------------------------------------------ *
 * Component
 * ------------------------------------------------------------------ */

/**
 * The current budget.
 *
 * A team opens this page holding one question a match will answer for them
 * anyway: does the robot keep running when everything moves at once. So the
 * verdict stays in view beside the inputs the whole way down the load list,
 * and under it every motor is checked against its own breaker in one table.
 * Status is carried by sentences and the LED, never by a hue alone.
 */
export default function CurrentBudgetCalculator({
  authed,
  scenarios = [],
}: {
  authed: boolean;
  /** This account's saved scenarios for the tool (empty when signed out). */
  scenarios?: ToolScenario[];
}): React.JSX.Element {
  // Systemcore is the required controller from 2027; the roboRIO options stay
  // for older robots. Saved scenarios keep the "rorio" key.
  const [controller, setController] = useState<"systemcore" | "2.0" | "1.0">("systemcore");
  const [brownout2, setBrownout2] = useState<string>(
    String(SYSTEMCORE_BROWNOUT_DEFAULT_V),
  );
  const [vOc, setVOc] = useState<string>(String(DEFAULT_VOC_V));
  const [rInt, setRInt] = useState<number>(DEFAULT_RINT_OHM);
  const [mechanisms, setMechanisms] = useState<Mechanism[]>(() => typicalDrive());
  const [notesOpen, setNotesOpen] = useState(false);

  const isSystemcore = controller === "systemcore";
  const brownoutThreshold =
    controller === "1.0"
      ? RORIO1_BROWNOUT_V
      : toNum(brownout2, isSystemcore ? SYSTEMCORE_BROWNOUT_DEFAULT_V : RORIO2_BROWNOUT_DEFAULT_V);
  // The 6.8 V rail-droop band is the roboRIO's 6 V servo rail. Systemcore
  // can't power servos, so it has no such band.
  const railDroopV = isSystemcore ? null : STAGE1_RAIL_V;
  const controllerName = isSystemcore ? "Systemcore" : "the roboRIO";

  /* ---- live computation ------------------------------------------ */
  const computed = useMemo(() => {
    const perMech = mechanisms.map((m) => {
      // Each motor is protected by its OWN branch breaker, so the branch check
      // is per motor, never the summed multi-motor mechanism total.
      const motors = m.motors.map((mm) => {
        const current = motorCurrent(mm);
        const status: "ok" | "warn" | "over" =
          current > mm.branch
            ? "over"
            : current > mm.branch * 0.85
              ? "warn"
              : "ok";
        return { mm, current, status };
      });
      // The mechanism total still feeds the 120 A main and the battery sag.
      const current = motors.reduce((sum, x) => sum + x.current, 0);
      const branchStatus: "ok" | "warn" | "over" = motors.some(
        (x) => x.status === "over",
      )
        ? "over"
        : motors.some((x) => x.status === "warn")
          ? "warn"
          : "ok";
      return { mech: m, motors, current, branchStatus };
    });

    const iTotal = perMech
      .filter((p) => p.mech.running)
      .reduce((sum, p) => sum + p.current, 0);

    const vOcNum = toNum(vOc, DEFAULT_VOC_V);
    const vBus = vOcNum - iTotal * rInt;

    const mainStatus: "ok" | "warn" | "over" =
      iTotal > MAIN_BREAKER_A
        ? "over"
        : iTotal > MAIN_BREAKER_A * 0.85
          ? "warn"
          : "ok";

    let brownoutVerdict: "safe" | "marginal" | "brownout";
    if (vBus <= brownoutThreshold) brownoutVerdict = "brownout";
    else if (railDroopV !== null && vBus <= railDroopV) brownoutVerdict = "marginal";
    else brownoutVerdict = "safe";

    // Plain-language callouts. Branch breakers are per motor controller, so we
    // describe individual motors against their own breaker and never claim one
    // breaker carries a whole mechanism's summed current.
    const callouts: string[] = [];
    for (const p of perMech) {
      const over = p.motors.filter((x) => x.status === "over");
      const warn = p.motors.filter((x) => x.status === "warn");
      if (over.length === 1) {
        const x = over[0];
        callouts.push(
          `${p.mech.name}: one motor pulls ${fmt(x.current, 0)} A through a ${x.mm.branch} A branch breaker. It trips on a sustained pull.`,
        );
      } else if (over.length > 1) {
        const maxA = Math.max(...over.map((x) => x.current));
        const sameBranch = over.every((x) => x.mm.branch === over[0].mm.branch);
        callouts.push(
          sameBranch
            ? `${p.mech.name}: ${over.length} motors each exceed their ${over[0].mm.branch} A branch breaker, up to ${fmt(maxA, 0)} A. Each one trips on a sustained pull.`
            : `${p.mech.name}: ${over.length} motors exceed their own branch breakers, up to ${fmt(maxA, 0)} A. Each one trips on a sustained pull.`,
        );
      }
      if (warn.length === 1) {
        const x = warn[0];
        callouts.push(
          `${p.mech.name}: one motor at ${fmt(x.current, 0)} A sits within 15% of its ${x.mm.branch} A branch breaker. There is almost no headroom left.`,
        );
      } else if (warn.length > 1) {
        const avgA = warn.reduce((s, x) => s + x.current, 0) / warn.length;
        const sameBranch = warn.every((x) => x.mm.branch === warn[0].mm.branch);
        callouts.push(
          sameBranch
            ? `${p.mech.name}: each of the ${warn.length} motors sits near ${fmt(avgA, 0)} A against a ${warn[0].mm.branch} A branch breaker. There is almost no headroom left.`
            : `${p.mech.name}: ${warn.length} motors sit within 15% of their own branch breakers. There is almost no headroom left.`,
        );
      }
    }
    if (mainStatus === "over") {
      callouts.push(
        `Simultaneous draw of about ${fmt(iTotal, 0)} A is past the 120 A main breaker. A sustained overage trips it, and the pack can only source over ${BATTERY_BRIEF_MAX_A} A for an instant.`,
      );
    } else if (mainStatus === "warn") {
      callouts.push(
        `Simultaneous draw of about ${fmt(iTotal, 0)} A is close to the 120 A main breaker.`,
      );
    }
    if (brownoutVerdict === "brownout") {
      callouts.push(
        `Estimated bus voltage of ${fmt(vBus, 2)} V is at or below the ${fmt(brownoutThreshold, 2)} V brownout line, so ${controllerName} would disable outputs.`,
      );
    } else if (brownoutVerdict === "marginal") {
      callouts.push(
        `Estimated bus voltage of ${fmt(vBus, 2)} V is under the ${STAGE1_RAIL_V} V rail-droop point but still above the ${fmt(brownoutThreshold, 2)} V brownout line.`,
      );
    }

    // One flat row per motor, so the whole robot can be read as one ruled
    // table rather than as a pile of nested cards.
    const rows = perMech.flatMap((p) =>
      p.motors.map((x) => ({
        key: `${p.mech.id}-${x.mm.id}`,
        mechName: p.mech.name,
        running: p.mech.running,
        motorName: MOTOR_BY_KEY[x.mm.motorKey]?.name ?? "Motor",
        mode: x.mm.mode,
        branch: x.mm.branch,
        current: x.current,
        status: x.status,
      })),
    );

    return {
      perMech,
      rows,
      iTotal,
      vBus,
      mainStatus,
      brownoutVerdict,
      callouts,
    };
  }, [mechanisms, vOc, rInt, brownoutThreshold, railDroopV, controllerName]);

  /* ---- mechanism editing ------------------------------------------ */
  function updateMech(id: number, patch: Partial<Mechanism>) {
    setMechanisms((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }
  function updateMotor(mechId: number, motorId: number, patch: Partial<MechMotor>) {
    setMechanisms((prev) =>
      prev.map((m) =>
        m.id === mechId
          ? {
              ...m,
              motors: m.motors.map((mm) =>
                mm.id === motorId ? { ...mm, ...patch } : mm,
              ),
            }
          : m,
      ),
    );
  }
  function addMotor(mechId: number) {
    setMechanisms((prev) =>
      prev.map((m) =>
        m.id === mechId
          ? {
              ...m,
              motors: [...m.motors, makeMotor(nextId(), "neo", "limit", "40", 40)],
            }
          : m,
      ),
    );
  }
  function removeMotor(mechId: number, motorId: number) {
    setMechanisms((prev) =>
      prev.map((m) =>
        m.id === mechId
          ? { ...m, motors: m.motors.filter((mm) => mm.id !== motorId) }
          : m,
      ),
    );
  }
  function addMechanism() {
    setMechanisms((prev) => [
      ...prev,
      {
        id: nextId(),
        name: `Mechanism ${prev.length + 1}`,
        running: true,
        motors: [makeMotor(nextId(), "neo", "limit", "40", 40)],
      },
    ]);
  }
  function removeMechanism(id: number) {
    setMechanisms((prev) => prev.filter((m) => m.id !== id));
  }

  const headroomA = MAIN_BREAKER_A - computed.iTotal;
  const marginV = computed.vBus - brownoutThreshold;

  // Below the blackout floor the linear sag model has nothing left to say, and
  // it will happily print a negative voltage. The maths is untouched, it still
  // drives the verdict and the working, but the headline says what actually
  // happens instead of quoting a figure that cannot exist.
  const offScale = computed.vBus < BLACKOUT_V;

  const verdictLine =
    computed.brownoutVerdict === "brownout"
      ? "The pack sags past the brownout line."
      : computed.brownoutVerdict === "marginal"
        ? "The pack sags into the rail-droop band."
        : computed.mainStatus === "over"
          ? "Voltage holds, but the main breaker does not."
          : "Everything here can run at once.";

  const verdictBody =
    computed.brownoutVerdict === "brownout"
      ? offScale
        ? `About ${fmt(computed.iTotal, 0)} A drags the pack under the ${BLACKOUT_V} V blackout floor, off the bottom of the sag model. This is not a brownout you drive through, it is the robot switching off.`
        : isSystemcore
          ? `At ${fmt(computed.vBus, 2)} V Systemcore browns out: digital outputs go low and PWM outputs go to neutral, then off.`
          : `At ${fmt(computed.vBus, 2)} V the roboRIO sheds load: PWM outputs cut and the robot stops answering.`
      : computed.brownoutVerdict === "marginal"
        ? `At ${fmt(computed.vBus, 2)} V the 6 V rail starts to droop before the ${fmt(brownoutThreshold, 2)} V brownout line. Servos and sensors on that rail go first.`
        : computed.mainStatus === "over"
          ? `About ${fmt(computed.iTotal, 0)} A is past the 120 A main breaker, so a sustained pull kills robot power outright.`
          : `${fmt(computed.vBus, 2)} V at the board, ${fmt(marginV, 2)} V clear of the ${fmt(brownoutThreshold, 2)} V brownout line.`;

  const runningCount = mechanisms.filter((m) => m.running).length;

  /* ------------------------ saved scenarios ------------------------ */
  const scenarioInputs: ScenarioInputs = {
    rorio: controller,
    brownout2,
    vOc,
    rInt,
    mechanisms: mechanisms.map((m) => ({
      name: m.name,
      running: m.running,
      motors: m.motors.map((mm) => ({
        motorKey: mm.motorKey,
        mode: mm.mode,
        limit: mm.limit,
        branch: mm.branch,
      })),
    })),
  };
  const scenarioName = `${mechanisms.length} ${mechanisms.length === 1 ? "mechanism" : "mechanisms"}, ${fmt(computed.iTotal, 0)} A at once`;

  function applyScenario(src: ScenarioInputs): void {
    const rv = readController(src);
    if (rv) setController(rv);
    const b = readNumberText(src, "brownout2", 0, 20);
    if (b !== undefined) setBrownout2(b);
    const v = readNumberText(src, "vOc", 0, 30);
    if (v !== undefined) setVOc(v);
    const ri = readNumber(src, "rInt", RINT_MIN_OHM, RINT_MAX_OHM);
    if (ri !== undefined) setRInt(ri);

    // A motor loads only whole; a mechanism keeps whichever motors do.
    const list = readList(src, "mechanisms", 20);
    if (!list) return;
    const loaded = list.flatMap((raw, i): Mechanism[] => {
      const rec = asRecord(raw);
      if (!rec) return [];
      const motors = (readList(rec, "motors", 16) ?? []).flatMap((rawMotor): MechMotor[] => {
        const mm = asRecord(rawMotor);
        const motorKey = readChoice(mm, "motorKey", MOTORS.map((x) => x.key));
        const mode = readChoice(mm, "mode", ["limit", "running", "worst"] as const);
        const limit = readNumberText(mm, "limit", 0, 1000);
        const branch = readChoice(mm, "branch", BRANCH_RATINGS);
        return motorKey && mode && limit !== undefined && branch
          ? [makeMotor(nextId(), motorKey, mode, limit, branch)]
          : [];
      });
      return [
        {
          id: nextId(),
          name: readText(rec, "name", 60) ?? `Mechanism ${i + 1}`,
          running: readBoolean(rec, "running") ?? true,
          motors,
        },
      ];
    });
    if (list.length === 0 || loaded.length > 0) setMechanisms(loaded);
  }

  // The verdict LED: green when everything can run at once, red at a
  // brownout or a tripped main, off in the rail-droop band.
  const verdictLed =
    computed.brownoutVerdict === "brownout" || computed.mainStatus === "over"
      ? "stop"
      : computed.brownoutVerdict === "marginal"
        ? "off"
        : "go";

  return (
    <>
      <ToolHeader
        crumb="Current budget"
        title="Current budget and brownout calculator"
        lead="Can it all run at once, or does the robot go dark? List every motor, set the smart current limits you actually configured, and see the total against the 120 A main breaker and your controller's brownout line before a match finds it for you."
        note="Motor figures come from the FIRST 2017 motor sheet and vendor spec pages. Breaker and roboRIO brownout figures come from WPILib, and Systemcore's from Limelight's Systemcore OS notes. Bus voltage sag is a first-order estimate, not a promise."
      />

      {/* The calculator: the pack and the load list on the left, the verdict
          on the right, in view the whole way down the list. */}
      <section aria-labelledby="cb-pack-h">
        <div className="wrap g12 items-start">
          <div className="col-span-7 max-lg:col-span-12">
            <div className="frame">
              <div className="frame__bar">
                <b id="cb-pack-h">The pack and the controller</b>
                <span>These set every line</span>
              </div>
              <div className="frame__body grid gap-x-5 gap-y-6 sm:grid-cols-2">
                <div className="field">
                  <label className="field-label" htmlFor="cb-rorio">
                    Robot controller
                  </label>
                  <select
                    id="cb-rorio"
                    className="input select"
                    value={controller}
                    onChange={(e) =>
                      setController(
                        e.target.value === "1.0" ? "1.0" : e.target.value === "2.0" ? "2.0" : "systemcore",
                      )
                    }
                  >
                    <option value="systemcore">Systemcore (2027)</option>
                    <option value="2.0">roboRIO 2.0</option>
                    <option value="1.0">roboRIO 1.0</option>
                  </select>
                  <p className="hint">
                    Sets the brownout line. The roboRIO 2.0 defaults to 6.75 V, and so does
                    Systemcore, required from 2027, on its alpha/beta firmware as of Dec 2026.
                    The 1.0 is fixed at 6.3 V.
                  </p>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="cb-brownout">
                    Brownout threshold (V)
                  </label>
                  <input
                    id="cb-brownout"
                    className="input"
                    type="number"
                    inputMode="decimal"
                    step="0.05"
                    value={controller === "1.0" ? RORIO1_BROWNOUT_V : brownout2}
                    disabled={controller === "1.0"}
                    onChange={(e) => setBrownout2(e.target.value)}
                  />
                  <p className="hint">
                    {controller === "1.0"
                      ? "Fixed in hardware on the roboRIO 1.0."
                      : isSystemcore
                        ? "Configurable on Systemcore. 6.75 V is the alpha/beta firmware default as of Dec 2026."
                        : "Software-settable on the 2.0 with setBrownoutVoltage()."}
                  </p>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="cb-voc">
                    Battery resting voltage V<sub>oc</sub> (V)
                  </label>
                  <input
                    id="cb-voc"
                    className="input"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    value={vOc}
                    onChange={(e) => setVOc(e.target.value)}
                  />
                  <p className="hint">
                    12.5 V is a conservative default. A healthy match pack reads about
                    12.7 to 13.5 V open circuit.
                  </p>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="cb-rint">
                    Internal resistance R<sub>int</sub> (Ω)
                  </label>
                  <div className="flex min-h-[48px] items-center gap-3">
                    <input
                      id="cb-rint"
                      type="range"
                      min={RINT_MIN_OHM}
                      max={RINT_MAX_OHM}
                      step={0.001}
                      className="h-11 w-full min-w-0 cursor-pointer accent-[var(--go-ink)]"
                      value={rInt}
                      onChange={(e) => setRInt(Number.parseFloat(e.target.value))}
                    />
                    <span className="num shrink-0 text-[18px]">{rInt.toFixed(3)}</span>
                  </div>
                  <p className="hint">
                    0.011 is the manufacturer figure, under 0.015 is healthy, over 0.020
                    means retire the pack. Use your Battery Beak reading.
                  </p>
                </div>
              </div>
            </div>

            {/* The load list: one frame per mechanism, one row per motor. */}
            <div className="mt-14" role="group" aria-labelledby="cb-load-h">
              <h2 className="h3" id="cb-load-h">
                Every motor, and whether it&rsquo;s moving right now
              </h2>
              <p className="small mt-3 max-w-[60ch]">
                Only mechanisms marked running count toward the total. Untick the ones
                that never move at the same time, because a budget that assumes
                everything stalls at once is a budget nobody can build to.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <span className="text-[14px] font-medium">Start from a scenario</span>
                <button
                  type="button"
                  className="btn btn--line btn--sm"
                  onClick={() => setMechanisms(typicalDrive())}
                >
                  Typical drive
                </button>
                <button
                  type="button"
                  className="btn btn--line btn--sm"
                  onClick={() => setMechanisms(fullSend())}
                >
                  Full send, everything stalled
                </button>
              </div>
              <p className="small mt-3 max-w-[60ch]">
                Typical drive is a four-Kraken drivetrain at a 40 A limit with the intake
                and elevator idle. Full send runs the same robot with every motor stalled
                at once, which is what a pin against the wall looks like electrically.
              </p>

              <div className="mt-8 grid gap-5">
                {mechanisms.map((m) => {
                  const p = computed.perMech.find((x) => x.mech.id === m.id);
                  const current = p ? p.current : 0;
                  return (
                    <div key={m.id} className="frame @container">
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-4 gap-y-3 border-b border-line px-6 py-5 max-sm:px-[18px] @md:grid-cols-[minmax(0,1fr)_auto_auto] @md:gap-4">
                        <div className="field col-span-2 @md:col-span-1">
                          <label className="field-label" htmlFor={`cb-name-${m.id}`}>
                            Mechanism
                          </label>
                          <input
                            id={`cb-name-${m.id}`}
                            className="input"
                            value={m.name}
                            onChange={(e) => updateMech(m.id, { name: e.target.value })}
                          />
                        </div>

                        <label className="choice @md:pb-0.5">
                          <input
                            type="checkbox"
                            className="check"
                            checked={m.running}
                            onChange={(e) => updateMech(m.id, { running: e.target.checked })}
                          />
                          <span className="font-medium">Running now</span>
                        </label>

                        <button
                          type="button"
                          onClick={() => removeMechanism(m.id)}
                          className="btn btn--line btn--icon justify-self-end @md:mb-0.5"
                        >
                          <CloseIcon className="size-[18px]" />
                          <span className="sr-only">Remove {m.name}</span>
                        </button>
                      </div>

                      <ul className="m-0 list-none p-0">
                        {m.motors.map((mm) => {
                          const motor = MOTOR_BY_KEY[mm.motorKey];
                          const draw = motorCurrent(mm);
                          return (
                            <li
                              key={mm.id}
                              className="grid grid-cols-2 items-end gap-3 border-b border-line px-6 py-4 max-sm:px-[18px] @md:grid-cols-[minmax(0,1.3fr)_minmax(0,0.85fr)_minmax(0,0.85fr)_auto] @min-[44rem]:grid-cols-[minmax(0,1.9fr)_minmax(0,1.05fr)_minmax(0,0.65fr)_minmax(0,0.7fr)_auto]"
                            >
                              {/* The motor name is the long one: it gets the widest cell, and its own row until the frame is wide enough for all four. */}
                              <div className="field col-span-2 @md:col-span-3 @min-[44rem]:col-span-1">
                                <label className="field-label" htmlFor={`cb-motor-${mm.id}`}>
                                  Motor
                                </label>
                                <select
                                  id={`cb-motor-${mm.id}`}
                                  className="input select"
                                  value={mm.motorKey}
                                  onChange={(e) =>
                                    updateMotor(m.id, mm.id, {
                                      motorKey: e.target.value,
                                    })
                                  }
                                >
                                  {MOTORS.map((mo) => (
                                    <option key={mo.key} value={mo.key}>
                                      {mo.name}
                                      {mo.legacy ? " (legacy)" : ""}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="field">
                                <label className="field-label" htmlFor={`cb-mode-${mm.id}`}>
                                  Drawing
                                </label>
                                <select
                                  id={`cb-mode-${mm.id}`}
                                  className="input select"
                                  value={mm.mode}
                                  onChange={(e) =>
                                    updateMotor(m.id, mm.id, {
                                      mode: e.target.value as CurrentMode,
                                    })
                                  }
                                >
                                  <option value="limit">Smart limit</option>
                                  <option value="running">Free running</option>
                                  <option value="worst">Stalled</option>
                                </select>
                              </div>

                              <div className="field">
                                <label className="field-label" htmlFor={`cb-amps-${mm.id}`}>
                                  Amps
                                </label>
                                {mm.mode === "limit" ? (
                                  <input
                                    id={`cb-amps-${mm.id}`}
                                    className="input"
                                    type="number"
                                    inputMode="decimal"
                                    min={0}
                                    value={mm.limit}
                                    onChange={(e) =>
                                      updateMotor(m.id, mm.id, {
                                        limit: e.target.value,
                                      })
                                    }
                                  />
                                ) : (
                                  <p
                                    id={`cb-amps-${mm.id}`}
                                    className="flex min-h-[48px] items-center rounded-m bg-sunk px-3.5 text-[15px] font-medium tabular-nums"
                                  >
                                    {fmt(draw, 0)} A{" "}
                                    {motor ? (mm.mode === "worst" ? "at stall" : "idling") : ""}
                                  </p>
                                )}
                              </div>

                              <div className="field">
                                <label className="field-label" htmlFor={`cb-brkr-${mm.id}`}>
                                  Breaker
                                </label>
                                <select
                                  id={`cb-brkr-${mm.id}`}
                                  className="input select"
                                  value={mm.branch}
                                  onChange={(e) =>
                                    updateMotor(m.id, mm.id, {
                                      branch: Number.parseInt(e.target.value, 10),
                                    })
                                  }
                                >
                                  {BRANCH_RATINGS.map((r) => (
                                    <option key={r} value={r}>
                                      {r} A
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <button
                                type="button"
                                onClick={() => removeMotor(m.id, mm.id)}
                                className="btn btn--ghost btn--icon justify-self-end @md:col-start-4 @md:row-start-1 @md:mb-0.5 @min-[44rem]:col-start-auto @min-[44rem]:row-start-auto"
                              >
                                <MinusIcon />
                                <span className="sr-only">Remove this motor from {m.name}</span>
                              </button>
                            </li>
                          );
                        })}

                        {m.motors.length === 0 ? (
                          <li className="border-b border-line px-6 py-5 max-sm:px-[18px]">
                            <p className="small">Nothing on this mechanism yet.</p>
                          </li>
                        ) : null}
                      </ul>

                      <div className="frame__foot max-sm:flex-wrap max-sm:py-3">
                        <button
                          type="button"
                          onClick={() => addMotor(m.id)}
                          className="btn btn--ghost btn--sm -ml-3"
                        >
                          <PlusIcon />
                          Add a motor
                        </button>
                        <p className="text-right">
                          <span className="num text-[22px]">{fmt(current, 0)}</span>
                          <span className="small ml-1.5">
                            A total{m.running ? "" : ", not counted while idle"}
                          </span>
                        </p>
                      </div>
                    </div>
                  );
                })}

                {mechanisms.length === 0 ? (
                  <EmptyState title="Nothing to budget">
                    The list is empty. Add a mechanism, or load one of the two scenarios
                    above.
                  </EmptyState>
                ) : null}

                <button
                  type="button"
                  onClick={addMechanism}
                  className="btn btn--line justify-self-start"
                >
                  <PlusIcon />
                  Add a mechanism
                </button>
              </div>
            </div>
          </div>

          {/* The verdict, in view while you edit the whole list. */}
          <div className="col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1 max-lg:row-start-1 max-lg:mb-6 lg:sticky lg:top-[calc(var(--nav)+24px)]">
            <div className={RESULT_FRAME}>
              <div className={RESULT_BAR}>
                <b>Verdict</b>
                <span>
                  {runningCount} of {mechanisms.length} mechanisms running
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
                  <Stat size="xl" value={fmt(computed.iTotal, 0)} unit="A" label="Drawn at once" />
                  <div className="grid grid-cols-2 gap-6">
                    <Stat
                      value={offScale ? "Dark" : fmt(computed.vBus, 2)}
                      unit={offScale ? undefined : "V"}
                      label={offScale ? `Under the ${BLACKOUT_V} V blackout floor` : "Left at the board"}
                    />
                    <Stat
                      value={fmt(Math.abs(headroomA), 0)}
                      unit="A"
                      label={`${headroomA >= 0 ? "Under" : "Over"} the 120 A main`}
                    />
                  </div>
                </div>
              </div>

              <dl className="m-0 border-t border-line px-7 py-2 max-sm:px-[18px]">
                <Fact term="Brownout line">
                  {fmt(brownoutThreshold, 2)} V on {isSystemcore ? "Systemcore" : `the roboRIO ${controller}`}
                </Fact>
                <Fact term="Rail droop">
                  {isSystemcore
                    ? "Not on Systemcore, which can't power servos"
                    : `${STAGE1_RAIL_V} V, the 6 V PWM rail sags`}
                </Fact>
                <Fact term="Sag right now">
                  {fmt(toNum(vOc, DEFAULT_VOC_V), 2)} V &minus; {fmt(computed.iTotal, 0)} A &times;{" "}
                  {rInt.toFixed(3)} Ω = {fmt(computed.vBus, 2)} V
                </Fact>
                <Fact term="Margin">
                  {marginV >= 0
                    ? `${fmt(marginV, 2)} V above the brownout line`
                    : `${fmt(Math.abs(marginV), 2)} V below the brownout line`}
                </Fact>
                <Fact term="Blackout floor">
                  {BLACKOUT_V} V, recovery at {RECOVERY_V} V
                </Fact>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* One breaker protects one controller, so the check that matters is
          per motor: the whole robot as one table shows which motor is the
          problem. */}
      <section className="section" aria-labelledby="cb-check-h">
        <div className="wrap">
          <SectionHead
            id="cb-check-h"
            title="Every motor against its own breaker"
            lead="A four-motor drivetrain is four separate 40 A breakers, not one 160 A one. Read the headroom per motor, then read the total against the main."
          />

          <div className="frame">
            <div className="frame__bar">
              <b>
                {fmt(computed.iTotal, 0)} A against the {MAIN_BREAKER_A} A main
              </b>
              <span className="max-sm:hidden">One row per motor</span>
            </div>
            {/* `tabIndex` because this table is 46rem wide and holds no links:
                below that width the scroller is reachable by pointer only, and
                the right-hand columns cannot be read from a keyboard at all.
                Under 640 it stacks instead (.table--stack): one small card per
                motor, every figure under its own label. */}
            <div className="scroll-x" tabIndex={0}>
              <table
                className="table table--boxed table--stack sm:min-w-[46rem]"
                style={{ "--stack-cols": 3 } as React.CSSProperties}
              >
                <caption className="sr-only">
                  Every motor in the load list with its draw, its own branch breaker
                  rating, and the headroom between them.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Mechanism</th>
                    <th scope="col">Motor</th>
                    <th scope="col">Drawing</th>
                    <th scope="col" className="num-col">Amps</th>
                    <th scope="col" className="num-col">Breaker</th>
                    <th scope="col" className="num-col">Headroom</th>
                    <th scope="col">Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {computed.rows.map((row) => {
                    const flagged = row.status !== "ok";
                    return (
                      <tr key={row.key} className={flagged ? "font-medium" : ""}>
                        <th
                          scope="row"
                          className="!border-b-line !py-3 !text-[15px] !font-medium !text-[var(--text)]"
                        >
                          {row.mechName}
                          {row.running ? "" : " (idle)"}
                        </th>
                        <td data-label="Motor" className="max-sm:col-span-2">{row.motorName}</td>
                        <td data-label="Drawing" className="text-muted">
                          {MODE_WORD[row.mode].charAt(0).toUpperCase() + MODE_WORD[row.mode].slice(1)}
                        </td>
                        <td data-label="Amps" className="num-col">{fmt(row.current, 0)} A</td>
                        <td data-label="Breaker" className="num-col">{row.branch} A</td>
                        <td data-label="Headroom" className="num-col">
                          {row.current <= row.branch
                            ? `${fmt(row.branch - row.current, 0)} A left`
                            : `${fmt(row.current - row.branch, 0)} A over`}
                        </td>
                        <td className="max-sm:col-span-3">
                          {row.status === "over" ? (
                            <span className="chip chip--stop">Trips on a sustained pull</span>
                          ) : row.status === "warn" ? (
                            <span className="chip">Within 15% of the breaker</span>
                          ) : (
                            <span className="text-muted">Fine</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}

                  {computed.rows.length === 0 ? (
                    <tr>
                      <td className="text-muted" colSpan={7}>
                        No motors in the load list yet.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>

          <div className="g12 mt-8 items-start">
            {computed.callouts.length > 0 ? (
              <div className="well col-span-7 max-lg:col-span-12">
                <p className="flex items-center gap-2.5 font-medium text-[var(--text)]">
                  <Led on tone="stop" size="sm" />
                  What goes wrong first
                </p>
                <ul className="m-0 mt-3 grid list-none gap-2 p-0 text-muted">
                  {computed.callouts.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="well col-span-7 max-lg:col-span-12">
                <p className="flex items-center gap-2.5 font-medium text-[var(--text)]">
                  <Led on size="sm" />
                  Nothing flagged
                </p>
                <p className="mt-1 text-muted">
                  No motor is over its own breaker and the total sits under the main with
                  voltage to spare. That&rsquo;s the budget working, not a promise about a
                  worn battery on the third match of the day.
                </p>
              </div>
            )}

            <div className="col-span-4 col-start-9 flex flex-wrap items-center justify-end gap-3 max-lg:col-span-12 max-lg:col-start-1 max-lg:mt-6 max-lg:justify-start">
              <button type="button" className="btn btn--ink btn--sm" onClick={() => window.print()}>
                Print this sheet
              </button>
              {authed ? (
                <SavedScenarios
                  tool="frc-current-budget"
                  initial={scenarios}
                  inputs={scenarioInputs}
                  suggestedName={scenarioName}
                  onLoad={applyScenario}
                  variant="line"
                />
              ) : (
                <Link href="/signup?next=/tools/frc-current-budget" className="btn btn--line btn--sm">
                  Save this budget to an account
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Every constant, and where it stops being true. */}
      <section className="pb-[var(--padb)]">
        <div className="wrap">
          <Disclosure
            id="cb-notes"
            open={notesOpen}
            onToggle={() => setNotesOpen((v) => !v)}
            title="Every constant, and where it stops being true"
          >
            <div className="grid gap-10 lg:grid-cols-2">
              <NoteColumn title="Where it stops being true">
                <li>
                  The bus voltage is a first-order estimate, V = V<sub>oc</sub> minus I
                  times R. Real sustained sag is worse, because the pack droops under a
                  long pull and its internal resistance climbs as it discharges and ages.
                  Treat the brownout line as a planning guide.
                </li>
                <li>
                  Snap-Action branch breakers and the 120 A main are thermal breakers with
                  trip curves. They carry rated current continuously and tolerate a brief
                  overcurrent. This sheet flags when you exceed a rating, it doesn&rsquo;t
                  model trip time.
                </li>
                <li>
                  Stall currents are the theoretical unlimited worst case at 12 V. In
                  practice you run configured supply limits, CTRE SupplyCurrentLimit or
                  REV setSmartCurrentLimit, well below stall. Enter your own limits for a
                  budget you can build to.
                </li>
                <li>
                  Internal resistance and resting voltage vary with age, charge state and
                  temperature. The defaults are typical WPILib values, so replace them
                  with your Battery Beak numbers.
                </li>
                <li>
                  Published motor specs carry tolerance. REV lists plus or minus 10% on
                  brushless motors, and the figures here are nominal manufacturer values.
                </li>
              </NoteColumn>

              <div className="min-w-0">
                <NoteColumn title="Sourced constants used">
                  <li>
                    120 A main breaker, Cooper Bussmann CB285-120 via AndyMark and Eaton
                    Bussmann.
                  </li>
                  <li>
                    Branch breakers at 40, 30, 20 and 10 A, Snap-Action MX5 and VB3, from
                    WPILib Control System Hardware.
                  </li>
                  <li>
                    Brownout at 6.75 V on Systemcore, the firmware default, configurable,
                    with recovery at 7.5 V, from Limelight&rsquo;s Systemcore OS changelog.
                    Those notes date from the alpha and beta units, so check them against
                    the production release.
                  </li>
                  <li>
                    Brownout at 6.3 V on the roboRIO 1.0 (fixed) and 6.75 V on the 2.0
                    (default, software-settable). Stage-1 rail droop 6.8 V, blackout 4.5 V,
                    recovery 7.5 V, from WPILib roboRIO Brownouts. The 6.8 V figure is the
                    rail-droop point, not the roboRIO 2 brownout, and only the roboRIO has
                    that rail.
                  </li>
                  <li>
                    Battery: 12 V 18 Ah SLA, briefly able to source over{" "}
                    {BATTERY_BRIEF_MAX_A} A. R<sub>int</sub> 0.011 Ω manufacturer, under
                    0.015 Ω healthy, over 0.020 Ω retire. V<sub>oc</sub> about 12.7 to 13.5
                    V open, from WPILib Robot Battery Basics. The sag parameters are
                    user-adjustable estimates.
                  </li>
                </NoteColumn>
                <p className="small mt-5 max-w-[52ch]">
                  Breaker, brownout, battery and motor data are evergreen. Check each
                  season only that the R-rules still specify the 120 A main and
                  Snap-Action branch breakers, and add any new motors from vendor spec
                  pages.
                </p>
              </div>
            </div>

            <div className="mt-12">
              <h3 className="h4">Motor library, published figures at 12 V</h3>
              <div className="card card--flush mt-5">
                <div className="scroll-x" tabIndex={0}>
                  <table
                    className="table table--boxed table--stack sm:min-w-[44rem]"
                    style={{ "--stack-cols": 3 } as React.CSSProperties}
                  >
                    <caption className="sr-only">
                      Published free speed, stall current, free current and stall torque
                      for every motor this calculator offers.
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Motor</th>
                        <th scope="col" className="num-col">Free rpm</th>
                        <th scope="col" className="num-col">Stall A</th>
                        <th scope="col" className="num-col">Free A</th>
                        <th scope="col" className="num-col">Stall N·m</th>
                        <th scope="col">Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {MOTORS.map((mo) => (
                        <tr key={mo.key}>
                          <th
                            scope="row"
                            className="!border-b-line !py-3 !text-[15px] !font-medium !text-[var(--text)]"
                          >
                            {mo.name}
                            {mo.legacy ? " (legacy)" : ""}
                          </th>
                          <td data-label="Free rpm" className="num-col">{mo.freeRpm.toLocaleString("en-US")}</td>
                          <td data-label="Stall A" className="num-col">{mo.stallA}</td>
                          <td data-label="Free A" className="num-col">{mo.freeA}</td>
                          <td data-label="Stall N·m" className="num-col">{mo.stallNm}</td>
                          <td data-label="Source" className="text-muted max-sm:col-span-2">{mo.source}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <p className="small mt-5 max-w-[74ch]">
                The CIM is listed by the FIRST 2017 sheet at 5310 rpm and 133 A, while VEX
                and AndyMark product sheets say 5330 rpm and 131 A. Kraken X60
                Trapezoidal (366 A stall) and FOC (483 A stall) are distinct modes, so
                pick the one your controller actually runs. Falcon 500 is discontinued
                but still legal.
              </p>
              <p className="small mt-3 max-w-[74ch]">
                This tool estimates current and voltage only. Not affiliated with or
                endorsed by FIRST, WPILib, WestCoast Products, REV Robotics, CTR
                Electronics, or Eaton and Bussmann.
              </p>
            </div>
          </Disclosure>
        </div>
      </section>
    </>
  );
}
