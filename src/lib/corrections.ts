/**
 * The public corrections log.
 *
 * WHY THIS IS A CONSTANT AND NOT A TABLE
 * --------------------------------------
 * `content_edits` already stores *reader-submitted* edit proposals and their
 * review outcome, and those merged rows are rendered live on /corrections. But
 * it holds no editorial record: when the maintainer fixes something himself —
 * from a forum report, a re-read against the game manual, a vendor datasheet —
 * nothing is written anywhere. There is no `corrections` table and no
 * `last_reviewed` column on `lessons` or `articles` (checked: lessons expose
 * id, module_id, slug, title, summary, content, key_takeaways, resources,
 * estimated_minutes, sort_order, created_at, quiz — nothing else). So this file
 * is the editorial half of the log: append an entry here whenever content is
 * corrected, and both /corrections and the per-page provenance block pick it up
 * with no migration.
 *
 * HOUSE RULES FOR ENTRIES
 * -----------------------
 * 1. `quote` must be copied verbatim out of the live row. If it isn't in the
 *    database right now, it doesn't go in the log.
 * 2. `sources` must be links that actually resolve and that a reader can check
 *    themselves. Never invent a citation to make an entry look better sourced —
 *    an entry with no source is fine; a fake one is fatal.
 * 3. `status: "checked"` exists so the log can record *"we looked and the
 *    complaint was wrong"* without dressing it up as a fix, and
 *    `status: "open"` so it can record a known problem before it is fixed.
 *    Both are worth more than a log that only ever lists wins.
 * 4. `date` is the day the entry was logged, not necessarily the day the edit
 *    shipped — several of the first entries are older fixes confirmed against
 *    the live rows when this log was started. /corrections says so out loud.
 */

export interface CorrectionSource {
  title: string;
  url: string;
}

/** A lesson or article this entry changed. */
export interface CorrectionTarget {
  title: string;
  /** Site-relative path, e.g. /guides/mechanical-build/prerequisites/x */
  path: string;
}

export type CorrectionStatus =
  /** Content was wrong (or misleading) and has been changed. */
  | "corrected"
  /** Reported, checked, found not to be an error — recorded anyway. */
  | "checked"
  /** Known problem, logged publicly, not yet fixed. */
  | "open";

export interface Correction {
  /** Stable slug — used as the #anchor on /corrections. Never reuse one. */
  id: string;
  /** YYYY-MM-DD, the day this entry was logged. */
  date: string;
  status: CorrectionStatus;
  /** One line, plain: what this entry is about. */
  summary: string;
  /** Pages this entry touches. May be empty (e.g. content that was removed). */
  affects: CorrectionTarget[];
  /** What was wrong, or what was reported. */
  raised: string;
  /** What the page says now, or what checking it established. */
  outcome: string;
  /** Verbatim text from the live row, when a quote makes the change checkable. */
  quote?: string;
  /** Where a reader can check this for themselves. */
  sources?: CorrectionSource[];
  /** Where it was reported, when it was reported in public. */
  reportedAt?: CorrectionSource;
}

/**
 * The log. Newest first is enforced at read time by `sortedCorrections()`, so
 * new entries can simply be appended to the top of this array.
 */
