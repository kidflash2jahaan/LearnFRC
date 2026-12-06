"use client";

import * as React from "react";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Caret } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { Fact, NoteColumn, RESULT_BAR, RESULT_FRAME, SectionHead, ToolHeader } from "@/components/tools/tool-ui";
import { SavedScenarios, type ToolScenario } from "@/components/tools/saved-scenarios";
import {
  readBoolean,
  readChoice,
  readElectronicsPath,
  readNumber,
  readSpareSystemcoreQty,
  type ScenarioInputs,
} from "@/lib/app/tool-scenario-rules";

/* ------------------------------------------------------------------ *
 * VERIFIED CONSTANTS: every value below is primary-sourced.
 * Season/as-listed dates and source URLs are carried next to each
 * figure and surfaced to the user via the line-item source links and
 * the notes section. Values that vary by team/region/season are NOT
 * hardcoded as facts: they are editable inputs (see state below).
 * ------------------------------------------------------------------ */

const SEASON = "2026-2027";
const AS_LISTED = "as listed 2026-07";

type SourcedNumber = {
  value: number;
  cite: string; // short "$X: source, season" line for the footnote list
  url: string;
};

const FEES = {
  // FIRST registration (published 2026-2027)
  baseReg: {
    value: 6500,
    cite: "$6,500: FIRST base team/season registration, all teams incl. rookies (2026-2027)",
    url: "https://www.firstinspires.org/programs/cost-and-registration",
  },
  addlRegional: {
    value: 3200,
    cite: "$3,200: each additional Regional beyond the first (FIRST 2026-2027)",
    url: "https://www.firstinspires.org/programs/cost-and-registration",
  },
  // Drivetrain
  am14u6: {
    value: 940,
    cite: "$940: AndyMark AM14U6 KOP drive base (2026 Kit of Parts)",
    url: "https://andymark.com/products/am14u6-6-wheel-drop-center-robot-drive-base-2025-frc-kit-of-parts-drive-base",
  },
  // Core control system. Systemcore is the required robot controller for 2027
  // (the roboRIO isn't legal as the main controller at official events), and
  // FIRST puts one 4 GB unit in every team's Kickoff Kit.
  systemcore: {
    value: 550,
    cite: "$550: Systemcore 4 GB on the FIRST Storefront; one 4 GB unit is free in every team's 2027 Kickoff Kit (FIRST, Sep 2026)",
    url: "https://www.firstinspires.org/community-blog/2026-systemcore-pricing-and-availability",
  },
  pdh: {
    value: 250,
    cite: `$250: REV Power Distribution Hub, REV-11-1850 (${AS_LISTED})`,
    url: "https://www.revrobotics.com/rev-11-1850/",
  },
  radio: {
    value: 184.99,
    cite: "$184.99: Vivid-Hosting VH-109 FRC Radio, FRC/education price (2025-2026)",
    url: "https://store.ctr-electronics.com/products/frc-radio",
  },
  battery: {
    value: 58,
    cite: `$58 ea: MK ES17-12 12V 18Ah SLA battery (set of 2 = $116, ${AS_LISTED})`,
    url: "https://andymark.com/products/mk-es17-12-12v-sla-battery-set-of-2",
  },
  // Motors & controllers
  neo: {
    value: 42.5,
    cite: `$42.50: REV NEO Brushless Motor V1.1 (sale, down from $50.00, ${AS_LISTED})`,
    url: "https://www.revrobotics.com/rev-21-1650/",
  },
  sparkMax: {
    value: 100,
    cite: `$100: REV SPARK MAX controller, one required per NEO (${AS_LISTED})`,
    url: "https://www.revrobotics.com/rev-11-2158/",
  },
  kraken: {
    value: 217.99,
    cite: `$217.99: Kraken X60 w/ integrated Talon FX, FRC price (MSRP $399.99, ${AS_LISTED}); no separate controller`,
    url: "https://wcproducts.com/products/kraken",
  },
  // All-in-one anchor. Only the bundle without a roboRIO: a roboRIO can't be
  // the main controller at official 2027 events.
  bundle2750: {
    value: 2750,
    cite: `$2,750: AndyMark FRC Basic Starter Bundle WITHOUT roboRIO (${AS_LISTED})`,
    url: "https://andymark.com/products/frc-basic-starter-bundle-1",
  },
} as const satisfies Record<string, SourcedNumber>;

/* Documented RANGES for values that must never be a false-precise fact.
 * These seed EDITABLE inputs; the low/high feed the estimate band. */
const RANGES = {
  districtFee: {
    low: 3500,
    high: 5500,
    default: 4500,
    url: "https://firstwa.org/frc-registration/",
  },
  consumables: {
    low: 40,
    high: 80,
    default: 60,
    url: "https://andymark.com/products/frc-basic-starter-bundle-1",
  },
  travelPerEvent: { low: 500, high: 5000 },
} as const;

/* FIRST Championship fee: FIRST publishes $6,000 for the 2027
 * FIRST Championship (2026-2027 pricing). Seeded as an editable,
 * flagged value so teams can re-verify it before they pay. */
const CHAMPS_FEE_LAST_KNOWN = 6000;

type ProgramModel = "regional" | "district";
type TeamType = "rookie" | "veteran";
type DrivetrainChoice = "kop" | "swerve" | "reuse";
type ElectronicsPath = "fullNew" | "bundle2750" | "own";

const fmt0 = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const fmt2 = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/* ------------------------------------------------------------------ */
/* Small reusable bits                                                 */
/* ------------------------------------------------------------------ */

