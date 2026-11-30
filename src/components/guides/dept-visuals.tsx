import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { StillName } from "@/components/ui/stills";

/**
 * The two pictures a department carries: a pictogram drawn for its job, and
 * the trailer still its page leads with.
 *
 * PICTOGRAMS. Drawn per job from the Pit Lane mockup (safety glasses, an FRC
 * battery, a scouting clipboard, a gamepad...), on one 40px grid at a 1.7
 * stroke in ink, with exactly one filled part in --go. Inside a `.group`
 * (a `.tile`, a link) that part springs when the parent is hovered. Never
 * emoji, never a stock icon set. Decorative: the department name next to it
 * carries the meaning.
 *
 * STILLS. Which trailer render suits which department, from docs/DESIGN.md
 * section 5. The page also needs a second, different still for its closing
 * band (never the same still twice on a page), which `deptCloseStill` picks.
 * A department no still shows (Business, Media, Impact Award, Safety) gets
 * none: its pages are type-led and its closing band is plain ink.
 */

/** The filled green part: springs on the parent's hover, still under reduced motion. */
const GO =
  "fill-go stroke-ink [transform-box:fill-box] origin-center transition-transform duration-[360ms] ease-spring group-hover:scale-[1.14] group-hover:-rotate-[4deg]";

const PICTOS: Record<string, ReactNode> = {
  "getting-started": (
    <>
      <path d="M14 25V12h12v13" />
      <path d="M17.5 12V7.5h5V12" />
      <circle cx="20" cy="18.5" r="2.4" />
      <rect className={GO} x="6" y="25" width="28" height="8.5" rx="3" />
    </>
  ),
  "mechanical-build": (
    <>
      <path d="M24.6 7.6a6.6 6.6 0 0 0-6.1 9.1L8.4 26.8a2.7 2.7 0 0 0 3.8 3.8l10.1-10.1a6.6 6.6 0 0 0 9.1-6.1l-4.1 4.1-3.7-1.1-1.1-3.7z" />
      <path className={GO} d="M30 24.2l3.6 2.1v4.2L30 32.6l-3.6-2.1v-4.2z" />
    </>
  ),
  "cad-design": (
    <>
      <path d="M8 13.2v13.6L20 34l12-7.2V13.2" />
      <path d="M20 20.4V34" />
      <path className={GO} d="M20 6l12 7.2-12 7.2-12-7.2z" />
    </>
  ),
  "programming-software": (
    <>
      <rect x="5" y="8" width="30" height="24" rx="4" />
      <path d="M5 14h30" />
      <path d="M11.5 19.5 15.5 23l-4 3.5" />
      <rect className={GO} x="18.5" y="24.6" width="9" height="2.8" rx="1.4" />
    </>
  ),
  "electrical-wiring": (
    <>
      <rect x="6" y="12" width="28" height="20" rx="3" />
      <path d="M11 12V8.5h5V12M24 12V8.5h5V12" />
      <path d="M26.2 24.5h4.6M28.5 22.2v4.6" />
      <rect className={GO} x="10" y="21" width="11" height="7" rx="1.6" />
    </>
  ),
  "business-operations": (
    <>
      <path d="M9 12v6c0 2.2 4.9 4 11 4s11-1.8 11-4v-6" />
      <path d="M9 18v6c0 2.2 4.9 4 11 4s11-1.8 11-4v-6" />
      <path d="M9 24v4c0 2.2 4.9 4 11 4s11-1.8 11-4v-4" />
      <ellipse className={GO} cx="20" cy="12" rx="11" ry="4" />
    </>
  ),
  "media-outreach": (
    <>
      <path d="M9 14h4l2.4-4h9.2L27 14h4a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V17a3 3 0 0 1 3-3z" />
      <circle cx="20" cy="23" r="6.2" />
      <circle className={GO} cx="20" cy="23" r="2.8" />
    </>
  ),
  "impact-award": (
    <>
      <path d="M14 5.5l5 11M26 5.5l-5 11" />
      <circle cx="20" cy="25" r="9" />
      <circle className={GO} cx="20" cy="25" r="4.6" />
    </>
  ),
  "scouting-strategy": (
    <>
      <rect x="9" y="8" width="22" height="27" rx="3" />
      <rect x="15" y="5" width="10" height="6" rx="2" className="fill-surface" />
      <path
        className="stroke-go-ink [stroke-width:2.4] [transform-box:fill-box] origin-center transition-transform duration-[360ms] ease-spring group-hover:scale-[1.14]"
        d="M13.8 19.5l2.6 2.6 4.8-5.2"
      />
      <path d="M24 20h3.2M13.8 28h13.4" />
    </>
  ),
  "drive-team": (
    <>
      <path d="M13 13h14c4.2 0 6.6 3.2 7.3 7.6l1 6.4c.5 3.1-2.9 5-5.1 2.8L27 26H13l-3.2 3.8c-2.2 2.2-5.6.3-5.1-2.8l1-6.4C6.4 16.2 8.8 13 13 13z" />
      <path d="M13 17.2v6.2M9.9 20.3h6.2" />
      <circle cx="30.5" cy="22.2" r="1.9" />
      <circle className={GO} cx="27" cy="18.6" r="2.1" />
    </>
  ),
  safety: (
    <>
      <path d="M4 16h32" />
      <path d="M4.5 16 3 12M35.5 16 37 12" />
      <path d="M17 18.6c1.8-1.3 4.2-1.3 6 0" />
      <path
        className={GO}
        d="M6 16h11v4.6a5.5 5.5 0 0 1-11 0zM23 16h11v4.6a5.5 5.5 0 0 1-11 0z"
      />
    </>
  ),
};