export const CORRECTIONS: Correction[] = [
  {
    id: "regional-vs-district-addl-fee",
    date: "2026-12-05",
    status: "corrected",
    summary: "A cost lesson still quoted $3,000 for an additional Regional in two places",
    affects: [
      {
        title: "Regional vs District: How Your Region Changes the Math",
        path: "/guides/business-operations/understanding-the-cost/regional-vs-district-cost",
      },
    ],
    raised:
      "The lesson body already used $3,200 per additional Regional, but its first key takeaway still said \"Regional Model: one Regional included, $3,000 per additional Regional, direct qualification to Championship, often more travel\", and its sponsor example said \"'Your $3,000 sends us to a second event where dozens of teams and hundreds of attendees will see your logo.'\" $3,000 was the 2025-26 price. FIRST's 2026-27 price is $3,200.",
    outcome:
      "Fixed on 2026-12-05. The key takeaway and the sponsor example now say $3,200, so the lesson gives one figure everywhere. Fees change every season, so check FIRST's cost and registration page before you budget.",
    quote:
      "Regional Model: one Regional included, $3,200 per additional Regional, direct qualification to Championship, often more travel",
    sources: [
      {
        title: "FIRST: Cost & Registration (2026-2027 season pricing)",
        url: "https://www.firstinspires.org/programs/cost-and-registration",
      },
      {
        title: "FIRST: 2025-2026 FIRST Program Registration Pricing",
        url: "https://www.firstinspires.org/community-blog/2025-2026-first-program-registration-pricing",
      },
    ],
  },
  {
    id: "drive-team-who-operates",
    date: "2026-12-05",
    status: "corrected",
    summary: "A roles lesson said everyone on the drive team may operate the robot",
    affects: [
      {
        title: "Sub-Teams and Roles on an FRC Team",
        path: "/guides/getting-started/culture-teams-and-roles/sub-teams-and-roles",
      },
    ],
    raised:
      "The drive team section described the drive team as the only \"people allowed to operate the robot during a match\" and then listed the Drive Coach and Technician with them. Under the game manual only Drivers and Human Players may operate the robot. The Drive Coach's one exception is pressing their E-Stop or A-Stop, and the Technician isn't allowed to operate it at all.",
    outcome:
      "Fixed on 2026-12-05. The section now says who may operate the robot and what the Drive Coach may do. The 2027 manual isn't out yet, so this was checked against the 2026 manual: rule G422 and Table 6-1.",
    quote:
      "Only the Driver, Operator, and Human Player may operate the robot; the Drive Coach may only press the E-Stop or A-Stop.",
    sources: [
      {
        title: "2026 FRC Game Manual (REBUILT): rule G422 and Table 6-1",
        url: "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "systemcore-dio-pull-down",
    date: "2026-12-05",
    status: "corrected",
    summary: "Two sensor lessons described only roboRIO switch wiring, which reads the opposite way on Systemcore",
    affects: [
      {
        title: "Limit Switches and Beam Breaks",
        path: "/guides/programming-software/sensing-fundamentals/limit-switches-beam-breaks",
      },
      {
        title: "How Sensors Talk to the roboRIO: DIO, Analog, and CAN",
        path: "/guides/programming-software/sensing-fundamentals/sensor-interfaces",
      },
    ],
    raised:
      "Both lessons taught the roboRIO's DIO behavior as the whole story. The limit switch example inverts the reading with \"boolean atTop = !topLimit.get();   // invert: pull-up makes open == true\", and the interfaces lesson said \"Every DIO port has a built-in pull-up resistor between power and signal, so a normally-open switch wired between signal and ground reads true (high) when open and false (low) when pressed\". FIRST requires Systemcore for the 2027 season, and its Smart I/O ports use pull-down resistors at 3.3V, so that code and wiring read backwards on the new controller.",
    outcome:
      "Fixed on 2026-12-05. The roboRIO material stays, and each lesson now has a labeled 2027 note: on Systemcore a switch is wired between signal and the 3.3V power pin, an open switch reads false and a pressed one reads true, so the limit switch code drops the inversion. Both notes say the power pins supply 3.3V instead of 5V, so check a sensor's datasheet before moving it over.",
    quote:
      "The code above is for the roboRIO. FIRST requires the new Systemcore controller for the 2027 season, and its Smart I/O ports work the opposite way: they use pull-down resistors, and a switch is wired between the signal and 3.3V pins.",
    sources: [
      {
        title: "WPILib docs (2027): Digital Inputs, Hardware",
        url: "https://docs.wpilib.org/en/latest/docs/hardware/sensors/digital-inputs-hardware.html",
      },
      {
        title: "FIRST: 2026 Systemcore Pricing and Availability",
        url: "https://www.firstinspires.org/community-blog/2026-systemcore-pricing-and-availability",
      },
    ],
  },
  {
    id: "deans-list-renamed",
    date: "2026-11-30",
    status: "corrected",
    summary: "The glossary and a few pages still called the FIRST Leadership Award the Dean's List",
    affects: [
      { title: "Glossary: FIRST Leadership Award", path: "/glossary/first-leadership-award" },
      {
        title: "FIRST Core Values: Gracious Professionalism and Coopertition",
        path: "/guides/getting-started/culture-teams-and-roles/core-values-gp-and-coopertition",
      },
      {
        title: "Student Leadership and Mentors",
        path: "/guides/business-operations/team-structure-and-leadership/student-leadership-and-mentors",
      },
      { title: "FRC Awards Explained: Every FIRST Robotics Competition Award", path: "/blog/frc-awards-explained" },
      { title: "The FRC World Championship: Divisions, Einstein & How Teams Qualify", path: "/blog/frc-world-championship-explained" },
      { title: "FRC Scholarships: How FIRST Can Help Pay for College", path: "/blog/frc-scholarships" },
    ],
    raised:
      "A reader reported that the glossary still called the student leadership award the Dean's List Award. FIRST renamed it the FIRST Leadership Award for the 2026 season. One lesson and two articles also used the old name as if it were current, and a few pages gave the year of the change as the 2025-26 season.",
    outcome:
      "Fixed on 2026-11-30. The glossary entry is now FIRST Leadership Award, noting it was the Dean's List Award from 2010 to 2025, and its old address redirects to the new one. The lesson, its key takeaway and the articles use the new name, mention the old one once so it's recognizable, and all say the change came with the 2026 season.",
    sources: [
      {
        title: "FIRST: FIRST Leadership Award winners (formerly Dean's List)",
        url: "https://www.firstinspires.org/resources/library/frc/deans-list-winners",
      },
    ],
  },
  {
    id: "student-led-opinion",
    date: "2026-10-12",
    status: "corrected",
    summary:
      "A leadership lesson stated one view of how students and mentors split the work as FIRST's philosophy",
    affects: [
      {
        title: "Student Leadership and Mentors",
        path: "/guides/business-operations/team-structure-and-leadership/student-leadership-and-mentors",
      },
    ],
    raised:
      "A mentor on Chief Delphi pointed out that the lesson's \"Student-Led, Mentor-Supported\" section stated an opinion as fact. It said FIRST's philosophy is that students do the work, and that mentors who do the work for students undermine the program's purpose. How much mentors should design and build is a long-running debate in FRC, and teams answer it differently.",
    outcome:
      "The section now describes both the student-led model and teams where mentors build hands-on beside students, says there's no single right answer, and notes the lesson assumes a student-led team because it's about student leadership. The first key takeaway and the matching quiz question were reworded the same way.",
    quote:
      "Teams split the work between students and mentors in different ways, and how much mentors should design and build is one of the longest-running debates in FRC.",
    reportedAt: {
      title: "Chief Delphi, thread 521987, post #246",
      url: "https://www.chiefdelphi.com/t/521987/246",
    },
  },
  {
    id: "si-base-units",
    date: "2026-08-10",
    status: "checked",
    summary:
      "The SI base units passage quoted on Chief Delphi — checked, and it was not a factual error",
    affects: [],
    raised:
      "A reader on Chief Delphi quoted an intro-lesson passage that listed all seven SI base units — including the kelvin, the mole and the candela — and asked what any of that had to do with FRC. It has been repeated since as an example of an inaccuracy on the site.",
    outcome:
      "The claim itself is correct: there are seven SI base units, and the 2019 redefinition did put all seven on fixed values of defining constants. The real objection was relevance, not accuracy — kelvin, moles and candelas do not belong in an FRC lesson. The passage is no longer anywhere on the site: searching all 394 lessons and 91 articles for “candela”, “luminous”, “SI base”, “kelvin” and “amount of substance” returns zero matches. Logging it as a correction we made would be untrue, so it is logged as what it was.",
    sources: [
      {
        title: "NIST — SI Units (the seven base units)",
        url: "https://www.nist.gov/pml/owm/metric-si/si-units",
      },
    ],
    reportedAt: {
      title: "Chief Delphi — thread 521987, post #4",
      url: "https://www.chiefdelphi.com/t/521987/4",
    },
  },
  {
    id: "motor-mounting-fasteners",
    date: "2026-08-10",
    status: "corrected",
    summary: "Full-size FRC motors were described as mounting with metric M5 hardware",
    affects: [
      {
        title: "Units, Measurement, and Tolerances",
        path: "/guides/mechanical-build/prerequisites/units-measurement-tolerances",
      },
    ],
    raised:
      "The lesson implied that full-size FRC motors take metric M5 screws. They don't, and the mistake is expensive: an M5 will start threading into a #10-32 hole and ruin it. It was flagged on Chief Delphi as content that could cost a team a motor.",
    outcome:
      "The lesson now names the imperial thread explicitly and warns about the failure mode.",
    quote:
      "Full-size FRC motors — the NEO, Falcon 500, and Kraken X60 — actually mount with imperial #10-32 screws, not metric. This distinction matters: an M5 will start threading into a #10-32 hole and destroy it, so never assume a motor is metric — check its datasheet.",
    sources: [
      {
        title: "REV Robotics — NEO Brushless Motor documentation",
        url: "https://docs.revrobotics.com/brushless/neo/v1.1",
      },
    ],
    reportedAt: {
      title: "Chief Delphi — thread 521987, post #43",
      url: "https://www.chiefdelphi.com/t/521987/43",
    },
  },
  {
    id: "dpr-direction",
    date: "2026-08-10",
    status: "corrected",
    summary: "The DPR lesson never said which direction is good",
    affects: [
      {
        title: "Understanding OPR, DPR, and CCWM",
        path: "/guides/scouting-strategy/data-analysis-tba-statbotics/opr-dpr-ccwm",
      },
    ],
    raised:
      "“Defensive Power Rating” sounds like a stat where more is better. The lesson explained the maths but never stated the direction, so a reader could come away ranking teams exactly backwards.",
    outcome: "The lesson now states the direction, and says why the name misleads.",
    quote:
      "That means lower DPR is better (the team is associated with holding opponents to fewer points) and a high DPR is bad — the opposite of the intuition the name suggests.",
    sources: [
      {
        title: "The Blue Alliance Blog — OPR and You: Basic FRC Strategy",
        url: "https://blog.thebluealliance.com/2017/11/06/opr-you-basic-frc-strategy/",
      },
    ],
    reportedAt: {
      title: "Chief Delphi — thread 521987, post #55",
      url: "https://www.chiefdelphi.com/t/521987/55",
    },
  },
  {
    id: "vex-recf-split",
    date: "2026-08-10",
    status: "corrected",
    summary: "VEX competitions were still described as run by the REC Foundation",
    affects: [
      { title: "FRC vs FTC vs VEX", path: "/blog/frc-vs-ftc-vs-vex" },
    ],
    raised:
      "The comparison said VEX competitions are run by the Robotics Education & Competition Foundation. That stopped being true in 2026 when VEX Robotics and the REC Foundation separated.",
    outcome:
      "The article now describes the split and who runs which events as of mid-2026.",
    quote:
      "That changed in 2026: VEX Robotics, Inc. and the REC Foundation split, and as of mid-2026 the REC Foundation no longer runs sanctioned VEX events.",
    sources: [
      { title: "REC Foundation (recf.org)", url: "https://recf.org/" },
    ],
    reportedAt: {
      title: "Chief Delphi — thread 521987, post #81",
      url: "https://www.chiefdelphi.com/t/521987/81",
    },
  },
  {
    id: "openmesh-radio-retirement",
    date: "2026-08-10",
    status: "corrected",
    summary: "The old OpenMesh radios were described as simply retired",
    affects: [
      {
        title: "The FRC Control System: Hardware and Software",
        path: "/guides/getting-started/culture-teams-and-roles/the-frc-control-system",
      },
    ],
    raised:
      "Calling the OM5P-AN / OM5P-AC radios “retired” is imprecise. The 2026 manual still requires an OpenMesh radio at events held in China, so a team reading the lesson there would have been told the wrong thing.",
    outcome: "The lesson now carries the exception and cites the rule number.",
    quote:
      "Those radios are no longer used in most of the world, but the 2026 manual (R702) still requires an OpenMesh radio at events held in China.",
    sources: [
      {
        title: "FIRST — Competition Manual and Q&A System",
        url: "https://www.firstinspires.org/resource-library/frc/competition-manual-qa-system",
      },
    ],
  },
  {
    id: "additional-regional-fee",
    date: "2026-08-10",
    status: "corrected",
    summary: "Budgeting lessons still quoted $3,000 for an additional Regional",
    affects: [
      {
        title: "Registration & Event Fees in Detail",
        path: "/guides/business-operations/understanding-the-cost/registration-and-event-fees",
      },
      {
        title: "What FRC Actually Costs: The Big Picture",
        path: "/guides/business-operations/understanding-the-cost/what-frc-actually-costs",
      },
    ],
    raised:
      "Fee figures go stale every season. The cost lessons were still built on a $3,000 additional-Regional fee.",
    outcome:
      "Both lessons now use $3,200 per additional Regional. Fees change every year, so check FIRST's cost and registration page against your own season before you build a budget on any number we print.",
    quote: "Each additional Regional event is $3,200.",
    sources: [
      {
        title: "FIRST — Cost & Registration",
        url: "https://www.firstinspires.org/robotics/frc/cost-and-registration",
      },
      {
        title: "FIRST Community — 2025-2026 Program Registration Pricing",
        url: "https://community.firstinspires.org/2025-2026-first-program-registration-pricing",
      },
    ],
  },
  {
    id: "coopertition-bonus-rp",
    date: "2026-08-10",
    status: "corrected",
    summary: "A ranking-point example still lists a Coopertition Bonus",
    affects: [
      {
        title: "How a Match Works: Auto, Teleop, and Endgame",
        path: "/guides/getting-started/the-season-and-the-game/how-a-match-works",
      },
    ],
    raised:
      "The lesson describes a “typical” ranking-point scheme that includes a Coopertition Bonus, using 2025 REEFSCAPE as its worked example. 2026 REBUILT has no Coopertition Bonus — its bonus RPs are different. The lesson is not strictly false, because it is framed as a past example, but it reads as current.",
    outcome:
      "Fixed on 2026-11-27. The ranking section now says the bonus rules change every year and splits them by game: REEFSCAPE (2025) had a Coopertition Bonus, and REBUILT (2026) has none, with a pointer to the current Game Manual's ranking section. The key takeaway says the same.",
    sources: [
      {
        title: "FIRST — Competition Manual and Q&A System",
        url: "https://www.firstinspires.org/resource-library/frc/competition-manual-qa-system",
      },
    ],
  },
  {
    id: "cad-fastener-sizes-unverified",
    date: "2026-08-10",
    status: "corrected",
    summary: "Four fastener-size claims in a CAD lesson are not yet verified against datasheets",
    affects: [
      {
        title: "Dimensions, Tolerances, and Units",
        path: "/guides/cad-design/prerequisites/dimensions-tolerances-and-units",
      },
    ],
    raised:
      "The lesson gives specific fastener sizes for a Limelight mount, a navX board, a Talon SRX and a SPARK MAX. Those four claims have not been checked against the vendors' own datasheets. Given that the single most damaging error ever reported on this site was a fastener-size error, that is not a gap worth hiding.",
    outcome:
      "Fixed on 2026-11-27 by removing the four unverified sizes rather than guessing at them. The lesson now says the mounting screw changes from product to product, imperial on some and metric on others, and tells you to check each vendor's own mounting drawing or datasheet before you drill.",
  },
];

/** Newest first, then by id so the order is stable within a day. */
export function sortedCorrections(): Correction[] {
  return [...CORRECTIONS].sort((a, b) =>
    a.date === b.date ? a.id.localeCompare(b.id) : a.date < b.date ? 1 : -1
  );
}

/** Every logged entry that touches `path`, newest first. */
export function correctionsForPath(path: string): Correction[] {
  return sortedCorrections().filter((c) => c.affects.some((t) => t.path === path));
}

/**
 * The most recent *shipped* correction for a page — what the provenance block
 * surfaces as "last corrected". Open and checked entries deliberately don't
 * count: neither one changed the page.
 */
export function lastCorrectionForPath(path: string): Correction | null {
  return correctionsForPath(path).find((c) => c.status === "corrected") ?? null;
}

/** Newest entry date in the log — used for an honest sitemap `lastmod`. */
export function correctionsLastUpdated(): Date {
  const newest = sortedCorrections()[0];
  return newest ? new Date(`${newest.date}T00:00:00Z`) : new Date("2026-08-10T00:00:00Z");
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/**
 * Deterministic date formatting. `toLocaleDateString` renders differently
 * depending on the runtime's locale/ICU data, which is exactly the kind of
 * thing that turns into a hydration mismatch — these strings are built by hand.
 */
export function formatLogDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d || m < 1 || m > 12) return iso.slice(0, 10);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