/** Label above, hint below, control between. A placeholder never stands in. */
function Field({
  label,
  helper,
  htmlFor,
  children,
}: {
  label: string;
  helper?: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {helper ? <p className="hint">{helper}</p> : null}
    </div>
  );
}

function NumberInput({
  id,
  value,
  onChange,
  min = 0,
  step = 1,
  prefix,
}: {
  id: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  step?: number;
  prefix?: string;
}) {
  return (
    <span className="relative block">
      {prefix ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[16px] text-muted"
        >
          {prefix}
        </span>
      ) : null}
      <input
        id={id}
        type="number"
        inputMode="decimal"
        className={prefix ? "input pl-7 tabular-nums" : "input tabular-nums"}
        value={Number.isFinite(value) ? value : 0}
        min={min}
        step={step}
        onChange={(e) => {
          const n = Number(e.target.value);
          onChange(Number.isFinite(n) ? Math.max(min, n) : min);
        }}
      />
    </span>
  );
}

/**
 * A picked-one-of-these control.
 *
 * Chips rather than a select, because the options are short and the choice
 * changes what the rest of the panel asks for, so it has to stay visible.
 * aria-pressed carries the state, and the pressed chip gets an ink edge and
 * a lit LED, so it survives greyscale.
 */
function Choice<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={legend}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={o.value === value}
          className="chip"
        >
          <Led size="sm" />
          {o.label}
        </button>
      ))}
    </div>
  );
}

type LineItem = {
  label: string;
  amount: number;
  source?: SourcedNumber;
  note?: string;
  estimate?: boolean;
};

/**
 * One line of the ledger.
 *
 * Description on the left, figure hard right in tabular figures, like a
 * printed invoice, because this sheet gets handed to a sponsor or a booster
 * treasurer who is going to add the right-hand column up by eye.
 */
function ItemRow({ item }: { item: LineItem }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-1 border-b border-line px-7 py-3.5 max-sm:px-[18px]">
      <div className="min-w-0">
        <p className="text-[15px] leading-snug">
          {item.label}
          {item.estimate ? <span className="chip ml-2 align-[1px]">Estimate</span> : null}
          {item.source ? (
            <>
              {" "}
              <a
                href={item.source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="link ml-1 whitespace-nowrap text-[14px]"
                aria-label={`Source: ${item.source.cite}`}
              >
                Source
              </a>
            </>
          ) : null}
        </p>
        {item.note ? <p className="hint mt-1 max-w-[62ch]">{item.note}</p> : null}
      </div>
      <p className="shrink-0 text-[15px] font-medium tabular-nums">{fmt2.format(item.amount)}</p>
    </div>
  );
}