/** A department's pictogram. Unknown slugs get the Getting Started one. */
export function DeptPictogram({
  slug,
  className,
}: {
  slug: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-[52px] shrink-0 overflow-visible text-ink max-sm:size-11", className)}
    >
      {PICTOS[slug] ?? PICTOS["getting-started"]}
    </svg>
  );
}

/**
 * The still that leads a department's page (and its module pages), only where
 * the picture shows the job. Business, Media, Impact Award and Safety are left
 * out on purpose: no trailer still shows fundraising, outreach, the award or
 * shop safety, and a robot beside them would be decoration.
 */
const DEPT_STILL: Record<string, StillName> = {
  "getting-started": "robotOnField",
  "mechanical-build": "robotMechanism",
  "cad-design": "robotMechanism",
  // a phone open on a swerve-offset article beside the drivetrain it calibrates
  "programming-software": "robotWithPhone",
  "electrical-wiring": "canWiring",
  "scouting-strategy": "fieldWide",
  "drive-team": "fieldWide",
};

/**
 * Crops for the stills with words burned in or a subject off to one side.
 * canWiring has a "can bus" label at the top left: zooming 1.45 from the
 * bottom edge keeps the top 31% out of frame at 4/5, 4/3 and 16/10 alike.
 */
const STILL_CROP: Partial<Record<StillName, { focus: string; zoom?: number; origin?: string }>> = {
  canWiring: { focus: "45% 50%", zoom: 1.45, origin: "50% 100%" },
  fieldWide: { focus: "18% 70%" },
};

/** The department's hero still and its crop, or null when no still fits. */
export function deptStill(
  slug: string,
): { name: StillName; focus?: string; zoom?: number; origin?: string } | null {
  const name = DEPT_STILL[slug];
  return name ? { name, ...STILL_CROP[name] } : null;
}

/**
 * The closing band's still: the lit robot, unless the header already uses it.
 * Null when the department has no still, so its band is plain ink.
 */
export function deptCloseStill(slug: string): StillName | null {
  const hero = deptStill(slug);
  if (!hero) return null;
  return hero.name === "robotOnField" ? "fieldWide" : "robotOnField";
}
