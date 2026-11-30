import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow } from "@/components/ui/icons";
import { PhotoBand } from "@/components/ui/photo-band";
import { ToolStill } from "@/components/tools/tool-ui";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

export const metadata: Metadata = {
  title: "Free FRC Tools & Calculators",
  description:
    "Free interactive FRC calculators: team budget, wire gauge & voltage drop, robot tip-over stability, and current draw / brownout. Every number sourced from official FIRST and vendor specs.",
  alternates: { canonical: `${SITE}/tools` },
  openGraph: {
    title: "Free FRC Tools & Calculators · LearnFRC",
    description:
      "Team budget, wire gauge, tip-over stability, and brownout calculators for FRC teams. Free, sourced, and accurate.",
    url: `${SITE}/tools`,
    type: "website",
  },
};

/**
 * One entry per calculator.
 *
 * `ask` is the thing a person actually types into a search box, and it is
 * what this page is scanned for, so each row leads with the tool's name and
 * then that question. `body` says what falls out the other end so nobody
 * opens a calculator to find out.
 */
const TOOLS = [
  {
    href: "/tools/frc-gear-ratio-calculator",
    title: "Gear ratio",
    ask: "Is this ratio fast enough, and can it still push?",
    body: "Overall reduction, free and adjusted speed, torque at the wheel, pushing force against the traction limit, and whether the draw browns you out.",
  },
  {
    href: "/tools/frc-wire-gauge-calculator",
    title: "Wire gauge & voltage drop",
    ask: "Is this wire thick enough, and is it legal?",
    body: "Round-trip voltage drop from Ohm's law, checked against the minimum gauge the manual sets for each breaker size.",
  },
  {
    href: "/tools/frc-current-budget",
    title: "Current budget & brownout",
    ask: "Will it brown out when everything runs at once?",
    body: "Every motor against its own branch breaker, the total against the 120 A main, and the estimated bus voltage against the roboRIO brownout line.",
  },
  {
    href: "/tools/frc-tipping-calculator",
    title: "Tip-over & stability",
    ask: "How hard can we turn before two wheels lift?",
    body: "Track width, wheelbase and center-of-gravity height give the tipping acceleration, the ramp angle, and whether you slide or tip first.",
  },
  {
    href: "/tools/frc-deflection-calculator",
    title: "Structural deflection",
    ask: "Will this arm sag, or bend for good?",
    body: "Material, cross-section, span and load give the tip or center sag, the bending stress, and a safety factor against yield.",
  },
  {
    href: "/tools/frc-budget-calculator",
    title: "Team budget",
    ask: "What will the season actually cost?",
    body: "Itemize registration, the drive base, the control system, tools and travel, then print the sheet a sponsor will read.",
  },
] as const;

/**
 * The structured data keeps its own order and names (budget first), so the
 * ItemList a search engine already has doesn't reshuffle.
 */
const LD_ORDER = [
  { href: "/tools/frc-budget-calculator", name: "Team Budget Calculator" },
  { href: "/tools/frc-gear-ratio-calculator", name: "Gear Ratio Calculator" },
  { href: "/tools/frc-wire-gauge-calculator", name: "Wire Gauge & Voltage Drop" },
  { href: "/tools/frc-tipping-calculator", name: "Tip-Over & Stability" },
  { href: "/tools/frc-current-budget", name: "Current Budget & Brownout" },
  { href: "/tools/frc-deflection-calculator", name: "Structural Deflection" },
] as const;

export default function ToolsPage() {
  // Collection structured data: the six calculators as an ordered list.
  const collectionLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Free FRC tools & calculators",
    itemListElement: LD_ORDER.map((t, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${SITE}${t.href}`,
      name: t.name,
    })),
  };

  return (
    <>
      <JsonLd data={collectionLd} />

      {/* The hero: what this is, where the numbers come from, a still. */}
      <section className="enter pb-[clamp(56px,7vw,104px)] pt-[clamp(32px,4vw,64px)]">
        <div className="wrap g12 items-center">
          <div className="col-span-7 max-lg:col-span-12">
            <EnterTitle className="h1 max-w-[14ch]">Six calculators for robot math</EnterTitle>
            <p className="lead mt-6" data-enter-item="1">
              Put in your own numbers and get the answer at the build table. Every
              default comes from an official FIRST page or a vendor spec sheet, and
              the source is printed next to the number.
            </p>
            <p className="small mt-5" data-enter-item="2">
              Nothing here needs an account.
            </p>
          </div>
          <div
            className="col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1 max-lg:mt-10"
            data-enter-media
            data-enter-photo
          >
            <ToolStill name="robotMechanism" ratio="4 / 3" preload />
          </div>
        </div>
      </section>

      {/* The six, as rows: scanned, not browsed. */}
      <section className="pb-[var(--padb)]" aria-labelledby="tools-list-h">
        <div className="wrap">
          <h2 className="vh" id="tools-list-h">
            The calculators
          </h2>
          <ul className="m-0 list-none border-t border-line p-0">
            {TOOLS.map((t) => (
              <li key={t.href} className="border-b border-line">
                <Link
                  href={t.href}
                  className="nudge group grid grid-cols-12 items-start gap-x-[var(--col-gap)] gap-y-2 py-7 text-[var(--text)] no-underline max-md:grid-cols-[minmax(0,1fr)_auto]"
                >
                  <span className="uline h3 col-span-4 justify-self-start max-md:col-span-1">
                    {t.title}
                  </span>
                  <span className="col-span-7 min-w-0 max-md:col-span-2 max-md:row-start-2">
                    <span className="block text-[17px] font-medium leading-snug">{t.ask}</span>
                    <span className="small mt-1.5 block max-w-[60ch]">{t.body}</span>
                  </span>
                  <span className="col-span-1 flex justify-end pt-1.5 text-muted group-hover:text-[var(--text)] max-md:col-span-1 max-md:col-start-2 max-md:row-start-1">
                    <Arrow />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* The close, on the lit robot. */}
      <PhotoBand name="robotOnField" labelledBy="tools-trust-h" tint={0.35} flushFoot>
        <h2 className="h2" id="tools-trust-h">
          Check the current manual before an event
        </h2>
        <p className="lead mt-5">
          Figures track the 2025-26 season and current vendor pricing. FIRST
          revises fees and wiring rules most years, so read the current Game
          Manual before you rely on a number. None of these tools replaces
          inspection.
        </p>
      </PhotoBand>
    </>
  );
}