/** One section of the ledger: its heading and subtotal, then its lines. */
function LedgerSection({
  title,
  items,
  subtotal,
}: {
  title: string;
  items: LineItem[];
  subtotal: number;
}) {
  if (items.length === 0) return null;
  return (
    <section>
      <div className="flex items-baseline justify-between gap-4 border-b border-line bg-sunk px-7 py-3 max-sm:px-[18px]">
        <h3 className="h4">{title}</h3>
        <p className="num text-[20px]">{fmt0.format(subtotal)}</p>
      </div>
      {items.map((it, i) => (
        <ItemRow key={i} item={it} />
      ))}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

/**
 * The budget sheet.
 *
 * A budget is a document before it is a calculator: somebody prints this and
 * puts it in front of a booster club. So the assumptions sit on the left in
 * three frames, the total stays in view on the right while you edit, and
 * under it the whole plan is laid out as a ledger, one column of description
 * against one column of money.
 */
export default function BudgetCalculator({
  authed,
  scenarios = [],
}: {
  authed: boolean;
  /** This account's saved scenarios for the tool (empty when signed out). */
  scenarios?: ToolScenario[];
}) {
  // Team & program
  const [teamType, setTeamType] = useState<TeamType>("rookie");
  const [programModel, setProgramModel] = useState<ProgramModel>("regional");

  // Registration inputs
  const [addlRegionals, setAddlRegionals] = useState<number>(0);
  const [districtEvents, setDistrictEvents] = useState<number>(2);
  const [districtFee, setDistrictFee] = useState<number>(RANGES.districtFee.default);
  const [attendDistrictChamps, setAttendDistrictChamps] = useState<boolean>(false);
  const [districtChampsFee, setDistrictChampsFee] = useState<number>(0);
  const [attendFirstChamps, setAttendFirstChamps] = useState<boolean>(false);
  const [champsFee, setChampsFee] = useState<number>(CHAMPS_FEE_LAST_KNOWN);
  const [grants, setGrants] = useState<number>(0);

  // Drivetrain
  const [drivetrainChoice, setDrivetrainChoice] = useState<DrivetrainChoice>("kop");
  const [swerveCost, setSwerveCost] = useState<number>(0);

  // Electronics
  const [electronicsPath, setElectronicsPath] = useState<ElectronicsPath>("fullNew");
  const [spareSystemcoreQty, setSpareSystemcoreQty] = useState<number>(0);
  const [batteryQty, setBatteryQty] = useState<number>(2);
  const [consumables, setConsumables] = useState<number>(RANGES.consumables.default);

  // Motors
  const [neoQty, setNeoQty] = useState<number>(4);
  const [krakenQty, setKrakenQty] = useState<number>(0);
  const [otherMotorQty, setOtherMotorQty] = useState<number>(0);
  const [otherMotorUnit, setOtherMotorUnit] = useState<number>(0);

  // Tools / travel / spares / team size
  const [toolsCost, setToolsCost] = useState<number>(0);
  const [travelPerEvent, setTravelPerEvent] = useState<number>(0);
  const [sparesOther, setSparesOther] = useState<number>(0);
  const [teamSize, setTeamSize] = useState<number>(0);

  const isRookie = teamType === "rookie";

  const calc = useMemo(() => {
    // ---- Registration ----
    const regItems: LineItem[] = [
      {
        label: "FIRST base team registration",
        amount: FEES.baseReg.value,
        source: FEES.baseReg,
        note: "Includes FIRST registration and your first Regional, on the Regional model.",
      },
    ];
    if (programModel === "regional" && addlRegionals > 0) {
      regItems.push({
        label: `Additional Regional events (${addlRegionals} × $3,200)`,
        amount: addlRegionals * FEES.addlRegional.value,
        source: FEES.addlRegional,
      });
    }
    if (programModel === "district") {
      regItems.push({
        label: "District program fee",
        amount: districtFee,
        estimate: true,
        note: `Region-specific, typically $${RANGES.districtFee.low.toLocaleString()} to $${RANGES.districtFee.high.toLocaleString()} on top of the FIRST fee. Verify with your district each season.`,
      });
      if (attendDistrictChamps && districtChampsFee > 0) {
        regItems.push({
          label: "District Championship fee",
          amount: districtChampsFee,
          estimate: true,
          note: "Varies by district, so enter your district's figure.",
        });
      }
    }
    if (attendFirstChamps) {
      regItems.push({
        label: "FIRST Championship fee",
        amount: champsFee,
        estimate: true,
        note: "FIRST's published fee for the 2027 FIRST Championship, $6,000. Re-verify on FIRST's pricing page before you pay.",
      });
    }
    if (grants > 0) {
      regItems.push({
        label: "Grants and sponsor vouchers, subtracted",
        amount: -grants,
        note: isRookie ? "Rookie teams may qualify for FIRST and sponsor startup grants." : undefined,
      });
    }
    const registration = regItems.reduce((s, it) => s + it.amount, 0);

    // ---- Drivetrain ----
    const driveItems: LineItem[] = [];
    let drivetrain = 0;
    if (drivetrainChoice === "kop") {
      if (isRookie) {
        driveItems.push({
          label: "AM14U6 KOP drive base, free for rookies",
          amount: 0,
          source: FEES.am14u6,
          note: "$940 retail value provided with rookie registration.",
        });
      } else {
        drivetrain = FEES.am14u6.value;
        driveItems.push({
          label: "AM14U6 KOP tank drive base",
          amount: FEES.am14u6.value,
          source: FEES.am14u6,
        });
      }
    } else if (drivetrainChoice === "swerve") {
      drivetrain = swerveCost;
      driveItems.push({
        label: "COTS swerve modules, your quote",
        amount: swerveCost,
        estimate: true,
        note: "COTS swerve pricing varies widely by vendor and module count, so enter your quote.",
      });
    } else {
      driveItems.push({ label: "Reuse the existing drivetrain", amount: 0 });
    }

    // ---- Electronics ----
    // Every path gets its Systemcore free in the Kickoff Kit; a spare is extra.
    const elecItems: LineItem[] = [];
    const spareSystemcoreItems: LineItem[] =
      spareSystemcoreQty > 0
        ? [
            {
              label: `Spare Systemcore, 4 GB (${spareSystemcoreQty} × $550)`,
              amount: spareSystemcoreQty * FEES.systemcore.value,
              source: FEES.systemcore,
              note: "Sold to registered 2027 FRC teams on the FIRST Storefront, one per team for now (as of Dec 2026); FIRST says that limit may be lifted later. A 2 GB version, $450, goes on sale in 2027.",
            },
          ]
        : [];
    if (electronicsPath === "fullNew") {
      elecItems.push(
        {
          label: "Systemcore 4 GB, free in the 2027 Kickoff Kit",
          amount: 0,
          source: FEES.systemcore,
          note: "Every team gets one and must use it in 2027. It's $550 retail, and its power input cables ship in the box.",
        },
        ...spareSystemcoreItems,
        { label: "REV Power Distribution Hub", amount: FEES.pdh.value, source: FEES.pdh },
        { label: "VH-109 FRC Radio, education price", amount: FEES.radio.value, source: FEES.radio },
        {
          label: `Robot batteries (${batteryQty} × $58)`,
          amount: batteryQty * FEES.battery.value,
          source: FEES.battery,
        },
        {
          label: "RSL, 120 A main breaker and wiring consumables",
          amount: consumables,
          estimate: true,
          note: `Bundled small legal parts, roughly $${RANGES.consumables.low} to $${RANGES.consumables.high}.`,
        },
      );
    } else if (electronicsPath === "bundle2750") {
      elecItems.push(
        {
          label: "AndyMark FRC Basic Starter Bundle, without roboRIO",
          amount: FEES.bundle2750.value,
          source: FEES.bundle2750,
          note: "Includes the AM14U6 drive base, 4 NEO, 4 SPARK MAX, PDB and radio bundles, 2 batteries, a charger and a tool set, with no robot controller. Your Systemcore comes free in the 2027 Kickoff Kit. Set drivetrain, motors and tools to reuse so nothing gets counted twice.",
        },
        ...spareSystemcoreItems,
      );
    } else {
      elecItems.push(
        {
          label: "Reuse the PD, radio and batteries you own",
          amount: 0,
          note: "Your Systemcore comes free in the 2027 Kickoff Kit. A roboRIO can't stand in for it: it isn't legal as the main controller at official 2027 events.",
        },
        ...spareSystemcoreItems,
      );
    }
    const electronics = elecItems.reduce((s, it) => s + it.amount, 0);

    // ---- Motors & controllers ----
    const motorItems: LineItem[] = [];
    const sparkMaxQty = neoQty; // enforce 1 SPARK MAX per NEO
    if (neoQty > 0) {
      motorItems.push({
        label: `REV NEO motors (${neoQty} × $42.50)`,
        amount: neoQty * FEES.neo.value,
        source: FEES.neo,
      });
      motorItems.push({
        label: `REV SPARK MAX controllers (${sparkMaxQty} × $100)`,
        amount: sparkMaxQty * FEES.sparkMax.value,
        source: FEES.sparkMax,
        note: "One SPARK MAX is required per NEO.",
      });
    }
    if (krakenQty > 0) {
      motorItems.push({
        label: `Kraken X60 motors (${krakenQty} × $217.99)`,
        amount: krakenQty * FEES.kraken.value,
        source: FEES.kraken,
        note: "Integrated Talon FX, so there is no separate controller.",
      });
    }
    if (otherMotorQty > 0 && otherMotorUnit > 0) {
      motorItems.push({
        label: `Other motors (${otherMotorQty} × ${fmt2.format(otherMotorUnit)})`,
        amount: otherMotorQty * otherMotorUnit,
        estimate: true,
      });
    }
    const motors = motorItems.reduce((s, it) => s + it.amount, 0);

    // ---- Tools ----
    const toolItems: LineItem[] =
      toolsCost > 0
        ? [
            {
              label: "Starter tools and shop equipment, your budget",
              amount: toolsCost,
              estimate: true,
              note: "Not separately priced in our sources, and a tool set is included in the Starter Bundle.",
            },
          ]
        : [];
    const tools = toolItems.reduce((s, it) => s + it.amount, 0);

    // ---- Travel ----
    const events =
      programModel === "regional"
        ? 1 + addlRegionals + (attendFirstChamps ? 1 : 0)
        : districtEvents + (attendDistrictChamps ? 1 : 0) + (attendFirstChamps ? 1 : 0);
    const travelItems: LineItem[] =
      travelPerEvent > 0
        ? [
            {
              label: `Travel, lodging and food (${events} event${events === 1 ? "" : "s"} × ${fmt0.format(travelPerEvent)})`,
              amount: travelPerEvent * events,
              estimate: true,
              note: "Team and region specific. FIRST publishes no travel model.",
            },
          ]
        : [];
    const travel = travelItems.reduce((s, it) => s + it.amount, 0);

    // ---- Spares / other ----
    const spareItems: LineItem[] =
      sparesOther > 0
        ? [{ label: "Spares, sensors, pneumatics and other", amount: sparesOther, estimate: true }]
        : [];
    const spares = spareItems.reduce((s, it) => s + it.amount, 0);

    const grand = registration + drivetrain + electronics + motors + tools + travel + spares;

    // ---- Low / High band (documented ranges: district fee, consumables) ----
    const districtDelta = programModel === "district" ? districtFee : 0;
    const consumDelta = electronicsPath === "fullNew" ? consumables : 0;
    const grandLowRaw =
      grand - districtDelta - consumDelta + (programModel === "district" ? RANGES.districtFee.low : 0) + (electronicsPath === "fullNew" ? RANGES.consumables.low : 0);
    const grandHighRaw =
      grand - districtDelta - consumDelta + (programModel === "district" ? RANGES.districtFee.high : 0) + (electronicsPath === "fullNew" ? RANGES.consumables.high : 0);
    const low = Math.min(grandLowRaw, grand);
    const high = Math.max(grandHighRaw, grand);

    const perStudent = teamSize > 0 ? grand / teamSize : null;
    const rookieBenefit = isRookie && drivetrainChoice === "kop" ? FEES.am14u6.value : 0;

    return {
      registration,
      drivetrain,
      electronics,
      motors,
      tools,
      travel,
      spares,
      grand,
      low,
      high,
      perStudent,
      rookieBenefit,
      events,
      regItems,
      driveItems,
      elecItems,
      motorItems,
      toolItems,
      travelItems,
      spareItems,
    };
  }, [
    teamType,
    programModel,
    addlRegionals,
    districtEvents,
    districtFee,
    attendDistrictChamps,
    districtChampsFee,
    attendFirstChamps,
    champsFee,
    grants,
    drivetrainChoice,
    swerveCost,
    electronicsPath,
    spareSystemcoreQty,
    batteryQty,
    consumables,
    neoQty,
    krakenQty,
    otherMotorQty,
    otherMotorUnit,
    toolsCost,
    travelPerEvent,
    sparesOther,
    teamSize,
    isRookie,
  ]);

  const hasBand = calc.high - calc.low > 1;

  /* ------------------------ saved scenarios ------------------------ */
  const scenarioInputs: ScenarioInputs = {
    teamType,
    programModel,
    addlRegionals,
    districtEvents,
    districtFee,
    attendDistrictChamps,
    districtChampsFee,
    attendFirstChamps,
    champsFee,
    grants,
    drivetrainChoice,
    swerveCost,
    electronicsPath,
    spareSystemcoreQty,
    batteryQty,
    consumables,
    neoQty,
    krakenQty,
    otherMotorQty,
    otherMotorUnit,
    toolsCost,
    travelPerEvent,
    sparesOther,
    teamSize,
  };
  const scenarioName = `${isRookie ? "Rookie" : "Veteran"}, ${programModel}, ${fmt0.format(calc.grand)}`;

  function applyScenario(src: ScenarioInputs): void {
    const tt = readChoice(src, "teamType", ["rookie", "veteran"] as const);
    if (tt) setTeamType(tt);
    const pm = readChoice(src, "programModel", ["regional", "district"] as const);
    if (pm) setProgramModel(pm);
    const dc = readChoice(src, "drivetrainChoice", ["kop", "swerve", "reuse"] as const);
    if (dc) setDrivetrainChoice(dc);
    // Old "bundle3230" (with a roboRIO) loads as the bundle without one, and
    // scenarios saved before 2027 have no spare count, so that's 0.
    const ep = readElectronicsPath(src);
    if (ep) setElectronicsPath(ep);
    setSpareSystemcoreQty(readSpareSystemcoreQty(src));
    const adc = readBoolean(src, "attendDistrictChamps");
    if (adc !== undefined) setAttendDistrictChamps(adc);
    const afc = readBoolean(src, "attendFirstChamps");
    if (afc !== undefined) setAttendFirstChamps(afc);

    // Counts, then dollar figures. Nothing here is ever negative.
    const numbers: [string, number, (v: number) => void][] = [
      ["addlRegionals", 50, setAddlRegionals],
      ["districtEvents", 50, setDistrictEvents],
      ["batteryQty", 200, setBatteryQty],
      ["neoQty", 200, setNeoQty],
      ["krakenQty", 200, setKrakenQty],
      ["otherMotorQty", 200, setOtherMotorQty],
      ["teamSize", 1000, setTeamSize],
      ["districtFee", 1e6, setDistrictFee],
      ["districtChampsFee", 1e6, setDistrictChampsFee],
      ["champsFee", 1e6, setChampsFee],
      ["grants", 1e7, setGrants],
      ["swerveCost", 1e6, setSwerveCost],
      ["consumables", 1e6, setConsumables],
      ["otherMotorUnit", 1e5, setOtherMotorUnit],
      ["toolsCost", 1e6, setToolsCost],
      ["travelPerEvent", 1e6, setTravelPerEvent],
      ["sparesOther", 1e6, setSparesOther],
    ];
    for (const [key, max, set] of numbers) {
      const v = readNumber(src, key, 0, max);
      if (v !== undefined) set(v);
    }
  }

  return (
    <>
      <ToolHeader
        crumb="Team budget"
        title="FRC team budget calculator"
        lead="What will the season actually cost? Registration, the drive base, the control system, motors, tools and travel, itemized into a sheet you can hand to a booster club."
        note={`${SEASON} season fees, hardware ${AS_LISTED}, Systemcore from FIRST's September 2026 pricing. Every default is primary-sourced and every line that varies by team stays editable. Check current FIRST and vendor pricing before you commit money.`}
      />

      {/* The calculator: what you told it on the left, the total on the right. */}
      <section aria-label="Budget inputs and total">
        <div className="wrap g12 items-start">
          <div className="col-span-7 grid gap-6 max-lg:col-span-12">
            {/* ---- The team and its events ---- */}
            <div className="frame">
              <div className="frame__bar">
                <b>The team and its events</b>
              </div>
              <div className="frame__body grid gap-6">
                <div className="field">
                  <span className="field-label">Team type</span>
                  <Choice<TeamType>
                    legend="Team type"
                    value={teamType}
                    onChange={setTeamType}
                    options={[
                      { value: "rookie", label: "Rookie" },
                      { value: "veteran", label: "Veteran" },
                    ]}
                  />
                  <p className="hint">
                    Rookies get the AM14U6 drive base free and may qualify for startup
                    grants.
                  </p>
                </div>

                <div className="field">
                  <span className="field-label">Program model</span>
                  <Choice<ProgramModel>
                    legend="Program model"
                    value={programModel}
                    onChange={setProgramModel}
                    options={[
                      { value: "regional", label: "Regional" },
                      { value: "district", label: "District" },
                    ]}
                  />
                  <p className="hint">
                    Regional charges per event. District adds a region-specific program
                    fee on top of the FIRST fee.
                  </p>
                </div>

                <div className="grid gap-x-5 gap-y-6 border-t border-line pt-6 sm:grid-cols-2">
                  {programModel === "regional" ? (
                    <Field
                      htmlFor="bg-addl"
                      label="Additional Regionals"
                      helper="Beyond the first, which the base fee covers. $3,200 each."
                    >
                      <NumberInput id="bg-addl" value={addlRegionals} onChange={setAddlRegionals} />
                    </Field>
                  ) : (
                    <>
                      <Field
                        htmlFor="bg-dfee"
                        label="District program fee"
                        helper={`Region-specific, $${RANGES.districtFee.low.toLocaleString()} to $${RANGES.districtFee.high.toLocaleString()} is typical. Check with your district.`}
                      >
                        <NumberInput id="bg-dfee" value={districtFee} onChange={setDistrictFee} prefix="$" step={50} />
                      </Field>
                      <Field
                        htmlFor="bg-devents"
                        label="District events"
                        helper="How many qualifiers you'll attend. Sets the travel count."
                      >
                        <NumberInput id="bg-devents" value={districtEvents} onChange={setDistrictEvents} />
                      </Field>
                    </>
                  )}

                  <Field
                    htmlFor="bg-grants"
                    label="Grants and vouchers to subtract"
                    helper="Rookie grants, sponsor vouchers, anything already promised."
                  >
                    <NumberInput id="bg-grants" value={grants} onChange={setGrants} prefix="$" step={50} />
                  </Field>
                </div>

                <div className="grid gap-x-5 gap-y-4 border-t border-line pt-5 sm:grid-cols-2">
                  {programModel === "district" ? (
                    <div className="grid content-start gap-3">
                      <label className="choice">
                        <input
                          type="checkbox"
                          className="check"
                          checked={attendDistrictChamps}
                          onChange={(e) => setAttendDistrictChamps(e.target.checked)}
                        />
                        <span className="font-medium">Going to District Championship</span>
                      </label>
                      {attendDistrictChamps ? (
                        <Field
                          htmlFor="bg-dchamps"
                          label="District Championship fee"
                          helper="Varies by district, so enter yours. Estimate."
                        >
                          <NumberInput id="bg-dchamps" value={districtChampsFee} onChange={setDistrictChampsFee} prefix="$" step={50} />
                        </Field>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="grid content-start gap-3">
                    <label className="choice">
                      <input
                        type="checkbox"
                        className="check"
                        checked={attendFirstChamps}
                        onChange={(e) => setAttendFirstChamps(e.target.checked)}
                      />
                      <span className="font-medium">Going to FIRST Championship</span>
                    </label>
                    {attendFirstChamps ? (
                      <Field
                        htmlFor="bg-champs"
                        label="FIRST Championship fee"
                        helper="FIRST's published 2027 Championship fee is $6,000. Check it again before you pay."
                      >
                        <NumberInput id="bg-champs" value={champsFee} onChange={setChampsFee} prefix="$" step={50} />
                      </Field>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            {/* ---- The robot ---- */}
            <div className="frame">
              <div className="frame__bar">
                <b>The robot</b>
              </div>
              <div className="frame__body grid gap-6">
                <div className="field">
                  <span className="field-label">Drivetrain</span>
                  <Choice<DrivetrainChoice>
                    legend="Drivetrain"
                    value={drivetrainChoice}
                    onChange={setDrivetrainChoice}
                    options={[
                      { value: "kop", label: isRookie ? "KOP, free" : "KOP tank, $940" },
                      { value: "swerve", label: "COTS swerve" },
                      { value: "reuse", label: "Reuse, $0" },
                    ]}
                  />
                </div>
                {drivetrainChoice === "swerve" ? (
                  <Field
                    htmlFor="bg-swerve"
                    label="Swerve modules, your quote"
                    helper="COTS swerve varies widely by vendor and module count."
                  >
                    <NumberInput id="bg-swerve" value={swerveCost} onChange={setSwerveCost} prefix="$" step={50} />
                  </Field>
                ) : null}

                <div className="field">
                  <span className="field-label">Control system</span>
                  <Choice<ElectronicsPath>
                    legend="Control system"
                    value={electronicsPath}
                    onChange={setElectronicsPath}
                    options={[
                      { value: "fullNew", label: "New, itemized" },
                      { value: "bundle2750", label: "Bundle $2,750" },
                      { value: "own", label: "Own it, $0" },
                    ]}
                  />
                  <p className="hint">
                    Itemize a new legal control system, take an all-in-one AndyMark
                    bundle, or reuse what&rsquo;s already in the crate. Every team gets a
                    Systemcore free in the 2027 Kickoff Kit, and a roboRIO isn&rsquo;t legal
                    as the main controller at official 2027 events.
                  </p>
                </div>
                <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
                  <Field
                    htmlFor="bg-spare-sc"
                    label="Spare Systemcores"
                    helper="$550 each, 4 GB. One comes free in the Kickoff Kit. FIRST's Storefront limits each team to one for now (as of Dec 2026)."
                  >
                    <NumberInput id="bg-spare-sc" value={spareSystemcoreQty} onChange={setSpareSystemcoreQty} />
                  </Field>
                  {electronicsPath === "fullNew" ? (
                    <>
                      <Field htmlFor="bg-batt" label="Batteries" helper="$58 each.">
                        <NumberInput id="bg-batt" value={batteryQty} onChange={setBatteryQty} />
                      </Field>
                      <Field
                        htmlFor="bg-consum"
                        label="Consumables"
                        helper={`RSL, breaker, wiring. $${RANGES.consumables.low} to $${RANGES.consumables.high}.`}
                      >
                        <NumberInput id="bg-consum" value={consumables} onChange={setConsumables} prefix="$" step={5} />
                      </Field>
                    </>
                  ) : null}
                </div>

                <div className="grid gap-x-5 gap-y-6 border-t border-line pt-6 sm:grid-cols-2">
                  <Field htmlFor="bg-neo" label="NEO motors" helper="$42.50 plus a $100 SPARK MAX each.">
                    <NumberInput id="bg-neo" value={neoQty} onChange={setNeoQty} />
                  </Field>
                  <Field htmlFor="bg-kraken" label="Kraken X60" helper="$217.99, no controller needed.">
                    <NumberInput id="bg-kraken" value={krakenQty} onChange={setKrakenQty} />
                  </Field>
                  <Field htmlFor="bg-other-qty" label="Other motors" helper="Quantity.">
                    <NumberInput id="bg-other-qty" value={otherMotorQty} onChange={setOtherMotorQty} />
                  </Field>
                  <Field htmlFor="bg-other-unit" label="Other unit price" helper="Each.">
                    <NumberInput id="bg-other-unit" value={otherMotorUnit} onChange={setOtherMotorUnit} prefix="$" step={0.5} />
                  </Field>
                </div>
              </div>
            </div>

            {/* ---- Everything nobody budgets for ---- */}
            <div className="frame">
              <div className="frame__bar">
                <b>The rest of it</b>
                <span>Travel is the line teams forget</span>
              </div>
              <div className="frame__body grid gap-x-5 gap-y-6 sm:grid-cols-2">
                <Field
                  htmlFor="bg-tools"
                  label="Tools and shop equipment"
                  helper="Your own figure. A tool set comes inside the Starter Bundle."
                >
                  <NumberInput id="bg-tools" value={toolsCost} onChange={setToolsCost} prefix="$" step={25} />
                </Field>

                <Field
                  htmlFor="bg-travel"
                  label="Travel, lodging and food per event"
                  helper={`Team and region specific, $${RANGES.travelPerEvent.low.toLocaleString()} to $${RANGES.travelPerEvent.high.toLocaleString()} is typical. This is never a quote.`}
                >
                  <NumberInput id="bg-travel" value={travelPerEvent} onChange={setTravelPerEvent} prefix="$" step={50} />
                </Field>

                <Field
                  htmlFor="bg-spares"
                  label="Spares, sensors, pneumatics"
                  helper="Everything the season eats that nobody writes down."
                >
                  <NumberInput id="bg-spares" value={sparesOther} onChange={setSparesOther} prefix="$" step={25} />
                </Field>

                <Field
                  htmlFor="bg-size"
                  label="Team size"
                  helper="Optional. Gives the per-student figure a grant application asks for."
                >
                  <NumberInput id="bg-size" value={teamSize} onChange={setTeamSize} />
                </Field>
              </div>
            </div>
          </div>

          {/* The total, in view while you edit, because it's the one number
              every visitor came here for. */}
          <div className="col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1 max-lg:row-start-1 max-lg:mb-6 lg:sticky lg:top-[calc(var(--nav)+24px)]">
            <div className={RESULT_FRAME} aria-live="polite">
              <div className={RESULT_BAR}>
                <b>Estimated season total</b>
                <span>{isRookie ? "Rookie" : "Veteran"}, {programModel === "regional" ? "Regional" : "District"}</span>
              </div>
              <div className="frame__body">
                <p className="num text-[clamp(48px,5vw,72px)]">{fmt0.format(calc.grand)}</p>
                {hasBand ? (
                  <p className="small mt-4">
                    Likely {fmt0.format(calc.low)} to {fmt0.format(calc.high)}. The
                    district fee and consumables move it.
                  </p>
                ) : null}
              </div>
              <dl className="m-0 border-t border-line px-7 py-2 max-sm:px-[18px]">
                <Fact term="Per student">
                  {calc.perStudent !== null ? fmt0.format(calc.perStudent) : "Enter a team size"}
                </Fact>
                <Fact term="Events">{calc.events} paid for in this plan</Fact>
                <Fact term="Travel">
                  {calc.travel > 0 ? `${fmt0.format(calc.travel)}, in the total` : "Not costed yet"}
                </Fact>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* The ledger: one column of description against one of money, by
          category, the way a treasurer expects. It prints. */}
      <section className="section" aria-labelledby="bg-ledger-h">
        <div className="wrap">
          <SectionHead
            id="bg-ledger-h"
            title="Every line, with where the price came from"
            lead="Each fixed price links to the page it came from. Lines marked estimate are yours to set."
          />

          <div className="g12 items-start">
            <div className="frame col-span-8 max-lg:col-span-12">
              <LedgerSection title="Registration" items={calc.regItems} subtotal={calc.registration} />
              <LedgerSection title="Drivetrain" items={calc.driveItems} subtotal={calc.drivetrain} />
              <LedgerSection title="Control system" items={calc.elecItems} subtotal={calc.electronics} />
              <LedgerSection title="Motors and controllers" items={calc.motorItems} subtotal={calc.motors} />
              <LedgerSection title="Tools" items={calc.toolItems} subtotal={calc.tools} />
              <LedgerSection title="Travel" items={calc.travelItems} subtotal={calc.travel} />
              <LedgerSection title="Spares and other" items={calc.spareItems} subtotal={calc.spares} />

              {/* The bottom line. */}
              <div className="px-7 py-6 max-sm:px-[18px]">
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                  <h3 className="h3">Grand total</h3>
                  <p className="num num--xl">{fmt0.format(calc.grand)}</p>
                </div>
                <p className="small mt-3 max-w-[60ch]">
                  {hasBand
                    ? `Likely ${fmt0.format(calc.low)} to ${fmt0.format(calc.high)} once the district fee and consumables land where they land.`
                    : "No documented range applies to this plan, so the total is the total."}
                  {calc.travel === 0 ? " Travel is still zero here, and travel is almost never zero." : ""}
                  {attendFirstChamps ? " The Championship fee on this sheet is FIRST's published 2027 figure." : ""}
                </p>
              </div>
            </div>

            <div className="col-span-4 col-start-9 grid gap-6 max-lg:col-span-12 max-lg:col-start-1 max-lg:mt-6 lg:sticky lg:top-[calc(var(--nav)+24px)]">
              <div className="flex flex-wrap gap-3">
                <button type="button" className="btn btn--ink btn--sm" onClick={() => window.print()}>
                  Print this sheet
                </button>
                {authed ? (
                  <SavedScenarios
                    tool="frc-budget-calculator"
                    initial={scenarios}
                    inputs={scenarioInputs}
                    suggestedName={scenarioName}
                    onLoad={applyScenario}
                    variant="line"
                  />
                ) : (
                  <Link href="/signup?next=/tools/frc-budget-calculator" className="btn btn--line btn--sm">
                    Save this to an account
                  </Link>
                )}
              </div>

              {calc.rookieBenefit > 0 ? (
                <div className="well">
                  <p className="flex items-center gap-2.5 font-medium text-[var(--text)]">
                    <Led on size="sm" />
                    Rookie benefit, already applied
                  </p>
                  <p className="mt-1 text-muted">
                    The AM14U6 KOP drive base comes with your registration, so the{" "}
                    {fmt0.format(calc.rookieBenefit)}{" "}retail value is a zero on this sheet
                    rather than a cost. It&rsquo;s real money you aren&rsquo;t spending,
                    and it&rsquo;s worth saying out loud in a sponsor letter.
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Where every default number came from. A native disclosure, the same
          element as before. */}
      <section className="pb-[var(--padb)]">
        <div className="wrap">
          <details className="group border-y border-line">
            <summary className="flex min-h-[76px] cursor-pointer list-none items-center justify-between gap-6 py-4 [&::-webkit-details-marker]:hidden">
              <span className="uline h3">Where every default number came from</span>
              <span className="inline-flex shrink-0 items-center gap-2 text-[14px] font-medium text-muted group-hover:text-[var(--text)]">
                <span className="group-open:hidden">Show</span>
                <span className="hidden group-open:inline">Hide</span>
                <Caret className="transition-[rotate] duration-200 group-open:rotate-180" />
              </span>
            </summary>

            <div className="grid gap-10 pb-12 pt-2 lg:grid-cols-2">
              <NoteColumn title="What to check again every year">
                <li>
                  Registration is FIRST&rsquo;s published {SEASON} pricing: $6,500 for every
                  team worldwide, $3,200 per additional Regional. FIRST adjusts this
                  annually, so check it again before Kickoff.
                </li>
                <li>
                  On the district model the $6,500 is only the base. Your district, whether
                  that&rsquo;s FIRST Washington, FIN, PNW, NE or ONT, bills its own program
                  and event fees separately.
                </li>
                <li>
                  The FIRST Championship fee here is FIRST&rsquo;s published $6,000 for the
                  2027 Championship. Check it again before you pay.
                </li>
                <li>
                  The control system changes for 2027. FIRST puts a 4 GB Systemcore in
                  every team&rsquo;s Kickoff Kit and sells spares for $550 on the FIRST
                  Storefront, and a roboRIO isn&rsquo;t legal as the main controller at
                  official 2027 events. The 2027 robot rules arrive at Kickoff on January
                  9, 2027, so check this list against the Game Manual then.
                </li>
                <li>
                  There&rsquo;s no Radio Power Module line. Since 2026 it&rsquo;s only legal
                  with the OM5P radio, not the VH-109.
                </li>
                <li>
                  Vendor prices are the currently listed FRC and education prices, checked
                  2026-07. MSRP is higher on several items, like the Kraken X60 at $399.99.
                  Shipping and tax aren&rsquo;t included.
                </li>
                <li>
                  Travel, lodging and food are yours to enter. The typical range on this page
                  is context, never a quote.
                </li>
                <li>
                  This estimates cost only. It isn&rsquo;t affiliated with or endorsed by
                  FIRST, AndyMark, REV Robotics, CTR Electronics or WestCoast Products.
                </li>
              </NoteColumn>

              <div className="min-w-0">
                <h3 className="h4 border-b border-line pb-3">Sourced default values</h3>
                <ul className="m-0 list-none p-0">
                  {Object.values(FEES).map((f) => (
                    <li
                      key={f.url + f.cite}
                      className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line py-3"
                    >
                      <span className="min-w-0 flex-1 text-[15px] leading-snug text-muted">{f.cite}</span>
                      <a href={f.url} target="_blank" rel="noopener noreferrer" className="link shrink-0 text-[14px]">
                        Source
                      </a>
                    </li>
                  ))}
                  <li className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line py-3">
                    <span className="min-w-0 flex-1 text-[15px] leading-snug text-muted">
                      District program fee, region-specific $
                      {RANGES.districtFee.low.toLocaleString()} to $
                      {RANGES.districtFee.high.toLocaleString()}, editable, check with your
                      district
                    </span>
                    <a
                      href={RANGES.districtFee.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="link shrink-0 text-[14px]"
                    >
                      Source
                    </a>
                  </li>
                  <li className="border-b border-line py-3 text-[15px] leading-snug text-muted">
                    RSL, 120 A main breaker and wiring consumables, bundled small parts,
                    roughly ${RANGES.consumables.low} to ${RANGES.consumables.high}, editable.
                  </li>
                  <li className="border-b border-line py-3 text-[15px] leading-snug text-muted">
                    Travel, lodging and food, user-entered. $
                    {RANGES.travelPerEvent.low.toLocaleString()} to $
                    {RANGES.travelPerEvent.high.toLocaleString()} is typical, and FIRST
                    publishes no travel model.
                  </li>
                  <li className="py-3 text-[15px] leading-snug text-muted">
                    FIRST Championship fee, $6,000 for the 2027 FIRST Championship (FIRST
                    2026-2027 pricing), editable.
                  </li>
                </ul>
              </div>
            </div>
          </details>
        </div>
      </section>
    </>
  );
}
