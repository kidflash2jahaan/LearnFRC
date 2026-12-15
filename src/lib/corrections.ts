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
    id: "systemcore-motor-disable-removed-on-main",
    date: "2026-12-14",
    status: "corrected",
    summary:
      "The SystemCore guide told programmers to swap stopMotor() for disable(), which WPILib has since removed",
    affects: [
      {
        title: "SystemCore: FRC's New 2027 Control System Explained",
        path: "/blog/frc-systemcore",
      },
    ],
    raised:
      "The list of 2027 API changes said MotorController.stopMotor() becomes disable(). That matched WPILib's alpha-5 change, but in mid-November 2026, after alpha-8, WPILib's main branch removed disable() from the MotorController interface and made stopMotor() protected, so code ported to disable() stops building once that change ships.",
    outcome:
      "The guide now says alpha-5 replaced stopMotor() with disable(), that the main branch removed disable() in mid-November 2026, and that you stop a motor with setThrottle(0) instead.",
    quote:
      "in mid-November 2026 (pull request #9673), after alpha-8, so stop a motor with",
    sources: [
      {
        title: "WPILib: New for 2027",
        url:
          "https://docs.wpilib.org/en/2027/docs/yearly-overview/yearly-changelog.html",
      },
      {
        title:
          "WPILib on GitHub: Shrink public MotorSafety interface (pull request #9673)",
        url: "https://github.com/wpilibsuite/allwpilib/pull/9673",
      },
      {
        title: "WPILib on GitHub: MotorController.java (main branch)",
        url:
          "https://github.com/wpilibsuite/allwpilib/blob/main/wpilibj/src/main/java/org/wpilib/hardware/motor/MotorController.java",
      },
    ],
  },
  {
    id: "choreolib-2026-url-serves-2027-alpha",
    date: "2026-12-14",
    status: "corrected",
    summary:
      "The Choreo vs PathPlanner guide gave a current season ChoreoLib URL that now installs a 2027 alpha build",
    affects: [
      {
        title: "Choreo vs PathPlanner: Planning FRC Autonomous Trajectories",
        path: "/blog/frc-choreo-vs-pathplanner",
      },
    ],
    raised:
      "The guide called https://choreo.autos/lib/ChoreoLib2026.json the vendor dependency URL for the current season. The 2026 season is over, and since Choreo's September 2026 Systemcore transitional release that file installs ChoreoLib 2027.0.0-alpha-3, which is built for WPILib 2027 alpha 7, not WPILib 2026.",
    outcome:
      "The guide now says to install ChoreoLib 2026.0.3 from the WPILib Dependency Manager in VS Code for 2026 code, and gives Choreo's ChoreoLib2027Alpha.json URL for 2027 Systemcore code, noting it's still an alpha as of December 2026.",
    quote:
      "For WPILib 2026 code, install ChoreoLib 2026.0.3 from the WPILib Dependency Manager in VS Code",
    sources: [
      {
        title:
          "Choreo on GitHub: Systemcore transitional release (pull request #1514)",
        url: "https://github.com/SleipnirGroup/Choreo/pull/1514",
      },
      {
        title: "Choreo: ChoreoLib getting started",
        url: "https://choreo.autos/choreolib/getting-started/",
      },
      {
        title: "WPILib on GitHub: vendor JSON repository, 2026 libraries",
        url: "https://github.com/wpilibsuite/vendor-json-repo/tree/main/2026",
      },
      {
        title: "WPILib: 3rd Party Libraries",
        url:
          "https://docs.wpilib.org/en/stable/docs/software/vscode-overview/3rd-party-libraries.html",
      },
    ],
  },
  {
    id: "programming-tools-shuffleboard-removed-2027",
    date: "2026-12-14",
    status: "corrected",
    summary:
      "The programming department's tools list showed Shuffleboard with no sign that WPILib 2027 removes it",
    affects: [
      {
        title: "Programming, Controls & Sensors",
        path: "/guides/programming-software",
      },
    ],
    raised:
      "The tools list named Shuffleboard twice, as a dashboard next to Elastic, Glass and AdvantageScope and as a telemetry and tuning tool. WPILib's New for 2027 page says Shuffleboard has been removed for 2027, and 2027 robots run WPILib 2027 on Systemcore.",
    outcome:
      "The dashboard entry now lists Elastic, Glass and AdvantageScope first and says Shuffleboard is only for 2026 code because WPILib 2027 removes it. The telemetry and tuning entry now notes that WPILib 2027 drops Shuffleboard.",
    quote: "plus Shuffleboard for 2026 code (WPILib 2027 removes it)",
    sources: [
      {
        title: "WPILib: New for 2027",
        url:
          "https://docs.wpilib.org/en/2027/docs/yearly-overview/yearly-changelog.html",
      },
    ],
  },
  {
    id: "drive-team-tools-shuffleboard-removed-2027",
    date: "2026-12-14",
    status: "corrected",
    summary:
      "The drive team's tools list showed Shuffleboard with no sign that WPILib 2027 removes it",
    affects: [
      {
        title: "Drive Team",
        path: "/guides/drive-team",
      },
    ],
    raised:
      "The tools list said WPILib comes with VS Code, Shuffleboard and the Elastic and AdvantageScope dashboards. WPILib's New for 2027 page says Shuffleboard has been removed for 2027, so a drive team planning a 2027 Systemcore robot's dashboard around it would find it missing. The programming page had already been fixed, so the two pages disagreed.",
    outcome:
      "The entry now lists VS Code and the Elastic and AdvantageScope dashboards, and says Shuffleboard is only for 2026 code because WPILib 2027 removes it, matching the programming page.",
    quote:
      "WPILib (VS Code, Elastic/AdvantageScope dashboards), plus Shuffleboard for 2026 code (WPILib 2027 removes it)",
    sources: [
      {
        title: "WPILib: New for 2027",
        url:
          "https://docs.wpilib.org/en/2027/docs/yearly-overview/yearly-changelog.html",
      },
    ],
  },
  {
    id: "offseason-bunnybots-dec-12-passed",
    date: "2026-12-14",
    status: "corrected",
    summary:
      "The offseason events guide still described a December 12, 2026 Bunnybots event as upcoming",
    affects: [
      {
        title: "FRC Offseason Events Fall 2026: The Full Calendar",
        path: "/blog/frc-offseason-events",
      },
    ],
    raised:
      "The FAQ said a Bunnybots event in Maryland \"has been set for December 12, 2026\", which read as an event still to come after that date had passed.",
    outcome:
      "The FAQ now says the event was scheduled for December 12, 2026 and that the date has passed.",
    quote:
      "a Bunnybots event in Maryland was scheduled for December 12, 2026, and that date has now passed",
  },
  {
    id: "a301-pricing-still-finalizing-ftc-legacy",
    date: "2026-12-14",
    status: "corrected",
    summary:
      "The BIOCORE guide still promised A301 pricing during the 2026 offseason and applied an FTC legacy promise to FRC",
    affects: [
      {
        title: "FRC 2027 BIOCORE: Everything We Know Before Kickoff",
        path: "/blog/frc-2027-biocore",
      },
    ],
    raised:
      "The A301 paragraph said pricing would be shared during the 2026 offseason, which reads as an unkept promise now that the offseason is nearly over, and it said legacy motors remain legal in legacy configurations through at least the 2030-31 season. FIRST's September 23, 2026 pricing post said A301 pricing and availability were still being finalized, and the 2030-31 promise in FIRST's A301 announcement is about FTC's legacy and hybrid control system configurations.",
    outcome:
      "The paragraph now says FIRST planned to share pricing during the 2026 offseason but its September 23, 2026 post said pricing was still being finalized, that the A301 is available and legal for FRC use from 2027 rather than required, and that the 2030-31 promise covers FTC. The update log has a December 14 entry.",
    quote:
      "FIRST's promise to allow legacy configurations until at least the 2030-31 season is about FTC.",
    sources: [
      {
        title: "FIRST blog: Introducing the FIRST A301",
        url:
          "https://www.firstinspires.org/community-blog/introducing-the-first-a301",
      },
      {
        title: "FIRST blog: 2026 Systemcore pricing and availability",
        url:
          "https://www.firstinspires.org/community-blog/2026-systemcore-pricing-and-availability",
      },
    ],
  },
  {
    id: "pneumatics-troubleshooting-koff-compressor-can-id",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The pneumatics troubleshooting quiz keyed a wrong answer about kOff, and the lesson misdescribed the Compressor class and CAN ID 0",
    affects: [
      {
        title: "Pneumatics Won't Fire: A Full Diagnostic Tree",
        path:
          "/guides/mechanical-build/common-mistakes-troubleshooting/pneumatics-troubleshooting",
      },
    ],
    raised:
      "The quiz asked what happens at the cylinder when a double solenoid is set to kOff, and its key said both ports de-energize, so the cylinder is uncommanded and can drift. With both coils off, a double solenoid valve stays in its last position and keeps its last air state, as the site's pneumatics programming lesson says, so a reader who knew that was marked wrong. This lesson never covers kOff at all. Its Section 2 also said constructing a Compressor doesn't by itself start closed-loop control, and a takeaway told readers to enable the compressor by constructing a Compressor or calling enableDigital(), but WPILib's Compressor constructor turns on digital closed-loop control itself. Section 1 quoted a guide saying the PDP and PCM should always be CAN ID 0. That's the ID WPILib assumes when your code doesn't pass one, but the Solenoid, DoubleSolenoid, Compressor and PowerDistribution classes also have constructors that take an ID.",
    outcome:
      "Question 3 now asks what the lesson calls the #1 reason a fully wired legacy CTRE PCM never shows up for robot code, and keys a CAN ID other than 0, the ID the FRC libraries assume. Section 2 says constructing a Compressor turns on digital closed-loop control by itself, so you don't need enableDigital() for the default mode, and the takeaway says closed-loop control runs by default. Section 1 says to keep the PDP and PCM at CAN ID 0 because that's the ID the FRC libraries assume unless your code passes a different one to the constructor.",
    quote: "also turns on digital closed-loop control by itself",
    sources: [
      {
        title: "WPILib: Compressor.java (v2026.2.1)",
        url:
          "https://raw.githubusercontent.com/wpilibsuite/allwpilib/v2026.2.1/wpilibj/src/main/java/edu/wpi/first/wpilibj/Compressor.java",
      },
      {
        title: "WPILib: Generating and Storing Pressure",
        url:
          "https://docs.wpilib.org/en/stable/docs/software/hardware-apis/pneumatics/pressure.html",
      },
      {
        title: "WPILib: Pneumatics APIs",
        url:
          "https://docs.wpilib.org/en/stable/docs/software/hardware-apis/pneumatics/index.html",
      },
      {
        title: "WPILib: Power Distribution Module",
        url:
          "https://docs.wpilib.org/en/stable/docs/software/can-devices/power-distribution-module.html",
      },
    ],
  },
  {
    id: "alliance-selection-declining-is-final",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Alliance selection pages said a team that declines an invitation can still end up on another alliance",
    affects: [
      {
        title: "Alliance Selection at the Event",
        path:
          "/guides/scouting-strategy/strategy-picklists-and-match-play/alliance-selection-at-event",
      },
      {
        title: "Mastering the Reverse-Snake Alliance Selection",
        path:
          "/guides/drive-team/advanced-strategy-case-studies/alliance-selection-mechanics",
      },
      {
        title: "Alliances, Rankings, and Playoffs",
        path:
          "/guides/getting-started/the-season-and-the-game/alliances-rankings-and-playoffs",
      },
    ],
    raised:
      "The alliance selection quiz asked what happens to a team that declines a captain's invitation and keyed \"That same alliance cannot re-invite it, but it stays otherwise eligible\". The reverse-snake lesson also said a borderline captain could decline and hold out hoping a stronger alliance picks it. Rule T606 in the 2026 Game Manual says no captain may invite a team that has declined, and declining teams can't be backup teams either, so a reader who followed the at-event lesson was marked wrong. Separately, a takeaway in the alliances lesson said every alliance ends with \"three teams plus a backup\", while the lesson says each alliance is only eligible for a fourth, backup team.",
    outcome:
      "The quiz now keys \"No alliance may invite it again, and it can't be a backup team either\", and the explanation notes that a declining captain keeps its own captain spot. The reverse-snake lesson and its takeaway say an invited captain either accepts and joins the stronger alliance or declines and stays captain of its own, and that declining is final. The alliances takeaway says each alliance ends with three teams plus eligibility for a backup.",
    quote:
      "Declining is final: under 2026's T606, a team that declines can't be invited by any other alliance",
    sources: [
      {
        title:
          "FIRST: 2026 FRC Game Manual (REBUILT, PDF), section 10.6.1 and rule T606",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "season-timeline-pit-hours-2026",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The season timeline quiz keyed the old pit-hours rule as current, and two lessons misread the 2026 event rules",
    affects: [
      {
        title: "The Season Timeline at a Glance",
        path:
          "/guides/business-operations/project-management-build-season/season-timeline",
      },
      {
        title: "Business at Competition: Scouting, Strategy, and Logistics",
        path:
          "/guides/business-operations/sustainability-documentation-business-plan/business-at-competition",
      },
    ],
    raised:
      "The season timeline quiz asked when a team may work on its robot at an event \"under the current rules\" and keyed \"Robot work is limited to posted pit hours, except software and battery\". That was 2025's R304, which the lesson says FIRST removed starting with the 2026 season, and a takeaway still gave the old rule as current. The lesson's own text went too far the other way: it said teams could keep working on the robot at the venue outside pit hours, but the 2026 manual bars teams from their pit outside pit hours. The business at competition lesson said teams generally can't bring in outside work or parts after load-in, which overstated a rule that lists items that can still come in.",
    outcome:
      "The question now asks what changed for 2026 and keys \"FIRST removed the rule limiting robot work to pit hours\". Both lessons now say what the 2026 manual requires: teams can't be in their pit outside pit hours (E501), and robot items have to be loaded in by the end of the last Load-In period, with listed exceptions like raw stock, COTS parts with minor modifications and 3D printed parts (E401). The season timeline lesson adds that loaded-in items stay until Load-Out, and its takeaway says E401 still limits when robot items can enter or leave the venue.",
    quote: "teams can't be in their pit outside pit hours (E501)",
    sources: [
      {
        title: "FIRST: 2025 season event rule updates for 2026",
        url:
          "https://www.firstinspires.org/community-blog/2025-season-event-rule-updates-for-2026",
      },
      {
        title:
          "FIRST: 2026 FRC Game Manual (REBUILT, PDF), rules E401 and E501",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
      {
        title: "FIRST: 2025 FRC Game Manual, Section 8 (old R304, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2025/Manual/Sections/2025GameManual-08ROBOTConstruction.pdf",
      },
    ],
  },
  {
    id: "reefscape-barge-rp-14-points",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "A scouting quiz and two scouting lessons gave REEFSCAPE's Barge RP threshold as 16 points, which was only the Championship value",
    affects: [
      {
        title: "Project 4: Build an EPA-Component Robot Ranking Sheet",
        path:
          "/guides/scouting-strategy/worked-examples-and-mini-projects/project-4-epa-component-ranking-sheet",
      },
      {
        title: "Predictive Match Modeling and Win Probability",
        path:
          "/guides/scouting-strategy/advanced-techniques-and-case-studies/predictive-match-modeling-and-win-probability",
      },
      {
        title: "Designing Custom Game-Specific Metrics",
        path:
          "/guides/scouting-strategy/advanced-techniques-and-case-studies/designing-custom-game-specific-metrics",
      },
    ],
    raised:
      "Project 4's quiz asked what it takes to clear the REEFSCAPE Barge RP and keyed \"The Barge RP needs 16 barge points, so two deep climbs worth 12 points each clear the bonus\". The lesson says 14 barge points at regular-season events and 16 only at the FIRST Championship, and no option offered 14, so a reader who followed the lesson had no right answer to pick. The predictive match modeling and custom metrics lessons also said the Barge RP took 16 barge points, and a takeaway called it \"REEFSCAPE's 16-point Barge RP\". Regular events and District Championships used 14. The 2025 FIRST Championship raised it to 16.",
    outcome:
      "The quiz question now asks about regular-season events and keys \"The Barge RP needs 14 barge points, so one deep climb plus one park is enough to clear it\". Both lessons give 14 barge points as the threshold and note that the 2025 Championship raised it to 16, and the takeaway no longer gives a number.",
    quote: "threshold of 14 barge points (16 at the 2025 FIRST Championship)",
    sources: [
      {
        title: "FIRST: 2025 REEFSCAPE Cheat Sheet (PDF)",
        url:
          "https://www.firstinspires.org/hubfs/web/volunteer/frc/2025-reefscape-cheat-sheet.pdf",
      },
      {
        title:
          "FIRST: REEFSCAPE Team Update 18 (District Championship RP thresholds, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2025/Manual/TeamUpdates/TeamUpdate18.pdf",
      },
      {
        title:
          "FIRST: REEFSCAPE Team Update 21 (FIRST Championship RP thresholds, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2025/Manual/TeamUpdates/TeamUpdate21.pdf",
      },
    ],
  },
  {
    id: "quiz-second-correct-options-dec-9",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Thirteen quiz questions had a second option that was also right, so a correct answer could be marked wrong",
    affects: [
      {
        title: "Project 5: A One-Button Autonomous Routine",
        path:
          "/guides/getting-started/worked-examples-mini-projects/one-button-autonomous",
      },
      {
        title: "Shafts, Bearings, and Bushings",
        path:
          "/guides/mechanical-build/power-transmission/shafts-bearings-bushings",
      },
      {
        title: "Mini-Project 2: A Single-Stage NEO/Kraken Gearbox",
        path:
          "/guides/cad-design/worked-examples-mini-projects/single-stage-gearbox",
      },
      {
        title: "Manufacturability Mistakes That Become Scrap",
        path:
          "/guides/cad-design/common-mistakes-troubleshooting/manufacturability-mistakes",
      },
      {
        title: "Case Study: FRC 6328's Modular Gusset-and-Tube Methodology",
        path:
          "/guides/cad-design/advanced-techniques-case-studies/case-study-6328-modular",
      },
      {
        title: "Control Loop Tuning Problems",
        path:
          "/guides/programming-software/common-mistakes-troubleshooting/control-loop-tuning-problems",
      },
      {
        title: "Scaling Impact: From Local Outreach to Systemic Advocacy",
        path:
          "/guides/business-operations/advanced-techniques-case-studies/scaling-impact-systemic-advocacy",
      },
      {
        title: "Social Media Strategy",
        path: "/guides/media-outreach/digital-presence/social-media-strategy",
      },
      {
        title: "The Documentation Form and Proving Your Claims",
        path:
          "/guides/impact-award/building-the-written-submission/documentation-form",
      },
      {
        title: "Choosing the Right Metrics",
        path:
          "/guides/scouting-strategy/scouting-fundamentals/choosing-the-right-metrics",
      },
      {
        title: "Mapping Controllers to Robot Actions",
        path:
          "/guides/drive-team/driver-station-and-controls/mapping-controllers-to-robot-actions",
      },
      {
        title: "Building Pick Lists That Survive Reality",
        path:
          "/guides/drive-team/advanced-strategy-case-studies/building-pick-lists",
      },
      {
        title: "Event and Pit Safety Rules",
        path: "/guides/safety/events-and-program/event-and-pit-rules",
      },
    ],
    raised:
      "A December 9 check of every quiz found questions where an option marked wrong was also true by the lesson's own words. They were: an auto command that can run forever and block the rest (the one-button autonomous project); a load far above what FRC reaches, in a question that also asked why R8 bearings rarely fail from load; a 3.6 in gear center distance labeled with the right method, adding both pitch radii; bracket holes at twice the tube's 0.5 in pitch, which still land on the grid; two options in the modular gusset-and-tube case study that both described a mass budget kept in Onshape; adding feedforward for a steady offset, which the tuning lesson reaches for before the keyed kI; lobbying for STEM funding, which the outreach lesson puts on its top rung; tailoring posts to each platform, which the lesson describes; judges never looking at the Documentation Form, which can happen to teams that aren't shortlisted; a cycle definition that copied the key's; a hold-to-run button, which the controls lesson recommends for transient actions; a fragile, high-ceiling robot costing you the whole series, which the lesson warns about; and the 10-minute safety glasses exception ending after ten minutes.",
    outcome:
      "Each extra right answer was replaced with an option the lesson clearly rules out, or the question was narrowed so only one option fits. The keyed answers didn't change, except in the control loop tuning lesson, whose question now asks what a steady offset on the measured-vs-setpoint plot usually means and keys missing kG or feedforward. Two more questions like these, both about social media Reach, are in the entry on Reach.",
    quote: "Missing kG or feedforward in the mechanism's model",
  },
  {
    id: "drive-team-shared-student-pool",
    date: "2026-12-09",
    status: "corrected",
    summary: "Four drive team lessons miscounted who can be on the drive team",
    affects: [
      {
        title: "The Human Player",
        path:
          "/guides/drive-team/the-drive-team-and-its-roles/the-human-player",
      },
      {
        title: "What the Drive Team Is (and the Rules That Define It)",
        path:
          "/guides/drive-team/the-drive-team-and-its-roles/what-the-drive-team-is",
      },
      {
        title: "Pre-Match Strategy and the Drive Team",
        path:
          "/guides/scouting-strategy/strategy-picklists-and-match-play/pre-match-strategy-drive-team",
      },
      {
        title: "The Drive Coach and the Technician",
        path:
          "/guides/drive-team/the-drive-team-and-its-roles/the-drive-coach-and-technician",
      },
    ],
    raised:
      "The 2026 Game Manual gives each team up to 3 students, shared between the driver and human player roles, plus a drive coach and a technician, and no more than one drive team member may be a non-student. The human player lesson's quiz keyed \"Up to three, all of them students\" for how many human players a team may field, and its takeaway said up to 3 student human players may be on a drive team. The drive team lesson's takeaway said up to 3 drivers and up to 3 human players are allowed, and the pre-match strategy takeaway allowed two drivers plus one or more human players, which could add up to more than three. The drive team lesson and the drive coach lesson's takeaway also called the coach the only role that may be a non-student, though Table 6-1 opens the technician role to any team member too.",
    outcome:
      "The human player, drive team and pre-match strategy takeaways now describe one pool of up to 3 students for drivers and human players. The human player question was rewritten to ask how the manual limits those roles and keys \"Up to 3 students total, shared between both roles\". The drive team lesson says the coach, like the technician, is open to any team member, so either can take the one non-student slot, and the coach takeaway says the same.",
    quote: "Up to 3 students total, shared between both roles",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF), Table 6-1",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "build-season-not-six-weeks",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Quizzes, lessons and blog posts on 21 pages still called FRC build season a fixed six weeks",
    affects: [
      {
        title: "What Makes the FIRST Robotics Competition Unique",
        path:
          "/guides/getting-started/what-first-and-frc-are/what-makes-frc-unique",
      },
      {
        title: "Project Management and Working in Teams",
        path:
          "/guides/business-operations/prerequisites/project-management-and-working-in-teams",
      },
      {
        title: "The Annual Season: Kickoff to Championship",
        path:
          "/guides/getting-started/the-season-and-the-game/annual-season-kickoff-to-championship",
      },
      {
        title: "The Season Timeline at a Glance",
        path:
          "/guides/business-operations/project-management-build-season/season-timeline",
      },
      {
        title: "The FIRST Progression: FLL, FTC, and FRC",
        path:
          "/guides/getting-started/what-first-and-frc-are/first-progression-fll-ftc-frc",
      },
      {
        title: "Gantt Charts and Build Schedules",
        path:
          "/guides/business-operations/project-management-build-season/gantt-charts-build-schedules",
      },
      {
        title: "Budgeting 101: Income, Expenses, and Cash Flow",
        path:
          "/guides/business-operations/prerequisites/budgeting-101-income-expenses-cash-flow",
      },
      {
        title: "Recruitment and Retention",
        path:
          "/guides/business-operations/sustainability-documentation-business-plan/recruitment-and-retention",
      },
      {
        title: "FeatureScripts: Automating FRC CAD",
        path:
          "/guides/cad-design/vendor-libraries-mkcad-featurescripts/featurescripts-automating-frc-cad",
      },
      {
        title: "Building a Content Pipeline That Survives Graduation",
        path:
          "/guides/media-outreach/advanced-techniques-case-studies/sustainable-content-pipeline",
      },
      {
        title: "Foundations: Nonprofits, Budgets, and Teams",
        path: "/guides/business-operations/prerequisites",
      },
      {
        title: "Getting Started with FRC",
        path: "/guides/getting-started",
      },
      {
        title: "What Is FRC? FIRST Robotics Competition Explained",
        path: "/blog/what-is-frc",
      },
      {
        title: "Joining an FRC Team: Your First-Season Survival Guide",
        path: "/blog/joining-your-first-frc-team",
      },
      {
        title: "How to Start an FRC Team: A Complete Beginner's Guide",
        path: "/blog/how-to-start-an-frc-team",
      },
      {
        title: "FRC vs FTC vs VEX: Which Robotics Program Is Right for You?",
        path: "/blog/frc-vs-ftc-vs-vex",
      },
      {
        title: "What Happens at FRC Kickoff (and How to Prepare)",
        path: "/blog/what-happens-at-frc-kickoff",
      },
      {
        title:
          "FRC Build Season Timeline: A Week-by-Week Plan from Kickoff to Competition",
        path: "/blog/frc-build-season-timeline",
      },
      {
        title:
          "FRC Code Structure Best Practices: Command-Based Project Architecture",
        path: "/blog/frc-code-structure-best-practices",
      },
      {
        title:
          "FRC Elevator and Arm Design: Staging, Rigging, Motors, Gravity, and Safety",
        path: "/blog/frc-elevator-arm-design-guide",
      },
      {
        title: "The FRC Offseason: What Strong Teams Do Between Seasons",
        path: "/blog/frc-offseason-guide",
      },
    ],
    raised:
      "FIRST retired Stop Build Day starting with the 2020 season, so build season now runs from Kickoff to a team's first event. In 2026 that was about seven and a half weeks even for teams at Week 1 events. These pages still said teams get about six weeks to build, or leaned on a six-week build as a given. The What Makes FRC Unique quiz keyed \"Large robots over 100 pounds built in about six weeks\" as what sets FRC apart, and the project management quiz said scope creep would blow \"the tight six-week build-season deadline\". Lesson text, takeaways, summaries, a module overview and the Getting Started department page repeated the six weeks, and so did nine blog posts. The Kickoff post said build season runs seven to eight weeks or more but still headed that section \"the six weeks that follow\", and the build season timeline post opened with \"Seven weeks\" and then called them \"those six weeks\". That post also said FIRST retired Stop Build Day after the 2019-20 season, which reads as a year late: FIRST kept it for 2019 and retired it starting with the 2020 season.",
    outcome:
      "These pages now say build season runs from Kickoff to your first event, or just drop the fixed length. The What Makes FRC Unique question keys \"Robots over 100 pounds with industrial brushless motors\", and the project management quiz says scope creep would blow the build schedule before your first event. The season timeline lesson gives 2026's Kickoff and Week 1 dates as an example, the annual season lesson gives its Week 1 start, and the project management lesson still mentions the classic six-week rhythm as a habit many teams plan around. The timeline post says its plan covers the first six of those weeks and that FIRST retired Stop Build Day after the 2019 season, and the Kickoff post points to that timeline for the week-by-week plan.",
    quote:
      "teams have from January Kickoff until their first event to design and build a robot",
    sources: [
      {
        title: "FIRST blog: Stop Build Day in 2019 and 2020",
        url: "https://www.firstinspires.org/community-blog/2019-sbd-2020",
      },
      {
        title: "FIRST blog: Stop Build Day and Shipping (September 2019)",
        url:
          "https://www.firstinspires.org/community-blog/2020-rule-changes-stop-build-day",
      },
      {
        title: "FIRST blog: Welcome to REBUILT (2026 Kickoff and Week 1 dates)",
        url: "https://www.firstinspires.org/community-blog/welcome-to-rebuilt",
      },
    ],
  },
  {
    id: "impact-reach-followers-vs-single-post",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Impact Award lessons, quizzes and takeaways treated FIRST's rule for a single post as the whole definition of Reach",
    affects: [
      {
        title: "The Official Definitions: Speak the Judges' Language",
        path:
          "/guides/impact-award/understanding-the-impact-award/official-definitions",
      },
      {
        title: "Advanced Technique: Building a Quantified Impact System",
        path:
          "/guides/impact-award/advanced-techniques-and-case-studies/quantified-impact-system",
      },
      {
        title: "Measuring and Documenting Impact",
        path:
          "/guides/impact-award/building-a-program-worth-recognizing/measuring-impact",
      },
    ],
    raised:
      "FIRST's Impact Award Definitions say a team's Reach is the people who observed or interacted with it, and give 700 Instagram followers as 700 people Reached. Counting only engagement applies to a specific post: one sent to 1,000 followers with 500 who engaged has Reached 500. The quantified impact system lesson and its quiz said the Definitions count Reach as only the people who engaged, the measuring impact lesson told teams to count social engagement, not raw follower counts, as a blanket rule, and takeaways in those lessons and the official definitions lesson said the same. The official definitions lesson told teams to count engagement, not just followers, then counted 700 followers as 700 reached in the same sentence, and its quiz asked what to count for social media in general, which made \"your total follower count\" arguably right. The measuring impact quiz offered \"count everyone who engaged\" next to the keyed 500, which is the same number, and said the post was seen by 1,000 followers, while FIRST's example is a post to 1,000 followers.",
    outcome:
      "The official definitions lesson now says FIRST counts an account's followers as Reached, but a specific post's Reach counts only the people who engaged with it, and the quantified impact system and measuring impact lessons now apply the engagement rule only to a specific post. The quizzes ask about the Reach of a single post and key the people who engaged with it, the measuring impact quiz replaced the duplicate option and describes a post sent to 1,000 followers, and the takeaways match. The quantified impact system lesson's resource title now uses FIRST's own wording for Reach: people who observed or interacted.",
    quote: "FIRST counts an account's followers as Reached",
    sources: [
      {
        title: "FIRST: FIRST Impact Award Definitions (Rev. Aug. 2026, PDF)",
        url:
          "https://www.firstinspires.org/hubfs/web/program/frc/awards/fia-definitions.pdf",
      },
    ],
  },
  {
    id: "vrm-rpm-still-legal-for-om5p-china",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Two wiring lessons and a quiz said the VRM and RPM couldn't legally power any radio in 2026",
    affects: [
      {
        title: "The Radio, VRM, and Radio Power Module",
        path:
          "/guides/electrical-wiring/control-system-components/radio-vrm-rpm",
      },
      {
        title: "The Legal Wiring Rules (Game Manual)",
        path:
          "/guides/electrical-wiring/connections-rules-troubleshooting/legal-wiring-rules",
      },
    ],
    raised:
      "The radio lesson said the VRM and RPM are \"NO LONGER legal ways to power the radio\", its quiz keyed the RPM as \"now illegal\", and its takeaways and another quiz explanation said the VRM is no longer a legal radio power source. A takeaway in the legal wiring rules lesson said the same. The 2026 R616 only removed them for the VH-109: R616.B still let a VRM or RPM power OM5P radios, which were used only at events in China.",
    outcome:
      "Both lessons now say the VRM and RPM are no longer legal VH-109 power sources, and the radio lesson notes that R616 still allows them for OM5P radios at China events. The quiz answer now says the RPM is no longer legal for the VH-109.",
    quote:
      "R616 still allows them for OM5P radios, which are used only at China events",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "swerve-drivebase-layout-frame-size",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The swerve drivebase project and its quiz gave a frame size that's illegal in 2026 and mixed up frame and bumper sizes",
    affects: [
      {
        title: "Mini-Project 1: A Layout-Sketch-Driven Swerve Drivebase",
        path:
          "/guides/cad-design/worked-examples-mini-projects/swerve-drivebase-layout",
      },
    ],
    raised:
      "Step 1 said a common footprint lands near a 28 to 30 in square once tube and bumpers are added, and that a 24 in track keeps you there, and the quiz keyed \"About a 28-30 in square once the 2x1 tube frame and the bumpers are added\" for a 24 in track. A 28 to 30 in frame fit 2025's 120 in limit, but in 2026's REBUILT the ROBOT PERIMETER, which doesn't count bumpers, can't exceed 110 in (R104), so a square frame tops out at 27.5 in. If the bumpers are part of the 28 to 30 in, the frame would be narrower than the track it has to hold. The MK4i pivot sits 2.625 in inside the frame edge, so a 24 in track needs a 29.25 in frame, a 117 in perimeter. Step 3 also said to extrude the frame tubes between the corners of the track rectangle, which are the module pivots.",
    outcome:
      "The example track is now 21.75 in. Step 1 says R104 caps the ROBOT PERIMETER at 110 in in 2026, so a square frame tops out at 27.5 in, that a 21.75 in track gives a 27 in frame with MK4i modules, and that bumpers add up to 4 in per side outside that. Step 3 puts the frame's outer edges 2.625 in outside the track rectangle. The quiz question was replaced with one on why the lesson inserts Origin Cube as the first feature.",
    quote: "so a square frame tops out at 27.5 in a side",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
      {
        title: "FIRST: 2025 FRC Game Manual (REEFSCAPE, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2025/Manual/2025GameManual.pdf",
      },
      {
        title: "AndyMark: SDS MK4i layout drawing (am-4756, PDF)",
        url:
          "https://documents.andymark.com/98395bd67ab8e1796871f44e1ffed0c7e88fce99483e27b8900ad301276a8ca3/am-4756%20MK4i.pdf",
      },
      {
        title: "Swerve Drive Specialties: MK4i Swerve Module",
        url:
          "https://www.swervedrivespecialties.com/products/mk4i-swerve-module",
      },
    ],
  },
  {
    id: "perkins-v-signed-2018",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Two case study lessons and their quizzes dated the Perkins V reauthorization to 2019",
    affects: [
      {
        title: "Case Study: Hall of Fame Programs Decoded",
        path:
          "/guides/business-operations/advanced-techniques-case-studies/case-study-hall-of-fame-decoded",
      },
      {
        title: "Scaling Impact: From Local Outreach to Systemic Advocacy",
        path:
          "/guides/business-operations/advanced-techniques-case-studies/scaling-impact-systemic-advocacy",
      },
    ],
    raised:
      "The scaling impact lesson's quiz keyed \"the 2019 Perkins Act reauthorization\", against the lesson's own 2018. The Hall of Fame case study lesson, its quiz and a takeaway also called it the 2019 Perkins reauthorization. Perkins V became Public Law 115-224 when it was signed on July 31, 2018.",
    outcome:
      "Both quizzes and the takeaway now say 2018. The Hall of Fame case study says the 2018 Perkins reauthorization (Perkins V) and notes that it took effect in July 2019.",
    quote:
      "the 2018 Perkins reauthorization (Perkins V, which took effect in July 2019)",
    sources: [
      {
        title: "GovInfo: Public Law 115-224 (Perkins V)",
        url: "https://www.govinfo.gov/app/details/PLAW-115publ224",
      },
      {
        title: "GovInfo: Public Law 115-224 text, Sec. 4 Effective date",
        url:
          "https://www.govinfo.gov/content/pkg/PLAW-115publ224/html/PLAW-115publ224.htm",
      },
    ],
  },
  {
    id: "battery-12-5v-swap-and-charge-not-retire",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Two battery lessons said to retire a battery reading 12.5V, and a pit checklist quiz used 12.4V",
    affects: [
      {
        title: "Mini-Project: A Battery Management & Logging System",
        path:
          "/guides/safety/safety-worked-examples-mini-projects/battery-management-logging-system",
      },
      {
        title: "Battery Handling Mistakes That Cause Injuries and Fires",
        path:
          "/guides/safety/safety-common-mistakes-troubleshooting/battery-handling-mistakes",
      },
      {
        title:
          "Field-Ready Reliability: Inspection, Spares, and the Pit Checklist",
        path:
          "/guides/mechanical-build/common-mistakes-troubleshooting/field-reliability-pit-checklist",
      },
    ],
    raised:
      "The battery management project and the battery handling lesson listed 12.5V on an idle robot as a reason to retire a battery, in their text and their takeaways. WPILib's battery page says a battery reading 12.5V on an idle robot should be swapped and charged before a match, which is about charge, not wear. The pit checklist quiz also keyed a battery charged above 12.4 V at rest, while the lesson's checklist says above 12.5 V.",
    outcome:
      "Both battery lessons and their takeaways now say a battery reading 12.5V on an idle robot gets swapped and charged, and keep retirement for internal resistance above 0.020 Ohm (plus physical damage in the logging project). The pit checklist answer and explanation now say 12.5 V.",
    quote:
      "isn't a retirement case by itself: swap it and charge it before a match",
    sources: [
      {
        title: "WPILib: Robot Battery Basics",
        url:
          "https://docs.wpilib.org/en/stable/docs/hardware/hardware-basics/robot-battery.html",
      },
    ],
  },
  {
    id: "pdh-temperature-power-energy-pdp-only",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Two quizzes and a takeaway said the REV PDH reports temperature, power or energy",
    affects: [
      {
        title: "Power Distribution: PDH vs PDP",
        path:
          "/guides/electrical-wiring/control-system-components/power-distribution-pdh-vs-pdp",
      },
      {
        title: "Mini-Project 3: A Live Power-Monitoring Dashboard",
        path:
          "/guides/electrical-wiring/worked-examples-mini-projects/power-monitoring-dashboard",
      },
    ],
    raised:
      "The PDH vs PDP quiz keyed \"Bus voltage, current, temperature\" as what both devices report, its takeaway said the PowerDistribution class reports power and energy without naming a device, and the power dashboard project's quiz said the class reads temperature from a PDP or PDH. WPILib's PowerDistribution documentation says getTemperature(), getTotalPower() and getTotalEnergy() aren't supported on the REV PDH and return 0, and the dashboard project's own code comments say the same.",
    outcome:
      "The quiz now keys \"Bus voltage and per-channel current\", and both explanations say temperature, power and energy come only from the CTRE PDP. The takeaway says power and energy come from the PDP only.",
    quote: "Bus voltage and per-channel current",
    sources: [
      {
        title: "WPILib: PowerDistribution (Java API docs)",
        url:
          "https://github.wpilib.org/allwpilib/docs/release/java/edu/wpi/first/wpilibj/PowerDistribution.html",
      },
    ],
  },
  {
    id: "removed-and-renamed-apis-quizzes",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Quizzes and takeaways gave the wrong status or year for WPILib's Button class and REVLib's setReference(), plus a wrong feedforward value and motor default",
    affects: [
      {
        title: "REVLib: SPARK MAX / SPARK Flex with NEO and NEO Vortex",
        path: "/guides/programming-software/motors-and-control/revlib-spark",
      },
      {
        title: "Reading Joysticks and Binding Triggers",
        path:
          "/guides/programming-software/robot-program-and-command-based/joysticks-and-triggers",
      },
      {
        title: "Mini-Project: A Velocity-Controlled Shooter on REVLib",
        path:
          "/guides/programming-software/worked-examples-mini-projects/mini-project-rev-shooter",
      },
      {
        title: "Project 1: Make a NEO Spin with REV Hardware Client 2",
        path:
          "/guides/getting-started/worked-examples-mini-projects/make-a-neo-spin",
      },
    ],
    raised:
      "The REVLib quiz keyed getClosedLoopController().setReference() even though the lesson says REVLib 2026 deprecates it in favor of the identical setSetpoint(). The joysticks quiz said the Button class and whenPressed/whenHeld \"are deprecated\", but WPILib removed them in 2024. The REV shooter project's takeaway said to use setSetpoint() \"In REVLib 2025\", when it's the 2026 method, and another takeaway put velocityFF at about 1/Kv, roughly 12 times the lesson's 1/free-speed-RPM value. A wrong option in the NEO spin project also called a brushed profile the SPARK MAX default, but REV lists brushless as the default motor type.",
    outcome:
      "The REVLib quiz keys setSetpoint() and says it replaced the deprecated setReference() in REVLib 2026. The joysticks explanation now says those APIs were removed in WPILib 2024. The shooter takeaways say REVLib 2026 and ~1/free-speed RPM, and the NEO option just describes a brushed profile with no encoder.",
    quote: "were removed in WPILib 2024",
    sources: [
      {
        title: "WPILib: New for 2024 (yearly changelog)",
        url:
          "https://docs.wpilib.org/en/2024/docs/yearly-overview/yearly-changelog.html",
      },
      {
        title: "REV: SPARK MAX Configuration Parameters",
        url: "https://docs.revrobotics.com/brushless/spark-max/parameters",
      },
    ],
  },
  {
    id: "industrial-safety-award-2022-impact-award-name",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "A safety quiz gave the wrong year for the Industrial Safety Award's retirement, and a strategy quiz used the Chairman's Award name",
    affects: [
      {
        title: "What a Culture of Safety Means in FIRST",
        path: "/guides/safety/culture-and-roles/culture-of-safety",
      },
      {
        title: "In-Match Strategy and Communication",
        path:
          "/guides/scouting-strategy/strategy-picklists-and-match-play/in-match-communication",
      },
    ],
    raised:
      "The culture of safety quiz keyed, and its takeaway said, that the Industrial Safety Award was retired in 2021, while the lesson says it was retired starting with the 2022 season, after an August 2021 announcement. A wrong option in the in-match communication quiz also named the Chairman's Award, which FIRST has called the FIRST Impact Award since 2023.",
    outcome:
      "The safety quiz and takeaway now say the award was retired starting with the 2022 season, and the communication option names the FIRST Impact Award.",
    quote: "retired starting with the 2022 season",
  },
  {
    id: "what-an-frc-team-is-quiz-rewrite",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The What an FRC Team Actually Is quiz tested facts the lesson doesn't teach, including a six-week build",
    affects: [
      {
        title: "What an FRC Team Actually Is",
        path:
          "/guides/business-operations/team-structure-and-leadership/what-an-frc-team-is",
      },
    ],
    raised:
      "The quiz asked who founded FIRST, what defines the build season and whether team numbers are permanent. The lesson covers none of those, and the build season question keyed \"A roughly six-week design and build period\", a framing that's been out of date since FIRST retired Stop Build Day for the 2020 season.",
    outcome:
      "All three questions now come from the lesson: a team is a small organization that happens to build a robot each year, deliberate structure keeps knowledge and roles alive when seniors graduate, and the only roles FIRST requires are the two adult Lead Coaches.",
    quote: "A small organization that happens to build a robot each year",
  },
  {
    id: "programming-quiz-explanations-vs-lessons",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Four programming and driver station quiz questions explained things wrongly or against their own lessons",
    affects: [
      {
        title: "Project 2: Deploy a Real Arcade-Drive Program",
        path:
          "/guides/getting-started/worked-examples-mini-projects/deploy-arcade-drive",
      },
      {
        title: "Trajectories with PathPlanner and Choreo",
        path:
          "/guides/programming-software/autonomous-trajectories-simulation/trajectories-pathplanner-choreo",
      },
      {
        title: "A Systematic Debugging Workflow for FRC",
        path:
          "/guides/programming-software/common-mistakes-troubleshooting/systematic-debugging-workflow",
      },
      {
        title: "Connecting to the Field and FMS",
        path:
          "/guides/drive-team/driver-station-and-controls/connecting-to-the-field-and-fms",
      },
    ],
    raised:
      "The arcade drive project's keyed answer said to call arcadeDrive \"every loop, roughly every 100 ms\", which reads as a 100 ms loop. TimedRobot loops every 20 ms by default, and 100 ms is the Motor Safety timeout. The trajectories explanation said PathPlanner paths often need trial-and-error tuning, while the lesson says modern PathPlanner paths largely just work. The debugging quiz called reproducing the failure the recommended first step, though the lesson's triage starts with reading the Driver Station. The field connection quiz said a red Robot indicator points to the controller or its code, but the lesson says it means the controller isn't answering pings.",
    outcome:
      "The arcade drive answer now says to call arcadeDrive every loop so it's fed before the 100 ms timeout. The other three now match their lessons: Choreo solves for the fastest physically possible path while PathPlanner paths are shaped by hand, you reproduce the failure before you believe any fix, and a red Robot light with a green radio means the controller isn't answering pings. The keyed options stayed the same, apart from rewording the arcade drive one.",
    quote:
      "Calling it every loop, so it is fed before the 100 ms safety timeout",
    sources: [
      {
        title:
          "WPILib: Using the WPILib Classes to Drive your Robot (Motor Safety)",
        url:
          "https://docs.wpilib.org/en/stable/docs/software/hardware-apis/motors/wpi-drive-classes.html",
      },
    ],
  },
  {
    id: "coordinate-system-odometry-origin-corner",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The field coordinate lesson and a takeaway put WPILib's field origin at the wrong corner of the blue alliance wall",
    affects: [
      {
        title: "The Field Coordinate System and Odometry",
        path:
          "/guides/programming-software/gyros-imus-orientation/coordinate-system-odometry",
      },
    ],
    raised:
      "The lesson said the origin is the bottom-left corner as you stand at the blue alliance wall looking downfield, and its first takeaway called it \"the blue-alliance bottom-left corner\", next to \"+Y is left\". With +X pointing downfield and +Y pointing to the blue drivers' left, the origin has to sit on their right. That's where the lesson's own quiz puts it, and WPILib's AprilTagFieldLayout documentation places it at the bottom-right corner of the blue alliance wall.",
    outcome:
      "The lesson now puts the origin at the right-hand corner of the blue alliance wall as you stand behind it looking downfield, and the takeaway says the right corner of the blue alliance wall as blue drivers face the field, with the same axis directions.",
    quote:
      "right-hand corner of the blue alliance wall as you stand behind it looking downfield",
    sources: [
      {
        title: "WPILib: AprilTagFieldLayout (Java API docs)",
        url:
          "https://github.wpilib.org/allwpilib/docs/release/java/edu/wpi/first/apriltag/AprilTagFieldLayout.html",
      },
      {
        title: "WPILib: Coordinate System",
        url:
          "https://docs.wpilib.org/en/stable/docs/software/basic-programming/coordinate-system.html",
      },
    ],
  },
  {
    id: "r604-limits-charge-current-not-charger-rating",
    date: "2026-12-09",
    status: "corrected",
    summary: "Two lessons said battery chargers rated over 6A are banned",
    affects: [
      {
        title: "The 12V SLA Battery and Anderson Connectors",
        path:
          "/guides/electrical-wiring/power-battery-breakers/battery-and-anderson-connectors",
      },
      {
        title: "The Legal Wiring Rules (Game Manual)",
        path:
          "/guides/electrical-wiring/connections-rules-troubleshooting/legal-wiring-rules",
      },
    ],
    raised:
      "The 12V SLA Battery lesson said \"chargers rated over 6A are banned from FRC pits,\" and the Legal Wiring Rules lesson said \"chargers over 6A are banned in pits.\" The 2026 rule R604 says a charger may not be used such that it exceeds a 6A average charge current, so it limits how a charger is used, not what it's rated for.",
    outcome:
      "Both lessons now say R604 caps the average charge current at 6A, and that a charger rated higher is fine if it's set to stay within that.",
    quote:
      "It limits how a charger is used, not its rating, so a bigger charger set to 6A or less is fine",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "r626-18-awg-only-with-poe-passthrough",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Three wiring lessons said R626 always requires 18 AWG on the VH-109 radio's 12V input",
    affects: [
      {
        title: "Wire Gauge Selection by Current (AWG)",
        path:
          "/guides/electrical-wiring/power-battery-breakers/wire-gauge-selection",
      },
      {
        title: "The Radio, VRM, and Radio Power Module",
        path:
          "/guides/electrical-wiring/control-system-components/radio-vrm-rpm",
      },
      {
        title: "The Legal Wiring Rules (Game Manual)",
        path:
          "/guides/electrical-wiring/connections-rules-troubleshooting/legal-wiring-rules",
      },
    ],
    raised:
      "The Wire Gauge Selection, Radio and VRM, and Legal Wiring Rules lessons said 2026 rule R626 requires 18 AWG or larger on the VH-109's 12V input. R626 lists the conditions for using the radio's PoE passthrough output, and the 18 AWG wire is one of them, so it only applies when a team uses passthrough.",
    outcome:
      "All three lessons now say R626 requires 18 AWG or larger on the 12V input if you use the radio's PoE passthrough output.",
    quote: "R626 requires that if you use the radio's PoE passthrough output",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "legal-wiring-r621-relay-limits",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The legal wiring rules lesson said every relay could go on a breaker up to 20A",
    affects: [
      {
        title: "The Legal Wiring Rules (Game Manual)",
        path:
          "/guides/electrical-wiring/connections-rules-troubleshooting/legal-wiring-rules",
      },
    ],
    raised:
      "The Legal Wiring Rules lesson summed up R621 as relays, PCM/PH and servo modules all going up to 20A. The 2026 Table 8-3 gives each relay its own limit: up to 40A for the Automation Direct 40A relay, 20A for the Spike and the Automation Direct 25A relay, and only 10A for the Automation Direct 12A relay. So a 20A breaker on that 12A relay wasn't legal.",
    outcome:
      "The R621 line now says PCM/PH and servo modules go up to 20A, and relays up to 10A, 20A or 40A depending on the model.",
    quote: "relays up to 10A, 20A or 40A depending on the model",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "pdh-switchable-channel-fuse-and-negative",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The switchable channel project said the PDH's switched channel could take an ATC/ATO fuse and its negative could go to any PD terminal",
    affects: [
      {
        title: "Mini-Project 4: A Switchable Channel for Lights and Vision",
        path:
          "/guides/electrical-wiring/worked-examples-mini-projects/switchable-channel-project",
      },
    ],
    raised:
      "Mini-Project 4 said PDH channels can use an ATC/ATO fuse rated 10A or lower instead of an ATM/APM mini fuse. R620 does allow that fuse in any PD, but REV's PDH specs list ATM/APM as the size for the switched and low-current channels, so an ATC/ATO fuse only fits the high-current channels. The project also said to run the load's negative to any PD negative WAGO, but 2026 R610 requires each circuit to use a single protected connector pair on the PD.",
    outcome:
      "The project now says ATC/ATO fuses only fit the PDH's high-current channels, not the switchable one, and that the load's negative goes to that same channel's negative terminal.",
    quote: "on the PDH those only fit the high-current channels, not this one",
    sources: [
      {
        title: "REV: Power Distribution Hub Specifications",
        url: "https://docs.revrobotics.com/ion-control/pdh/specs",
      },
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
      {
        title: "WPILib: Introduction to FRC Robot Wiring",
        url:
          "https://docs.wpilib.org/en/stable/docs/zero-to-robot/step-1/intro-to-frc-robot-wiring.html",
      },
    ],
  },
  {
    id: "roborio-r615-2026-wording-and-18-awg-source",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The roboRIO lesson gave the 2025 version of R615 and credited the 18 AWG power wire to it",
    affects: [
      {
        title: "Systemcore and the roboRIO: The Robot's Brain",
        path: "/guides/electrical-wiring/control-system-components/the-roborio",
      },
    ],
    raised:
      "The roboRIO lesson said the 2026 manual's R615 allows roboRIO power only from a PDP's dedicated terminals, PDH channels 20 to 22, or a fused PDP 2.0 channel. That list was the 2025 rule. The 2026 R615 is written for any legal PD: a non-switched pair of protected terminals with a 10A fuse or breaker and nothing else on it. A quiz question and a takeaway also tied the 18 AWG wire to R615, but that size comes from WPILib's wiring guide.",
    outcome:
      "The lesson now gives the 2026 R615 wording and lists the PDP, PDH and PDP 2.0 options as common choices. The quiz and takeaway credit 18 AWG to WPILib's wiring guide and the 10A channel to R615.",
    quote:
      "requires the roboRIO power input to connect directly to a non-switched pair of protected PD output terminals with a 10A fuse or breaker",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
      {
        title:
          "FIRST: 2025 FRC Game Manual, Section 8 Robot Construction Rules (PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2025/Manual/Sections/2025GameManual-08ROBOTConstruction.pdf",
      },
      {
        title: "WPILib: Introduction to FRC Robot Wiring",
        url:
          "https://docs.wpilib.org/en/stable/docs/zero-to-robot/step-1/intro-to-frc-robot-wiring.html",
      },
    ],
  },
  {
    id: "wire-gauge-table-8-4-rows",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The wire gauge lesson's copy of Table 8-4 lost its less-than-or-equal signs and listed a roboRIO power feed the manual's table doesn't",
    affects: [
      {
        title: "Wire Gauge Selection by Current (AWG)",
        path:
          "/guides/electrical-wiring/power-battery-breakers/wire-gauge-selection",
      },
    ],
    raised:
      "The Wire Gauge Selection lesson's table showed \"=5A breaker / =10A fuse\", \"=2A fuse\" and \"=1A\" where 2026 Table 8-4 says ≤5A, ≤10A, ≤2A and ≤1A. Its 18 AWG row listed PDH-to-PCM/PH, PD-to-roboRIO and PDH-to-VRM/RPM, but the manual's row names the PDP's dedicated terminals to the VRM/RPM or PCM/PH plus the PCM/PH compressor outputs, and the table has no row for the roboRIO's power feed. The examples, a quiz explanation and a takeaway credited the roboRIO's 18 AWG to the 2026 rules, but R615 only sets the 10A channel, and Table 8-4's minimum on a 10A fuse is 22 AWG.",
    outcome:
      "The table's 18 AWG row and its less-than-or-equal signs now match Table 8-4. The roboRIO example says 18 AWG is the size WPILib's wiring guide uses, and that Table 8-4's own minimum is 18 AWG on a 10A breaker but 22 AWG on a 10A fuse. The quiz question now asks about a 6-20A breaker, and the takeaway credits the roboRIO's 18 AWG to WPILib.",
    quote:
      "Table 8-4's own minimum is 18 AWG on a 10A breaker but 22 AWG on a 10A fuse",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
      {
        title: "WPILib: Introduction to FRC Robot Wiring",
        url:
          "https://docs.wpilib.org/en/stable/docs/zero-to-robot/step-1/intro-to-frc-robot-wiring.html",
      },
    ],
  },
  {
    id: "r621-motor-power-adapter-boards",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The main breaker lesson listed two of the six motor power adapter boards R621 permits and overstated how strict the rule is",
    affects: [
      {
        title: "The Main 120A Breaker",
        path:
          "/guides/electrical-wiring/power-battery-breakers/main-120a-breaker",
      },
    ],
    raised:
      "The Main 120A Breaker lesson said that under R621 the only load that may share a branch breaker is a device downstream of \"a Kraken X60 Powerpole adapter board (WCP-1380, RF-4003).\" That was the 2025 wording. The 2026 R621 permits any of six motor power adapter boards placed between the PD and a motor controller: WCP-1380, WCP-1903, WCP-1904, RF-4003, RF-4004 and RF-4005. It also isn't the only way loads can share a breaker, because Table 8-3 sets how many of each device may share one: just one motor controller, but any number of custom circuits or fans.",
    outcome:
      "The lesson now says each branch breaker feeds only as many loads as Table 8-3 allows, like one motor controller, and names all six adapter boards as the exception.",
    quote: "WCP-1380, WCP-1903, WCP-1904, RF-4003, RF-4004, RF-4005",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
      {
        title:
          "FIRST: 2025 FRC Game Manual, Section 8 Robot Construction Rules (PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2025/Manual/Sections/2025GameManual-08ROBOTConstruction.pdf",
      },
    ],
  },
  {
    id: "r620-atc-ato-fuses-any-pd",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The branch circuit breakers lesson gave the 2025 limit on where ATC/ATO fuses can go",
    affects: [
      {
        title: "Branch Circuit Breakers and Fuses",
        path:
          "/guides/electrical-wiring/power-battery-breakers/branch-circuit-breakers",
      },
    ],
    raised:
      "The Branch Circuit Breakers and Fuses lesson said R620 allows ATC/ATO fuses of 10A or lower only for the PDP 2.0. That was the 2025 wording. The 2026 R620 allows ATC/ATO fuses of 10A or lower in all PDs. It also said the PDH's one allowed 20A fuse was for a PCM/PH compressor, while R620 allows it for powering any PCM or PH.",
    outcome:
      "The fuse paragraph now says ATC/ATO fuses of 10A or lower are allowed in any PD, and that the PDH's single 20A fuse is for powering a PCM or PH.",
    quote: "ATC/ATO fuses (10A or lower) in any PD",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
      {
        title:
          "FIRST: 2025 FRC Game Manual, Section 8 Robot Construction Rules (PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2025/Manual/Sections/2025GameManual-08ROBOTConstruction.pdf",
      },
    ],
  },
  {
    id: "swerve-case-study-mx5-breaker-kraken-stall",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The swerve power case study used MX5-A breakers, which only fit the original PDP, and a takeaway understated Kraken stall current",
    affects: [
      {
        title: "Case Study: Powering a Four-Kraken Swerve Drive",
        path:
          "/guides/electrical-wiring/advanced-techniques-case-studies/case-study-swerve-power",
      },
    ],
    raised:
      "The four-Kraken swerve case study, built on current-generation hardware, gave every Kraken \"its own 40A MX5-A breaker in the PD.\" AndyMark says its 40A MX5-style breaker isn't compatible with the AMPD, REV PDH or CTRE PDP 2.0, and CTRE's PDP guide shows the MX5 in the original PDP's 40A slots. A quiz option repeated the MX5-A name. A takeaway also said a Kraken X60 stalls at about 233A and that uncapped swerve can demand several hundred amps, while the lesson says about 366A and well over a thousand amps.",
    outcome:
      "The case study now gives each Kraken its own 40A breaker in the PD, an AT2 or ATO-style one on a PDH, PDP 2.0 or AMPD, and says the MX5-A only fits the original PDP. The quiz option now just says PD circuit breaker, and the takeaway says about 366A and well over a thousand amps.",
    quote: "the MX5-A only fits the original PDP",
    sources: [
      {
        title: "AndyMark: Snap Action Breakers",
        url: "https://andymark.com/products/snap-action-breakers",
      },
      {
        title: "CTR Electronics: PDP User's Guide (PDF)",
        url:
          "https://ctre.download/files/user-manual/PDP%20User%27s%20Guide.pdf",
      },
      {
        title: "REV: Power Distribution Hub Specifications",
        url: "https://docs.revrobotics.com/ion-control/pdh/specs",
      },
    ],
  },
  {
    id: "electrical-rule-citations-breaker-can-gauge",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Electrical and safety lessons cited wrong rule numbers, an unlisted breaker part number and a 22 AWG minimum for CAN, and limited the one-wire rule to WAGOs",
    affects: [
      {
        title: "The 12V SLA Battery and Anderson Connectors",
        path:
          "/guides/electrical-wiring/power-battery-breakers/battery-and-anderson-connectors",
      },
      {
        title:
          "Electrical Isolation and Wiring Mistakes Inspectors Fail You For",
        path:
          "/guides/safety/safety-common-mistakes-troubleshooting/electrical-isolation-wiring-mistakes",
      },
      {
        title: "Stored-Energy Surprises: Pneumatics and Springs",
        path:
          "/guides/safety/safety-common-mistakes-troubleshooting/stored-energy-surprises",
      },
      {
        title: "Wire Gauge Selection by Current (AWG)",
        path:
          "/guides/electrical-wiring/power-battery-breakers/wire-gauge-selection",
      },
    ],
    raised:
      "This follows the earlier entry that labeled the electrical lessons' rule numbers as 2026 numbering. Some of the citations were wrong outright. The battery quiz explanation and the electrical isolation lesson said R607 and R609 require 6 AWG leads, but in the 2026 Game Manual R609 sets the gauge and R607 is the insulation rule. The stored energy takeaway cited R811 for the 60 psi regulator and R203 for springs, while R811 covers the relief valve, R808 sets working pressure and R608 limits non-battery stored energy like springs. The wire gauge takeaway listed 22 AWG for signal and CAN among the minimums, though the lesson's R622 table puts signal-level circuits, CAN included, at 28 AWG and calls 22 AWG a durability choice. The electrical isolation quiz and takeaway gave the main breaker as part number 185120F, which isn't on R609's approved list and doesn't match the CB285120F the lesson names. That lesson also said only one wire is permitted per WAGO terminal, and its takeaway said \"one wire per WAGO\", while R618 covers every terminal on the PD.",
    outcome:
      "The battery explanation and the isolation lesson now cite R609 alone for the 6 AWG leads. The stored energy takeaway cites R811 for the relief valve, R808 for the regulator and R608 for springs. The gauge takeaway says at least 28 AWG for signal and CAN, the isolation quiz and takeaway just say the 120A main breaker, and the isolation lesson and its takeaway say one wire per PD terminal.",
    quote: "Only one wire is permitted per terminal on the PD, WAGO or not",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "software-gotchas-never-ending-command",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The software gotchas lesson and its quiz said a command that never ends blocks every later command on its subsystem",
    affects: [
      {
        title:
          "Software Gotchas: Inverted Drives, Scheduler Stalls, and Reading the RioLog",
        path:
          "/guides/getting-started/common-mistakes-troubleshooting/software-gotchas",
      },
    ],
    raised:
      "Gotcha 3 said a command that never finishes holds its subsystem forever and blocks every later command that requires it, and a quiz explanation repeated that. WPILib commands are interruptible by default, so scheduling another command that needs the same subsystem cancels the stuck one. Only a non-interruptible command blocks new ones.",
    outcome:
      "Gotcha 3 now says a never-ending command holds its subsystem until something interrupts it, so the next step of a sequence never starts and the default command never comes back, and that a non-interruptible one also blocks later commands that need the subsystem. The quiz explanation says the new command isn't scheduled because the running one is non-interruptible, which is what WPILib's docs describe.",
    quote: "holds its subsystem until something interrupts it",
    sources: [
      {
        title: "WPILib: The Command Scheduler",
        url:
          "https://docs.wpilib.org/en/stable/docs/software/commandbased/command-scheduler.html",
      },
      {
        title: "WPILib: Commands (getInterruptionBehavior)",
        url:
          "https://docs.wpilib.org/en/stable/docs/software/commandbased/commands.html",
      },
    ],
  },
  {
    id: "brownout-disables-outputs-not-reset",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The current sensing lesson said a brownout makes the roboRIO reset",
    affects: [
      {
        title: "Distance Sensors and Current Sensing",
        path:
          "/guides/programming-software/sensing-fundamentals/distance-and-current-sensing",
      },
    ],
    raised:
      "The Distance Sensors and Current Sensing lesson said watching current helps you stay under the limits \"that cause the roboRIO to brown out and reset.\" WPILib's brownout page says a brownout (below 6.3V, or 6.75V by default on a roboRIO 2.0) disables the controller's outputs while it keeps running. Only below about 4.5V can the controller black out and reboot.",
    outcome:
      "The line now says watching current helps you stay under the limits that make the robot controller brown out and disable its outputs. It also says robot controller instead of roboRIO, since Systemcore replaces the roboRIO for 2027.",
    quote:
      "stay under the limits that make the robot controller brown out and disable its outputs",
    sources: [
      {
        title: "WPILib: roboRIO Brownout and Understanding Current Draw",
        url:
          "https://docs.wpilib.org/en/stable/docs/software/roborio-info/roborio-brownouts.html",
      },
    ],
  },
  {
    id: "state-space-kalman-loop-order",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The state-space lesson listed the per-loop steps in a different order than its own code",
    affects: [
      {
        title: "State-Space Control and Kalman Filtering",
        path:
          "/guides/programming-software/advanced-techniques-case-studies/state-space-kalman",
      },
    ],
    raised:
      "The State-Space Control and Kalman Filtering lesson said that each loop you correct with the measurement, set the next reference, predict, then apply the computed voltage. The code right below it calls setNextR first, and WPILib's flywheel walkthrough sets the reference first, then corrects with the measured speed, predicts and applies the voltage from getU.",
    outcome:
      "The sentence now lists the steps in the same order as the code and WPILib's example.",
    quote:
      "Each loop you set the next reference, correct with the measurement, predict, then apply the computed voltage",
    sources: [
      {
        title: "WPILib: State-Space Control Walkthrough: Flywheel",
        url:
          "https://docs.wpilib.org/en/stable/docs/software/advanced-controls/state-space/state-space-flywheel-walkthrough.html",
      },
    ],
  },
  {
    id: "autonomous-period-length-2026",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The autonomous routines lesson said auto lasts about 15 seconds, but 2026's REBUILT ran a 20-second auto",
    affects: [
      {
        title: "Building Autonomous Routines",
        path:
          "/guides/programming-software/autonomous-trajectories-simulation/building-autonomous-routines",
      },
    ],
    raised:
      "This extends the earlier December 9 entry on REBUILT's numbers. The Building Autonomous Routines lesson said the first ~15 seconds of every FRC match are autonomous, as if that were fixed, but the 2026 REBUILT manual set the autonomous period at 20 seconds.",
    outcome:
      "The Building Autonomous Routines lesson now says every match opens with an autonomous period and gives 20 seconds as REBUILT's 2026 value.",
    quote:
      "Every FRC match opens with an autonomous period (20 seconds in 2026's REBUILT)",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF), section 6.4",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "regional-impact-award-remote-interview",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Two lessons misdescribed what a Regional Impact Award win got a team in 2026",
    affects: [
      {
        title: "Regional vs District: How Your Region Changes the Math",
        path:
          "/guides/business-operations/understanding-the-cost/regional-vs-district-cost",
      },
      {
        title: "Winning the FIRST Impact Award",
        path:
          "/guides/media-outreach/outreach-awards-sponsorship/winning-impact-award",
      },
    ],
    raised:
      "This extends the earlier December 9 entry on Impact Award advancement. The cost lesson said a Regional Impact Award winner that didn't otherwise qualify was offered a remote interview for an at-large Championship spot, but under section 12.2.1 of the 2026 Game Manual that interview is so the team can still win the award at Championship. The Impact Award lesson said a Regional win advances a team to compete for the award at Championship, without saying that the win no longer came with a Championship slot.",
    outcome:
      "Both now say that under 2026's rules, a Regional winner that doesn't otherwise qualify gets a remote interview to compete for the Championship Impact Award instead of a Championship slot.",
    quote:
      "offered a remote interview so it can still compete for the Championship Impact Award",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF), section 12.2.1",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
      {
        title: "FIRST: Championship Eligibility Criteria",
        url:
          "https://www.firstinspires.org/resources/library/frc/championship-eligibility",
      },
    ],
  },
  {
    id: "sponsor-example-event-fees",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Two sponsor examples priced a second event and a District Championship at $3,000",
    affects: [
      {
        title: "Corporate Outreach That Converts",
        path:
          "/guides/business-operations/winning-corporate-sponsors/corporate-outreach-that-converts",
      },
      {
        title: "Reporting Impact & Keeping Sponsors Engaged",
        path:
          "/guides/business-operations/stewardship-and-relationships/reporting-impact-and-engagement",
      },
    ],
    raised:
      "This extends the earlier entries on the $3,200 additional Regional fee. The outreach lesson's sample ask said a $3,000 sponsorship sends a team to a second event, but an additional Regional costs $3,200 for 2026-2027. The impact report lesson's sample line said $3,000 sent a team to its District Championship, which costs $4,000.",
    outcome:
      "The sample ask now says $3,200 and the sample line says $4,000, matching FIRST's cost page.",
    quote: "a $3,200 sponsorship sends us to a second event",
    sources: [
      {
        title: "FIRST: Cost & Registration",
        url: "https://www.firstinspires.org/programs/cost-and-registration",
      },
    ],
  },
  {
    id: "registration-payment-due-in-fall",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The cash-flow lesson said the base registration fee opens in the fall, when fall is when it's due",
    affects: [
      {
        title: "Budgeting & Cash-Flow Pitfalls",
        path:
          "/guides/business-operations/common-mistakes-troubleshooting-operations/budgeting-cashflow-pitfalls",
      },
    ],
    raised:
      "The Budgeting & Cash-Flow Pitfalls lesson said the $6,500 base registration opens in the fall, but fall is when that season fee is due, not when registration opens.",
    outcome:
      "The lesson now says the base registration is due in the fall, which matches FIRST's mid-November due date for the season fee.",
    quote: "the $6,500 base registration is due in the fall",
    sources: [
      {
        title: "FIRST: Cost & Registration",
        url: "https://www.firstinspires.org/programs/cost-and-registration",
      },
    ],
  },
  {
    id: "kickoff-first-or-second-saturday",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The project management lesson said Kickoff always falls on the second Saturday of January",
    affects: [
      {
        title: "Project Management and Working in Teams",
        path:
          "/guides/business-operations/prerequisites/project-management-and-working-in-teams",
      },
    ],
    raised:
      "The Project Management and Working in Teams lesson said Kickoff is the second Saturday of January. That held in 2026, but 2025's Kickoff was January 4, the first Saturday.",
    outcome:
      "The lesson now says Kickoff lands on the first or second Saturday of January and keeps 2026's January 10 date as the example.",
    quote: "the first or second Saturday of January",
    sources: [
      {
        title: "Reefscape (2025 Kickoff date), Wikipedia",
        url: "https://en.wikipedia.org/wiki/Reefscape",
      },
      {
        title: "FIRST blog: Welcome to REBUILT (2026 Kickoff and Week 1 dates)",
        url: "https://www.firstinspires.org/community-blog/welcome-to-rebuilt",
      },
    ],
  },
  {
    id: "pre-match-strategy-three-opponents",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The intro scouting lesson said your drive team plans around two opposing robots, but the other alliance always has three",
    affects: [
      {
        title: "Why Scouting Wins Matches",
        path:
          "/guides/scouting-strategy/scouting-fundamentals/why-scouting-wins-matches",
      },
    ],
    raised:
      "The Why Scouting Wins Matches lesson's pre-match strategy bullet said the drive team looks at data on \"the two opposing robots and your two partners\". Each alliance puts three robots on the field, so there are three opponents in every match.",
    outcome:
      "The bullet now says the drive team looks at data on the three opposing robots and your two partners.",
    quote: "the three opposing robots and your two partners",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF), section 10.5.2",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "scouting-miscount-example-one-game",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "A scouting tip mixed two games, pairing a 2025 REEFSCAPE example with 2026 REBUILT's fuel and Tower",
    affects: [
      {
        title: "Bad Data at the Source: Mislabeled, Missing, and Miscounted",
        path:
          "/guides/scouting-strategy/common-mistakes-and-troubleshooting/bad-data-mislabeled-missing-miscounted",
      },
    ],
    raised:
      "The miscounting section described a REEFSCAPE coral cycle, then told you to split scouts between fuel and the Tower, which come from 2026's REBUILT.",
    outcome:
      "The tip now puts one scout on coral and algae and another on the Barge endgame, so the whole example is REEFSCAPE.",
    quote: "one scout tracks coral and algae, another tracks Barge/endgame",
  },
  {
    id: "log-replay-advantagekit-template-source",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The AdvantageKit lesson called AdvantageKit's own swerve templates vendor templates",
    affects: [
      {
        title: "Log Replay Architecture with AdvantageKit",
        path:
          "/guides/programming-software/advanced-techniques-case-studies/log-replay-advantagekit",
      },
    ],
    raised:
      "The Log Replay Architecture with AdvantageKit lesson and a takeaway said vendor swerve templates already follow the IO-interface pattern. The swerve templates it means are template projects that AdvantageKit itself provides, not vendor code.",
    outcome:
      "The lesson and takeaway now say AdvantageKit ships its own swerve templates that already follow the pattern.",
    quote:
      "AdvantageKit ships its own swerve templates that already follow the pattern",
    sources: [
      {
        title: "AdvantageKit: TalonFX(S) Swerve Template",
        url:
          "https://docs.advantagekit.org/getting-started/template-projects/talonfx-swerve-template/",
      },
    ],
  },
  {
    id: "brownouts-lesson-supply-limit-and-6v-rail",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The brownouts lesson's takeaways named a stator limit as the fix and misstated the 6.8V rule",
    affects: [
      {
        title: "Brownouts: Why the Robot Goes Limp Mid-Match",
        path:
          "/guides/getting-started/common-mistakes-troubleshooting/brownouts",
      },
    ],
    raised:
      "This matches the earlier December 9 fix to the power and CAN faults lesson. The getting started brownouts lesson's first takeaway said the 6V PWM rail drops below 6.8V, but it's the battery voltage falling below 6.8V that makes the 6V rail start to sag. Its second takeaway named a TalonFX stator limit as the software fix for brownouts, while the lesson says to set a supply current limit, because supply limits cap the current drawn from the battery and stator limits cap current in the motor.",
    outcome:
      "The takeaways now say the roboRIO's 6V PWM rail sags once the battery drops below 6.8V, with the same brownout thresholds as before, and name the TalonFX supply current limit.",
    quote: "The roboRIO's 6V PWM rail sags once the battery drops below 6.8V",
    sources: [
      {
        title: "WPILib: roboRIO Brownout and Understanding Current Draw",
        url:
          "https://docs.wpilib.org/en/stable/docs/software/roborio-info/roborio-brownouts.html",
      },
    ],
  },
  {
    id: "roborio-named-as-controller-quizzes",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Quizzes, takeaways and two lesson lines named the roboRIO as the robot's controller with no date",
    affects: [
      {
        title: "AprilTag Vision: Knowing Where You Are with PhotonVision",
        path:
          "/guides/getting-started/advanced-techniques-case-studies/apriltag-vision-photonvision",
      },
      {
        title: "Wheels, Tread, and Motors",
        path: "/guides/mechanical-build/drivetrains/wheels-tread-and-motors",
      },
      {
        title: "Pneumatics Controllers: REV PH and CTRE PCM",
        path:
          "/guides/mechanical-build/pneumatic-components/controllers-ph-pcm",
      },
      {
        title: "Wiring the Pneumatic Hub or PCM",
        path:
          "/guides/mechanical-build/build-wire-program/wiring-the-controller",
      },
      {
        title: "The Radio, VRM, and Radio Power Module",
        path:
          "/guides/electrical-wiring/control-system-components/radio-vrm-rpm",
      },
    ],
    raised:
      "This extends the earlier entries on controller-neutral wording. These lines treated the roboRIO as the controller every robot uses. The PhotonVision takeaway said \"the roboRIO consumes results\", the wheels and motors lesson and its takeaway warned about browning out the roboRIO, the PH and PCM lesson said you can bench-test pneumatics with no roboRIO, both pneumatics controller quizzes asked how the PH or PCM talks to the roboRIO, and the radio quiz's explanation said the radio connects to the roboRIO over Ethernet. Systemcore replaces the roboRIO as the required robot controller for 2027.",
    outcome:
      "They now say \"your robot code\" or \"the robot controller\". The keyed answers didn't change in meaning, since the PH and PCM talk over the CAN bus either way.",
    quote: "browning out the robot controller",
  },
  {
    id: "roborio-clock-test-stand-blink",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Electrical quizzes and a takeaway overstated the roboRIO's clock and misdescribed a breaker, a NEO's leads and Blink",
    affects: [
      {
        title: "Systemcore and the roboRIO: The Robot's Brain",
        path: "/guides/electrical-wiring/control-system-components/the-roborio",
      },
      {
        title: "Mini-Project 1: A Single-Motor Test Stand from Battery to Spin",
        path:
          "/guides/electrical-wiring/worked-examples-mini-projects/single-motor-test-stand",
      },
      {
        title:
          "Mini-Project 5: CAN Device Bring-Up with Tuner X and the Hardware Client",
        path:
          "/guides/electrical-wiring/worked-examples-mini-projects/can-device-bring-up",
      },
    ],
    raised:
      "The roboRIO takeaway said every roboRIO runs at 866 MHz, but the lesson gives that speed for the roboRIO 2.0, and the original runs at 667 MHz. The test stand quiz said the main breaker protects the main wiring on the whole battery-to-breaker-to-PD path, though the site's battery safety lesson says the run between the battery and the breaker is unprotected, and another question asked where the motor's two power leads connect and explained red to M+ and black to M-, but the lesson's motor is a NEO with three phase leads, and the lesson says an M+/M- hookup is only for brushed motors. The CAN bring-up quiz said Blink tells apart two devices that share an ID, but the lesson says duplicate-ID devices have to be connected one at a time and uses Blink to confirm you're configuring the right device.",
    outcome:
      "The takeaway gives 866 MHz for the 2.0 only. The test stand explanations say the breaker guards the wiring downstream of it and that the NEO's three phase leads land on the SPARK MAX's output terminals. The CAN question now asks how you confirm you're configuring the physical device you think you are.",
    quote: "866 MHz on the 2.0",
  },
  {
    id: "pigeon-2-magnetometer-heading-quiz",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "A gyro quiz said the Pigeon 2.0 fuses its magnetometer into its heading, which it doesn't do by default",
    affects: [
      {
        title: "Gyros and IMUs: Pigeon 2.0, NavX2, and ADIS",
        path:
          "/guides/programming-software/gyros-imus-orientation/gyros-and-imus",
      },
    ],
    raised:
      "The gyros and IMUs quiz asked which sensors the Pigeon 2.0 fuses to produce a heading, and its explanation said it fuses a 3-axis gyroscope, 3-axis accelerometer and 3-axis magnetometer into a heading. CTRE's Phoenix 6 docs say magnetometer fusing (EnableCompass) is off by default and tell FRC users not to turn it on, since the robot's own magnetic influence would likely hurt the Pigeon's performance. The lesson only calls the Pigeon 2.0 a 9-degrees-of-freedom IMU and never says it fuses the magnetometer.",
    outcome:
      "The question now asks which three sensors give the Pigeon 2.0 its 9 degrees of freedom, and the explanation says it has three axes each from its gyroscope, accelerometer and magnetometer. The options and the keyed answer didn't change.",
    quote: "three axes each from its gyroscope, accelerometer and magnetometer",
    sources: [
      {
        title: "CTRE: Pigeon2FeaturesConfigs (Phoenix 6 Java API docs)",
        url:
          "https://api.ctr-electronics.com/phoenix6/stable/java/com/ctre/phoenix6/configs/Pigeon2FeaturesConfigs.html",
      },
    ],
  },
  {
    id: "bearing-ratings-kitbot-not-wcd",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "A bearings quiz used the wrong R8 load ratings, and a drivetrain takeaway called the KitBot a West Coast Drive",
    affects: [
      {
        title: "Shafts, Bearings, and Bushings",
        path:
          "/guides/mechanical-build/power-transmission/shafts-bearings-bushings",
      },
      {
        title: "Tank and West Coast Drive",
        path: "/guides/mechanical-build/drivetrains/tank-and-west-coast-drive",
      },
    ],
    raised:
      "The bearings quiz explanation rated a chrome-steel R8 at 880 lbf dynamic and 500 lbf static, while the lesson says 1,150 and 540. The drivetrain takeaway called the AM14U6 KitBot a ready-made West Coast Drive base, but the lesson says its wheels run on live axles between the side rails rather than cantilevered.",
    outcome:
      "The bearings explanation now uses 1,150 lbf and 540 lbf, and the KitBot takeaway calls it a drop-center base that isn't a true WCD.",
    quote: "rated around 1,150 lbf dynamic and 540 lbf static radial load",
  },
  {
    id: "electrical-rule-sources-2026-manual",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Six wiring and safety lessons and the Electrical & Wiring department page cited 2026 rules but linked the 2025 rule documents",
    affects: [
      {
        title: "Branch Circuit Breakers and Fuses",
        path:
          "/guides/electrical-wiring/power-battery-breakers/branch-circuit-breakers",
      },
      {
        title: "The Legal Wiring Rules (Game Manual)",
        path:
          "/guides/electrical-wiring/connections-rules-troubleshooting/legal-wiring-rules",
      },
      {
        title: "Wire Gauge Selection by Current (AWG)",
        path:
          "/guides/electrical-wiring/power-battery-breakers/wire-gauge-selection",
      },
      {
        title: "The 12V SLA Battery and Anderson Connectors",
        path:
          "/guides/electrical-wiring/power-battery-breakers/battery-and-anderson-connectors",
      },
      {
        title: "Wire Gauge, Fuses, and Electrical Safety Basics",
        path:
          "/guides/electrical-wiring/prerequisites/wire-gauge-fuses-and-safety",
      },
      {
        title:
          "Electrical Isolation and Wiring Mistakes Inspectors Fail You For",
        path:
          "/guides/safety/safety-common-mistakes-troubleshooting/electrical-isolation-wiring-mistakes",
      },
      {
        title: "Electrical & Wiring",
        path: "/guides/electrical-wiring",
      },
    ],
    raised:
      "These pages cite 2026 rules, but five of the lessons and the department page linked the 2025 manual's Section 8 PDF, in the lesson text, the resources list or the department's sources, while the electrical isolation lesson linked FIRST's 2025 Inspection Checklist. The 2025 text differs in places: its R620 only allowed ATC/ATO fuses in the PDP 2.0, and its checklist says copper wire only, while the 2026 rules allow copper-clad aluminum.",
    outcome:
      "The Game Manual links now go to the 2026 Game Manual, and the electrical isolation lesson links FIRST's 2026 Inspection Checklist.",
    quote: "2026 FRC Game Manual (PDF), Section 8: Robot Construction Rules",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
      {
        title: "FIRST: 2026 FRC Inspection Checklist (PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026FRCInspectionChecklist.pdf",
      },
    ],
  },
  {
    id: "frc-media-case-studies-quiz-rewrite",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The media case studies quiz asked about an award and a founding year the lesson never covers",
    affects: [
      {
        title: "Case Studies: Learning From the Best FRC Media Teams",
        path:
          "/guides/media-outreach/advanced-techniques-case-studies/frc-media-case-studies",
      },
    ],
    raised:
      "The quiz asked which award to benchmark media work against, what that award's judging criteria are, and what year the Open Alliance was founded. None of that is in the lesson, so a reader could only answer from outside knowledge.",
    outcome:
      "The quiz now tests the lesson's own case studies: why to pair a robot reveal with public CAD, what an explainer video has over a one-time reveal, and the routine of picking exactly one technique to implement this month.",
    quote: "Pick exactly one technique to implement this month",
  },
  {
    id: "connection-mistakes-strip-length-quiz",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The connection mistakes quiz tested a roboRIO strip length the lesson never gives",
    affects: [
      {
        title: "Connection Mistakes: WAGOs, Crimps, and Strip Lengths",
        path:
          "/guides/electrical-wiring/common-mistakes-troubleshooting/connection-mistakes",
      },
    ],
    raised:
      "The first question keyed about 5/16 in as the strip length for the roboRIO's Weidmuller power connector. The lesson never gives that number, and its only strip-length rule is to strip to the length WAGO specifies for the terminal, so a reader couldn't answer from the lesson.",
    outcome:
      "The question now asks how long to strip a wire for a WAGO lever terminal on the PDH, and keys the lesson's rule: to the length WAGO specifies, so the full conductor clamps.",
    quote: "To the length WAGO specifies, so the full conductor clamps",
  },
  {
    id: "competition-season-starts-early-march",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Four pages said FRC competition season starts in late February, but Week 1 now starts in early March",
    affects: [
      {
        title: "The Annual Season: Kickoff to Championship",
        path:
          "/guides/getting-started/the-season-and-the-game/annual-season-kickoff-to-championship",
      },
      {
        title: "The Season Timeline at a Glance",
        path:
          "/guides/business-operations/project-management-build-season/season-timeline",
      },
      {
        title: "Joining an FRC Team: Your First-Season Survival Guide",
        path: "/blog/joining-your-first-frc-team",
      },
      {
        title: "How to Structure an FRC Team: Subteams, Roles, and Leadership",
        path: "/blog/frc-team-structure",
      },
    ],
    raised:
      "The annual season lesson, its takeaway, the season timeline lesson and two blog posts put the start of competition season in late February. That fit earlier seasons, but Week 1 events started March 4 in 2026 and start March 3 in 2027.",
    outcome:
      "All four pages now say competition season runs from late February or early March through April, which holds for older seasons and the current calendar.",
    quote: "late February or early March through April",
    sources: [
      {
        title: "FIRST: Welcome to REBUILT",
        url: "https://www.firstinspires.org/community-blog/welcome-to-rebuilt",
      },
      {
        title: "FIRST: Program calendar",
        url: "https://www.firstinspires.org/programs/calendar",
      },
    ],
  },
  {
    id: "tax-traps-quiz-answer-key",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The tax traps quiz marked the wrong answer about the Capital Gymnastics case",
    affects: [
      {
        title: "The Tax Traps: Individual Accounts, Private Benefit & UBIT",
        path:
          "/guides/business-operations/common-mistakes-troubleshooting-operations/tax-traps-private-benefit-ubit",
      },
    ],
    raised:
      "The lesson's quiz asked what the booster club in Capital Gymnastics Booster Club v. Commissioner did that led the Tax Court to uphold revoking its 501(c)(3) status. Its answer key pointed to earning unrelated business income without filing Form 990-T, but the lesson, the quiz's own explanation and the decision all say the club credited about 93% of its fundraising profits to the families who did the fundraising. A reader who picked that answer was marked wrong and couldn't complete the lesson.",
    outcome:
      "The quiz now marks the 93% answer as correct. The question and the explanation didn't change, and the option was trimmed slightly to keep the answer lengths balanced.",
    quote:
      "It credited about 93% of fundraising profits to participating families",
    sources: [
      {
        title:
          "Capital Gymnastics Booster Club v. Commissioner (T.C. Memo 2013-193), full decision (PDF)",
        url:
          "https://cdn1.sportngin.com/attachments/document/5ba0-2160783/Capital_Gymnastics_Decision.pdf",
      },
    ],
  },
  {
    id: "intuitive-finance-rule-and-rev-update-wording",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Three small follow-ups: Intuitive's fourth eligibility rule, the RHC2 Update tab, and a CAN bus line that overpromised",
    affects: [
      {
        title: "FRC CAN Bus Explained (and How to Fix Common Problems)",
        path: "/blog/frc-can-bus",
      },
      {
        title: "Gene Haas, Intuitive & Foundation Grants",
        path:
          "/guides/business-operations/first-grants-and-programs/gene-haas-intuitive-foundation-grants",
      },
      {
        title: "Project 1: Make a NEO Spin with REV Hardware Client 2",
        path:
          "/guides/getting-started/worked-examples-mini-projects/make-a-neo-spin",
      },
    ],
    raised:
      "This extends the earlier December 9 entries on Intuitive's eligibility and on REV Hardware Client 2. The foundation grants lesson called Intuitive Foundation eligibility \"broad\" and listed three requirements, but the foundation's FIRST page lists four: a team also has to be able to receive grant funds through FIRST Finance. The CAN bus article said one USB-connected controller lets you update every REV device on the chain, though a PDH or Pneumatic Hub still on 2025 firmware needs its own USB Recovery Mode, as the article's next sentences explain. The NEO spin project told readers to \"use Update Firmware\", which doesn't match how REV Hardware Client 2 labels it.",
    outcome:
      "The grants lesson now lists all four requirements. The CAN bus article says the USB-connected controller lets you see and configure every REV device on the chain, and leaves firmware updates to the notes that follow. The NEO project says to open the device's Update tab and download and install the latest firmware.",
    quote: "be able to receive grant funds through FIRST Finance",
    sources: [
      {
        title: "Intuitive Foundation: FIRST Robotics",
        url: "https://www.intuitive-foundation.org/first-robotics/",
      },
      {
        title: "REV Robotics: Navigating the Client (REV Hardware Client 2)",
        url:
          "https://docs.revrobotics.com/rev-hardware-client-2/rhc2/navigation",
      },
      {
        title: "REV Robotics: Power Distribution Hub Firmware Changelog",
        url:
          "https://docs.revrobotics.com/ion-control/pdh/power-distribution-hub-firmware-changelog",
      },
    ],
  },
  {
    id: "ranking-points-traversal-two-robots-dcmp-thresholds",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The ranking points lesson left out the championship thresholds, implied one robot could clear TRAVERSAL, and had a math slip",
    affects: [
      {
        title: "Ranking Points Drive Your Match Goals",
        path:
          "/guides/drive-team/advanced-strategy-case-studies/ranking-points-strategy",
      },
    ],
    raised:
      "This extends the two earlier December 9 entries on REBUILT's ranking points. The lesson gave the 100 and 360 Fuel and 50 Tower point bonus thresholds without the District Championship and Championship values. The lesson, a takeaway and a quiz explanation also said reaching the 50-point TRAVERSAL bar \"usually\" takes a coordinated climb, but one robot could earn at most 45 Tower points (15 for an auto Level 1 climb plus 30 for teleop Level 3), so it always took at least two. Its Plan A and Plan B example used SUPERCHARGED and TRAVERSAL as the two thresholds and gave Plan B 3 + 2 = 5 RP for crossing both, but an alliance that clears SUPERCHARGED's 360 Fuel also clears ENERGIZED's 100, so the math didn't add up. A coach's example also used a real team number as a made-up partner, with no source.",
    outcome:
      "The lesson now says 100, 360 and 50 were the regional and district values, that District Championships raised ENERGIZED to 240, and that the FIRST Championship used 360 for ENERGIZED and 500 for SUPERCHARGED, with TRAVERSAL at 50 everywhere. The lesson, takeaway and quiz say TRAVERSAL always took at least two robots. The example now uses ENERGIZED and TRAVERSAL, so the 3 RP and 5 RP figures add up, and the coach's example says \"our partner\".",
    quote:
      "One robot can earn at most 45 TOWER points (15 for an auto Level-1 climb plus 30 for teleop Level 3)",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "make-a-neo-spin-rhc2-layout",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The NEO spin project described a Basic tab that REV Hardware Client 2 doesn't have",
    affects: [
      {
        title: "Project 1: Make a NEO Spin with REV Hardware Client 2",
        path:
          "/guides/getting-started/worked-examples-mini-projects/make-a-neo-spin",
      },
    ],
    raised:
      "This extends the earlier December 9 entries on the NEO spin project and REV Hardware Client 2. Step 3 said to change the CAN ID \"In the device's Basic tab\" and to confirm Brushless mode, and a later line said to set the Smart Current Limit \"While you are here\". In REV's RHC2 Make it Spin guide, the CAN ID box sits under the device name above the tabs, Motor Type is under Configuration > Basic, and the Smart Current Limit is under Configuration > Current Limits.",
    outcome:
      "Step 3 now says to use the CAN ID box at the top of the device panel, then open Configuration > Basic to confirm Motor Type is brushless, and to set the Smart Current Limit under Configuration > Current Limits. The Step labels and a few sentences also got punctuation cleanups with no change in meaning.",
    quote:
      "In the CAN ID box at the top of the device panel, change the CAN ID from 0 to a unique value",
    sources: [
      {
        title: "REV: Make it Spin! (REV Hardware Client 2)",
        url:
          "https://docs.revrobotics.com/rev-hardware-client-2/guides/run-motor",
      },
    ],
  },
  {
    id: "rev-firmware-over-can-sparks-vs-hubs",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Two REV pages needed a clearer rule on which devices can update over CAN behind a USB bridge",
    affects: [
      {
        title: "REVLib: SPARK MAX / SPARK Flex with NEO and NEO Vortex",
        path: "/guides/programming-software/motors-and-control/revlib-spark",
      },
      {
        title: "FRC CAN Bus Explained (and How to Fix Common Problems)",
        path: "/blog/frc-can-bus",
      },
    ],
    raised:
      "This extends the earlier December 9 entries on REV Hardware Client 2 in lessons and articles. The REVLib lesson said RHC2 needs devices on 2026 firmware and that older ones go through Recovery Mode, without saying that only the device plugged into USB has to be updated that way: SPARKs behind it can then be updated over CAN. The CAN bus article scoped the rule to the device plugged into USB but didn't say what happens to the devices behind it. REV says SPARKs there can be updated over CAN, but its 26.1.0 notes for the PDH and Pneumatic Hub say their bootloader update \"must be done via DFU\", so a hub on older firmware can't be.",
    outcome:
      "The REVLib lesson now says SPARKs behind a USB device on 2026 firmware can be updated over CAN. The CAN bus article says the same and adds that a downstream PDH or Pneumatic Hub on 2025 or older firmware has to be plugged into USB and put through Recovery Mode too.",
    quote:
      "Once the device plugged into USB is on 2026 firmware, SPARKs behind it on the CAN bus can be updated over CAN instead.",
    sources: [
      {
        title:
          "REV: REV Hardware Client 2 troubleshooting (bridge device firmware)",
        url:
          "https://docs.revrobotics.com/rev-hardware-client-2/rhc2/troubleshooting",
      },
      {
        title: "REV: Power Distribution Hub firmware changelog (v26.1.0)",
        url:
          "https://docs.revrobotics.com/ion-control/pdh/power-distribution-hub-firmware-changelog",
      },
      {
        title: "REV: Pneumatic Hub firmware changelog (v26.1.0)",
        url: "https://docs.revrobotics.com/ion-control/ph/ph-changelog",
      },
    ],
  },
  {
    id: "hall-of-fame-describe-phrase-misattributed",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The Hall of Fame case study tied FIRST's \"must be able to describe\" wording to the Impact Award",
    affects: [
      {
        title: "Case Studies in Advancement: From District to the Hall of Fame",
        path:
          "/guides/impact-award/advanced-techniques-and-case-studies/advancement-to-hall-of-fame-case-studies",
      },
    ],
    raised:
      "This extends the earlier December 9 entries on the Hall of Fame case-study lesson. Its list of what winners share said student-led storytelling was \"reinforced by the 2026 'must be able to describe' emphasis\". FIRST's 2026 award updates post added that phrase to several Team Attribute and Machine Attribute awards, and FIRST's Impact Award page doesn't use it. One takeaway also ran past the site's length limit.",
    outcome:
      "The parenthetical is gone, and the list now just says student-led storytelling shows up in the written submission and the interview. The takeaway was shortened to \"confirm advancement rules each season\" with no change in meaning.",
    sources: [
      {
        title: "FIRST: 2026 Season Award Updates (October 3, 2025)",
        url:
          "https://www.firstinspires.org/community-blog/2025-season-award-updates-for-2026",
      },
      {
        title: "FIRST: Team Awards",
        url: "https://www.firstinspires.org/resources/library/frc/team-awards",
      },
      {
        title: "FIRST: Submitted Awards (FIRST Impact Award section)",
        url:
          "https://www.firstinspires.org/resources/library/frc/submitted-awards",
      },
    ],
  },
  {
    id: "intuitive-eligibility-and-report-rule",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The foundation grants lesson overstated Intuitive Foundation eligibility and its final report rule",
    affects: [
      {
        title: "Gene Haas, Intuitive & Foundation Grants",
        path:
          "/guides/business-operations/first-grants-and-programs/gene-haas-intuitive-foundation-grants",
      },
    ],
    raised:
      "This extends the earlier December 9 entries on Gene Haas and Intuitive Foundation grants. A takeaway said the Intuitive Foundation grant is open to \"any non-rookie team that has competed once\". The foundation lists four requirements: a non-rookie team registered with FIRST, at least one official competition, registration for the current season, and the ability to receive funds through FIRST Finance. The lesson also said incomplete final reports cause disqualification, while the foundation says late or incomplete reports mean disqualification for the following season.",
    outcome:
      "The takeaway now lists all four requirements and keeps the early June to mid-August window, and the lesson's report line matches the foundation's wording. The Gene Haas takeaway was shortened to fit the site's length limit (the lesson still gives the application link), and a few dashes in the lesson became commas and a colon.",
    quote:
      "late or incomplete reports mean disqualification for the following season.",
    sources: [
      {
        title: "Intuitive Foundation: FIRST Robotics",
        url: "https://www.intuitive-foundation.org/first-robotics/",
      },
      {
        title: "Gene Haas Foundation: GHF Team Competitions grant portal",
        url: "https://webportalapp.com/sp/login/ghf_first_sae_competitions",
      },
    ],
  },
  {
    id: "brownout-takeaway-6v-rail-wording",
    date: "2026-12-09",
    status: "corrected",
    summary: "A brownout takeaway said the 6V PWM rail drops below 6.8V",
    affects: [
      {
        title: "Power, Brown-Outs, and CAN Bus Faults",
        path:
          "/guides/programming-software/common-mistakes-troubleshooting/power-brownouts-can-faults",
      },
    ],
    raised:
      "The power and CAN faults lesson's first takeaway said \"the PWM 6V rail drops below 6.8V\". WPILib's brownout page says it's the input voltage dropping below 6.8V that makes the 6V PWM output start to sag. The takeaway also ran past the site's length limit, and the lesson and a quiz explanation used double hyphens as dashes.",
    outcome:
      "The takeaway now says that below 6.8V the PWM 6V rail sags, and keeps the same numbers: outputs disable at 6.3V on the roboRIO 1.0 and 6.75V by default on the 2.0, and Systemcore defaults to 6.75V. The double hyphens became colons, commas and parentheses with no change in meaning.",
    quote: "below 6.8V the PWM 6V rail sags, and outputs disable at 6.3V (1.0)",
    sources: [
      {
        title: "WPILib: roboRIO Brownout and Understanding Current Draw",
        url:
          "https://docs.wpilib.org/en/stable/docs/software/roborio-info/roborio-brownouts.html",
      },
      {
        title: "Limelight: systemcore-os-public README (brownout defaults)",
        url: "https://github.com/LimelightVision/systemcore-os-public",
      },
    ],
  },
  {
    id: "season-calendar-verified-date-wording",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The season calendar still said everything on it was verified as of August 3, 2026",
    affects: [
      {
        title: "The 2027 FRC Season Calendar: Every Deadline & Fee",
        path: "/blog/frc-2027-season-calendar",
      },
    ],
    raised:
      "This extends the earlier December 9 entries on the season calendar. Its intro and closing note said the whole page was verified against firstinspires.org \"as of August 3, 2026\", but the page now includes updates from December 6, 8 and 9, 2026, like the November 29 payment extension.",
    outcome:
      "Both spots now say the page was first verified on August 3, 2026, and has been updated since, and the closing note's list of what FIRST hadn't published is in the past tense.",
    quote:
      "first verified against firstinspires.org on August 3, 2026, and updated since",
  },
  {
    id: "project-titles-and-comma-splices-dec-9",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Four project titles now use a colon, and a pneumatics lesson lost two comma splices",
    affects: [
      {
        title: "Project 2: Deploy a Real Arcade-Drive Program",
        path:
          "/guides/getting-started/worked-examples-mini-projects/deploy-arcade-drive",
      },
      {
        title: "Project 3: Refactor into a Command-Based Drive Subsystem",
        path:
          "/guides/getting-started/worked-examples-mini-projects/command-based-drive-subsystem",
      },
      {
        title: "Project 4: Build a Fuel Launcher for REBUILT",
        path:
          "/guides/getting-started/worked-examples-mini-projects/build-fuel-launcher",
      },
      {
        title: "Project 5: A One-Button Autonomous Routine",
        path:
          "/guides/getting-started/worked-examples-mini-projects/one-button-autonomous",
      },
      {
        title: "Pneumatics Won't Fire: A Full Diagnostic Tree",
        path:
          "/guides/mechanical-build/common-mistakes-troubleshooting/pneumatics-troubleshooting",
      },
    ],
    raised:
      "Projects 2 to 5 in the getting-started mini-projects module used a dash in their titles, while Project 1 and the other modules' projects use a colon. The pneumatics troubleshooting lesson also had two comma splices.",
    outcome:
      "The titles now read \"Project 2: Deploy a Real Arcade-Drive Program\" through \"Project 5: A One-Button Autonomous Routine\", and their addresses didn't change. The two sentences in the pneumatics lesson were split or joined with \"so\". No facts changed in this entry.",
  },
  {
    id: "impact-award-browser-warning-and-essay-wording",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Two Impact Award lessons overstated FIRST's browser warning and described winners' writing as a single essay",
    affects: [
      {
        title: "Impact Award Submission Errors That Cost You",
        path:
          "/guides/media-outreach/common-mistakes-troubleshooting/impact-award-submission-errors",
      },
      {
        title: "Case Studies in Advancement: From District to the Hall of Fame",
        path:
          "/guides/impact-award/advanced-techniques-and-case-studies/advancement-to-hall-of-fame-case-studies",
      },
    ],
    raised:
      "The submission errors lesson's takeaway said Internet Explorer, Safari and mobile devices or tablets \"cause portal errors\". FIRST's Awards Submission Tips page is softer: it says IE and Safari may cause error messages, and that phones and tablets may not let you click some buttons or may not save correctly. The Hall of Fame case-study lesson's list of what Championship winners share also said \"Student-led storytelling in essay and interview\", which reads as one essay. Those 2023 to 2025 winners wrote under older formats, and 2027 submissions have three essays.",
    outcome:
      "The takeaway now says FIRST warns that these may cause portal errors. The case-study list says student-led storytelling shows up in the written submission and the interview, which fits every year's format.",
    quote: "in the written submission and the interview",
    sources: [
      {
        title: "FIRST: Awards Submission Tips",
        url: "https://www.firstinspires.org/resources/library/frc/award-tips",
      },
      {
        title: "FIRST: Submitted Awards (FIRST Impact Award section)",
        url:
          "https://www.firstinspires.org/resources/library/frc/submitted-awards",
      },
    ],
  },
  {
    id: "grant-amounts-intuitive-haas-nasa-report",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "More grant lessons gave an unsourced Intuitive Foundation range, the old $3,000 Gene Haas figure and a fixed NASA report length",
    affects: [
      {
        title: "Gene Haas, Intuitive & Foundation Grants",
        path:
          "/guides/business-operations/first-grants-and-programs/gene-haas-intuitive-foundation-grants",
      },
      {
        title: "Sponsorships and Grants",
        path:
          "/guides/business-operations/budgeting-finance-fundraising/sponsorships-and-grants",
      },
      {
        title: "Grant Application Mistakes That Get You Rejected",
        path:
          "/guides/business-operations/common-mistakes-troubleshooting-operations/grant-application-mistakes",
      },
    ],
    raised:
      "This extends the earlier December 9 entry on Gene Haas, Dow and NASA grant figures. The grant application mistakes lesson and its takeaway still used a $3,000 Gene Haas grant as their example, though no current Gene Haas Foundation page lists an FRC amount and its grant portal tells teams not to request one. The foundation grants lesson said Intuitive Foundation team grants are \"typically in the ~$1,000-$2,000 range\", but the foundation's FIRST page lists no amount and says grants go through FIRST Finance toward registration fees. The sponsorships lesson said NASA-sponsored teams submit \"a 2-to-10-page annual report\", while NASA only says these reports are typically two to ten pages.",
    outcome:
      "The Gene Haas example no longer names an amount, and the lesson now says Gene Haas sets its own amount for each competition and tells teams not to request one. It keeps the rule that Gene Haas funds can't be spent on Haas Automation products. The Intuitive line says its grants are paid through FIRST Finance and applied to team registration fees, with no amount listed. The NASA line says the annual report typically runs two to ten pages.",
    quote:
      "Gene Haas sets its own amount for each competition and tells teams not to request one.",
    sources: [
      {
        title: "Gene Haas Foundation: GHF Team Competitions grant portal",
        url: "https://webportalapp.com/sp/login/ghf_first_sae_competitions",
      },
      {
        title: "Gene Haas Foundation: Manufacturing Competition Grants",
        url: "https://www.ghaasfoundation.org/mfgcomp",
      },
      {
        title: "Intuitive Foundation: FIRST Robotics",
        url: "https://www.intuitive-foundation.org/first-robotics/",
      },
      {
        title:
          "NASA: 2026-2027 FRC Sponsorship Grants (directions for the 2027 season)",
        url: "https://robotics.nasa.gov/2026-2027-frc-sponsorship-grants/",
      },
    ],
  },
  {
    id: "median-team-budget-figures-replace-team-example",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Cost pages used a 2018 team example and rounded figures instead of FIRST's July 2026 median budgets",
    affects: [
      {
        title: "What an FRC Team Costs",
        path:
          "/guides/business-operations/budgeting-finance-fundraising/what-an-frc-team-costs",
      },
      {
        title:
          "How Much Does an FRC Team Cost? A Rookie Season Budget Worksheet",
        path: "/blog/frc-team-budget-worksheet",
      },
      {
        title: "How to Start an FRC Team: A Complete Beginner's Guide",
        path: "/blog/how-to-start-an-frc-team",
      },
    ],
    raised:
      "The team cost lesson used one team's reported 2018 spending as its documented example. That figure was from 2018, and its only source was a team page that now redirects to a login screen. The start-a-team article gave FIRST's median for a U.S. Regional team as around $25,500, and the budget worksheet's intro rounded the U.S. medians to about $24,000 to $25,500, though FIRST's Median Team Budget (Rev. July 2026) lists $24,250 and $25,550. The worksheet intro also said a rookie grant can cover \"almost all\" of the $6,500 season fee, while the article's own NASA bullet says NASA's grant pays the first event registration, which is that fee.",
    outcome:
      "The cost lesson drops the 2018 example and gives FIRST's July 2026 medians instead: $24,250 for a U.S. District team, $25,550 for a U.S. Regional team and $28,550 for a team outside the U.S. The start-a-team article and the worksheet use the exact figures, and the worksheet says a rookie grant such as NASA's can cover the season fee.",
    quote:
      "The median budgets teams reported to FIRST are $24,250 for a U.S. District team, $25,550 for a U.S. Regional team and $28,550 for a team outside the U.S.",
    sources: [
      {
        title: "FIRST: Median Team Budget for FRC (Rev. July 2026, PDF)",
        url:
          "https://info.firstinspires.org/hubfs/web/program/frc/resources/example-budget.pdf",
      },
      {
        title:
          "NASA: 2026-2027 FRC Sponsorship Grants (directions for the 2027 season)",
        url: "https://robotics.nasa.gov/2026-2027-frc-sponsorship-grants/",
      },
      {
        title: "FIRST: Cost and Registration",
        url: "https://www.firstinspires.org/programs/cost-and-registration",
      },
    ],
  },
  {
    id: "season-calendar-pricing-and-payment-leftovers",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The season calendar and grants article still had stale pricing notes and a November 17 target",
    affects: [
      {
        title: "The 2027 FRC Season Calendar: Every Deadline & Fee",
        path: "/blog/frc-2027-season-calendar",
      },
      {
        title: "Every FRC Grant for the 2027 Season: Deadlines & Amounts",
        path: "/blog/frc-grants",
      },
    ],
    raised:
      "This extends the earlier December 9 entry on the November 29 payment extension. The grants article still said every grant \"exists to get you to November 17\", though the same paragraph already says FIRST moved the payment deadline to November 29. The season calendar's fee table said only FIRST Ontario and Pacific Northwest additional-event pricing was unpublished, but FIRST's cost page lists FIRST Israel's as \"More information coming soon\" too. Its closing note on what FIRST had published since August 3 also left out the Ontario and Pacific Northwest season fees and didn't say how direct kit shipping is priced.",
    outcome:
      "The grants article now says the grants exist to get you to that first payment deadline. The fee table adds FIRST Israel. The closing note lists the Ontario and Pacific Northwest season fees, says additional-event pricing for Israel, Ontario and the Pacific Northwest was still \"More information coming soon\" as of December 9, 2026, and says the direct kit shipping fee depends on your location and the items you receive and is shown at checkout.",
    quote:
      "Every grant in this article exists to get you to that first payment deadline with the bill already handled.",
    sources: [
      {
        title: "FIRST: Cost and Registration",
        url: "https://www.firstinspires.org/programs/cost-and-registration",
      },
      {
        title: "FIRST: FRC Game and Season (kit shipping fees)",
        url: "https://www.firstinspires.org/programs/frc/game-and-season",
      },
      {
        title:
          "FIRST: FRC team email, November 19, 2026 (payment extended through November 29)",
        url: "https://info.firstinspires.org/frc-blast-11-19-26",
      },
    ],
  },
  {
    id: "ranking-points-takeaways-labeled-2026",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The ranking points lesson's takeaways still gave REBUILT's thresholds as current",
    affects: [
      {
        title: "Ranking Points Drive Your Match Goals",
        path:
          "/guides/drive-team/advanced-strategy-case-studies/ranking-points-strategy",
      },
    ],
    raised:
      "This extends the earlier December 9 entry on REBUILT's fouls, scoring and ranking points. That pass labeled the ranking points lesson's heading and quiz as 2026, but two takeaways still gave REBUILT's RP values, bonus thresholds and Tower climb points with no year. They also didn't say the thresholds were the regional and district values, since District Championships and the Championship used higher Fuel thresholds.",
    outcome:
      "Both takeaways are now labeled 2026 REBUILT, and the thresholds (Fuel 100 and 360, Tower points 50) are scoped to regional and district events. The values didn't change.",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "make-a-neo-spin-retitled-rhc2",
    date: "2026-12-09",
    status: "corrected",
    summary: "The NEO spin project is now titled for REV Hardware Client 2",
    affects: [
      {
        title: "Project 1: Make a NEO Spin with REV Hardware Client 2",
        path:
          "/guides/getting-started/worked-examples-mini-projects/make-a-neo-spin",
      },
    ],
    raised:
      "This extends the earlier December 9 entry on the retired REV Hardware Client. That pass updated this project's parts list and steps, but its title, its Run tab step, three quiz questions and its Make it Spin resource still pointed to the original client, which REV says has reached end of life. The resource linked REV's original guide, which now sends readers to a REV Hardware Client 2 version.",
    outcome:
      "The lesson is now \"Project 1: Make a NEO Spin with REV Hardware Client 2\", and its address didn't change. The Run tab step and the quiz questions name REV Hardware Client 2, the resource links REV's RHC2 Make it Spin guide, and one takeaway got a punctuation cleanup.",
    quote: "Project 1: Make a NEO Spin with REV Hardware Client 2",
    sources: [
      {
        title: "REV: Make it Spin! (REV Hardware Client 2)",
        url:
          "https://docs.revrobotics.com/rev-hardware-client-2/guides/run-motor",
      },
      {
        title: "REV: REV Hardware Client (end-of-life notice)",
        url:
          "https://docs.revrobotics.com/rev-hardware-client/home/rev-hardware-client-overview",
      },
      {
        title: "REV: REV Hardware Client 2 overview",
        url: "https://docs.revrobotics.com/rev-hardware-client-2/rhc2/overview",
      },
    ],
  },
  {
    id: "rev-hardware-client-2-pneumatic-hub-pages",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Pneumatics pages sent readers to the retired REV Hardware Client for the Pneumatic Hub",
    affects: [
      {
        title: "Pneumatics Controllers: REV PH and CTRE PCM",
        path:
          "/guides/mechanical-build/pneumatic-components/controllers-ph-pcm",
      },
      {
        title: "Pneumatics Won't Fire: A Full Diagnostic Tree",
        path:
          "/guides/mechanical-build/common-mistakes-troubleshooting/pneumatics-troubleshooting",
      },
      {
        title: "Wiring the Pneumatic Hub or PCM",
        path:
          "/guides/mechanical-build/build-wire-program/wiring-the-controller",
      },
      {
        title: "Programming Solenoids and the Compressor in WPILib",
        path:
          "/guides/mechanical-build/build-wire-program/programming-pneumatics",
      },
      {
        title:
          "FRC Pneumatics: How to Design, Wire, and Program a Pneumatic System",
        path: "/blog/frc-pneumatics-guide",
      },
    ],
    raised:
      "This extends the earlier December 9 entry on the retired REV Hardware Client. Four pneumatics lessons and the pneumatics guide told readers to use the original client with the REV Pneumatic Hub. REV says that client has reached end of life, its notes for PH firmware 26.1.0 say a PH on that firmware isn't compatible with the original client over USB, and REV Hardware Client 2 lists the PH as supported. The PH wiring lesson also said the client lets you fire solenoids and run the compressor on the bench, which is more than REV's docs describe, and the troubleshooting tree lumped the PCM and PH together under a \"self-test\", which is Phoenix Tuner's term.",
    outcome:
      "These pages now name REV Hardware Client 2. The wiring lesson says the PH's USB-C port and RHC2 let you test the pneumatics on the bench. The pneumatics guide says the port is for updating firmware and checking faults in RHC2, and credits bench testing to REV's PH docs, since RHC2's own docs don't cover solenoid or compressor control. The troubleshooting tree says to clear PCM faults in Phoenix Tuner and PH faults in RHC2.",
    quote:
      "REV's PH docs describe using that USB link to test a pneumatic system without a robot controller.",
    sources: [
      {
        title: "REV: Pneumatic Hub overview",
        url: "https://docs.revrobotics.com/ion-control/ph/overview",
      },
      {
        title: "REV: Pneumatic Hub firmware changelog (v26.1.0)",
        url: "https://docs.revrobotics.com/ion-control/ph/ph-changelog",
      },
      {
        title: "REV: REV Hardware Client 2 overview",
        url: "https://docs.revrobotics.com/rev-hardware-client-2/rhc2/overview",
      },
      {
        title: "REV: Navigating REV Hardware Client 2",
        url:
          "https://docs.revrobotics.com/rev-hardware-client-2/rhc2/navigation",
      },
      {
        title: "REV: REV Hardware Client (end-of-life notice)",
        url:
          "https://docs.revrobotics.com/rev-hardware-client/home/rev-hardware-client-overview",
      },
    ],
  },
  {
    id: "rev-hardware-client-2-more-lessons",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Eleven more lessons, and one more line in the CAN bring-up project, named the retired REV Hardware Client",
    affects: [
      {
        title:
          "Mini-Project 5: CAN Device Bring-Up with Tuner X and the Hardware Client",
        path:
          "/guides/electrical-wiring/worked-examples-mini-projects/can-device-bring-up",
      },
      {
        title: "Mini-Project 1: A Single-Motor Test Stand from Battery to Spin",
        path:
          "/guides/electrical-wiring/worked-examples-mini-projects/single-motor-test-stand",
      },
      {
        title: "The FRC Control System: Hardware and Software",
        path:
          "/guides/getting-started/culture-teams-and-roles/the-frc-control-system",
      },
      {
        title: "Choosing Your Hardware Ecosystem: REV vs CTRE",
        path:
          "/guides/getting-started/advanced-techniques-case-studies/rev-vs-ctre-ecosystem",
      },
      {
        title: "Troubleshooting Electrical Faults",
        path:
          "/guides/electrical-wiring/connections-rules-troubleshooting/troubleshooting-electrical-faults",
      },
      {
        title: "Power, Brown-Outs, and CAN Bus Faults",
        path:
          "/guides/programming-software/common-mistakes-troubleshooting/power-brownouts-can-faults",
      },
      {
        title: "PWM vs CAN Control",
        path: "/guides/electrical-wiring/motor-controllers-can-bus/pwm-vs-can",
      },
      {
        title: "Power Distribution: PDH vs PDP",
        path:
          "/guides/electrical-wiring/control-system-components/power-distribution-pdh-vs-pdp",
      },
      {
        title: "Building a Reliable CAN Bus",
        path:
          "/guides/electrical-wiring/motor-controllers-can-bus/building-a-reliable-can-bus",
      },
      {
        title: "CAN Bus Gremlins: Missing and Conflicting Devices",
        path:
          "/guides/getting-started/common-mistakes-troubleshooting/can-bus-troubleshooting",
      },
      {
        title: "REVLib: SPARK MAX / SPARK Flex with NEO and NEO Vortex",
        path: "/guides/programming-software/motors-and-control/revlib-spark",
      },
      {
        title: "Case Study: Hardening Software Before an Event",
        path:
          "/guides/programming-software/advanced-techniques-case-studies/case-study-event-hardening",
      },
    ],
    raised:
      "This extends the earlier December 9 entry on the retired REV Hardware Client. A sweep found eleven more electrical, programming and getting-started lessons that still named the original client in their text, takeaways, quizzes or summary. REV says that client has reached end of life and is no longer supported. The CAN bring-up project also said you could reach the whole bus \"via the PDH/roboRIO\", but REV documents no roboRIO path for REV Hardware Client 2: it reaches other CAN devices through a USB-connected bridge device, which has to be on 2026 firmware. The REVLib lesson didn't mention RHC2's firmware requirement at all.",
    outcome:
      "These lessons now name REV Hardware Client 2 everywhere, including the CAN troubleshooting lesson's summary. The bring-up project says to reach the whole bus through a USB-connected PDH or SPARK that's on 2026 firmware. The REVLib lesson's client section says RHC2 replaced the end-of-life client and needs devices on 2026 (26.x) or newer firmware, and that older devices show up as an \"Outdated REV Device\" until they go through Recovery Mode, which erases their settings. Several takeaways also got punctuation cleanups with no change in meaning.",
    quote:
      "reach the whole bus through a USB-connected PDH or SPARK, which must itself be on 2026 firmware",
    sources: [
      {
        title: "REV: REV Hardware Client (end-of-life notice)",
        url:
          "https://docs.revrobotics.com/rev-hardware-client/home/rev-hardware-client-overview",
      },
      {
        title: "REV: REV Hardware Client 2 overview",
        url: "https://docs.revrobotics.com/rev-hardware-client-2/rhc2/overview",
      },
      {
        title:
          "REV: REV Hardware Client 2 troubleshooting (bridge device firmware)",
        url:
          "https://docs.revrobotics.com/rev-hardware-client-2/rhc2/troubleshooting",
      },
      {
        title: "REV: REV Hardware Client 2 Recovery Mode",
        url: "https://docs.revrobotics.com/rev-hardware-client-2/rhc2/recovery",
      },
    ],
  },
  {
    id: "rev-hardware-client-2-more-articles",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Five more articles, and the software toolbox article's closing section, named the retired REV Hardware Client",
    affects: [
      {
        title:
          "The FRC Software Toolbox: Driver Station, Dashboards, AdvantageScope & SysId",
        path: "/blog/frc-software-tools",
      },
      {
        title:
          "REV Robotics for FRC: NEO Motors, Spark MAX/Flex, PDH & MAXSwerve",
        path: "/blog/frc-rev-robotics-ecosystem",
      },
      {
        title:
          "FRC PDH: The Power Distribution Hub Explained (Channels, Fuses & Wiring)",
        path: "/blog/frc-pdh-power-distribution-hub",
      },
      {
        title: "FRC CAN Bus Explained (and How to Fix Common Problems)",
        path: "/blog/frc-can-bus",
      },
      {
        title: "FRC Status Lights & Blink Codes: The Complete Decoder",
        path: "/blog/frc-status-lights-and-error-codes",
      },
      {
        title: "FRC Swerve Module Offsets: Calibration & Backwards Wheels",
        path: "/blog/frc-swerve-module-offsets-calibration",
      },
    ],
    raised:
      "This extends the earlier December 9 entry on the retired REV Hardware Client. The software toolbox article's closing section and the REV ecosystem, PDH, CAN bus, status lights and swerve offsets articles still told readers to use the original client, which REV says has reached end of life. The ecosystem, PDH and CAN bus articles also didn't say that REV Hardware Client 2 needs the device plugged into USB to be on 2026 (26.x) firmware, or that a device on older firmware shows up as an \"Outdated REV Device\" and has to go through Recovery Mode, which erases its settings. The status lights article called the REV check a \"self-test\", which is Phoenix Tuner X's term.",
    outcome:
      "All six now name REV Hardware Client 2. The ecosystem, PDH and CAN bus articles add the firmware requirement and the Recovery Mode step, scoped to the device plugged into USB, and the ecosystem article says Spark controllers behind that device can then be updated over CAN. The status lights article points to RHC2's faults list, and the swerve offsets article links RHC2's Swerve Calibration guide, where its MAXSwerve calibration quotes come from.",
    quote:
      "Once that device is updated, Spark controllers behind it on the CAN bus can be updated over CAN.",
    sources: [
      {
        title: "REV: REV Hardware Client (end-of-life notice)",
        url: "https://docs.revrobotics.com/rev-hardware-client",
      },
      {
        title: "REV: REV Hardware Client 2",
        url: "https://docs.revrobotics.com/rev-hardware-client-2",
      },
      {
        title:
          "REV: REV Hardware Client 2 troubleshooting (bridge device firmware)",
        url:
          "https://docs.revrobotics.com/rev-hardware-client-2/rhc2/troubleshooting",
      },
      {
        title: "REV: Power Distribution Hub firmware changelog (v26.1.0)",
        url:
          "https://docs.revrobotics.com/ion-control/pdh/power-distribution-hub-firmware-changelog",
      },
      {
        title: "REV: Navigating REV Hardware Client 2",
        url:
          "https://docs.revrobotics.com/rev-hardware-client-2/rhc2/navigation",
      },
      {
        title: "REV: Swerve Calibration (REV Hardware Client 2)",
        url:
          "https://docs.revrobotics.com/rev-hardware-client-2/guides/swerve-calibration",
      },
    ],
  },
  {
    id: "impact-award-submitters-video-url-dcmp-winners",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Impact Award lessons left out Lead Coach submitters and the video URL rule, and said one District Championship winner advances",
    affects: [
      {
        title: "Case Studies in Advancement: From District to the Hall of Fame",
        path:
          "/guides/impact-award/advanced-techniques-and-case-studies/advancement-to-hall-of-fame-case-studies",
      },
      {
        title: "Impact Award Submission Errors That Cost You",
        path:
          "/guides/media-outreach/common-mistakes-troubleshooting/impact-award-submission-errors",
      },
      {
        title: "Producing the Optional 1 to 3 Minute Video",
        path: "/guides/impact-award/presentation-interview-and-video/the-video",
      },
      {
        title: "The Official Definitions: Speak the Judges' Language",
        path:
          "/guides/impact-award/understanding-the-impact-award/official-definitions",
      },
    ],
    raised:
      "The submission errors lesson only told readers to check their designated Student Award Submitter, but FIRST says Lead Coach 1 or 2 can also submit the Impact Award, and a student submitter has to be logged in to their own youth account, not a parent's. The video lesson didn't mention that FIRST locks the video URL once it's submitted but lets teams keep updating the file behind it. The Hall of Fame case-study lesson said \"the District Championship Impact winner advances to the FIRST Championship\", but each district decides how many Impact Awards to give at its District Championship, within a range FIRST sets, and those winners advance. Its takeaway also headed the 2023 to 2025 winners \"Recent Championship winners\", though FIRST's Hall of Fame page now lists a 2026 winner, and the official definitions lesson used \"Support\" where FIRST's definitions say \"Supported\".",
    outcome:
      "The submission errors lesson now says only a designated Student Award Submitter or Lead Coach 1 or 2 can submit, and that a student has to use their own youth account. The video lesson explains the locked URL and FIRST's tip to share a Google Drive folder with only one file in it at the event. The case-study lesson and its quiz say District Championship Impact Award winners advance, with each district setting its own number, the takeaway drops \"Recent\", and the definitions lesson uses \"Supported\".",
    quote:
      "Only a designated Student Award Submitter or Lead Coach 1 or 2 can submit.",
    sources: [
      {
        title: "FIRST: Submitted Awards (FIRST Impact Award section)",
        url:
          "https://www.firstinspires.org/resources/library/frc/submitted-awards",
      },
      {
        title: "FIRST: Awards Submission Tips",
        url: "https://www.firstinspires.org/resources/library/frc/award-tips",
      },
      {
        title: "FIRST: Championship Eligibility",
        url:
          "https://www.firstinspires.org/resources/library/frc/championship-eligibility",
      },
      {
        title: "FIRST: Hall of Fame",
        url: "https://www.firstinspires.org/resources/library/frc/hall-of-fame",
      },
      {
        title: "FIRST: FIRST Impact Award Definitions (Rev. Aug. 2026, PDF)",
        url:
          "https://www.firstinspires.org/hubfs/web/program/frc/awards/fia-definitions.pdf",
      },
    ],
  },
  {
    id: "grant-credit-regrants-and-mentor-rules",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Grant lessons said portal grants only cover registration and that BAE and Dow grants require an employee mentor",
    affects: [
      {
        title: "The FIRST Team Grant Opportunities Portal",
        path:
          "/guides/business-operations/first-grants-and-programs/first-team-grant-portal",
      },
      {
        title: "Sponsorships and Grants",
        path:
          "/guides/business-operations/budgeting-finance-fundraising/sponsorships-and-grants",
      },
    ],
    raised:
      "The grant portal lesson said many portal grants post as \"a credit toward registration\", so the money \"never touches your bank account\" and is \"essentially impossible to misuse\". FIRST says awarded grants aren't restricted to registration starting with the 2027 season, and it can regrant the funds to a US FRC team as a check. The lesson, its takeaway and its quiz also said Boeing, BAE and Dow grants require an employee mentor. In FIRST's 2026-2027 listings only Boeing's does (an employee or retiree mentor). BAE's is open to teams within 75 miles of a BAE Systems site, and Dow and John Deere accept teams in their communities as well as teams with an employee mentor. The sponsorships lesson called BAE's grant one for US teams and said grant windows are \"often late summer through fall\", but some 2027-season FRC windows opened in May.",
    outcome:
      "The portal lesson now says grants post as a credit on your FIRST account, so the money starts out in FIRST's system instead of your bank account. It adds that a regrant comes as a check to the organization on your team's W-9, can only pay for costs of taking part in FIRST, and may be audited, so keep receipts. The mentor lines now say Boeing requires an employee or retiree mentor while BAE, Dow and John Deere also accept teams near their sites. The sponsorships lesson uses the 2026-2027 grant names, gives BAE's 75-mile rule, and says some 2027-season windows opened in May with most deadlines between June and early November.",
    quote:
      "A regrant comes as a check made out to the organization on your team's W-9, never to a person.",
    sources: [
      {
        title: "FIRST: Team Grant Opportunities",
        url: "https://www.firstinspires.org/programs/team-grant-opportunities",
      },
      {
        title: "FIRST: Regrant Process, Procedures, and W-9",
        url: "https://www.firstinspires.org/regrant-process-procedures-and-w9",
      },
      {
        title: "FIRST: 2027 Season Checkout and Registration Changes",
        url:
          "https://www.firstinspires.org/community-blog/2027-season-checkout-and-registration-changes",
      },
    ],
  },
  {
    id: "grant-amounts-gene-haas-dow-nasa",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Grant pages gave Gene Haas, Dow and NASA dollar figures that current sources don't back up",
    affects: [
      {
        title: "The NASA FRC Sponsorship Grant",
        path:
          "/guides/business-operations/first-grants-and-programs/nasa-frc-sponsorship-grant",
      },
      {
        title: "Gene Haas, Intuitive & Foundation Grants",
        path:
          "/guides/business-operations/first-grants-and-programs/gene-haas-intuitive-foundation-grants",
      },
      {
        title: "Mini-Project 3: A Grant Pipeline & Deadline Tracker",
        path:
          "/guides/business-operations/worked-examples-business-toolkit/mini-project-grant-tracker",
      },
      {
        title:
          "How Much Does an FRC Team Cost? A Rookie Season Budget Worksheet",
        path: "/blog/frc-team-budget-worksheet",
      },
    ],
    raised:
      "The Gene Haas lesson, its takeaway and quiz, and the grant tracker mini-project said FRC teams can apply for a $3,000 Gene Haas Foundation grant ($2,000 for FTC). None of the foundation's current pages list an FRC or FTC team amount, and its grant portal says it sets the amount for each competition it funds and teams shouldn't request one. The budget worksheet article called the NASA rookie grant about $6,000 and described a Dow grant of up to $3,000. NASA's 2026-2027 directions give no dollar figure, and the up-to-$3,000 amount came from the 2025-2026 Dow International listing, while the 2026-2027 Dow listings give none. The NASA lesson, takeaway and quiz also said Year-Two applicants \"typically\" need \"around\" $5,000 in corporate funds, when NASA's directions make it a requirement.",
    outcome:
      "The Gene Haas pages now say the foundation sets the amount for each competition and asks teams not to request one, and the quiz asks how the amount is decided. The budget worksheet drops both figures and says the NASA grant goes toward your first Regional or district registration, which is the $6,500 season fee for 2026-2027. The NASA pages say Year-Two teams are required to have secured $5,000 in corporate funds and be willing to mentor a robotics team.",
    quote:
      "the foundation sets a grant amount for each competition it funds and asks teams not to request a specific amount.",
    sources: [
      {
        title: "Gene Haas Foundation: Manufacturing Competition Grants",
        url: "https://www.ghaasfoundation.org/mfgcomp",
      },
      {
        title: "Gene Haas Foundation: GHF Team Competitions grant portal",
        url: "https://webportalapp.com/sp/login/ghf_first_sae_competitions",
      },
      {
        title:
          "NASA: 2026-2027 FRC Sponsorship Grants (directions for the 2027 season)",
        url: "https://robotics.nasa.gov/2026-2027-frc-sponsorship-grants/",
      },
      {
        title: "FIRST: Team Grant Opportunities",
        url: "https://www.firstinspires.org/programs/team-grant-opportunities",
      },
      {
        title: "FIRST: Cost and Registration",
        url: "https://www.firstinspires.org/programs/cost-and-registration",
      },
    ],
  },
  {
    id: "rebuilt-fouls-scoring-rp-past-tense",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Four lessons still described REBUILT's fouls, scoring and ranking points as current",
    affects: [
      {
        title: "Playing and Surviving Defense in Eliminations",
        path:
          "/guides/drive-team/advanced-strategy-case-studies/defense-in-eliminations",
      },
      {
        title: "Project 4: Build a Fuel Launcher for REBUILT",
        path:
          "/guides/getting-started/worked-examples-mini-projects/build-fuel-launcher",
      },
      {
        title: "Project 3: Build a Paper + Spreadsheet Scouting System",
        path:
          "/guides/drive-team/worked-examples-mini-projects/project-scouting-system",
      },
      {
        title: "Ranking Points Drive Your Match Goals",
        path:
          "/guides/drive-team/advanced-strategy-case-studies/ranking-points-strategy",
      },
    ],
    raised:
      "An earlier December 9 pass labeled most REBUILT examples as 2026, but a few lines were missed. The defense lesson and its takeaway gave REBUILT's foul values and pin-limit escalation in the present tense, the scouting system project did the same for its Fuel and Tower scoring, and the ranking points lesson had an unlabeled REBUILT heading and three present-tense quiz questions. A Fuel launcher quiz explanation also quoted its lesson as saying REBUILT \"is built around\" Fuel, though the lesson says \"was built around\".",
    outcome:
      "These lines are now labeled 2026 REBUILT and use the past tense, and the quiz explanation quotes the lesson correctly. The values didn't change: 5 points for a MINOR FOUL and 15 for a MAJOR FOUL, 1 point per Fuel in an active Hub, 15 for an auto Level 1 climb, and 10, 20 and 30 for teleop Tower climbs.",
    quote:
      "In 2026 REBUILT a MINOR FOUL gave the opponent 5 points and a MAJOR FOUL gave them 15",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "r609-wire-size-16-mm-squared",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "A wiring mini-project gave R609's metric wire size as 16 mm instead of 16 mm²",
    affects: [
      {
        title: "Mini-Project 1: A Single-Motor Test Stand from Battery to Spin",
        path:
          "/guides/electrical-wiring/worked-examples-mini-projects/single-motor-test-stand",
      },
    ],
    raised:
      "The single-motor test stand mini-project and its quiz said the battery-to-breaker-to-PD path needs \"6 AWG / 16 mm\" wire. Rule R609 in the 2026 Game Manual says 6 AWG (7 SWG or 16 mm²), so the metric figure is a cross-sectional area, not a length or a diameter.",
    outcome:
      "Both now say 16 mm². The rule and the 6 AWG minimum didn't change.",
    quote: "6 AWG / 16 mm² minimum on the battery-to-breaker-to-PD path",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "rev-hardware-client-2-replaces-v1",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Four pages sent readers to the original REV Hardware Client, which REV has retired",
    affects: [
      {
        title:
          "Mini-Project 5: CAN Device Bring-Up with Tuner X and the Hardware Client",
        path:
          "/guides/electrical-wiring/worked-examples-mini-projects/can-device-bring-up",
      },
      {
        title: "CAN Bus Failures: Intermittent Devices and Dropped Comms",
        path:
          "/guides/electrical-wiring/common-mistakes-troubleshooting/can-bus-failures",
      },
      {
        title: "Project 1: Make a NEO Spin with REV Hardware Client 2",
        path:
          "/guides/getting-started/worked-examples-mini-projects/make-a-neo-spin",
      },
      {
        title:
          "The FRC Software Toolbox: Driver Station, Dashboards, AdvantageScope & SysId",
        path: "/blog/frc-software-tools",
      },
    ],
    raised:
      "The CAN bring-up and NEO spin projects, the CAN bus failures lesson and the software toolbox article told readers to use the REV Hardware Client. REV says that client has reached end of life and is no longer supported. Its replacement, REV Hardware Client 2, needs devices on 26.x firmware or newer, and a device on 2025 or older firmware shows up as an \"Outdated REV Device\" that has to go through Recovery Mode, which erases its settings. None of these pages said so. The bring-up quiz also said a PDH shows orange/red in fail-safe, which contradicted the lesson and REV's LED table, where blinking magenta means a keep-alive timeout and the orange pairs mark faults.",
    outcome:
      "All four pages now name REV Hardware Client 2 (RHC2). The toolbox article links its docs, and it and the NEO project say RHC2 runs on Windows, macOS and Linux. The bring-up and NEO projects add the Recovery Mode step for devices on 2025 firmware, and the bring-up project says to click Persist Parameters to save settings. The quiz now says a PDH is solid blue when powered but not communicating and blinks magenta if it loses CAN communication.",
    quote: "REV's original Hardware Client has reached end of life.",
    sources: [
      {
        title: "REV: REV Hardware Client (end-of-life notice)",
        url:
          "https://docs.revrobotics.com/rev-hardware-client/home/rev-hardware-client-overview",
      },
      {
        title: "REV: REV Hardware Client 2",
        url: "https://docs.revrobotics.com/rev-hardware-client-2",
      },
      {
        title: "REV: REV Hardware Client 2 Recovery Mode",
        url: "https://docs.revrobotics.com/rev-hardware-client-2/rhc2/recovery",
      },
      {
        title: "REV: Power Distribution Hub Status LED Patterns",
        url: "https://docs.revrobotics.com/ion-control/pdh/status-led",
      },
    ],
  },
  {
    id: "advantagescope-2027-number-arrays-removed",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "The AdvantageScope article called the number-array format deprecated when AdvantageScope 2027 removes it",
    affects: [
      {
        title: "AdvantageScope: Logging and Reviewing FRC Robot Data",
        path: "/blog/frc-advantagescope-guide",
      },
    ],
    raised:
      "The AdvantageScope article's 2D/3D Field section and its FAQ said the old number-array format for poses is deprecated. That's true of AdvantageScope 2026, but the first 2027 beta (v27.0.0-beta-1) removed support for it. The article's live sources table also didn't reflect the beta's changes.",
    outcome:
      "Both spots now say the format is deprecated in AdvantageScope 2026 and removed in AdvantageScope 2027. A note after the live sources table says the 2027 beta renames \"NetworkTables 4\" to \"NetworkTables\" and adds two live sources: \"Systemcore Diagnostics\", which connects straight to Systemcore's built-in NetworkTables server, and \"Driver Station\", which streams match state, comms metrics, battery voltage and joystick inputs from a local Driver Station.",
    quote:
      "The old number-array convention is deprecated in AdvantageScope 2026 and removed in AdvantageScope 2027.",
    sources: [
      {
        title: "AdvantageScope: v27.0.0-beta-1 release notes",
        url:
          "https://github.com/Mechanical-Advantage/AdvantageScope/releases/tag/v27.0.0-beta-1",
      },
    ],
  },
  {
    id: "nov-29-extension-remaining-articles",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Five articles still gave November 17 as the live deadline after FIRST extended it to November 29",
    affects: [
      {
        title: "The 2027 FRC Season Calendar: Every Deadline & Fee",
        path: "/blog/frc-2027-season-calendar",
      },
      {
        title: "Every FRC Grant for the 2027 Season: Deadlines & Amounts",
        path: "/blog/frc-grants",
      },
      {
        title: "FRC Offseason Events Fall 2026: The Full Calendar",
        path: "/blog/frc-offseason-events",
      },
      {
        title:
          "The FRC Preseason Training Plan: A Week-by-Week Guide from September to Kickoff",
        path: "/blog/frc-preseason-training-plan",
      },
      {
        title: "The FRC Mentor Guide: Your First Season Without Taking Over",
        path: "/blog/frc-mentor-guide",
      },
    ],
    raised:
      "FIRST extended the initial event registration payment and Kit and Kickoff registration from November 17 to November 29, 2026. An earlier December 9 pass fixed some of these lines, but the season calendar's description, intro, tables and checklist, the grants article's intro, date list and FAQ, and the offseason events, preseason training and mentor guides still gave November 17 as the deadline. The calendar's FAQ mentioned the payment extension but not the Kit and Kickoff one. The season calendar also said FIRST's pricing for FIRST Ontario and the Pacific Northwest was \"More information coming soon\", described the new Netherlands event only as a \"new Regional in the Netherlands\", and presented its August 3 checklist as current. The offseason article said Chezy Champs \"runs\" September 18 to 20, 2026.",
    outcome:
      "These pages now give November 17 as the original deadline and November 29 as the extended one, in the past tense. The season calendar gives FIRST Ontario's $9,500 CAD season fee and the Pacific Northwest's $6,500 to FIRST plus $5,500 to FIRST Washington, names the Western Europe Regional in Eindhoven (Week 5), notes four returning Regionals, and labels the checklist as it stood on August 3, 2026. The offseason article says Chezy Champs ran September 18 to 20. The same edits fixed broken FAQ headings on the grants, offseason and mentor articles.",
    quote:
      "For the 2027 season, the team registration fee was due November 17, 2026, and FIRST later extended that to November 29.",
    sources: [
      {
        title:
          "FIRST: FRC team email, November 19, 2026 (payment extended through November 29)",
        url: "https://info.firstinspires.org/frc-blast-11-19-26",
      },
      {
        title: "FIRST: FRC Kit of Parts",
        url: "https://www.firstinspires.org/resources/library/frc/kit-of-parts",
      },
      {
        title: "FIRST: Cost and Registration",
        url: "https://www.firstinspires.org/programs/cost-and-registration",
      },
      {
        title: "FIRST: BIOCORE events for 2027",
        url:
          "https://www.firstinspires.org/community-blog/2026-biocore-events-for-2027",
      },
      {
        title: "Chezy Champs (event site)",
        url: "https://chezychamps.com/",
      },
    ],
  },
  {
    id: "fll-ages-5-to-16-no-discover",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Two lessons said FLL starts at age 4 and still listed FLL Discover as a division",
    affects: [
      {
        title: "The FIRST Progression: FLL, FTC, and FRC",
        path:
          "/guides/getting-started/what-first-and-frc-are/first-progression-fll-ftc-frc",
      },
      {
        title: "What Is FIRST?",
        path: "/guides/getting-started/what-first-and-frc-are/what-is-first",
      },
    ],
    raised:
      "Two getting-started lessons said FIRST LEGO League covers ages 4 to 16 (grades PreK-8) and listed Discover, the LEGO DUPLO division, alongside Explore and Challenge. FIRST's FLL page lists ages 5 to 16, grades K-8, and the 2026-2027 BIOGLOW season has no Discover division: it runs Explore and Challenge as a Founders Edition, plus a Future Edition. The progression lesson's takeaway and quiz repeated the age 4 starting point.",
    outcome:
      "Both lessons now say FLL covers ages 5 to 16 (grades K-8) with Explore, Challenge and a Future Edition, and give FIRST's overall range as roughly 5 to 18. The progression lesson keeps Discover only as the LEGO DUPLO division from past seasons.",
    quote:
      "Explore and Challenge divisions, plus a Future Edition, for younger students (grades K-8 / ages 5-16)",
    sources: [
      {
        title: "FIRST: FIRST LEGO League",
        url: "https://www.firstinspires.org/programs/fll/",
      },
    ],
  },
  {
    id: "faq-headings-and-small-fixes-dec-9",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Five articles had broken FAQ headings, and two lessons had small grammar and punctuation slips",
    affects: [
      {
        title: "Automate Outreach Data with The Blue Alliance API",
        path:
          "/guides/impact-award/worked-examples-and-mini-projects/automate-data-with-tba-api",
      },
      {
        title: "How an FRC Match Is Structured",
        path: "/guides/drive-team/prerequisites/how-an-frc-match-is-structured",
      },
      {
        title: "FRC 2027 BIOCORE: Everything We Know Before Kickoff",
        path: "/blog/frc-2027-biocore",
      },
      {
        title: "How to Pass FRC Robot Inspection: Full Walkthrough",
        path: "/blog/frc-inspection-checklist-guide",
      },
      {
        title: "FRC Status Lights & Blink Codes: The Complete Decoder",
        path: "/blog/frc-status-lights-and-error-codes",
      },
      {
        title: "FRC Swerve Module Offsets: Calibration & Backwards Wheels",
        path: "/blog/frc-swerve-module-offsets-calibration",
      },
      {
        title: "WPILib Won't Deploy: Every Cause and How to Fix It",
        path: "/blog/frc-wpilib-deploy-troubleshooting",
      },
    ],
    raised:
      "Eight articles each had two FAQ questions with broken markdown: one question ended in two stray asterisks, and another was written as an unclosed bold line instead of a heading. The page showed the loose asterisks, and the FAQ data the site builds for search engines folded the bold-line question into the answer above it. Five of those articles are listed here. The grants, offseason events and mentor guide articles are listed with the November 29 entry, since the same edits fixed them. Separately, a Blue Alliance API mini-project quiz asked \"Why does anchoring numeric claims to The Blue Alliance matters for Impact judging?\", and the match structure lesson's teleop line got a punctuation cleanup.",
    outcome:
      "The broken questions in all eight articles are now proper headings, so each one shows cleanly and counts as its own question. The quiz question now reads \"matter\". No facts changed in this entry.",
  },
  {
    id: "onshape-ctre-and-cost-links-dec-9",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Nine links on seven pages went through redirects, a login page or pinned 2025 docs",
    affects: [
      {
        title:
          "Mini-Project 5: CAN Device Bring-Up with Tuner X and the Hardware Client",
        path:
          "/guides/electrical-wiring/worked-examples-mini-projects/can-device-bring-up",
      },
      {
        title: "What an FRC Team Costs",
        path:
          "/guides/business-operations/budgeting-finance-fundraising/what-an-frc-team-costs",
      },
      {
        title: "Mini-Project 4: A Lightened Structural Plate",
        path:
          "/guides/cad-design/worked-examples-mini-projects/lightened-structural-plate",
      },
      {
        title: "Browser-Based FEA: Weight-Optimizing Real Structures",
        path:
          "/guides/cad-design/advanced-techniques-case-studies/fea-weight-optimization",
      },
      {
        title: "Mate & Assembly Failures: Why Parts Float, Spin, or Won't Move",
        path:
          "/guides/cad-design/common-mistakes-troubleshooting/mate-assembly-failures",
      },
      {
        title:
          "Configurations vs. Parametric Variables: Designing One Model, Many Robots",
        path:
          "/guides/cad-design/advanced-techniques-case-studies/configurations-vs-variables",
      },
      {
        title: "FRC Onshape Tutorial: How to CAD Your First Robot Part",
        path: "/blog/frc-onshape-tutorial",
      },
    ],
    raised:
      "Onshape moved its help pages into new folders, so seven Onshape help links on five CAD pages (sketch, extrude, mates, simulation and configurations) only worked through redirects. The team cost lesson listed a team's own FRC fees page as a resource, and that page now redirects to a login screen. The CAN bring-up mini-project linked CTRE's Tuner X Device Details page in the 2025 docs instead of the current ones.",
    outcome:
      "The Onshape links now go straight to each page's new address, the CTRE link points at the stable docs, and the cost lesson's resource is now FIRST's Median Team Budget for FRC (Rev. July 2026).",
    sources: [
      {
        title: "FIRST: Median Team Budget for FRC (Rev. July 2026, PDF)",
        url:
          "https://info.firstinspires.org/hubfs/web/program/frc/resources/example-budget.pdf",
      },
    ],
  },
  {
    id: "impact-award-video-length-and-2027-leftovers",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Impact Award pages called the optional video 3 minutes and framed the Documentation Form rules as 2026-only",
    affects: [
      {
        title: "The Presentation, Interview, and Video",
        path: "/guides/impact-award/presentation-interview-and-video",
      },
      {
        title: "Producing the Optional 1 to 3 Minute Video",
        path: "/guides/impact-award/presentation-interview-and-video/the-video",
      },
      {
        title: "Writing the Executive Summaries (Retired for 2027)",
        path:
          "/guides/impact-award/building-the-written-submission/writing-executive-summaries",
      },
      {
        title: "Structuring the 7-Minute Presentation",
        path:
          "/guides/impact-award/presentation-interview-and-video/the-presentation",
      },
      {
        title: "Mini-Project: Assemble a Bulletproof Documentation Form",
        path:
          "/guides/impact-award/worked-examples-and-mini-projects/assemble-documentation-form",
      },
    ],
    raised:
      "A few 2026 leftovers survived the December 8 Impact Award update. The video lesson's title and its module overview called it the \"optional 3-minute video\", but FIRST's rule is no shorter than 1 minute and no longer than 3. The retired executive summaries lesson said the portal \"enforces the character cap strictly\" as if that format were still in use, and a presentation quiz still talked about a single essay. The Documentation Form mini-project framed the portal process as a 2026 rule, didn't say where the file has to be hosted, and only said to build it \"in February\".",
    outcome:
      "The lesson is now \"Producing the Optional 1 to 3 Minute Video\" and the module overview matches. The executive summaries lesson gives the 2026 limit (500 characters per answer) next to the 2027 one (4,000 per essay), and the quiz talks about the three essays. The Documentation Form mini-project says the process is unchanged for 2027, that the form goes in as a public Dropbox, Box or Google Drive link whose URL can't be changed once submitted, and that the link is due February 11, 2027 at 3:00 PM ET with the file final a week before each event.",
    quote:
      "That's unchanged for 2027, so this is a deliverable you assemble in advance",
    sources: [
      {
        title: "FIRST: Submitted Awards (FIRST Impact Award section)",
        url:
          "https://www.firstinspires.org/resources/library/frc/submitted-awards",
      },
      {
        title: "FIRST: FIRST Impact Award Refresh (August 28, 2026)",
        url:
          "https://www.firstinspires.org/community-blog/2026-first-impact-award-refresh",
      },
      {
        title: "FIRST: Judging the FIRST Impact Award (Rev. Sep. 2026, PDF)",
        url:
          "https://www.firstinspires.org/hubfs/web/program/frc/awards/fia-judging-guidelines.pdf",
      },
      {
        title:
          "Internet Archive: FIRST Submitted Awards page as of August 19, 2026 (2026 limits)",
        url:
          "https://web.archive.org/web/20260819025116/https://www.firstinspires.org/resources/library/frc/submitted-awards",
      },
    ],
  },
  {
    id: "impact-award-advancement-and-chairmans-name",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Impact Award lessons misdated the Chairman's Award rename and said Regional winners advance automatically",
    affects: [
      {
        title: "The Impact Award as a Multi-Year Storytelling Discipline",
        path:
          "/guides/media-outreach/advanced-techniques-case-studies/impact-award-storytelling",
      },
      {
        title: "Automate Outreach Data with The Blue Alliance API",
        path:
          "/guides/impact-award/worked-examples-and-mini-projects/automate-data-with-tba-api",
      },
      {
        title: "Case Studies in Advancement: From District to the Hall of Fame",
        path:
          "/guides/impact-award/advanced-techniques-and-case-studies/advancement-to-hall-of-fame-case-studies",
      },
    ],
    raised:
      "The Hall of Fame case-study lesson said \"a Regional Impact Award winner advances to Championship.\" Under section 12.2.1 of FIRST's 2026 Game Manual, a Regional winner that doesn't qualify through a direct slot or the Regional Pool is offered a remote interview instead. The same lesson's takeaway and a Blue Alliance API mini-project said the award was renamed in 2022, but FIRST used the Chairman's Award name through 2022 and the FIRST Impact Award name from 2023. The lesson's list of recent Championship winners stopped at 2025 without saying so, and the storytelling lesson said the 8-year Hall of Fame pre-qualification window applies \"currently\", while FIRST's eligibility page still describes the 2026 Championship.",
    outcome:
      "The case-study lesson now explains the remote interview, labels its winners list 2023 to 2025 and notes that FIRST's Hall of Fame page lists the 2026 winner. Both rename mentions say the award was called the Chairman's Award through 2022, and the storytelling lesson ties the 8-year window to the 2026 Championship.",
    quote:
      "FIRST offers it a remote interview so it can still win at Championship.",
    sources: [
      {
        title: "FIRST: Submitted Awards (FIRST Impact Award section)",
        url:
          "https://www.firstinspires.org/resources/library/frc/submitted-awards",
      },
      {
        title: "FIRST: Hall of Fame",
        url: "https://www.firstinspires.org/resources/library/frc/hall-of-fame",
      },
      {
        title: "FIRST: Championship Eligibility",
        url:
          "https://www.firstinspires.org/resources/library/frc/championship-eligibility",
      },
    ],
  },
  {
    id: "safety-manager-replaces-ul-safety-advisor",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Safety lessons still named the retired UL Safety Advisor role and tied Safety Managers to UL Solutions",
    affects: [
      {
        title: "Common Safety Mistakes & Troubleshooting",
        path: "/guides/safety/safety-common-mistakes-troubleshooting",
      },
      {
        title: "Safety Worked Examples & Mini-Projects",
        path: "/guides/safety/safety-worked-examples-mini-projects",
      },
      {
        title:
          "Safety Managers, the Safety All Star, and the Safety Animation Award",
        path:
          "/guides/safety/culture-and-roles/safety-managers-and-recognition",
      },
      {
        title: "Mini-Project: Run a Mock Pit Safety Inspection",
        path:
          "/guides/safety/safety-worked-examples-mini-projects/mock-pit-safety-inspection",
      },
      {
        title: "Pit and Shop Conduct Mistakes That Hurt Your Judging",
        path:
          "/guides/safety/safety-common-mistakes-troubleshooting/pit-shop-conduct-mistakes",
      },
      {
        title: "Incident Investigation and Root-Cause Analysis",
        path:
          "/guides/safety/safety-advanced-engineering-case-studies/incident-investigation-root-cause",
      },
      {
        title: "Mini-Project: A Battery Management & Logging System",
        path:
          "/guides/safety/safety-worked-examples-mini-projects/battery-management-logging-system",
      },
      {
        title: "Mini-Project: Assemble a Competition Pit Safety Kit",
        path:
          "/guides/safety/safety-worked-examples-mini-projects/competition-pit-safety-kit",
      },
    ],
    raised:
      "Several safety lessons, their quizzes and two module overviews told teams to get ready for a \"UL Safety Advisor\" visit, and the Safety Managers lesson said event Safety Managers are \"supported by UL Solutions\". The December 8 safety update didn't catch these. The Safety Advisor title isn't in the 2024-25, Rev. Oct. 2025 or Rev. Sep. 2026 Safety Manuals, which all use Safety Managers, and neither the Rev. Sep. 2026 manual nor FIRST's Safety Manager volunteer page mentions UL Solutions.",
    outcome:
      "These pages now say Safety Manager (or event Safety Manager) throughout, including the quizzes, takeaways and a resource title, and describe Safety Managers as event volunteers.",
    quote:
      "The best preparation for a Safety Manager's visit is to inspect yourselves before they do.",
    sources: [
      {
        title: "FIRST: Safety Manual (Rev. Sep. 2026, PDF)",
        url:
          "https://www.firstinspires.org/hubfs/web/program/all/safety-manual.pdf",
      },
      {
        title: "FIRST: Safety Manager (event volunteer role)",
        url:
          "https://www.firstinspires.org/community/volunteers/roles/safety-manager",
      },
    ],
  },
  {
    id: "safety-manual-carts-and-flammables-sep-2026",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Two safety lessons still followed the Rev. Oct. 2025 Safety Manual on carts and flammable materials",
    affects: [
      {
        title: "Safe Robot Lifting, Handling, and Transport",
        path: "/guides/safety/events-and-program/robot-lifting-and-transport",
      },
      {
        title: "Stored Energy, Soldering, and Chemical Safety",
        path: "/guides/safety/ppe-and-shop-safety/stored-energy-and-chemicals",
      },
    ],
    raised:
      "The lifting and transport lesson said a Safety Manager can require an unsafe cart to be made safe. In the Rev. Sep. 2026 Safety Manual (section 5.2) that call belongs to the FTA. The stored-energy lesson's takeaway still said to never use highly flammable materials at events, a line the Rev. Sep. 2026 manual dropped. Section 3.6 now only says to store flammable chemicals in non-flammable storage when they aren't in use.",
    outcome:
      "The transport lesson now says a cart the FTA flags as unsafe must be made safe before it's used. The takeaway gives the storage rule and keeps flammables away from events as smart practice, not a rule.",
    quote:
      "If the FTA (FIRST Technical Advisor) flags a cart as unsafe, it must be made safe before it can be used.",
    sources: [
      {
        title: "FIRST: Safety Manual (Rev. Sep. 2026, PDF)",
        url:
          "https://www.firstinspires.org/hubfs/web/program/all/safety-manual.pdf",
      },
    ],
  },
  {
    id: "grants-2026-27-nasa-gene-haas-portal",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Grant lessons still described NASA's, Gene Haas's and FIRST's 2025-2026 grant cycles",
    affects: [
      {
        title: "Business, Operations & Fundraising",
        path: "/guides/business-operations",
      },
      {
        title: "The NASA FRC Sponsorship Grant",
        path:
          "/guides/business-operations/first-grants-and-programs/nasa-frc-sponsorship-grant",
      },
      {
        title: "Sponsorships and Grants",
        path:
          "/guides/business-operations/budgeting-finance-fundraising/sponsorships-and-grants",
      },
      {
        title: "Gene Haas, Intuitive & Foundation Grants",
        path:
          "/guides/business-operations/first-grants-and-programs/gene-haas-intuitive-foundation-grants",
      },
      {
        title: "Mini-Project 3: A Grant Pipeline & Deadline Tracker",
        path:
          "/guides/business-operations/worked-examples-business-toolkit/mini-project-grant-tracker",
      },
      {
        title: "The FIRST Team Grant Opportunities Portal",
        path:
          "/guides/business-operations/first-grants-and-programs/first-team-grant-portal",
      },
      {
        title:
          "How Much Does an FRC Team Cost? A Rookie Season Budget Worksheet",
        path: "/blog/frc-team-budget-worksheet",
      },
      {
        title: "Every FRC Grant for the 2027 Season: Deadlines & Amounts",
        path: "/blog/frc-grants",
      },
    ],
    raised:
      "The NASA lesson described the 2025-2026 cycle: two eligibility categories, a September 30, 2025 deadline and a rule that selected teams put \"NASA\" in their team name. NASA's 2026-2027 cycle, for the 2027 season, added a New Veteran category and dropped the team-name rule. It closed September 30, 2026, and NASA posted awards November 9, 2026. The Gene Haas Foundation link (ghaasfoundation.org/apply-now) returned a 404, and no lesson said the foundation isn't funding new applicants or rookie teams for 2026/2027. The grant portal lesson listed 2025-2026 grants and deadlines and missed FIRST's 2027 change that lets awarded grant money cover more than registration. The Boeing grant was described as for teams with Boeing employee mentors. The budget worksheet article still described NASA's 2026 cycle in the present tense, and the grants article's FAQ said NASA hadn't published a 2027 application page.",
    outcome:
      "The NASA and sponsorship lessons now describe the 2026-2027 cycle: Rookie, New Veteran and Year-Two teams, no veteran grants, a school support letter and no team-name rule. Gene Haas links go to its Manufacturing Competition Grants page, with the May 1 opening and the 2026/2027 limits. The portal lesson lists the 2026-2027 FRC grants as closed, explains the new grant rules and says the Boeing grant takes an employee or retiree mentor. The business department's sources now link NASA's 2026-2027 page and FIRST's 2026-2027 pricing post.",
    quote:
      "The 2026-season directions also required \"NASA\" in the team's official name; the 2027-season directions don't.",
    sources: [
      {
        title:
          "NASA: 2026-2027 FRC Sponsorship Grants (directions for the 2027 season)",
        url: "https://robotics.nasa.gov/2026-2027-frc-sponsorship-grants/",
      },
      {
        title: "NASA: 2027 FIRST Robotics Competition grant awards",
        url:
          "https://robotics.nasa.gov/2027-nasas-first-robotics-competition-grant-awards/",
      },
      {
        title: "Gene Haas Foundation: Manufacturing Competition Grants",
        url: "https://www.ghaasfoundation.org/mfgcomp",
      },
      {
        title: "FIRST: Team Grant Opportunities",
        url: "https://www.firstinspires.org/programs/team-grant-opportunities",
      },
      {
        title:
          "FIRST: 2026-2027 Season Pricing and Registration Updates (May 27, 2026)",
        url:
          "https://www.firstinspires.org/community-blog/2026-2027-season-pricing-and-registration-updates",
      },
    ],
  },
  {
    id: "fees-2026-27-district-and-championship",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Cost lessons said district fees weren't published and left out the 2027 Championship fee",
    affects: [
      {
        title: "Registration & Event Fees in Detail",
        path:
          "/guides/business-operations/understanding-the-cost/registration-and-event-fees",
      },
      {
        title: "What FRC Actually Costs: The Big Picture",
        path:
          "/guides/business-operations/understanding-the-cost/what-frc-actually-costs",
      },
      {
        title: "Mini-Project 1: A Working Season Budget Model",
        path:
          "/guides/business-operations/worked-examples-business-toolkit/mini-project-season-budget-model",
      },
      {
        title: "Budgeting 101: Income, Expenses, and Cash Flow",
        path:
          "/guides/business-operations/prerequisites/budgeting-101-income-expenses-cash-flow",
      },
    ],
    raised:
      "Two cost lessons said extra district events and the District Championship are priced by each district. FIRST's cost page now lists 2026-2027 prices: $1,000 for each additional U.S. district event (due January 21, 2027) and $4,000 for a District Championship. The season budget mini-project used a $5,000 placeholder for Championship and said FIRST publishes no fixed fee, but FIRST's cost page sets 2027 FRC Championship registration at $6,000. A budgeting quiz had its $6,500 registration bill due in January, though the lesson says registration is due in the fall and the 2027 season payment was due in November. Three lessons also linked FIRST's 2025-2026 pricing post.",
    outcome:
      "The lessons now give the $1,000, $4,000 and $6,000 figures (with FIRST Israel, FIRST Ontario and the Pacific Northwest still to be announced), the budget model's Championship row uses 6000 and adds a District Championship row, the quiz says November, and the pricing links go to FIRST's 2026-2027 post.",
    quote:
      "FIRST's cost page sets 2027 FIRST Championship registration at $6,000.",
    sources: [
      {
        title: "FIRST: Cost and Registration",
        url: "https://www.firstinspires.org/programs/cost-and-registration",
      },
      {
        title:
          "FIRST: 2026-2027 Season Pricing and Registration Updates (May 27, 2026)",
        url:
          "https://www.firstinspires.org/community-blog/2026-2027-season-pricing-and-registration-updates",
      },
    ],
  },
  {
    id: "electrical-rule-numbers-2026-manual",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Electrical lessons cited rule numbers like R601 and R609 without saying they come from the 2026 manual",
    affects: [
      {
        title: "Electrical & Wiring",
        path: "/guides/electrical-wiring",
      },
      {
        title: "What Is the FRC Control System?",
        path:
          "/guides/electrical-wiring/control-system-components/what-is-the-frc-control-system",
      },
      {
        title: "Mini-Project 1: A Single-Motor Test Stand from Battery to Spin",
        path:
          "/guides/electrical-wiring/worked-examples-mini-projects/single-motor-test-stand",
      },
      {
        title: "Battery & Electrical Safety",
        path:
          "/guides/electrical-wiring/power-battery-breakers/battery-and-electrical-safety",
      },
      {
        title: "The 12V SLA Battery and Anderson Connectors",
        path:
          "/guides/electrical-wiring/power-battery-breakers/battery-and-anderson-connectors",
      },
      {
        title: "Branch Circuit Breakers and Fuses",
        path:
          "/guides/electrical-wiring/power-battery-breakers/branch-circuit-breakers",
      },
      {
        title: "Wire Gauge Selection by Current (AWG)",
        path:
          "/guides/electrical-wiring/power-battery-breakers/wire-gauge-selection",
      },
      {
        title: "Mini-Project 4: A Switchable Channel for Lights and Vision",
        path:
          "/guides/electrical-wiring/worked-examples-mini-projects/switchable-channel-project",
      },
      {
        title: "Battery Management Like a Pro Team",
        path:
          "/guides/electrical-wiring/advanced-techniques-case-studies/battery-management-program",
      },
      {
        title: "Case Study: Powering a Four-Kraken Swerve Drive",
        path:
          "/guides/electrical-wiring/advanced-techniques-case-studies/case-study-swerve-power",
      },
      {
        title: "The Legal Wiring Rules (Game Manual)",
        path:
          "/guides/electrical-wiring/connections-rules-troubleshooting/legal-wiring-rules",
      },
      {
        title: "Brownouts: Why the Robot Goes Limp",
        path:
          "/guides/electrical-wiring/common-mistakes-troubleshooting/diagnosing-brownouts",
      },
      {
        title: "Connection Mistakes: WAGOs, Crimps, and Strip Lengths",
        path:
          "/guides/electrical-wiring/common-mistakes-troubleshooting/connection-mistakes",
      },
      {
        title: "Crimping and Connectors Done Right",
        path:
          "/guides/electrical-wiring/connections-rules-troubleshooting/crimping-and-connectors",
      },
      {
        title: "The Main 120A Breaker",
        path:
          "/guides/electrical-wiring/power-battery-breakers/main-120a-breaker",
      },
    ],
    raised:
      "The Electrical & Wiring department and 14 of its lessons cited Game Manual rules by number with no year, including in quiz questions and takeaways: R601 (one battery), R607 (insulation), R609 (6 AWG on the battery path), R612 (the main breaker), R610 and R619 to R622 (circuit protection and wire gauge), and the whole R601-R626 and R709 range. Those numbers come from Section 8 of the 2026 Game Manual. The 2027 BIOCORE manual doesn't come out until Kickoff on January 9, 2027, so they can't be checked against it yet.",
    outcome:
      "Every rule number on these pages is now labeled as 2026 Game Manual numbering. The rules and values themselves didn't change.",
    quote: "Wire gauge here is mandated by rule R609 in the 2026 Game Manual",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
      {
        title: "FIRST: Programs calendar (2027 Kickoff, January 9, 2027)",
        url: "https://www.firstinspires.org/programs/calendar",
      },
    ],
  },
  {
    id: "systemcore-roborio-titles-dec-2026",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Two roboRIO titles and two control system lines still read as if the roboRIO were current",
    affects: [
      {
        title: "Systemcore and the roboRIO: The Robot's Brain",
        path: "/guides/electrical-wiring/control-system-components/the-roborio",
      },
      {
        title:
          "The roboRIO 2.0: Imaging, Setup & Managing FRC's Robot Brain Through 2026",
        path: "/blog/frc-roborio-guide",
      },
      {
        title:
          "The FRC Control System Explained: Systemcore, PDH, Radio, and Everything Between",
        path: "/blog/frc-control-system-explained",
      },
      {
        title: "SystemCore: FRC's New 2027 Control System Explained",
        path: "/blog/frc-systemcore",
      },
    ],
    raised:
      "The electrical lesson titled \"The roboRIO: The Robot's Brain\" already opened with a Systemcore section, and the roboRIO guide's title presented it as FRC's current robot brain. Systemcore is required for the 2027 season and is the only legal main robot controller at official 2027 events. The SystemCore article also called the roboRIO \"the system you will compete with through the end of the 2026 season\", and the control system article said the radio lesson pins down how the radio must be powered \"for the current season\", though that lesson covers the 2026 rules.",
    outcome:
      "The lesson is now \"Systemcore and the roboRIO: The Robot's Brain\" and the article is \"The roboRIO 2.0: Imaging, Setup & Managing FRC's Robot Brain Through 2026\". Their addresses didn't change. The SystemCore article says teams competed with the roboRIO through the 2026 season, and the control system article says the radio lesson covers the 2026 rules.",
    quote: "Systemcore and the roboRIO: The Robot's Brain",
    sources: [
      {
        title: "FIRST: Systemcore Pricing and Availability",
        url:
          "https://www.firstinspires.org/community-blog/2026-systemcore-pricing-and-availability",
      },
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "rebuilt-numbers-point-to-2027-manual",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Match length, foul and robot size numbers sent readers to the 2026 REBUILT manual as if it were current",
    affects: [
      {
        title: "How an FRC Match Is Structured",
        path: "/guides/drive-team/prerequisites/how-an-frc-match-is-structured",
      },
      {
        title: "Project 5: The One-Page Pre-Match Strategy Brief",
        path:
          "/guides/drive-team/worked-examples-mini-projects/project-pre-match-brief",
      },
      {
        title: "Playing and Surviving Defense in Eliminations",
        path:
          "/guides/drive-team/advanced-strategy-case-studies/defense-in-eliminations",
      },
      {
        title: "Inspection-Day Failures: Bumpers, Size, and Weight",
        path:
          "/guides/getting-started/common-mistakes-troubleshooting/inspection-failures",
      },
      {
        title: "Ranking Points Drive Your Match Goals",
        path:
          "/guides/drive-team/advanced-strategy-case-studies/ranking-points-strategy",
      },
      {
        title: "How a Match Works: Auto, Teleop, and Endgame",
        path:
          "/guides/getting-started/the-season-and-the-game/how-a-match-works",
      },
      {
        title: "Why FRC Teams CAD Their Robots",
        path:
          "/guides/cad-design/getting-started-cad-and-the-design-process/why-frc-teams-cad",
      },
      {
        title: "Joining an FRC Team: Your First-Season Survival Guide",
        path: "/blog/joining-your-first-frc-team",
      },
      {
        title:
          "FRC Scouting Sheet Template: Printable Paper Sheet + Google Form to Sheets Setup",
        path: "/blog/frc-scouting-sheet-template",
      },
    ],
    raised:
      "These pages told readers to check \"this year's\" or \"the current 2026 REBUILT\" Game Manual for auto length, match length, the pin limit, foul values, bonus ranking point thresholds and robot size and weight limits. With the 2026 season over, that points people at last season's rules. The match lesson's summary also gave 2 minutes 30 seconds, which was 2025's length, while the lesson itself said 2:40.",
    outcome:
      "The numbers stay as clearly labeled 2026 REBUILT examples (a 20-second auto, 2:40 matches, the 110 in perimeter and 115 lb weight limit), and each page says BIOCORE's 2027 numbers come with its Game Manual at Kickoff on January 9, 2027. The match lesson's summary now says 2 minutes 40 seconds in 2026.",
    quote:
      "BIOCORE's 2027 auto length comes with its Game Manual at Kickoff on January 9, 2027.",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
      {
        title: "FIRST: Programs calendar (2027 Kickoff, January 9, 2027)",
        url: "https://www.firstinspires.org/programs/calendar",
      },
    ],
  },
  {
    id: "rebuilt-examples-labeled-2026",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Strategy, scouting and programming lessons described REBUILT as the current game",
    affects: [
      {
        title: "Advanced Techniques & Case Studies",
        path: "/guides/getting-started/advanced-techniques-case-studies",
      },
      {
        title: "Project 5: A One-Button Autonomous Routine",
        path:
          "/guides/getting-started/worked-examples-mini-projects/one-button-autonomous",
      },
      {
        title: "Project 2: A Drivetrain That Survives a Whole Match",
        path:
          "/guides/drive-team/worked-examples-mini-projects/project-survivable-drivetrain",
      },
      {
        title: "Project 3: Build a Paper + Spreadsheet Scouting System",
        path:
          "/guides/drive-team/worked-examples-mini-projects/project-scouting-system",
      },
      {
        title: "In-Match Strategy and Communication",
        path:
          "/guides/scouting-strategy/strategy-picklists-and-match-play/in-match-communication",
      },
      {
        title: "Closed-Loop Control: PID + Feedforward for a Consistent Shot",
        path:
          "/guides/getting-started/advanced-techniques-case-studies/pid-feedforward-shooter",
      },
      {
        title: "Swerve Drive: Omnidirectional Movement with YAGSL",
        path:
          "/guides/getting-started/advanced-techniques-case-studies/swerve-drive-yagsl",
      },
      {
        title:
          "Data-Driven Strategy: Scouting, EPA/OPR, and Alliance Selection",
        path:
          "/guides/getting-started/advanced-techniques-case-studies/data-driven-strategy",
      },
      {
        title: "Ideal Alliance Strategy and How to Disrupt It",
        path:
          "/guides/drive-team/advanced-strategy-case-studies/ideal-alliance-strategy",
      },
      {
        title: "Project 4: Pull Live OPR & EPA Data with Python",
        path:
          "/guides/drive-team/worked-examples-mini-projects/project-tba-statbotics-data",
      },
      {
        title: "Project 4: Build a Fuel Launcher for REBUILT",
        path:
          "/guides/getting-started/worked-examples-mini-projects/build-fuel-launcher",
      },
      {
        title:
          "Mini-Project 5: Auto-Pull Match Results from The Blue Alliance API",
        path:
          "/guides/media-outreach/worked-examples-mini-projects/blue-alliance-api-match-results",
      },
      {
        title:
          "Mini-Project 4: Auto-Generate a Sponsor Impact Report from The Blue Alliance API",
        path:
          "/guides/business-operations/worked-examples-business-toolkit/mini-project-sponsor-impact-report-tba",
      },
    ],
    raised:
      "A dozen lessons and a module overview used 2026's REBUILT in the present tense with no sign it's last season's game, for example \"REBUILT gives robots a 20-second autonomous period\" and scouting sheets \"tailored to REBUILT scoring\". Two Blue Alliance API mini-projects also pulled year-2026 data while calling it \"this season\".",
    outcome:
      "These pages keep REBUILT as the worked example but label it 2026 and use the past tense. The scouting project says to swap in BIOCORE's scoring after Kickoff on January 9, 2027, and the API projects say 2026 and tell readers to use 2027 for this season.",
    quote:
      "2026's REBUILT gave robots a 20-second autonomous period at the start of each match.",
    sources: [
      {
        title: "FIRST: 2026 FRC Game Manual (REBUILT, PDF)",
        url:
          "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
      {
        title: "The Blue Alliance: API v3 documentation",
        url: "https://www.thebluealliance.com/apidocs/v3",
      },
      {
        title: "FIRST: Programs calendar (2027 Kickoff, January 9, 2027)",
        url: "https://www.firstinspires.org/programs/calendar",
      },
    ],
  },
  {
    id: "registration-payment-extended-nov-29-kitbot-list",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Pages missed FIRST's November 29 payment extension and the 2027 KitBot shopping list",
    affects: [
      {
        title: "Registration & Event Fees in Detail",
        path:
          "/guides/business-operations/understanding-the-cost/registration-and-event-fees",
      },
      {
        title: "FRC 2027 BIOCORE: Everything We Know Before Kickoff",
        path: "/blog/frc-2027-biocore",
      },
      {
        title: "The 2027 FRC Season Calendar: Every Deadline & Fee",
        path: "/blog/frc-2027-season-calendar",
      },
      {
        title: "Every FRC Grant for the 2027 Season: Deadlines & Amounts",
        path: "/blog/frc-grants",
      },
    ],
    raised:
      "FIRST moved the initial event registration payment and the kit option and Kickoff Kit shipping deadline from November 17 to November 29, 2026, but four pages still gave November 17 as the deadline. The BIOCORE article told readers to watch for the 2027 KitBot list, which FIRST posted on December 9, 2026. The season calendar also said Kickoff Kits start shipping in December and that FIRST hadn't published the 2027 opt-out voucher values. FIRST says kits shipped directly to teams don't go out until after Kickoff, and its Kit of Parts page lists the vouchers.",
    outcome:
      "The pages now give November 17 as the original deadline and November 29 as the extended one. The BIOCORE article sums up the KitBot shopping list (plywood, 3D-printed or PVC spacers, foam noodles, red and blue fabric, and tape), and the calendar gives the vouchers ($450 AndyMark for the drive base, $125 AndyMark plus $125 REV for the Black Tote, expiring May 28, 2027) and says direct kit shipments go out after Kickoff.",
    quote:
      "Initial payment was due November 17, 2026, and FIRST later extended it to November 29, 2026.",
    sources: [
      {
        title: "FIRST: 2027 KitBot Shopping List (December 9, 2026)",
        url:
          "https://www.firstinspires.org/community-blog/2026-kitbot-shopping-list-for-2027",
      },
      {
        title:
          "FIRST: FRC team email, November 19, 2026 (payment extended through November 29)",
        url: "https://info.firstinspires.org/frc-blast-11-19-26",
      },
      {
        title: "FIRST: Systemcore On-Sale Date Update",
        url:
          "https://www.firstinspires.org/community-blog/2026-systemcore-on-sale-date-update",
      },
      {
        title: "FIRST: FRC Kit of Parts",
        url: "https://www.firstinspires.org/resources/library/frc/kit-of-parts",
      },
      {
        title: "FIRST: FRC Game and Season",
        url: "https://www.firstinspires.org/programs/frc/game-and-season",
      },
    ],
  },
  {
    id: "fall-2026-windows-marked-past",
    date: "2026-12-09",
    status: "corrected",
    summary: "Season articles still listed fall 2026 windows as upcoming",
    affects: [
      {
        title: "Building a Winning Submission",
        path:
          "/guides/business-operations/first-impact-award/building-a-winning-submission",
      },
      {
        title:
          "The FRC Preseason Training Plan: A Week-by-Week Guide from September to Kickoff",
        path: "/blog/frc-preseason-training-plan",
      },
      {
        title: "FRC Offseason Events Fall 2026: The Full Calendar",
        path: "/blog/frc-offseason-events",
      },
      {
        title: "FRC 2027 BIOCORE: Everything We Know Before Kickoff",
        path: "/blog/frc-2027-biocore",
      },
      {
        title: "The 2027 FRC Season Calendar: Every Deadline & Fee",
        path: "/blog/frc-2027-season-calendar",
      },
    ],
    raised:
      "These pages still said the Kit and Kickoff selection window runs September 24 to November 17, that Round 1 preferencing opens September 24 and Inter-District registration opens November 5, that the pre-kickoff virtual kit releases November 12, that MySite roll-over is December 1 and that the Impact Award window opens October 29. The BIOCORE article also said BIOBUZZ hadn't been released, that frc-events listed no 2027 season and that a Netherlands Regional was only planned. The season calendar called NASA \"the big open question\" in a paragraph that already said NASA had run its 2026-2027 cycle.",
    outcome:
      "These lines are now in the past tense. The BIOCORE article notes BIOBUZZ's September 12 reveal, the 2027 season on frc-events and the new Western Europe Regional in Eindhoven in Week 5, and its update log has a December 9 entry. The Impact Award lines say the window opened October 29 and closes February 11, 2027 at 3:00 PM ET.",
    quote:
      "FIRST has since published its new and returning event list, including the new Western Europe Regional in Eindhoven, Netherlands, in Week 5.",
    sources: [
      {
        title: "FIRST: Programs calendar (2027 Kickoff, January 9, 2027)",
        url: "https://www.firstinspires.org/programs/calendar",
      },
      {
        title: "FIRST: BIOCORE events for 2027",
        url:
          "https://www.firstinspires.org/community-blog/2026-biocore-events-for-2027",
      },
      {
        title: "FIRST: FRC Events, 2027 season",
        url: "https://frc-events.firstinspires.org/2027",
      },
      {
        title: "FIRST: Kickoff of BIOBUZZ is almost here",
        url:
          "https://www.firstinspires.org/community-blog/kickoff-of-biobuzz-is-almost-here",
      },
      {
        title: "FIRST: FIRST Impact Award Resources",
        url:
          "https://www.firstinspires.org/resources/library/frc/fia-resources",
      },
    ],
  },
  {
    id: "advantagescope-beta-library-matrix-revlib-2026",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "AdvantageScope's 2027 beta, the Systemcore library matrix and REVLib 2026 firmware",
    affects: [
      {
        title:
          "Mini-Project 5: CAN Device Bring-Up with Tuner X and the Hardware Client",
        path:
          "/guides/electrical-wiring/worked-examples-mini-projects/can-device-bring-up",
      },
      {
        title: "CAN Bus Failures: Intermittent Devices and Dropped Comms",
        path:
          "/guides/electrical-wiring/common-mistakes-troubleshooting/can-bus-failures",
      },
      {
        title: "AdvantageScope: Logging and Reviewing FRC Robot Data",
        path: "/blog/frc-advantagescope-guide",
      },
      {
        title: "SystemCore: FRC's New 2027 Control System Explained",
        path: "/blog/frc-systemcore",
      },
    ],
    raised:
      "The AdvantageScope article didn't mention the first AdvantageScope 2027 beta (v27.0.0-beta-1, released in late November 2026), which changes how you connect to a Systemcore. The SystemCore article described only an old snapshot of the SystemcoreTesting library matrix, when two libraries had builds for the newest WPILib alpha; by December every library in it lists one. Two CAN lessons tied SPARK firmware to REVLib 2025, while REVLib 2026 is the current release and warns about SPARK devices that aren't on 2026 firmware.",
    outcome:
      "The AdvantageScope article says the 2027 beta defaults to robot.local, downloads Systemcore logs over SFTP and has Systemcore USB and Wi-Fi address shortcuts. The SystemCore article dates the old snapshot to mid-June 2026, lists the December builds (including CTRE Phoenix 6 v26.70.0-alpha-2) and still says to check vendor release pages too. The CAN lessons say to match SPARK firmware to your installed REVLib.",
    quote:
      "AdvantageScope 2027 is built for Systemcore (its first beta, v27.0.0-beta-1, came out in late November 2026).",
    sources: [
      {
        title: "AdvantageScope: v27.0.0-beta-1 release notes",
        url:
          "https://github.com/Mechanical-Advantage/AdvantageScope/releases/tag/v27.0.0-beta-1",
      },
      {
        title: "AdvantageScope docs: What's New",
        url: "https://docs.advantagescope.org/whats-new/",
      },
      {
        title: "WPILib: SystemcoreTesting (third-party library compatibility)",
        url: "https://github.com/wpilibsuite/SystemcoreTesting",
      },
      {
        title: "REV: REVLib changelog",
        url: "https://docs.revrobotics.com/revlib/changelog",
      },
      {
        title: "REV: REV Hardware Client 2",
        url: "https://docs.revrobotics.com/rev-hardware-client-2",
      },
    ],
  },
  {
    id: "fll-bioglow-final-season",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "Two lessons said FLL was moving to an age-based structure, but BIOGLOW is its final season",
    affects: [
      {
        title: "The FIRST Progression: FLL, FTC, and FRC",
        path:
          "/guides/getting-started/what-first-and-frc-are/first-progression-fll-ftc-frc",
      },
      {
        title: "What Is FIRST?",
        path: "/guides/getting-started/what-first-and-frc-are/what-is-first",
      },
    ],
    raised:
      "Two lessons said FIRST is moving FIRST LEGO League to an age-based structure, or retiring its division names, starting in 2026. FIRST now says the 2026-2027 BIOGLOW season is FLL's last, run as a Founders Edition and a Future Edition, and that new K-8 programs with new names launch in 2027-2028.",
    outcome:
      "Both lessons now say BIOGLOW is the final FLL season and describe the 2027-2028 replacements, one for grades K-2 and one for grades 3-8. Two moved FIRST links on these lessons were also updated.",
    quote: "2026-2027 BIOGLOW is the final FIRST LEGO League season.",
    sources: [
      {
        title: "FIRST: FIRST LEGO League",
        url: "https://www.firstinspires.org/programs/fll/",
      },
      {
        title: "FIRST: New K-8 programs",
        url: "https://www.firstinspires.org/programs/k-8",
      },
    ],
  },
  {
    id: "moved-and-dead-links-dec-9-2026",
    date: "2026-12-09",
    status: "corrected",
    summary:
      "68 moved or dead links on 56 pages now point to current addresses",
    affects: [
      {
        title: "Getting Started with FRC",
        path: "/guides/getting-started",
      },
      {
        title: "Programming, Controls & Sensors",
        path: "/guides/programming-software",
      },
      {
        title: "Drive Team",
        path: "/guides/drive-team",
      },
      {
        title: "Media, Branding & Outreach",
        path: "/guides/media-outreach",
      },
      {
        title: "Business, Operations & Fundraising",
        path: "/guides/business-operations",
      },
      {
        title: "Safety",
        path: "/guides/safety",
      },
      {
        title: "The Impact Award",
        path: "/guides/impact-award",
      },
      {
        title: "Multi-Year Financial Modeling: Reserves, Runway & Endowments",
        path:
          "/guides/business-operations/advanced-techniques-case-studies/multi-year-financial-modeling",
      },
      {
        title: "Case Studies in Advancement: From District to the Hall of Fame",
        path:
          "/guides/impact-award/advanced-techniques-and-case-studies/advancement-to-hall-of-fame-case-studies",
      },
      {
        title: "Building a Winning Submission",
        path:
          "/guides/business-operations/first-impact-award/building-a-winning-submission",
      },
      {
        title: "The FIRST Progression: FLL, FTC, and FRC",
        path:
          "/guides/getting-started/what-first-and-frc-are/first-progression-fll-ftc-frc",
      },
      {
        title: "The Annual Season: Kickoff to Championship",
        path:
          "/guides/getting-started/the-season-and-the-game/annual-season-kickoff-to-championship",
      },
      {
        title: "What an FRC Team Costs",
        path:
          "/guides/business-operations/budgeting-finance-fundraising/what-an-frc-team-costs",
      },
      {
        title: "What FRC Actually Costs: The Big Picture",
        path:
          "/guides/business-operations/understanding-the-cost/what-frc-actually-costs",
      },
      {
        title: "What Makes a Great Drive Team",
        path: "/guides/drive-team/prerequisites/what-makes-a-great-drive-team",
      },
      {
        title: "Mini-Project 1: A Working Season Budget Model",
        path:
          "/guides/business-operations/worked-examples-business-toolkit/mini-project-season-budget-model",
      },
      {
        title: "Grant Writing & Nonprofit Structure",
        path:
          "/guides/business-operations/grant-writing-events-crowdfunding/grant-writing-and-nonprofit-structure",
      },
      {
        title: "FIRST Core Values: Gracious Professionalism and Coopertition",
        path:
          "/guides/getting-started/culture-teams-and-roles/core-values-gp-and-coopertition",
      },
      {
        title: "How an FRC Match Is Structured",
        path: "/guides/drive-team/prerequisites/how-an-frc-match-is-structured",
      },
      {
        title: "The Drive Coach and the Technician",
        path:
          "/guides/drive-team/the-drive-team-and-its-roles/the-drive-coach-and-technician",
      },
      {
        title: "Advancement, the Championship, and the Hall of Fame",
        path:
          "/guides/impact-award/building-a-program-worth-recognizing/advancement-and-hall-of-fame",
      },
      {
        title: "Mini-Project: Assemble a Competition Pit Safety Kit",
        path:
          "/guides/safety/safety-worked-examples-mini-projects/competition-pit-safety-kit",
      },
      {
        title: "Mini-Project 2: A Sponsor CRM in a Spreadsheet",
        path:
          "/guides/business-operations/worked-examples-business-toolkit/mini-project-sponsor-crm",
      },
      {
        title: "Mini-Project: Run a Mock Pit Safety Inspection",
        path:
          "/guides/safety/safety-worked-examples-mini-projects/mock-pit-safety-inspection",
      },
      {
        title: "What a Nonprofit Is (and 501(c)(3) Basics)",
        path:
          "/guides/business-operations/prerequisites/what-a-nonprofit-is-501c3-basics",
      },
      {
        title: "Budgeting 101: Income, Expenses, and Cash Flow",
        path:
          "/guides/business-operations/prerequisites/budgeting-101-income-expenses-cash-flow",
      },
      {
        title: "Composition Basics: Framing and the Rule of Thirds",
        path:
          "/guides/media-outreach/prerequisites/composition-basics-framing-rule-of-thirds",
      },
      {
        title: "What a Culture of Safety Means in FIRST",
        path: "/guides/safety/culture-and-roles/culture-of-safety",
      },
      {
        title: "Wire Gauge, Fuses, and Electrical Safety Basics",
        path:
          "/guides/electrical-wiring/prerequisites/wire-gauge-fuses-and-safety",
      },
      {
        title: "Communication During Matches",
        path:
          "/guides/drive-team/driver-practice-and-match-performance/communication-during-matches",
      },
      {
        title: "REVLib: SPARK MAX / SPARK Flex with NEO and NEO Vortex",
        path: "/guides/programming-software/motors-and-control/revlib-spark",
      },
      {
        title: "Turning Numbers into Decisions",
        path:
          "/guides/scouting-strategy/prerequisites/turning-numbers-into-decisions",
      },
      {
        title: "For a New Team: Registration and the Kit of Parts",
        path:
          "/guides/getting-started/getting-started-your-first-steps/new-team-registration-and-kit",
      },
      {
        title: "Mastering the Reverse-Snake Alliance Selection",
        path:
          "/guides/drive-team/advanced-strategy-case-studies/alliance-selection-mechanics",
      },
      {
        title: "Mini-Project 2: Current-Limited Drivetrain (CTRE and REV)",
        path:
          "/guides/electrical-wiring/worked-examples-mini-projects/current-limited-drivetrain",
      },
      {
        title: "Budgeting & Cash-Flow Pitfalls",
        path:
          "/guides/business-operations/common-mistakes-troubleshooting-operations/budgeting-cashflow-pitfalls",
      },
      {
        title: "Grant Application Mistakes That Get You Rejected",
        path:
          "/guides/business-operations/common-mistakes-troubleshooting-operations/grant-application-mistakes",
      },
      {
        title: "Social Media Strategy",
        path: "/guides/media-outreach/digital-presence/social-media-strategy",
      },
      {
        title: "The Season Timeline at a Glance",
        path:
          "/guides/business-operations/project-management-build-season/season-timeline",
      },
      {
        title: "Why Branding Matters in FRC",
        path: "/guides/media-outreach/team-brand-identity/why-branding-matters",
      },
      {
        title: "Registration & Event Fees in Detail",
        path:
          "/guides/business-operations/understanding-the-cost/registration-and-event-fees",
      },
      {
        title: "The Impact Award as a Multi-Year Storytelling Discipline",
        path:
          "/guides/media-outreach/advanced-techniques-case-studies/impact-award-storytelling",
      },
      {
        title: "Renewals, Records & Building a Sustainable Program",
        path:
          "/guides/business-operations/stewardship-and-relationships/renewals-records-sustainability",
      },
      {
        title: "Reporting Impact & Keeping Sponsors Engaged",
        path:
          "/guides/business-operations/stewardship-and-relationships/reporting-impact-and-engagement",
      },
      {
        title:
          "Safety Managers, the Safety All Star, and the Safety Animation Award",
        path:
          "/guides/safety/culture-and-roles/safety-managers-and-recognition",
      },
      {
        title: "Writing a Brand Guidelines Document",
        path:
          "/guides/media-outreach/team-brand-identity/brand-guidelines-document",
      },
      {
        title: "Endgame Execution",
        path:
          "/guides/drive-team/driver-practice-and-match-performance/endgame-execution",
      },
      {
        title: "Pit and Shop Conduct Mistakes That Hurt Your Judging",
        path:
          "/guides/safety/safety-common-mistakes-troubleshooting/pit-shop-conduct-mistakes",
      },
      {
        title:
          "Field-Ready Reliability: Inspection, Spares, and the Pit Checklist",
        path:
          "/guides/mechanical-build/common-mistakes-troubleshooting/field-reliability-pit-checklist",
      },
      {
        title: "Governance, Risk & Compliance for a Mature Program",
        path:
          "/guides/business-operations/advanced-techniques-case-studies/governance-risk-compliance",
      },
      {
        title: "FRC Robot Rules: Weight, Size, and Bumper Limits Explained",
        path: "/blog/frc-robot-rules-size-weight",
      },
      {
        title: "FRC Scholarships: How FIRST Can Help Pay for College",
        path: "/blog/frc-scholarships",
      },
      {
        title: "FRC Onshape Tutorial: How to CAD Your First Robot Part",
        path: "/blog/frc-onshape-tutorial",
      },
      {
        title: "How to Start an FRC Team: A Complete Beginner's Guide",
        path: "/blog/how-to-start-an-frc-team",
      },
      {
        title:
          "FRC Build Season Timeline: A Week-by-Week Plan from Kickoff to Competition",
        path: "/blog/frc-build-season-timeline",
      },
      {
        title: "How to Structure an FRC Team: Subteams, Roles, and Leadership",
        path: "/blog/frc-team-structure",
      },
    ],
    raised:
      "A link check on December 9, 2026 found 68 outdated links on 56 pages. Most still worked only through a redirect, since FIRST moved many pages away from addresses under /robotics/frc, /resource-library and community.firstinspires.org. A few were broken: the old FIRST Championship link returned a 404, the old Stop Build Day blog link landed on a list of posts instead of the post, and WPILib's old robot wiring page had become a redirect stub.",
    outcome:
      "Each link now goes straight to the page's current address. Where the old Impact Award winners link duplicated a link the page already had, it now points to FIRST's 2026 winners PDF instead.",
  },
  {
    id: "impact-award-2027-three-essays",
    date: "2026-12-08",
    status: "corrected",
    summary: "The Impact Award pages still taught the 2026 executive summaries and 10,000-character essay",
    affects: [
      {
        title: "The Impact Award",
        path: "/guides/impact-award",
      },
      {
        title: "Building the Written Submission",
        path: "/guides/impact-award/building-the-written-submission",
      },
      {
        title: "Foundations: Storytelling and Clear Writing",
        path: "/guides/impact-award/prerequisites",
      },
      {
        title: "Worked Examples & Mini-Projects",
        path: "/guides/impact-award/worked-examples-and-mini-projects",
      },
      {
        title: "Building a Winning Submission",
        path: "/guides/business-operations/first-impact-award/building-a-winning-submission",
      },
      {
        title: "Writing the Three 4,000-Character Essays",
        path: "/guides/impact-award/building-the-written-submission/writing-the-essay",
      },
      {
        title: "Writing the Executive Summaries (Retired for 2027)",
        path: "/guides/impact-award/building-the-written-submission/writing-executive-summaries",
      },
      {
        title: "Worked Example: Rewriting a 500-Character Executive Summary (2026 Format)",
        path: "/guides/impact-award/worked-examples-and-mini-projects/worked-example-executive-summary",
      },
      {
        title: "Character-Limit, Definitions, and Submission-Logistics Bugs",
        path: "/guides/impact-award/common-mistakes-and-troubleshooting/character-limit-and-logistics-bugs",
      },
      {
        title: "Impact Award Submission Errors That Cost You",
        path: "/guides/media-outreach/common-mistakes-troubleshooting/impact-award-submission-errors",
      },
      {
        title: "The Documentation Form and Proving Your Claims",
        path: "/guides/impact-award/building-the-written-submission/documentation-form",
      },
      {
        title: "Producing the Optional 1 to 3 Minute Video",
        path: "/guides/impact-award/presentation-interview-and-video/the-video",
      },
      {
        title: "Getting Organized: Inventory Your Impact",
        path: "/guides/impact-award/building-the-written-submission/getting-organized",
      },
      {
        title: "Evidence and Documentation Failures",
        path: "/guides/impact-award/common-mistakes-and-troubleshooting/evidence-and-documentation-failures",
      },
      {
        title: "Case Study: Deconstructing Team 5985's 2025 Winning Essay",
        path: "/guides/impact-award/advanced-techniques-and-case-studies/case-study-5985-winning-essay",
      },
      {
        title: "The Impact Award as a Multi-Year Storytelling Discipline",
        path: "/guides/media-outreach/advanced-techniques-case-studies/impact-award-storytelling",
      },
      {
        title: "Structuring a Compelling Story",
        path: "/guides/impact-award/prerequisites/structuring-a-compelling-story",
      },
      {
        title: "Writing Clearly and Concisely",
        path: "/guides/impact-award/prerequisites/writing-clearly-and-concisely",
      },
      {
        title: "Structuring the 7-Minute Presentation",
        path: "/guides/impact-award/presentation-interview-and-video/the-presentation",
      },
      {
        title: "Ignoring the 3-Year Window and the Robot Trap",
        path: "/guides/impact-award/common-mistakes-and-troubleshooting/three-year-window-and-robot-trap",
      },
      {
        title: "The 'List of Activities' Trap and How to Escape It",
        path: "/guides/impact-award/common-mistakes-and-troubleshooting/list-of-activities-trap",
      },
      {
        title: "Advanced Technique: Partnership Ecosystems and Sustainability Engineering",
        path: "/guides/impact-award/advanced-techniques-and-case-studies/partnership-ecosystems-and-sustainability",
      },
      {
        title: "Advanced Technique: Building a Quantified Impact System",
        path: "/guides/impact-award/advanced-techniques-and-case-studies/quantified-impact-system",
      },
      {
        title: "FIRST Impact Award Executive Summary Questions (Dropped for 2027) + Essay Prep Worksheet",
        path: "/blog/frc-impact-award-executive-summary-worksheet",
      },
      {
        title: "How to Win the FIRST Impact Award (FRC's Most Prestigious Award)",
        path: "/blog/how-to-win-the-impact-award",
      },
    ],
    raised:
      "FIRST rebuilt the Impact Award written submission for the 2027 season (announced August 28, 2026). The executive summaries and the single 10,000-character essay are gone. The submission is now three essays of up to 4,000 characters each, one per prompt and weighted equally, due Thursday, February 11, 2027 at 3:00 PM ET. The Impact Award department, its written-submission module and the lessons and articles listed here still taught the 2026 format as current, several gave February 12, 2026 as the deadline, and some pointed teams to FIRST's old FIA worksheet PDF, which still describes the 2026 limits.",
    outcome:
      "These pages now teach the three-essay format with FIRST's exact prompts, the 2027 deadline and FIRST's advice to open with a three-year overview and then go deep on the last 12 to 18 months. The two executive-summary lessons and the worksheet article stay as clearly labeled 2026 history, because their tight-writing drills still help with the essays. Quizzes that tested the 2026 limits were updated or relabeled, and the worksheet PDF is no longer cited.",
    quote:
      "How does your team inspire the STEM Future with a focus on sustainability of your team?",
    sources: [
      {
        title: "FIRST: Submitted Awards (FIRST Impact Award section, updated October 23, 2026)",
        url: "https://www.firstinspires.org/resources/library/frc/submitted-awards",
      },
      {
        title: "FIRST: FIRST Impact Award Refresh (August 28, 2026)",
        url: "https://www.firstinspires.org/community-blog/2026-first-impact-award-refresh",
      },
      {
        title: "FIRST: FIRST Impact Award Resources",
        url: "https://www.firstinspires.org/resources/library/frc/fia-resources",
      },
      {
        title: "FIRST: Judging the FIRST Impact Award (Rev. Sep. 2026, PDF)",
        url: "https://www.firstinspires.org/hubfs/web/program/frc/awards/fia-judging-guidelines.pdf",
      },
    ],
  },
  {
    id: "impact-award-2027-passing-references",
    date: "2026-12-08",
    status: "corrected",
    summary: "Lessons outside the written-submission module also pointed to the retired executive summaries",
    affects: [
      {
        title: "What the Impact Award Is and Why It Matters",
        path: "/guides/impact-award/understanding-the-impact-award/what-the-impact-award-is",
      },
      {
        title: "Winning the FIRST Impact Award",
        path: "/guides/media-outreach/outreach-awards-sponsorship/winning-impact-award",
      },
      {
        title: "Community Outreach & Spreading the FIRST Mission",
        path: "/guides/media-outreach/outreach-awards-sponsorship/community-outreach",
      },
      {
        title: "Advancement, the Championship, and the Hall of Fame",
        path: "/guides/impact-award/building-a-program-worth-recognizing/advancement-and-hall-of-fame",
      },
      {
        title: "Analytics-Driven Content Strategy: Measuring What Works",
        path: "/guides/media-outreach/advanced-techniques-case-studies/analytics-driven-content-strategy",
      },
      {
        title: "Measuring and Documenting Impact",
        path: "/guides/impact-award/building-a-program-worth-recognizing/measuring-impact",
      },
      {
        title: "Mini-Project: An Outreach Event Playbook You Can Reuse",
        path: "/guides/impact-award/worked-examples-and-mini-projects/outreach-event-playbook",
      },
      {
        title: "Recruitment and Retention",
        path: "/guides/business-operations/sustainability-documentation-business-plan/recruitment-and-retention",
      },
      {
        title: "Designing Sustainable Outreach Programs",
        path: "/guides/impact-award/building-a-program-worth-recognizing/sustainable-outreach",
      },
      {
        title: "Writing the Team Business Plan",
        path: "/guides/business-operations/sustainability-documentation-business-plan/writing-the-business-plan",
      },
      {
        title: "Automate Outreach Data with The Blue Alliance API",
        path: "/guides/impact-award/worked-examples-and-mini-projects/automate-data-with-tba-api",
      },
      {
        title: "Build a Living Impact Tracker (Spreadsheet Mini-Project)",
        path: "/guides/impact-award/worked-examples-and-mini-projects/build-an-impact-tracker",
      },
    ],
    raised:
      "These lessons tied their advice to specific 2026 executive summary questions (like the sustainability summary or the role-model summary), called the essay a single 10,000-character document, or quoted sample judge feedback from the January 2026 judging guidelines as current. The overview lesson also sorted mentoring under spreading the FIRST Mission, while FIRST's 2027 examples put mentoring and sustaining teams under impact on the FIRST community.",
    outcome:
      "Each lesson now points to the matching 2027 essay question instead, labels anything from the 2026 guidelines as 2026, and the overview sorts activities the way FIRST's 2027 prompts do.",
    quote:
      "These metrics are exactly what the Impact Award's third essay question asks about",
    sources: [
      {
        title: "FIRST: Submitted Awards (FIRST Impact Award section, updated October 23, 2026)",
        url: "https://www.firstinspires.org/resources/library/frc/submitted-awards",
      },
      {
        title: "FIRST: Judging the FIRST Impact Award (Rev. Sep. 2026, PDF)",
        url: "https://www.firstinspires.org/hubfs/web/program/frc/awards/fia-judging-guidelines.pdf",
      },
    ],
  },
  {
    id: "impact-award-2027-definitions-and-judging",
    date: "2026-12-08",
    status: "corrected",
    summary: "Impact Award definitions, judging guidelines and interview rules updated for 2027",
    affects: [
      {
        title: "The Official Definitions",
        path: "/guides/business-operations/first-impact-award/official-definitions",
      },
      {
        title: "The Official Definitions: Speak the Judges' Language",
        path: "/guides/impact-award/understanding-the-impact-award/official-definitions",
      },
      {
        title: "Eligibility and the Two-Tier Competition System",
        path: "/guides/impact-award/understanding-the-impact-award/eligibility-and-tiers",
      },
      {
        title: "How Judges Evaluate Submissions",
        path: "/guides/impact-award/understanding-the-impact-award/how-judges-evaluate",
      },
      {
        title: "Acing the Judge Q&A and Using Feedback",
        path: "/guides/impact-award/presentation-interview-and-video/judge-qa-and-feedback",
      },
      {
        title: "Winning the FIRST Impact Award",
        path: "/guides/media-outreach/outreach-awards-sponsorship/winning-impact-award",
      },
      {
        title: "The Impact Award as a Multi-Year Storytelling Discipline",
        path: "/guides/media-outreach/advanced-techniques-case-studies/impact-award-storytelling",
      },
      {
        title: "Build a Living Impact Tracker (Spreadsheet Mini-Project)",
        path: "/guides/impact-award/worked-examples-and-mini-projects/build-an-impact-tracker",
      },
      {
        title: "Business, Operations & Fundraising",
        path: "/guides/business-operations",
      },
      {
        title: "Documentation and Knowledge Transfer",
        path: "/guides/business-operations/sustainability-documentation-business-plan/documentation-knowledge-transfer",
      },
      {
        title: "Why Branding Matters in FRC",
        path: "/guides/media-outreach/team-brand-identity/why-branding-matters",
      },
      {
        title: "Media, Branding & Outreach",
        path: "/guides/media-outreach",
      },
    ],
    raised:
      "These pages cited the January 2026 Impact Award Definitions (seven terms) and judging guidelines. FIRST has replaced both: the Rev. Aug. 2026 Definitions add an eighth term, Sustained, and reword Started, and the Rev. Sep. 2026 guidelines cut judge feedback to two items. A few pages also said judges check the Documentation Form before they deliberate (they shortlist first) or that the optional video is always judged (it counts only if a team shows it).",
    outcome:
      "The pages now cite the Rev. Aug. 2026 Definitions and Rev. Sep. 2026 guidelines, list all eight terms, describe the two feedback items (what was memorable, and what judges wanted to hear more about), and note the other 2027 changes: every Impact interview happens on Day 1, and the award is the first team award presented, at the start of playoffs.",
    quote:
      "the current revision is Rev. Aug. 2026, updated for the 2027 season with a new eighth term, Sustained.",
    sources: [
      {
        title: "FIRST: FIRST Impact Award Definitions (Rev. Aug. 2026, PDF)",
        url: "https://www.firstinspires.org/hubfs/web/program/frc/awards/fia-definitions.pdf",
      },
      {
        title: "FIRST: Judging the FIRST Impact Award (Rev. Sep. 2026, PDF)",
        url: "https://www.firstinspires.org/hubfs/web/program/frc/awards/fia-judging-guidelines.pdf",
      },
      {
        title: "FIRST: 2027 Judge Manual (PDF)",
        url: "https://www.firstinspires.org/hubfs/web/program/frc/awards/judge-manual.pdf",
      },
      {
        title: "FIRST: Award Order and Playoff Updates (September 2, 2026)",
        url: "https://www.firstinspires.org/community-blog/2026-award-order-and-playoff-updates",
      },
    ],
  },
  {
    id: "safety-manual-rev-sep-2026",
    date: "2026-12-08",
    status: "corrected",
    summary: "Safety pages updated for the Rev. Sep. 2026 Safety Manual",
    affects: [
      {
        title: "Safety",
        path: "/guides/safety",
      },
      {
        title: "Foundations: A Culture of Safety and the People Who Lead It",
        path: "/guides/safety/culture-and-roles",
      },
      {
        title: "What a Culture of Safety Means in FIRST",
        path: "/guides/safety/culture-and-roles/culture-of-safety",
      },
      {
        title: "FRC Shop Safety and PPE: Eye Protection Rules, Machine Rules, and Real Inspections",
        path: "/blog/frc-shop-safety-ppe",
      },
      {
        title: "Stored Energy, Soldering, and Chemical Safety",
        path: "/guides/safety/ppe-and-shop-safety/stored-energy-and-chemicals",
      },
      {
        title: "Personal Protective Equipment (PPE): Eyes, Hands, Feet, Ears",
        path: "/guides/safety/ppe-and-shop-safety/ppe-basics",
      },
      {
        title: "Lithium-Ion Battery Safety",
        path: "/guides/safety/battery-pneumatics-electrical/lithium-ion-safety",
      },
      {
        title: "Safety Managers, the Safety All Star, and the Safety Animation Award",
        path: "/guides/safety/culture-and-roles/safety-managers-and-recognition",
      },
      {
        title: "Building a Team Safety Manual and Running Inspections",
        path: "/guides/safety/events-and-program/team-safety-program",
      },
    ],
    raised:
      "FIRST published a new Safety Manual (Rev. Sep. 2026). The safety pages still followed the older edition: they listed the older eye-protection areas and spectator footwear rule, said batteries must be UL Solutions certified, kept a flammable-materials rule the new manual dropped, described a Safety Learning Portal the manual no longer mentions, branded event Safety Managers with UL Solutions, and listed the Safety Animation Award, which FIRST isn't offering for 2026-2027.",
    outcome:
      "The pages now cite Rev. Sep. 2026 and match its eye-protection areas (the pits, near the arena, near practice and test areas, and posted areas), its footwear rule and its plain \"certified\" battery wording. The flammable-materials advice stays as good practice, labeled as no longer in the manual. The portal is described as something to confirm before relying on it, and the Safety Animation Award is marked as not offered this season.",
    quote:
      "One more habit that's still smart practice, even though the Rev. Sep. 2026 manual dropped it",
    sources: [
      {
        title: "FIRST: Safety Manual (Rev. Sep. 2026, PDF)",
        url: "https://www.firstinspires.org/hubfs/web/program/all/safety-manual.pdf",
      },
      {
        title: "FIRST: Safety resources",
        url: "https://www.firstinspires.org/resources/library/safety",
      },
    ],
  },
  {
    id: "canopy-biocore-branding",
    date: "2026-12-08",
    status: "corrected",
    summary: "Branding lessons still pointed to the FIRST AGE and REBUILT style guide",
    affects: [
      {
        title: "Writing a Brand Guidelines Document",
        path: "/guides/media-outreach/team-brand-identity/brand-guidelines-document",
      },
      {
        title: "Social Media Strategy",
        path: "/guides/media-outreach/digital-presence/social-media-strategy",
      },
      {
        title: "Media, Branding & Outreach",
        path: "/guides/media-outreach",
      },
      {
        title: "How an FRC Match Is Structured",
        path: "/guides/drive-team/prerequisites/how-an-frc-match-is-structured",
      },
      {
        title: "What Makes the FIRST Robotics Competition Unique",
        path: "/guides/getting-started/what-first-and-frc-are/what-makes-frc-unique",
      },
    ],
    raised:
      "The branding lessons and the Media department's sources pointed to the 2026 FIRST AGE style guide and used #REBUILT and #FIRSTAGE as the current tags, and two game lessons still called 2026 REBUILT the current season.",
    outcome:
      "They now point to the FIRST CANOPY brand guide for 2026-2027, use #BIOCORE and #FIRSTCANOPY as the current tags with the 2026 pair as history, and describe REBUILT in the past tense. Match timing for 2027 waits for the game manual at Kickoff.",
    quote:
      "The 2027 challenge is BIOCORE presented by Haas, part of the multi-program FIRST CANOPY season.",
    sources: [
      {
        title: "FIRST: Season Brand Downloads",
        url: "https://www.firstinspires.org/resources/library/season-brand-downloads",
      },
    ],
  },
  {
    id: "cultural-awards-three-not-five",
    date: "2026-12-08",
    status: "corrected",
    summary: "The 2027 calendar listed five Cultural Awards instead of three",
    affects: [
      {
        title: "The 2027 FRC Season Calendar: Every Deadline & Fee",
        path: "/blog/frc-2027-season-calendar",
      },
    ],
    raised:
      "The 2027 season calendar said regional teams playing a District event can't win the Cultural Awards there, and listed them as Impact, Engineering Inspiration, Rookie All-Star, FIRST Leadership and Woodie Flowers Finalist. FIRST's 2027 Judge Manual defines exactly three Cultural Awards: Impact, Engineering Inspiration and Rookie All-Star.",
    outcome:
      "Both mentions now list the three Cultural Awards. A stray bold marker in one FAQ heading was also removed.",
    quote:
      "Cultural Awards (Impact, Engineering Inspiration, and Rookie All-Star) at that event",
    sources: [
      {
        title: "FIRST: 2027 Judge Manual (PDF)",
        url: "https://www.firstinspires.org/hubfs/web/program/frc/awards/judge-manual.pdf",
      },
    ],
  },
  {
    id: "awards-guide-2027-details",
    date: "2026-12-08",
    status: "corrected",
    summary: "Small fixes to the FRC awards guide for 2026-27",
    affects: [
      {
        title: "FRC Awards Explained: Every FIRST Robotics Competition Award (Impact, EI, Autonomous & More)",
        path: "/blog/frc-awards-explained",
      },
    ],
    raised:
      "After the Safety Animation Award was marked as not offered this season, the next sentence still called both animation awards submitted awards with their own deadlines, and the deadlines tip still listed \"the animation awards\". Three award entries named sponsors (Google.org, nVent and Dow) that FIRST's 2027 award list doesn't show, and the FIRST Leadership entry said each District Championship picks two finalists, though only Regionals have a fixed two.",
    outcome:
      "The guide now names only the Digital Animation Award and gives its January 12, 2027 deadline, drops the unsupported sponsor names, and says the number of FIRST Leadership finalists at a District Championship varies by district.",
    quote:
      "The Digital Animation Award is a submitted award with its own rules and deadline (for the 2027 season, Tuesday, January 12, 2027 at 11:59 p.m. ET)",
    sources: [
      {
        title: "FIRST: Digital Animation Award",
        url: "https://www.firstinspires.org/resources/library/digital-animation-award",
      },
      {
        title: "FIRST: FRC Awards",
        url: "https://www.firstinspires.org/resources/library/frc/awards",
      },
      {
        title: "FIRST: 2027 Judge Manual (PDF)",
        url: "https://www.firstinspires.org/hubfs/web/program/frc/awards/judge-manual.pdf",
      },
    ],
  },
  {
    id: "systemcore-os-2027-1-version-matching",
    date: "2026-12-08",
    status: "corrected",
    summary: "Systemcore OS 2027.1.0 dropped the NI Driver Station and added version matching",
    affects: [
      {
        title: "SystemCore: FRC's New 2027 Control System Explained",
        path: "/blog/frc-systemcore",
      },
      {
        title: "Installing the Toolchain: WPILib and the Driver Station",
        path: "/guides/programming-software/foundations-tools-and-first-program/installing-the-toolchain",
      },
      {
        title: "WPILib Won't Deploy: Every Cause and How to Fix It",
        path: "/blog/frc-wpilib-deploy-troubleshooting",
      },
    ],
    raised:
      "Limelight released Systemcore OS 2027.1.0 on December 8, 2026. Its notes say \"The NI DS is no longer supported\" and that the Year.Major part of the version should match across the image, WPILib and the Driver Station. The Systemcore article still said the NI Driver Station works with Systemcore during alpha testing, and the toolchain lesson told readers to flash the latest .llupdate file. The latest image is now 2027.1.0, while the newest WPILib and Driver Station releases are still 2027.0 (alpha 8), so following that advice gives a mismatched setup.",
    outcome:
      "The Systemcore article now says NI Driver Station support ended with OS 2027.1.0. The toolchain lesson and the deploy troubleshooting article tell readers to flash the image that matches their WPILib and Driver Station versions, not just the newest one.",
    quote:
      "Limelight says the first two numbers of the version (like 2027.1) should be the same on all three.",
    sources: [
      {
        title: "Limelight: Systemcore OS 2027.1.0 release (December 8, 2026)",
        url: "https://github.com/LimelightVision/systemcore-os-public/releases/tag/limelightosr-2027.1.0-beta-release-269",
      },
      {
        title: "Limelight: systemcore-os-public changelog",
        url: "https://github.com/LimelightVision/systemcore-os-public",
      },
      {
        title: "WPILib: allwpilib releases",
        url: "https://github.com/wpilibsuite/allwpilib/releases",
      },
    ],
  },
  {
    id: "systemcore-article-table-and-small-fixes",
    date: "2026-12-08",
    status: "corrected",
    summary: "Fixes to the Systemcore article's comparison table and tool notes, plus three related pages",
    affects: [
      {
        title: "SystemCore: FRC's New 2027 Control System Explained",
        path: "/blog/frc-systemcore",
      },
      {
        title: "FRC LED Lights: Wiring, Power Budgeting, and the WPILib AddressableLED API",
        path: "/blog/frc-led-lights",
      },
      {
        title: "Reading Joysticks and Binding Triggers",
        path: "/guides/programming-software/robot-program-and-command-based/joysticks-and-triggers",
      },
      {
        title: "What Happens at FRC Kickoff (and How to Prepare)",
        path: "/blog/what-happens-at-frc-kickoff",
      },
    ],
    raised:
      "The Systemcore article gave only roboRIO 1.0 processor and RAM figures (667 MHz, 256 MB) in a table labeled for both versions, said Systemcore runs Linux 6.6 (the OS moved to Linux 6.12), described Elastic and AdvantageScope Lite as packages you install yourself although current images ship them built in, and said \"this year\" about plans for the 2026 offseason. The LED article called the roboRIO's PWM output 6V, which is the header's power pin; the signal is 5V. The joysticks lesson's 2027 note said every method it uses keeps its name, but povUp() becomes dpadUp() in WPILib 2027. The Kickoff article repeated a clause and said \"early January 2027\" instead of the announced date.",
    outcome:
      "The Systemcore article now gives both roboRIO versions (667 MHz and 256 MB on the original, 866 MHz and 512 MB on the 2.0), Linux 6.12, and built-in Elastic and AdvantageScope Lite. The LED article says 5V, the joysticks note calls out povUp() becoming dpadUp(), and the Kickoff article gives Saturday, January 9, 2027.",
    quote:
      "866 MHz with 512 MB on the roboRIO 2.0",
    sources: [
      {
        title: "Limelight: systemcore-os-public changelog",
        url: "https://github.com/LimelightVision/systemcore-os-public",
      },
      {
        title: "WPILib docs: New for 2027",
        url: "https://docs.wpilib.org/en/latest/docs/yearly-overview/yearly-changelog.html",
      },
      {
        title: "FIRST: Game and Season",
        url: "https://www.firstinspires.org/robotics/frc/game-and-season",
      },
    ],
  },
  {
    id: "controller-neutral-titles-2027",
    date: "2026-12-08",
    status: "corrected",
    summary: "Three titles and a few lines still framed the roboRIO or NI Game Tools as current",
    affects: [
      {
        title: "How Sensors Talk to the Robot Controller: DIO, Analog, and CAN",
        path: "/guides/programming-software/sensing-fundamentals/sensor-interfaces",
      },
      {
        title: "The FRC Control System Explained: Systemcore, PDH, Radio, and Everything Between",
        path: "/blog/frc-control-system-explained",
      },
      {
        title: "Installing the Toolchain: WPILib and the Driver Station",
        path: "/guides/programming-software/foundations-tools-and-first-program/installing-the-toolchain",
      },
      {
        title: "Motor Controller Lineup",
        path: "/guides/electrical-wiring/motor-controllers-can-bus/motor-controller-lineup",
      },
    ],
    raised:
      "After the December 6 Systemcore update, three titles still named the roboRIO or NI Game Tools: \"How Sensors Talk to the roboRIO: DIO, Analog, and CAN\", \"The FRC Control System Explained: roboRIO, PDH, Radio, and Everything Between\" and \"Installing the Toolchain: WPILib, Game Tools, and Driver Station\". The sensor lesson's analog section and first takeaway described only the roboRIO, the motor controller lesson said motor controllers take their commands from the roboRIO, and two department tool lists named the NI Driver Station and an SPI IMU without saying they only work on roboRIO robots.",
    outcome:
      "The titles now name the robot controller, Systemcore and the Driver Station instead. The sensor lesson has a 2027 note on Systemcore's Smart I/O analog inputs (0-3.3V), the motor controller lesson says \"the robot controller (Systemcore in 2027, the roboRIO on older robots)\", and the tool lists mark the NI Driver Station and the ADIS16470 as roboRIO-only.",
    quote:
      "Any of its 6 Smart I/O ports can be set in code as an analog input, which reads 0-3.3V instead of the roboRIO's 0-5V",
    sources: [
      {
        title: "FIRST: Systemcore Pricing and Availability",
        url: "https://www.firstinspires.org/community-blog/2026-systemcore-pricing-and-availability",
      },
      {
        title: "WPILib docs: New for 2027",
        url: "https://docs.wpilib.org/en/latest/docs/yearly-overview/yearly-changelog.html",
      },
    ],
  },
  {
    id: "median-team-budget-july-2026",
    date: "2026-12-08",
    status: "corrected",
    summary: "Budget pages used FIRST's August 2025 median team budget, which FIRST replaced in July 2026",
    affects: [
      {
        title: "Mini-Project 1: A Working Season Budget Model",
        path: "/guides/business-operations/worked-examples-business-toolkit/mini-project-season-budget-model",
      },
      {
        title: "Multi-Year Financial Modeling: Reserves, Runway & Endowments",
        path: "/guides/business-operations/advanced-techniques-case-studies/multi-year-financial-modeling",
      },
      {
        title: "How Much Does an FRC Team Cost? A Rookie Season Budget Worksheet",
        path: "/blog/frc-team-budget-worksheet",
      },
      {
        title: "Mini-Project 5: A Competition Travel & Logistics Planner",
        path: "/guides/business-operations/worked-examples-business-toolkit/mini-project-travel-logistics-planner",
      },
      {
        title: "What an FRC Team Costs",
        path: "/guides/business-operations/budgeting-finance-fundraising/what-an-frc-team-costs",
      },
      {
        title: "Building and Managing a Budget",
        path: "/guides/business-operations/budgeting-finance-fundraising/building-managing-a-budget",
      },
      {
        title: "How to Start an FRC Team: A Complete Beginner's Guide",
        path: "/blog/how-to-start-an-frc-team",
      },
    ],
    raised:
      "FIRST revised its Median Team Budget PDF in July 2026 at the same URL these pages link to, and every median changed. The U.S. District total went from $17,400 to $24,250, the U.S. Regional total from $23,900 to $25,550, and the third column (now Outside U.S.) from $56,300 to $28,550, with travel there falling from $28,000 to $10,000. These pages still quoted the August 2025 figures, and the season budget mini-project used the old $3,000 additional event fee in one step.",
    outcome:
      "All seven pages, the business department's source list and the worked examples module overview now use the July 2026 medians and label them Rev. July 2026. The budget mini-project's spreadsheet sums to $25,550, and its extra event uses the 2026-27 fee of $3,200.",
    quote:
      "FIRST's official median budgets (Rev. July 2026) are $24,250 (U.S. District), $25,550 (U.S. Regional), and $28,550 (outside the U.S.).",
    sources: [
      {
        title: "FIRST: Median Team Budget for FRC (Rev. July 2026, PDF)",
        url: "https://info.firstinspires.org/hubfs/web/program/frc/resources/example-budget.pdf",
      },
      {
        title: "FIRST: Cost and Registration",
        url: "https://www.firstinspires.org/programs/cost-and-registration",
      },
    ],
  },
  {
    id: "safety-animation-award-2026-27",
    date: "2026-12-08",
    status: "corrected",
    summary: "The Safety Animation Award isn't running for 2026-2027",
    affects: [
      {
        title: "Safety Managers, the Safety All Star, and the Safety Animation Award",
        path: "/guides/safety/culture-and-roles/safety-managers-and-recognition",
      },
      {
        title: "Videography & Editing",
        path: "/guides/media-outreach/content-creation/videography-editing",
      },
      {
        title: "FRC Awards Explained: Every FIRST Robotics Competition Award (Impact, EI, Autonomous & More)",
        path: "/blog/frc-awards-explained",
      },
    ],
    raised:
      "These pages presented the Safety Animation Award as a current award. FIRST's safety page says \"there will not be a Safety Animation Award for the 2026 - 2027 season.\" The videography lesson also gave last season's Digital Animation Award theme.",
    outcome:
      "The pages now say FIRST isn't offering the Safety Animation Award for 2026-2027 and keep the 2025-2026 details as the most recent season. The videography lesson gives the 2026-27 Digital Animation Award theme, \"Rewild the Future\", due January 12, 2027.",
    quote:
      "There's no Safety Animation Award for 2026-2027",
    sources: [
      {
        title: "FIRST: FRC Safety",
        url: "https://www.firstinspires.org/robotics/frc/safety",
      },
      {
        title: "FIRST: Digital Animation Award for the FIRST CANOPY season",
        url: "https://www.firstinspires.org/community-blog/2026-digital-animation-award-for-first-canopy-season",
      },
    ],
  },
  {
    id: "grants-calendar-status-dec-2026",
    date: "2026-12-08",
    status: "corrected",
    summary: "The grants, season calendar and offseason event articles still read as if it were August",
    affects: [
      {
        title: "Every FRC Grant for the 2027 Season: Deadlines & Amounts",
        path: "/blog/frc-grants",
      },
      {
        title: "The 2027 FRC Season Calendar: Every Deadline & Fee",
        path: "/blog/frc-2027-season-calendar",
      },
      {
        title: "FRC Offseason Events Fall 2026: The Full Calendar",
        path: "/blog/frc-offseason-events",
      },
    ],
    raised:
      "These articles were written on August 3, 2026. They still treated September grants as open, said NASA hadn't posted its 2026-2027 grant, said the Intuitive Foundation portal closed \"in days\", and described the fall offseason calendar as ahead. By December 8 those deadlines had passed, NASA had run its cycle (September 1 to 30, 2026) and posted awards on November 9, and the November 17 registration payment was past.",
    outcome:
      "Each article now has a dated December 8 update saying what has closed and what's still ahead (Kickoff on January 9, the January 21 additional event payment and the February award deadlines). The NASA sections say the 2026-2027 cycle ran and was awarded. The August text stays, labeled as the August 3 snapshot.",
    quote:
      "NASA ran its 2026-2027 cycle: the page went live September 1, 2026, applications closed September 30, and awards were posted November 9, 2026",
    sources: [
      {
        title: "NASA: 2026-2027 FRC sponsorship grants",
        url: "https://robotics.nasa.gov/2026-2027-frc-sponsorship-grants/",
      },
      {
        title: "NASA: 2027 FIRST Robotics Competition grant awards",
        url: "https://robotics.nasa.gov/2027-nasas-first-robotics-competition-grant-awards/",
      },
      {
        title: "FIRST: FRC season calendar",
        url: "https://www.firstinspires.org/resources/library/frc/season-materials?view=calendar",
      },
    ],
  },
  {
    id: "season-2027-dates-and-branding",
    date: "2026-12-08",
    status: "corrected",
    summary: "Season pages still treated 2026 REBUILT and FIRST AGE as current",
    affects: [
      {
        title: "The Annual Season: Kickoff to Championship",
        path: "/guides/getting-started/the-season-and-the-game/annual-season-kickoff-to-championship",
      },
      {
        title: "What Is FIRST?",
        path: "/guides/getting-started/what-first-and-frc-are/what-is-first",
      },
      {
        title: "Writing a Brand Guidelines Document",
        path: "/guides/media-outreach/team-brand-identity/brand-guidelines-document",
      },
      {
        title: "FRC Build Season Timeline: A Week-by-Week Plan from Kickoff to Competition",
        path: "/blog/frc-build-season-timeline",
      },
      {
        title: "The Season Timeline at a Glance",
        path: "/guides/business-operations/project-management-build-season/season-timeline",
      },
    ],
    raised:
      "With the 2026 season over, these pages still gave the 2026 Kickoff and Championship dates and the FIRST AGE and REBUILT branding as current, and the season timeline lesson gave the passed February 12, 2026 Impact Award deadline. FIRST's 2026-27 season is FIRST CANOPY, the FRC game is BIOCORE presented by Haas, Kickoff is January 9, 2027 and the 2027 Championship runs April 28 to May 1, 2027.",
    outcome:
      "The pages now give the 2027 dates and branding and keep the 2026 details as last season's. The season timeline lesson gives the 2027 Impact Award deadline, February 11, 2027.",
    quote:
      "The 2027 challenge is BIOCORE presented by Haas, part of the multi-program FIRST CANOPY season.",
    sources: [
      {
        title: "FIRST: Game and Season",
        url: "https://www.firstinspires.org/robotics/frc/game-and-season",
      },
      {
        title: "FIRST: Join us at the 2027 FIRST Championship",
        url: "https://www.firstinspires.org/community-blog/2026-join-us-at-the-2027-first-championship",
      },
      {
        title: "FIRST CANOPY brand guide (PDF)",
        url: "https://www.firstinspires.org/hubfs/web/brand/season/2027/downloads/first-canopy-brandguide.pdf",
      },
    ],
  },
  {
    id: "robot-radio-v2-2027",
    date: "2026-12-08",
    status: "corrected",
    summary: "Radio pages called the VH-109 V1.5 the latest revision",
    affects: [
      {
        title: "The Radio, VRM, and Radio Power Module",
        path: "/guides/electrical-wiring/control-system-components/radio-vrm-rpm",
      },
      {
        title: "FRC Status Lights & Blink Codes: The Complete Decoder",
        path: "/blog/frc-status-lights-and-error-codes",
      },
    ],
    raised:
      "These pages said V1.5 is the latest VH-109 revision. FIRST's October 22, 2026 rule preview introduced the newly released Robot Radio V2, which ships in 2027 Rookie Totes, with V1 and V1.5 still legal at events outside China.",
    outcome:
      "Both pages and the electrical department's tool list now mention the Robot Radio V2, and the status light decoder says its table covers V1.5.",
    quote:
      "for 2027 a newer Robot Radio V2 ships in Rookie Totes, and V1 and V1.5 stay legal at events outside China",
    sources: [
      {
        title: "FIRST: 2027 Event & Robot Rule Preview, Part 2",
        url: "https://www.firstinspires.org/community-blog/2026-event-robot-rule-preview-for-2027-season-part-2",
      },
    ],
  },
  {
    id: "budget-worksheet-registration-fee",
    date: "2026-12-06",
    status: "corrected",
    summary: "The budget worksheet's description still gave last season's $6,300 registration fee",
    affects: [
      {
        title: "How Much Does an FRC Team Cost? A Rookie Season Budget Worksheet",
        path: "/blog/frc-team-budget-worksheet",
      },
    ],
    raised:
      "The article's description, the line search engines show, said a rookie season costs \"the $6,300 registration, travel, tools, and spares\". $6,300 was FIRST's 2025-26 fee. The article itself already used the 2026-27 fee of $6,500.",
    outcome:
      "Fixed on 2026-12-06. The description now gives the 2026-27 fee of $6,500, matching the article, FIRST's cost page and the budget calculator.",
    quote:
      "What a rookie FRC season really costs in 2026-27: the $6,500 registration, travel, tools, and spares, plus a copyable budget worksheet and the grants that offset it.",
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
    id: "glossary-rsl-vrm",
    date: "2026-12-06",
    status: "corrected",
    summary: "The glossary had the signal light's blink meaning backwards and said the VRM powers the radio",
    affects: [
      {
        title: "Glossary: Robot Signal Light (RSL)",
        path: "/glossary/robot-signal-light",
      },
      {
        title: "Glossary: Voltage Regulator Module (VRM)",
        path: "/glossary/voltage-regulator-module",
      },
    ],
    raised:
      "The Robot Signal Light entry said \"solid = enabled, blinking = disabled\" and \"solid means enabled, blinking means disabled\". It's the other way around: WPILib's hardware overview says the RSL flashes when the robot is enabled and stays solid while it's disabled. The Voltage Regulator Module entry said it powers \"sensors, the radio, and other accessories\" and told teams to \"Give the radio its own dedicated pair\". Under the 2026 manual the VH-109 radio runs straight off the power distribution device, and VRM radio power was allowed only for the old OM5P radio at events in China.",
    outcome:
      "Fixed on 2026-12-06. The RSL entry now says solid means powered on and disabled, and flashing means enabled. The VRM entry now says it powers sensors, cameras and similar loads, not the VH-109, and adds that Systemcore shouldn't run off it either, since WPILib's Systemcore testing guide says to feed Systemcore battery voltage and never use a regulator.",
    quote:
      "The required orange light that indicates robot state (solid = on and disabled, flashing = enabled).",
    sources: [
      {
        title: "WPILib docs (2027): Hardware Component Overview",
        url: "https://docs.wpilib.org/en/2027/docs/controls-overviews/control-system-hardware.html",
      },
      {
        title: "2026 FRC Game Manual (REBUILT)",
        url: "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
      {
        title: "WPILib: SystemcoreTesting guide",
        url: "https://github.com/wpilibsuite/SystemcoreTesting",
      },
    ],
  },
  {
    id: "kickoff-kit-direct-kit-ship",
    date: "2026-12-06",
    status: "corrected",
    summary: "The registration lesson described the Virtual Kit and Kickoff Kit home delivery the old way",
    affects: [
      {
        title: "Registration & Event Fees in Detail",
        path: "/guides/business-operations/understanding-the-cost/registration-and-event-fees",
      },
    ],
    raised:
      "The lesson described the Virtual Kit as \"vouchers, software, and supplier products available by download or custom order\" and said that with MySite \"home delivery, you may pay extra shipping.\" FIRST describes the Virtual Kit as software access and vouchers for supplier products, with the codes shown in the FIRST Dashboard. Its Kickoff page now calls home delivery Direct Kit Ship: a team that won't attend a Kickoff pays a shipping fee set by its location and the items it takes, and the kit ships after Kickoff with no guaranteed delivery date.",
    outcome:
      "Fixed on 2026-12-06. The lesson now says the Kickoff Kit ships free to the Kickoff a team picks, explains Direct Kit Ship (FIRST's cost page still calls it MySite), and gives the 2027 deadline for that choice. It also adds the FIRST Choice dates from FIRST's Kit of Parts page.",
    quote:
      "For the 2027 season that choice was originally due by noon ET on November 17, 2026, and FIRST extended it to November 29. FIRST Choice opens with a priority-list round on Kickoff day (January 9 to 18, 2027), and open ordering runs January 29 to April 21, 2027.",
    sources: [
      {
        title: "FIRST: FRC Game and Season (Kickoff and Direct Kit Ship)",
        url: "https://www.firstinspires.org/programs/frc/game-and-season",
      },
      {
        title: "FIRST: FRC Kit of Parts",
        url: "https://www.firstinspires.org/resources/library/frc/kit-of-parts",
      },
      {
        title: "FIRST: 2027 Kit of Parts Reminders",
        url: "https://www.firstinspires.org/community-blog/2026-kit-of-parts-reminder-for-2027",
      },
    ],
  },
  {
    id: "radio-guide-rpm-power",
    date: "2026-12-06",
    status: "corrected",
    summary: "The radio guide treated the Radio Power Module as a way to power the VH-109",
    affects: [
      {
        title: "FRC Robot Radio & Networking: Setup, IP Addresses & the 2026 Wiring Change",
        path: "/blog/frc-radio-networking-guide",
      },
    ],
    raised:
      "The radio article said \"do not feed it from both a REV Radio Power Module (RPM) and the 12V input simultaneously\", which read as if the RPM were a normal way to power the VH-109 radio. It also said not to power the radio \"from two different sources at once\", though the 2026 rules allow the 12V input and passive PoE together. Under the 2026 manual the VH-109 takes power straight from the power distribution device, and REV says the RPM is only legal with the OM5P radios.",
    outcome:
      "Fixed on 2026-12-06. Both passages now say that under the 2026 rules (R616) the VH-109's power comes straight from the PD, through its 12V input, passive PoE on the RIO port, or both, and that the RPM isn't a legal VH-109 power source. The article keeps REV's warning that an RPM and the 12V input together damage the radio, and notes that the 2027 rule preview moves events in China to the VH-109 V2, so the RPM looks to have no radio-power job left. The 2027 radio power rule comes with the manual on January 9, 2027.",
    quote:
      "A REV Radio Power Module (RPM) isn't a legal VH‑109 power source.",
    sources: [
      {
        title: "2026 FRC Game Manual (REBUILT)",
        url: "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
      {
        title: "REV: Getting Started with the Radio Power Module",
        url: "https://docs.revrobotics.com/ion-control-system/rpm/gs",
      },
      {
        title: "REV: RPM Compatibility with the New FRC Radio",
        url: "https://docs.revrobotics.com/ion-control/rpm/rpm-compatibility-with-the-new-frc-radio",
      },
      {
        title: "FIRST: 2027 Event and Robot Rule Preview, Part 2",
        url: "https://www.firstinspires.org/community-blog/2026-event-robot-rule-preview-for-2027-season-part-2",
      },
    ],
  },
  {
    id: "systemcore-catalog-overviews",
    date: "2026-12-06",
    status: "corrected",
    summary: "Department and module overviews still described the roboRIO and NI's Game Tools as the current setup",
    affects: [
      {
        title: "Getting Started with FRC",
        path: "/guides/getting-started",
      },
      {
        title: "Programming, Controls & Sensors",
        path: "/guides/programming-software",
      },
      {
        title: "Electrical & Wiring",
        path: "/guides/electrical-wiring",
      },
      {
        title: "Drive Team",
        path: "/guides/drive-team",
      },
      {
        title: "Foundations: Tools, Languages, and Your First Robot Program",
        path: "/guides/programming-software/foundations-tools-and-first-program",
      },
      {
        title: "Sensing Fundamentals: Digital, Analog, and CAN Inputs",
        path: "/guides/programming-software/sensing-fundamentals",
      },
      {
        title: "Worked Examples & Mini-Projects",
        path: "/guides/getting-started/worked-examples-mini-projects",
      },
      {
        title: "Motor Controllers and the CAN Bus",
        path: "/guides/electrical-wiring/motor-controllers-can-bus",
      },
    ],
    raised:
      "The overview text on these department and module pages, which the LearnFRC app shows too, still treated the roboRIO path as current. The programming department's first learning goal was \"Install the WPILib toolchain, FRC Game Tools, and Driver Station, then build and deploy code to a roboRIO\", and the foundations module said you'd \"write and deploy your first robot program to a roboRIO.\" FIRST requires Systemcore for the 2027 season, and WPILib 2027 and the new 2027 FIRST Driver Station support only Systemcore.",
    outcome:
      "Fixed on 2026-12-06. The descriptions, learning goals, prerequisites and tool lists of the programming, electrical, drive team and getting started departments, and the overviews of four modules, now name Systemcore as the 2027 controller and keep the roboRIO and NI's Game Tools for 2026 and older robots. The programming prerequisites add that the 2027 FIRST Driver Station runs on Windows, macOS and Linux, but WPILib says only the Windows version gets FMS support at events. The worked examples module now says its code is WPILib 2026 for a roboRIO robot and that WPILib 2027 is still in alpha.",
    quote:
      "You will install WPILib and the 2027 FIRST Driver Station, learn which languages FRC supports, and write and deploy your first robot program to Systemcore, the 2027 controller.",
    sources: [
      {
        title: "FIRST: 2026 Systemcore Pricing and Availability",
        url: "https://www.firstinspires.org/community-blog/2026-systemcore-pricing-and-availability",
      },
      {
        title: "WPILib blog: The 2027 FIRST Driver Station",
        url: "https://wpilib.org/blog/the-2027-first-driver-station",
      },
    ],
  },
  {
    id: "troubleshoot-comms-enable-systemcore",
    date: "2026-12-06",
    status: "corrected",
    summary: "A comms troubleshooting lesson covered only the roboRIO and NI's Driver Station",
    affects: [
      {
        title: "Robot Code Drops Communication or Won't Enable",
        path: "/guides/drive-team/common-mistakes-troubleshooting/troubleshoot-comms-enable",
      },
    ],
    raised:
      "The lesson on a robot that drops communication or won't enable traced the chain from laptop to radio to roboRIO to code using NI's FRC Driver Station, with no word on Systemcore, and its first quiz question asked about \"the FRC Driver Station\" as if there were only one. For 2027, Systemcore works only with the new 2027 FIRST Driver Station, which runs on Windows, macOS and Linux but has FMS support only on Windows.",
    outcome:
      "Fixed on 2026-12-06. The roboRIO steps stay, labeled, and a 2027 note adds the same checks for Systemcore: ping robot.local, tether over USB-C at 172.26.0.1 on Windows or 172.27.0.1 on macOS and Linux, match the team number on Systemcore's web page to the Driver Station, look for startup crashes in the robot's constructor now that WPILib 2027 drops robotInit(), and bring a Windows laptop to the field. The first quiz question now says it's about NI's FRC Driver Station, used with a roboRIO. Which radio port Systemcore must use won't be known until the 2027 manual.",
    quote:
      "Systemcore, which FIRST requires for 2027, works with the new 2027 FIRST Driver Station instead.",
    sources: [
      {
        title: "WPILib blog: The 2027 FIRST Driver Station",
        url: "https://wpilib.org/blog/the-2027-first-driver-station",
      },
      {
        title: "WPILib: SystemcoreTesting guide",
        url: "https://github.com/wpilibsuite/SystemcoreTesting",
      },
      {
        title: "Limelight: Systemcore OS releases and changelog",
        url: "https://github.com/LimelightVision/systemcore-os-public",
      },
      {
        title: "WPILib docs (2027): New for 2027",
        url: "https://docs.wpilib.org/en/2027/docs/yearly-overview/yearly-changelog.html",
      },
    ],
  },
  {
    id: "veteran-subsystem-budgets",
    date: "2026-12-06",
    status: "corrected",
    summary: "A budgeting lesson said every veteran team splits its robot budget by sub-system",
    affects: [
      {
        title: "Building and Managing a Budget",
        path: "/guides/business-operations/budgeting-finance-fundraising/building-managing-a-budget",
      },
    ],
    raised:
      "The lesson said \"Veteran teams break the robot budget down\" by sub-system and give each a cap, and its quiz asked how veteran teams do it, as if all of them did. It's a common practice, not a universal one.",
    outcome:
      "Fixed on 2026-12-06. The lesson and its quiz question now say many veteran teams do this.",
    quote:
      "How do many veteran teams break down the robot budget to prevent overspending?",
  },
  {
    id: "revlib-2026-resetmode-imports",
    date: "2026-12-06",
    status: "corrected",
    summary: "Four lessons' REV code imported ResetMode and PersistMode from the 2025 location",
    affects: [
      {
        title: "REVLib: SPARK MAX / SPARK Flex with NEO and NEO Vortex",
        path: "/guides/programming-software/motors-and-control/revlib-spark",
      },
      {
        title: "Project 4: Build a Fuel Launcher for REBUILT",
        path: "/guides/getting-started/worked-examples-mini-projects/build-fuel-launcher",
      },
      {
        title: "Mini-Project 1: A Single-Motor Test Stand from Battery to Spin",
        path: "/guides/electrical-wiring/worked-examples-mini-projects/single-motor-test-stand",
      },
      {
        title: "Mini-Project 2: Current-Limited Drivetrain (CTRE and REV)",
        path: "/guides/electrical-wiring/worked-examples-mini-projects/current-limited-drivetrain",
      },
    ],
    raised:
      "The SPARK code in these lessons imported ResetMode and PersistMode from com.revrobotics.spark.SparkBase, the REVLib 2025 location. REVLib 2026 made them common enums in com.revrobotics, which is how REV's own 2026 MAXSwerve template imports them, so the samples didn't match the current season's library.",
    outcome:
      "Fixed on 2026-12-06. All four code samples now import com.revrobotics.ResetMode and com.revrobotics.PersistMode, and the test stand and drivetrain lessons now say their code targets REVLib 2026. The 2027 notes on these lessons no longer list the import move as a porting step, since the code already uses it.",
    quote: "This code targets a roboRIO with 2026 libraries.",
    sources: [
      {
        title: "REV: REVLib changelog (2026.0.0)",
        url: "https://docs.revrobotics.com/revlib/changelog",
      },
      {
        title: "REV: MAXSwerve Java template (REVLib 2026)",
        url: "https://github.com/REVrobotics/MAXSwerve-Java-Template/blob/main/src/main/java/frc/robot/subsystems/MAXSwerveModule.java",
      },
    ],
  },
  {
    id: "vscode-template-name",
    date: "2026-12-06",
    status: "corrected",
    summary: "The deploy lesson named a WPILib project template that doesn't exist",
    affects: [
      {
        title: "VS Code, the WPILib Extension, and Deploying Code",
        path: "/guides/programming-software/foundations-tools-and-first-program/vscode-and-deploying",
      },
    ],
    raised:
      "The VS Code lesson pointed beginners to a \"TimedRobot Skeleton\" variant. WPILib's project wizard calls that template Timed Skeleton (Advanced), in the 2026 release and in the 2027 alphas.",
    outcome:
      "Fixed on 2026-12-06. The lesson now uses the wizard's name. Its 2027 note also lists the 2027 wizard's Command v2 Robot, Command v3 Robot and OpMode Robot templates, says test mode is now utility mode, and says WPILib's main branch, after alpha 8, renames autonomousInit() and teleopInit() to autonomousStart() and teleopStart().",
    quote:
      "The \"Timed Skeleton (Advanced)\" template strips out the explanatory comments and example code, so WPILib recommends it once you're already familiar with TimedRobot, not as a first project.",
    sources: [
      {
        title: "WPILib: project templates list (2026.2.1)",
        url: "https://github.com/wpilibsuite/allwpilib/blob/v2026.2.1/wpilibjExamples/src/main/java/edu/wpi/first/wpilibj/templates/templates.json",
      },
      {
        title: "WPILib: project templates list (2027 alpha 8)",
        url: "https://github.com/wpilibsuite/allwpilib/blob/v2027.0.0-alpha-8/wpilibjExamples/src/main/java/org/wpilib/templates/templates.json",
      },
    ],
  },
  {
    id: "wpilib-2027-code-notes",
    date: "2026-12-06",
    status: "corrected",
    summary: "Lessons with robot code didn't say that WPILib 2027 renames the APIs they use",
    affects: [
      {
        title: "Project 2: Deploy a Real Arcade-Drive Program",
        path: "/guides/getting-started/worked-examples-mini-projects/deploy-arcade-drive",
      },
      {
        title: "Project 3: Refactor into a Command-Based Drive Subsystem",
        path: "/guides/getting-started/worked-examples-mini-projects/command-based-drive-subsystem",
      },
      {
        title: "Project 4: Build a Fuel Launcher for REBUILT",
        path: "/guides/getting-started/worked-examples-mini-projects/build-fuel-launcher",
      },
      {
        title: "Project 5: A One-Button Autonomous Routine",
        path: "/guides/getting-started/worked-examples-mini-projects/one-button-autonomous",
      },
      {
        title: "Brownouts: Why the Robot Goes Limp Mid-Match",
        path: "/guides/getting-started/common-mistakes-troubleshooting/brownouts",
      },
      {
        title: "Closed-Loop Control: PID + Feedforward for a Consistent Shot",
        path: "/guides/getting-started/advanced-techniques-case-studies/pid-feedforward-shooter",
      },
      {
        title: "AprilTag Vision: Knowing Where You Are with PhotonVision",
        path: "/guides/getting-started/advanced-techniques-case-studies/apriltag-vision-photonvision",
      },
      {
        title: "Programming Solenoids and the Compressor in WPILib",
        path: "/guides/mechanical-build/build-wire-program/programming-pneumatics",
      },
      {
        title: "Mini-Project 1: A Single-Jointed Arm From Math to Motion",
        path: "/guides/mechanical-build/worked-examples-mini-projects/single-jointed-arm",
      },
      {
        title: "Mini-Project 2: A Two-Stage Cascade Elevator",
        path: "/guides/mechanical-build/worked-examples-mini-projects/cascade-elevator",
      },
      {
        title: "Mini-Project 3: A Velocity-Controlled Flywheel Shooter",
        path: "/guides/mechanical-build/worked-examples-mini-projects/flywheel-shooter",
      },
      {
        title: "Mini-Project 4: A Pivoting Roller Intake",
        path: "/guides/mechanical-build/worked-examples-mini-projects/pivoting-roller-intake",
      },
      {
        title: "Mini-Project 5: Integrating a COTS Swerve Module",
        path: "/guides/mechanical-build/worked-examples-mini-projects/cots-swerve-integration",
      },
      {
        title: "Pneumatics Won't Fire: A Full Diagnostic Tree",
        path: "/guides/mechanical-build/common-mistakes-troubleshooting/pneumatics-troubleshooting",
      },
      {
        title: "Characterizing Any Mechanism with SysId",
        path: "/guides/mechanical-build/advanced-techniques-case-studies/sysid-characterization",
      },
      {
        title: "Motion Profiling and Superstructure Coordination",
        path: "/guides/mechanical-build/advanced-techniques-case-studies/motion-profiling-superstructure",
      },
      {
        title: "Control Flow: Conditionals, Loops, and Methods",
        path: "/guides/programming-software/prerequisites/control-flow-conditionals-loops-methods",
      },
      {
        title: "Object-Oriented Java: Classes, Objects, and Inheritance",
        path: "/guides/programming-software/prerequisites/oop-classes-objects-inheritance",
      },
      {
        title: "Why Java for FRC and How to Read WPILib Code",
        path: "/guides/programming-software/prerequisites/why-java-and-reading-wpilib",
      },
      {
        title: "TimedRobot and the Robot Lifecycle",
        path: "/guides/programming-software/robot-program-and-command-based/timedrobot-lifecycle",
      },
      {
        title: "Why Command-Based? Subsystems and the Scheduler",
        path: "/guides/programming-software/robot-program-and-command-based/command-based-subsystems",
      },
      {
        title: "Writing Commands and Compositions",
        path: "/guides/programming-software/robot-program-and-command-based/writing-commands",
      },
      {
        title: "Reading Joysticks and Binding Triggers",
        path: "/guides/programming-software/robot-program-and-command-based/joysticks-and-triggers",
      },
      {
        title: "CTRE Phoenix 6: Talon FX, Kraken X60/X44, and Falcon 500",
        path: "/guides/programming-software/motors-and-control/ctre-phoenix-6",
      },
      {
        title: "REVLib: SPARK MAX / SPARK Flex with NEO and NEO Vortex",
        path: "/guides/programming-software/motors-and-control/revlib-spark",
      },
      {
        title: "PID Feedback Control",
        path: "/guides/programming-software/motors-and-control/pid-control",
      },
      {
        title: "Feedforward and Motion Profiling",
        path: "/guides/programming-software/motors-and-control/feedforward-and-motion-profiling",
      },
      {
        title: "Kinematics and Odometry: Knowing Where You Are",
        path: "/guides/programming-software/autonomous-trajectories-simulation/kinematics-and-odometry",
      },
      {
        title: "Trajectories with PathPlanner and Choreo",
        path: "/guides/programming-software/autonomous-trajectories-simulation/trajectories-pathplanner-choreo",
      },
      {
        title: "Building Autonomous Routines",
        path: "/guides/programming-software/autonomous-trajectories-simulation/building-autonomous-routines",
      },
      {
        title: "Simulation: Test Without a Robot",
        path: "/guides/programming-software/autonomous-trajectories-simulation/simulation",
      },
      {
        title: "Limit Switches and Beam Breaks",
        path: "/guides/programming-software/sensing-fundamentals/limit-switches-beam-breaks",
      },
      {
        title: "Distance Sensors and Current Sensing",
        path: "/guides/programming-software/sensing-fundamentals/distance-and-current-sensing",
      },
      {
        title: "Quadrature Encoders and How They Work",
        path: "/guides/programming-software/encoders/quadrature-encoders",
      },
      {
        title: "The Field Coordinate System and Odometry",
        path: "/guides/programming-software/gyros-imus-orientation/coordinate-system-odometry",
      },
      {
        title: "Open Loop vs Closed Loop, and the PID Controller",
        path: "/guides/programming-software/closed-loop-control/pid-controller",
      },
      {
        title: "Feedforward: kS, kV, kA, and kG",
        path: "/guides/programming-software/closed-loop-control/feedforward",
      },
      {
        title: "Characterizing a Mechanism with SysId",
        path: "/guides/programming-software/closed-loop-control/sysid-characterization",
      },
      {
        title: "Pose Estimation with Limelight (MegaTag2) and PhotonVision",
        path: "/guides/programming-software/vision-pose-estimation/vision-pose-estimation-tools",
      },
      {
        title: "Fusing Vision with Odometry",
        path: "/guides/programming-software/vision-pose-estimation/fusing-vision-odometry",
      },
      {
        title: "Mini-Project: A Closed-Loop Elevator with Motion Magic",
        path: "/guides/programming-software/worked-examples-mini-projects/mini-project-elevator-motion-magic",
      },
      {
        title: "Mini-Project: A Velocity-Controlled Shooter on REVLib",
        path: "/guides/programming-software/worked-examples-mini-projects/mini-project-rev-shooter",
      },
      {
        title: "Mini-Project: A Teleop Swerve Drive Subsystem",
        path: "/guides/programming-software/worked-examples-mini-projects/mini-project-teleop-swerve",
      },
      {
        title: "Mini-Project: An Autonomous Routine with PathPlanner",
        path: "/guides/programming-software/worked-examples-mini-projects/mini-project-pathplanner-auto",
      },
      {
        title: "Mini-Project: Vision-Aligned Scoring with Limelight",
        path: "/guides/programming-software/worked-examples-mini-projects/mini-project-vision-aligned-scoring",
      },
      {
        title: "A Systematic Debugging Workflow for FRC",
        path: "/guides/programming-software/common-mistakes-troubleshooting/systematic-debugging-workflow",
      },
      {
        title: "Command-Based Pitfalls and How to Avoid Them",
        path: "/guides/programming-software/common-mistakes-troubleshooting/command-based-pitfalls",
      },
      {
        title: "Loop Overruns and Watchdog Warnings",
        path: "/guides/programming-software/common-mistakes-troubleshooting/loop-overruns-watchdog",
      },
      {
        title: "Control Loop Tuning Problems",
        path: "/guides/programming-software/common-mistakes-troubleshooting/control-loop-tuning-problems",
      },
      {
        title: "State-Space Control and Kalman Filtering",
        path: "/guides/programming-software/advanced-techniques-case-studies/state-space-kalman",
      },
      {
        title: "Advanced Pose Estimation: Multi-Tag Fusion and Standard Deviations",
        path: "/guides/programming-software/advanced-techniques-case-studies/advanced-pose-estimation-fusion",
      },
      {
        title: "Robot Coordination, Alerts, and Operator Feedback",
        path: "/guides/programming-software/advanced-techniques-case-studies/robot-coordination-alerts",
      },
      {
        title: "Case Study: Hardening Software Before an Event",
        path: "/guides/programming-software/advanced-techniques-case-studies/case-study-event-hardening",
      },
      {
        title: "Mini-Project 1: A Single-Motor Test Stand from Battery to Spin",
        path: "/guides/electrical-wiring/worked-examples-mini-projects/single-motor-test-stand",
      },
      {
        title: "Mini-Project 2: Current-Limited Drivetrain (CTRE and REV)",
        path: "/guides/electrical-wiring/worked-examples-mini-projects/current-limited-drivetrain",
      },
      {
        title: "Mini-Project 3: A Live Power-Monitoring Dashboard",
        path: "/guides/electrical-wiring/worked-examples-mini-projects/power-monitoring-dashboard",
      },
      {
        title: "Mini-Project 4: A Switchable Channel for Lights and Vision",
        path: "/guides/electrical-wiring/worked-examples-mini-projects/switchable-channel-project",
      },
      {
        title: "Mini-Project 5: CAN Device Bring-Up with Tuner X and the Hardware Client",
        path: "/guides/electrical-wiring/worked-examples-mini-projects/can-device-bring-up",
      },
      {
        title: "Case Study: Powering a Four-Kraken Swerve Drive",
        path: "/guides/electrical-wiring/advanced-techniques-case-studies/case-study-swerve-power",
      },
      {
        title: "Case Study: Migrating the Drivetrain to a CANivore CAN FD Bus",
        path: "/guides/electrical-wiring/advanced-techniques-case-studies/case-study-canivore-canfd",
      },
      {
        title: "Mapping Controllers to Robot Actions",
        path: "/guides/drive-team/driver-station-and-controls/mapping-controllers-to-robot-actions",
      },
      {
        title: "Project 1: A Production-Ready Driver Control Scheme",
        path: "/guides/drive-team/worked-examples-mini-projects/project-driver-control-scheme",
      },
      {
        title: "Project 2: A Drivetrain That Survives a Whole Match",
        path: "/guides/drive-team/worked-examples-mini-projects/project-survivable-drivetrain",
      },
      {
        title: "Worked Example: Current Limits That Prevent Brownouts",
        path: "/guides/safety/safety-worked-examples-mini-projects/current-limits-prevent-brownouts",
      },
    ],
    raised:
      "These lessons teach robot code written for WPILib 2026: packages under edu.wpi.first, SmartDashboard and SendableChooser, robotInit(), and set() on motor controllers. None of them said that WPILib 2027, which Systemcore robots need, moves and renames those APIs, or that the 2027 alphas of CTRE's Phoenix 6, REVLib, PhotonVision, PathPlanner and Limelight's library change constructors and calls too. A team porting one of these lessons to a 2027 robot would hit compile errors with nothing pointing to the cause.",
    outcome:
      "Fixed on 2026-12-06. Each lesson keeps its 2026 code and adds a short 2027 note near its first code sample, or extends the 2027 note it already had, listing what changes for that code: packages move from edu.wpi.first to org.wpilib, robotInit() is gone, a motor controller's set() becomes setThrottle(), SmartDashboard and SendableChooser give way to Telemetry, Tunables and Selectable, and CAN devices take the Systemcore CAN port they're wired to. Every note says the 2027 libraries are alphas as of December 2026. While the notes were being added, six of them briefly said REVLib's 2027 alpha moves ResetMode and PersistMode to com.revrobotics. REVLib 2026 already made that move. Those notes now say so, or drop the line where the lesson's own code was moved to the 2026 import. Some notes also briefly dated WPILib's own Kickoff release to January 9, 2027. WPILib hasn't announced that date, so every note now gives Kickoff's date on its own.",
    quote:
      "WPILib 2027 is in alpha as of Dec 2026, and final names ship with its Kickoff release (Kickoff is Jan 9, 2027).",
    sources: [
      {
        title: "WPILib docs (2027): New for 2027",
        url: "https://docs.wpilib.org/en/2027/docs/yearly-overview/yearly-changelog.html",
      },
      {
        title: "WPILib docs (2027): Removed features",
        url: "https://docs.wpilib.org/en/2027/docs/yearly-overview/removed-features.html",
      },
      {
        title: "WPILib: allwpilib releases",
        url: "https://github.com/wpilibsuite/allwpilib/releases",
      },
      {
        title: "CTRE: Phoenix 6 API changelog",
        url: "https://api.ctr-electronics.com/changelog",
      },
      {
        title: "REV: REVLib changelog",
        url: "https://docs.revrobotics.com/revlib/changelog",
      },
    ],
  },
  {
    id: "systemcore-required-controller",
    date: "2026-12-06",
    status: "corrected",
    summary: "Pages still named the roboRIO as FRC's robot controller, but Systemcore is required for 2027",
    affects: [
      {
        title: "Systemcore and the roboRIO: The Robot's Brain",
        path: "/guides/electrical-wiring/control-system-components/the-roborio",
      },
      {
        title: "The FRC Control System: Hardware and Software",
        path: "/guides/getting-started/culture-teams-and-roles/the-frc-control-system",
      },
      {
        title: "What Is the FRC Control System?",
        path: "/guides/electrical-wiring/control-system-components/what-is-the-frc-control-system",
      },
      {
        title: "From Zero to Robot: Tools and the First Build",
        path: "/guides/getting-started/getting-started-your-first-steps/from-zero-to-robot",
      },
      {
        title: "For a New Student: How to Join a Team",
        path: "/guides/getting-started/getting-started-your-first-steps/new-student-join-a-team",
      },
      {
        title: "Sub-Teams and Roles on an FRC Team",
        path: "/guides/getting-started/culture-teams-and-roles/sub-teams-and-roles",
      },
      {
        title: "Sub-Teams and the Org Chart",
        path: "/guides/business-operations/team-structure-and-leadership/sub-teams-and-org-chart",
      },
      {
        title: "The Drive Coach and the Technician",
        path: "/guides/drive-team/the-drive-team-and-its-roles/the-drive-coach-and-technician",
      },
      {
        title: "How an FRC Match Is Structured",
        path: "/guides/drive-team/prerequisites/how-an-frc-match-is-structured",
      },
      {
        title: "The FRC Control System Explained: Systemcore, PDH, Radio, and Everything Between",
        path: "/blog/frc-control-system-explained",
      },
      {
        title:
          "The roboRIO 2.0: Imaging, Setup & Managing FRC's Robot Brain Through 2026",
        path: "/blog/frc-roborio-guide",
      },
      {
        title: "What Is FRC? FIRST Robotics Competition Explained",
        path: "/blog/what-is-frc",
      },
      {
        title: "The FRC Kit of Parts, Explained",
        path: "/blog/frc-kit-of-parts-explained",
      },
      {
        title: "FRC vs FTC vs VEX: Which Robotics Program Is Right for You?",
        path: "/blog/frc-vs-ftc-vs-vex",
      },
      {
        title: "How Much Does an FRC Team Cost? A Rookie Season Budget Worksheet",
        path: "/blog/frc-team-budget-worksheet",
      },
      {
        title: "Joining an FRC Team: Your First-Season Survival Guide",
        path: "/blog/joining-your-first-frc-team",
      },
      {
        title: "FRC Build Season Timeline: A Week-by-Week Plan from Kickoff to Competition",
        path: "/blog/frc-build-season-timeline",
      },
      {
        title: "What Happens at FRC Kickoff (and How to Prepare)",
        path: "/blog/what-happens-at-frc-kickoff",
      },
    ],
    raised:
      "These pages presented the roboRIO as the controller every FRC robot uses. The article on what FRC is listed \"A control system built around the roboRIO, the official robot controller\", and the roboRIO lesson was summed up as \"What the roboRIO is, the I/O it provides, and how it is powered and connected.\" FIRST has since said every team gets a free 4 GB Systemcore in the 2027 Kickoff Kit and must use it for the 2027 season, and that Systemcore is the only legal main robot controller at official 2027 events.",
    outcome:
      "Fixed on 2026-12-06. Each page now names Systemcore as the required controller for 2027 and keeps the roboRIO as the controller on 2026 and older robots. The roboRIO lesson and the roboRIO 2.0 article stay roboRIO references with a 2027 note at the top, and the lesson adds a short Systemcore overview. FIRST hasn't said whether offseason events will allow roboRIO robots, and the roboRIO 2.0 article says so. The Getting Started control system lesson also notes that the 2027 rule preview moves events in China to the new VH-109 V2 radio.",
    quote:
      "For 2027 that update is the new Systemcore controller: every team, rookie or veteran, gets one 4 GB Systemcore free in the Kickoff Kit's Season Specific Box.",
    sources: [
      {
        title: "FIRST: 2026 Systemcore Pricing and Availability",
        url: "https://www.firstinspires.org/community-blog/2026-systemcore-pricing-and-availability",
      },
      {
        title: "FIRST: Systemcore On-sale Date Update",
        url: "https://www.firstinspires.org/community-blog/2026-systemcore-on-sale-date-update",
      },
      {
        title: "FIRST: 2027 Event and Robot Rule Preview, Part 2",
        url: "https://www.firstinspires.org/community-blog/2026-event-robot-rule-preview-for-2027-season-part-2",
      },
    ],
  },
  {
    id: "systemcore-2027-preview-articles",
    date: "2026-12-06",
    status: "corrected",
    summary: "Three 2027 preview articles said Systemcore had no announced price and might not be free",
    affects: [
      {
        title: "SystemCore: FRC's New 2027 Control System Explained",
        path: "/blog/frc-systemcore",
      },
      {
        title: "FRC 2027 BIOCORE: Everything We Know Before Kickoff",
        path: "/blog/frc-2027-biocore",
      },
      {
        title: "The 2027 FRC Season Calendar: Every Deadline & Fee",
        path: "/blog/frc-2027-season-calendar",
      },
    ],
    raised:
      "The three 2027 preview articles were written in August, before FIRST announced how teams get Systemcore. The BIOCORE article said \"there is no announced SystemCore price\" and \"Do not assume the controller is free in the KOP\", and the season calendar said \"as of August 3, 2026 no SystemCore price has been published\". On September 23, 2026 FIRST announced a free 4 GB unit for every team in the Kickoff Kit, a $550 price for the 4 GB model and $450 for the 2 GB model, and that teams must use Systemcore for 2027.",
    outcome:
      "Fixed on 2026-12-06. All three now give the free Kickoff Kit unit, the $550 4 GB spare sold on the FIRST Storefront since December 3, 2026, the $450 2 GB model due in 2027, and FIRST's statement that Systemcore is the only legal main robot controller at official 2027 events. The Systemcore article also covers the Black Tote cables, the late-December shipping start, the 2027 Driver Station and what's still unannounced, like the 2027 wiring rules and LabVIEW support.",
    quote:
      "In September 2026 FIRST made it official: every FRC team gets a free SystemCore in the 2027 Kickoff Kit and is required to use it for the 2027 season.",
    sources: [
      {
        title: "FIRST: 2026 Systemcore Pricing and Availability",
        url: "https://www.firstinspires.org/community-blog/2026-systemcore-pricing-and-availability",
      },
      {
        title: "FIRST: Systemcore On-sale Date Update",
        url: "https://www.firstinspires.org/community-blog/2026-systemcore-on-sale-date-update",
      },
      {
        title: "FIRST: Systemcore Shipping Details",
        url: "https://www.firstinspires.org/community-blog/2026-systemcore-shipping-details",
      },
    ],
  },
  {
    id: "systemcore-toolchain-driver-station",
    date: "2026-12-06",
    status: "corrected",
    summary: "Setup and software pages taught only NI's Game Tools, roboRIO imaging and the NI Driver Station",
    affects: [
      {
        title: "Installing the Toolchain: WPILib and the Driver Station",
        path: "/guides/programming-software/foundations-tools-and-first-program/installing-the-toolchain",
      },
      {
        title: "VS Code, the WPILib Extension, and Deploying Code",
        path: "/guides/programming-software/foundations-tools-and-first-program/vscode-and-deploying",
      },
      {
        title: "Choosing a Language: Java, C++, or Python",
        path: "/guides/programming-software/foundations-tools-and-first-program/choosing-a-language",
      },
      {
        title: "The FRC Software Stack: What Runs Where",
        path: "/guides/programming-software/foundations-tools-and-first-program/frc-software-stack",
      },
      {
        title: "Project 2: Deploy a Real Arcade-Drive Program",
        path: "/guides/getting-started/worked-examples-mini-projects/deploy-arcade-drive",
      },
      {
        title: "The FRC Driver Station Software",
        path: "/guides/drive-team/driver-station-and-controls/the-frc-driver-station-software",
      },
      {
        title: "The Connection Chain: When the Driver Station Won't Connect",
        path: "/guides/getting-started/common-mistakes-troubleshooting/driver-station-connection",
      },
      {
        title: "Connecting to the Field and FMS",
        path: "/guides/drive-team/driver-station-and-controls/connecting-to-the-field-and-fms",
      },
      {
        title: "Installing WPILib and VS Code for FRC (Step by Step)",
        path: "/blog/frc-wpilib-installation-guide",
      },
      {
        title: "WPILib Won't Deploy: Every Cause and How to Fix It",
        path: "/blog/frc-wpilib-deploy-troubleshooting",
      },
      {
        title: "FRC Programming Tutorial: Getting Started with WPILib",
        path: "/blog/frc-programming-tutorial",
      },
      {
        title: "The FRC Software Toolbox: Driver Station, Dashboards, AdvantageScope & SysId",
        path: "/blog/frc-software-tools",
      },
      {
        title: "FRC \"No Robot Code\" & Driver Station Won't Connect: Full Fix Checklist",
        path: "/blog/frc-no-robot-code-driver-station-troubleshooting",
      },
      {
        title: "FRC Programming Languages: Java vs C++ vs Python",
        path: "/blog/frc-java-vs-python-vs-cpp",
      },
      {
        title: "FRC Driver Dashboards: Shuffleboard vs Elastic vs Glass",
        path: "/blog/frc-dashboards-shuffleboard-elastic",
      },
      {
        title: "AdvantageScope: Logging and Reviewing FRC Robot Data",
        path: "/blog/frc-advantagescope-guide",
      },
      {
        title: "FRC Robot Radio & Networking: Setup, IP Addresses & the 2026 Wiring Change",
        path: "/blog/frc-radio-networking-guide",
      },
    ],
    raised:
      "The toolchain lesson was summed up as \"Install WPILib (VS Code + extension) and the NI FRC Game Tools (Driver Station + roboRIO Imaging Tool), then image a roboRIO.\" The other setup, deploy and Driver Station pages assumed the same path. For 2027, WPILib and the new 2027 FIRST Driver Station support only Systemcore, and a Systemcore gets OS updates and its team number from its own web page, not from an imaging tool. WPILib 2027 also removes Shuffleboard, SmartDashboard and the roboRIO Team Number Setter, and LabVIEW isn't currently supported on Systemcore.",
    outcome:
      "Fixed on 2026-12-06. These pages now cover the 2027 path first: WPILib 2027 (still a pre-release), the 2027 FIRST Driver Station on Windows, macOS or Linux with FMS support on Windows only, setup on the robot.local web page, and the move from edu.wpi.first to org.wpilib packages. The NI Game Tools steps stay, labeled for roboRIO robots. While this update was being made, a few pages briefly gave Systemcore's USB addresses as 172.28.0.1 and 172.29.0.1, copied from a WPILib troubleshooting page that's out of date. They now say 172.26.0.1 on Windows and 172.27.0.1 on macOS and Linux, the addresses Limelight's Systemcore OS has used since its Alpha/Beta 10 release.",
    quote:
      "Install WPILib (VS Code + extension) and the 2027 FIRST Driver Station, then update and configure a Systemcore from its web page.",
    sources: [
      {
        title: "WPILib blog: The 2027 FIRST Driver Station",
        url: "https://wpilib.org/blog/the-2027-first-driver-station",
      },
      {
        title: "WPILib docs (2027): New for 2027",
        url: "https://docs.wpilib.org/en/2027/docs/yearly-overview/yearly-changelog.html",
      },
      {
        title: "WPILib docs (2027): Removed features",
        url: "https://docs.wpilib.org/en/2027/docs/yearly-overview/removed-features.html",
      },
      {
        title: "Limelight: Systemcore OS releases and changelog",
        url: "https://github.com/LimelightVision/systemcore-os-public",
      },
    ],
  },
  {
    id: "systemcore-brownout-thresholds",
    date: "2026-12-06",
    status: "corrected",
    summary: "Brownout lessons gave only the roboRIO's thresholds and warning light",
    affects: [
      {
        title: "Brownouts: Why the Robot Goes Limp Mid-Match",
        path: "/guides/getting-started/common-mistakes-troubleshooting/brownouts",
      },
      {
        title: "Brownouts: Why the Robot Goes Limp",
        path: "/guides/electrical-wiring/common-mistakes-troubleshooting/diagnosing-brownouts",
      },
      {
        title: "Troubleshooting Electrical Faults",
        path: "/guides/electrical-wiring/connections-rules-troubleshooting/troubleshooting-electrical-faults",
      },
      {
        title: "Worked Example: Current Limits That Prevent Brownouts",
        path: "/guides/safety/safety-worked-examples-mini-projects/current-limits-prevent-brownouts",
      },
      {
        title: "Troubleshooting Brownouts and Power Sag",
        path: "/guides/safety/safety-common-mistakes-troubleshooting/troubleshooting-brownouts-power-sag",
      },
      {
        title: "The Robot Browns Out or Goes Sluggish Mid-Match",
        path: "/guides/drive-team/common-mistakes-troubleshooting/troubleshoot-brownouts",
      },
      {
        title: "Battery Management",
        path: "/guides/drive-team/the-pit-and-match-turnaround/battery-management",
      },
      {
        title: "Project 2: A Drivetrain That Survives a Whole Match",
        path: "/guides/drive-team/worked-examples-mini-projects/project-survivable-drivetrain",
      },
      {
        title: "Mini-Project 3: A Live Power-Monitoring Dashboard",
        path: "/guides/electrical-wiring/worked-examples-mini-projects/power-monitoring-dashboard",
      },
      {
        title: "Mini-Project 2: Current-Limited Drivetrain (CTRE and REV)",
        path: "/guides/electrical-wiring/worked-examples-mini-projects/current-limited-drivetrain",
      },
      {
        title: "Ohm's Law and Electrical Power",
        path: "/guides/electrical-wiring/prerequisites/ohms-law-and-power",
      },
      {
        title: "Power, Brown-Outs, and CAN Bus Faults",
        path: "/guides/programming-software/common-mistakes-troubleshooting/power-brownouts-can-faults",
      },
      {
        title: "What Makes a Great Drive Team",
        path: "/guides/drive-team/prerequisites/what-makes-a-great-drive-team",
      },
      {
        title: "FRC Brownout: Why Your Robot Goes Limp and How to Actually Fix It",
        path: "/blog/frc-brownout",
      },
    ],
    raised:
      "These pages explained brownouts entirely through the roboRIO: its thresholds (6.3V on the original roboRIO, 6.75V by default on the roboRIO 2.0) and its amber Power LED. With Systemcore required for 2027, a team reading them would look for a light Systemcore doesn't have.",
    outcome:
      "Fixed on 2026-12-06. The roboRIO material stays, labeled as the roboRIO's, and each page adds Systemcore: its pre-release firmware browns out at 6.75V by default and recovers at 7.5V, both configurable. The longer notes add that during a brownout it zeroes digital outputs, holds PWM outputs at neutral for 60 ms before turning them off, and blinks its red STATUS light fast. The pages that use that light to diagnose a brownout add that a fast blink can also mean a CAN bus fault. Whether CAN motor controllers are disabled in a Systemcore brownout isn't documented yet.",
    quote:
      "A healthy battery under load should stay well above 7V; if it dives toward the brownout level (6.75V by default on Systemcore and the roboRIO 2.0, 6.3V on the original roboRIO) you have your answer.",
    sources: [
      {
        title: "Limelight: Systemcore OS releases and changelog",
        url: "https://github.com/LimelightVision/systemcore-os-public",
      },
      {
        title: "WPILib docs: roboRIO Brownout and Understanding Current Draw",
        url: "https://docs.wpilib.org/en/2027/docs/software/systemcore-info/roborio-brownouts.html",
      },
    ],
  },
  {
    id: "systemcore-wiring-power",
    date: "2026-12-06",
    status: "corrected",
    summary: "Wiring pages showed only roboRIO power wiring and gave 2026 rules as if they were current",
    affects: [
      {
        title: "Full Robot Wiring Walkthrough",
        path: "/guides/electrical-wiring/connections-rules-troubleshooting/full-robot-wiring-walkthrough",
      },
      {
        title: "The Legal Wiring Rules (Game Manual)",
        path: "/guides/electrical-wiring/connections-rules-troubleshooting/legal-wiring-rules",
      },
      {
        title: "Wire Gauge, Fuses, and Electrical Safety Basics",
        path: "/guides/electrical-wiring/prerequisites/wire-gauge-fuses-and-safety",
      },
      {
        title: "Wire Gauge Selection by Current (AWG)",
        path: "/guides/electrical-wiring/power-battery-breakers/wire-gauge-selection",
      },
      {
        title: "Branch Circuit Breakers and Fuses",
        path: "/guides/electrical-wiring/power-battery-breakers/branch-circuit-breakers",
      },
      {
        title: "Connection Mistakes: WAGOs, Crimps, and Strip Lengths",
        path: "/guides/electrical-wiring/common-mistakes-troubleshooting/connection-mistakes",
      },
      {
        title: "Electrical Isolation and Wiring Mistakes Inspectors Fail You For",
        path: "/guides/safety/safety-common-mistakes-troubleshooting/electrical-isolation-wiring-mistakes",
      },
      {
        title: "Noise, Grounding, and Signal Integrity",
        path: "/guides/electrical-wiring/advanced-techniques-case-studies/noise-grounding-signal-integrity",
      },
      {
        title: "Mini-Project 1: A Single-Motor Test Stand from Battery to Spin",
        path: "/guides/electrical-wiring/worked-examples-mini-projects/single-motor-test-stand",
      },
      {
        title: "How to Wire an FRC Robot: A Beginner Electrical Guide",
        path: "/blog/how-to-wire-an-frc-robot",
      },
      {
        title: "How to Pass FRC Robot Inspection: Full Walkthrough",
        path: "/blog/frc-inspection-checklist-guide",
      },
      {
        title: "FRC Pit Checklist and Competition Packing List (Printable, 2026)",
        path: "/blog/frc-pit-checklist-competition-packing-list",
      },
      {
        title: "FRC PDH: The Power Distribution Hub Explained (Channels, Fuses & Wiring)",
        path: "/blog/frc-pdh-power-distribution-hub",
      },
    ],
    raised:
      "The wiring lessons and articles showed how to power and connect a roboRIO and quoted the 2026 manual's rules for the controller's channel, fuse and wire gauge without saying which season they came from. Systemcore has no Weidmuller power input. It takes battery voltage through a 4-pin Molex Micro-Fit+ port, using the cable that ships with it, and WPILib's testing guide says not to power it through a regulator. Its CAN and RSL ports use 2-pin Molex SL connectors.",
    outcome:
      "Fixed on 2026-12-06. The roboRIO steps stay, labeled as 2026 rules, and each page adds how Systemcore is powered and wired. The 2027 rules for Systemcore's power channel, fuse, wire gauge and radio port haven't been published, and the pages say they come with the game manual at Kickoff on January 9, 2027. The breaker lesson and the inspection article add that relays like the Spike are removed for 2027 because Systemcore can't drive them, so compressors and solenoids move to a PCM or Pneumatic Hub.",
    quote:
      "Feed it battery voltage from your power distribution device, not through a regulator: WPILib's Systemcore testing guide says not to use one, because the VRM can't supply enough current under full load.",
    sources: [
      {
        title: "WPILib: SystemcoreTesting guide",
        url: "https://github.com/wpilibsuite/SystemcoreTesting",
      },
      {
        title: "FIRST: Control System Update, FIRST Tech Challenge Edition (December 2025)",
        url: "https://www.firstinspires.org/community-blog/control-system-update-first-tech-challenge-edition",
      },
      {
        title: "FIRST: 2027 Event and Robot Rule Preview, Part 2",
        url: "https://www.firstinspires.org/community-blog/2026-event-robot-rule-preview-for-2027-season-part-2",
      },
      {
        title: "2026 FRC Game Manual (REBUILT)",
        url: "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
    ],
  },
  {
    id: "systemcore-can-buses",
    date: "2026-12-06",
    status: "corrected",
    summary: "CAN lessons assumed a single bus terminated at the roboRIO",
    affects: [
      {
        title: "Building a Reliable CAN Bus",
        path: "/guides/electrical-wiring/motor-controllers-can-bus/building-a-reliable-can-bus",
      },
      {
        title: "CAN Bus Failures: Intermittent Devices and Dropped Comms",
        path: "/guides/electrical-wiring/common-mistakes-troubleshooting/can-bus-failures",
      },
      {
        title: "CAN Bus Gremlins: Missing and Conflicting Devices",
        path: "/guides/getting-started/common-mistakes-troubleshooting/can-bus-troubleshooting",
      },
      {
        title: "Mini-Project 5: CAN Device Bring-Up with Tuner X and the Hardware Client",
        path: "/guides/electrical-wiring/worked-examples-mini-projects/can-device-bring-up",
      },
      {
        title: "Case Study: Migrating the Drivetrain to a CANivore CAN FD Bus",
        path: "/guides/electrical-wiring/advanced-techniques-case-studies/case-study-canivore-canfd",
      },
      {
        title: "Case Study: Powering a Four-Kraken Swerve Drive",
        path: "/guides/electrical-wiring/advanced-techniques-case-studies/case-study-swerve-power",
      },
      {
        title: "FRC CAN Bus Explained (and How to Fix Common Problems)",
        path: "/blog/frc-can-bus",
      },
      {
        title: "CTRE Phoenix for FRC: Kraken X60/X44, TalonFX, Phoenix 6, CANcoder & Pigeon 2",
        path: "/blog/frc-ctre-phoenix-ecosystem",
      },
    ],
    raised:
      "These pages described the CAN bus as one daisy chain that starts at the roboRIO, which has a terminating resistor built in. One quiz explanation said the two terminators are \"one built into the roboRIO and one into the CTRE PDP\". Systemcore, required for 2027, has 5 separate CAN buses, each with its own termination at the controller end.",
    outcome:
      "Fixed on 2026-12-06. The roboRIO layouts stay, labeled, and each page adds a 2027 note: Systemcore's 5 CAN buses can run CAN FD, each is terminated inside the controller so only the far end of a bus needs a terminator, and they use 2-pin Molex SL connectors, with adapter cables in the Kit. The termination detail comes from Limelight's alpha spec sheet. The CANivore pages add that the CANivore stays legal in 2027, and that FIRST plans to require every CAN bus to start at Systemcore from 2028.",
    quote:
      "FIRST requires the new Systemcore controller for the 2027 season, and it has 5 separate CAN buses instead of one.",
    sources: [
      {
        title: "FIRST: Updates on the Future Robot Controller (March 2025)",
        url: "https://www.firstinspires.org/community-blog/march-updates-on-the-future-robot-controller",
      },
      {
        title: "Limelight: Systemcore Specifications (alpha)",
        url: "https://downloads.limelightvision.io/documents/systemcore_specifications_june15_2025_alpha.pdf",
      },
      {
        title: "FIRST: 2027 Event and Robot Rule Preview, Part 1",
        url: "https://www.firstinspires.org/community-blog/2026-event-robot-rule-preview-for-2027-season-part-1",
      },
      {
        title: "FIRST: Systemcore On-sale Date Update",
        url: "https://www.firstinspires.org/community-blog/2026-systemcore-on-sale-date-update",
      },
    ],
  },
  {
    id: "systemcore-smart-io-sensors",
    date: "2026-12-06",
    status: "corrected",
    summary: "Sensor lessons covered only the roboRIO's DIO, analog, PWM and MXP ports",
    affects: [
      {
        title: "Gyros and IMUs: Pigeon 2.0, NavX2, and ADIS",
        path: "/guides/programming-software/gyros-imus-orientation/gyros-and-imus",
      },
      {
        title: "Mounting, Calibrating, and Trusting Your IMU",
        path: "/guides/programming-software/gyros-imus-orientation/imu-mounting-calibration",
      },
      {
        title: "Absolute Encoders: Duty-Cycle, Analog, and the REV Through Bore",
        path: "/guides/programming-software/encoders/absolute-encoders",
      },
      {
        title: "Quadrature Encoders and How They Work",
        path: "/guides/programming-software/encoders/quadrature-encoders",
      },
      {
        title: "PWM vs CAN Control",
        path: "/guides/electrical-wiring/motor-controllers-can-bus/pwm-vs-can",
      },
      {
        title: "FRC Sensors Explained: Encoders, Gyros, Beam Breaks, and Limit Switches",
        path: "/blog/frc-sensors-guide",
      },
      {
        title: "FRC LED Lights: Wiring, Power Budgeting, and the WPILib AddressableLED API",
        path: "/blog/frc-led-lights",
      },
    ],
    raised:
      "These pages described sensors, encoders, LED strips and PWM motor controllers plugging into the roboRIO's headers. The sensors article described digital signals as \"on/off or pulse-train signals on the roboRIO's DIO ports\". Systemcore replaces those headers with 6 Smart I/O ports that are set in software, runs its sensor power and logic at 3.3V instead of 5V, and has no MXP or SPI port. WPILib 2027 also drops the SPI IMUs and analog gyros.",
    outcome:
      "Fixed on 2026-12-06. The roboRIO material stays, labeled, and each page adds a 2027 note: sensors, encoders, LED strips and PWM motor controllers now share Systemcore's 6 Smart I/O ports, analog inputs read 0 to 3.3V, a quadrature encoder takes two ports, and Systemcore has a built-in IMU. The IMU figures come from Limelight's alpha spec sheet and are labeled pre-release.",
    quote:
      "Instead of separate DIO and analog headers it has 6 Smart I/O ports (0-5), each set in software as digital in, digital out, analog in, PWM out, or PWM/duty-cycle in.",
    sources: [
      {
        title: "FIRST: Updates on the Future Robot Controller (March 2025)",
        url: "https://www.firstinspires.org/community-blog/march-updates-on-the-future-robot-controller",
      },
      {
        title: "WPILib docs (2027): Digital Inputs, Hardware",
        url: "https://docs.wpilib.org/en/2027/docs/hardware/sensors/digital-inputs-hardware.html",
      },
      {
        title: "WPILib docs (2027): Removed features",
        url: "https://docs.wpilib.org/en/2027/docs/yearly-overview/removed-features.html",
      },
      {
        title: "Limelight: Systemcore Specifications (alpha)",
        url: "https://downloads.limelightvision.io/documents/systemcore_specifications_june15_2025_alpha.pdf",
      },
    ],
  },
  {
    id: "systemcore-status-lights",
    date: "2026-12-06",
    status: "corrected",
    summary: "Status light guides decoded only the roboRIO's lights",
    affects: [
      {
        title: "Reading the Lights: A Diagnostic Decision Tree",
        path: "/guides/electrical-wiring/common-mistakes-troubleshooting/reading-the-status-lights",
      },
      {
        title: "The Pre-Match and Post-Crash Checklists",
        path: "/guides/electrical-wiring/common-mistakes-troubleshooting/pre-match-post-crash-checklists",
      },
      {
        title: "FRC Status Lights & Blink Codes: The Complete Decoder",
        path: "/blog/frc-status-lights-and-error-codes",
      },
    ],
    raised:
      "The decision tree lesson and the blink code article decoded only the roboRIO's Power, Status and Comm lights, and the article said \"as of August 6, 2026 there is no published Systemcore LED reference table.\" Limelight's Systemcore spec sheet and OS changelog do describe the new lights, though both are pre-release.",
    outcome:
      "Fixed on 2026-12-06. The roboRIO decoders stay, labeled for 2026 and older robots, and each page adds Systemcore's lights: POWER solid green means it's on, MODE is solid yellow when disabled and blinks when enabled, and STATUS turns red for a hardware fault or brownout. The blink code article adds that a fast red blink means a brownout or a CAN bus fault, and a slow one a display fault. The pages flag all of this as pre-release, since production units may differ, and point to the unit's screen, which shows faults, IP addresses and the team number.",
    quote:
      "Limelight's Systemcore OS changelog adds more: STATUS blinks red fast during a brownout, and also blinks fast for a CAN bus fault (a slow blink is a display fault).",
    sources: [
      {
        title: "Limelight: Systemcore Specifications (alpha)",
        url: "https://downloads.limelightvision.io/documents/systemcore_specifications_june15_2025_alpha.pdf",
      },
      {
        title: "Limelight: Systemcore OS releases and changelog",
        url: "https://github.com/LimelightVision/systemcore-os-public",
      },
    ],
  },
  {
    id: "vh-109-radio-power",
    date: "2026-12-06",
    status: "corrected",
    summary: "Three articles said the VH-109 radio is powered through the Radio Power Module or the VRM",
    affects: [
      {
        title: "The FRC Control System Explained: Systemcore, PDH, Radio, and Everything Between",
        path: "/blog/frc-control-system-explained",
      },
      {
        title:
          "The roboRIO 2.0: Imaging, Setup & Managing FRC's Robot Brain Through 2026",
        path: "/blog/frc-roborio-guide",
      },
      {
        title: "FRC PDH: The Power Distribution Hub Explained (Channels, Fuses & Wiring)",
        path: "/blog/frc-pdh-power-distribution-hub",
      },
    ],
    raised:
      "The control system article said the VH-109 radio is powered through a dedicated Radio Power Module. The roboRIO 2.0 article said \"Your robot radio is powered separately, usually from the Voltage Regulator Module (VRM)\", and the PDH article's channel table listed \"Radio (via VRM or Radio Power Module)\" and warned \"The radio needs a regulator (VRM or Radio Power Module).\" Under the 2026 manual the VH-109 runs straight off the power distribution device on its own 10A non-switched channel, and the RPM and VRM could only power the old OM5P radio, which was used only at events in China.",
    outcome:
      "Fixed on 2026-12-06. All three now say the VH-109 is wired directly to the PDP or PDH on its own 10A non-switched channel, and that the VRM and Radio Power Module were only legal with the OM5P. The 2027 radio power rule hasn't been published yet.",
    quote:
      "The VRM and Radio Power Module were only legal with the old OM5P radio.",
    sources: [
      {
        title: "2026 FRC Game Manual (REBUILT)",
        url: "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
      },
      {
        title: "REV: Getting Started with the Radio Power Module",
        url: "https://docs.revrobotics.com/ion-control-system/rpm/gs",
      },
    ],
  },
  {
    id: "systemcore-dio-pull-up",
    date: "2026-12-06",
    status: "corrected",
    summary: "The Systemcore switch wiring notes logged on 2026-12-05 described alpha hardware, not production units",
    affects: [
      {
        title: "Limit Switches and Beam Breaks",
        path: "/guides/programming-software/sensing-fundamentals/limit-switches-beam-breaks",
      },
      {
        title: "How Sensors Talk to the Robot Controller: DIO, Analog, and CAN",
        path: "/guides/programming-software/sensing-fundamentals/sensor-interfaces",
      },
    ],
    raised:
      "The 2027 notes added to these lessons on 2026-12-05 said Systemcore's \"Smart I/O ports work the opposite way: they use pull-down resistors, and a switch is wired between the signal and 3.3V pins\", and told readers to drop the inversion in the limit switch code. That's how the alpha units worked. FIRST announced in December 2025 that it was changing the I/O to pull-up in digital mode, and WPILib's Systemcore testing guide says beta units are pull-up, matching the roboRIO. The notes had followed WPILib's 2027 digital input page, which still shows the alpha wiring.",
    outcome:
      "Fixed on 2026-12-06. Both notes now say alpha units used pull-down resistors, FIRST announced pull-ups for production units, and WPILib's page still shows the alpha wiring. The roboRIO wiring and the inverted reading in the limit switch code stay, and the notes say to test a switch by hand before trusting its reading. The 3.3V warning stays too: Systemcore's power pins supply 3.3V, not the roboRIO's 5V.",
    quote:
      "WPILib's 2027 digital input page still shows the alpha pull-down wiring, so press the switch by hand and watch the reading before you trust it as an end stop.",
    sources: [
      {
        title: "FIRST: Control System Update, FIRST Tech Challenge Edition (December 2025)",
        url: "https://www.firstinspires.org/community-blog/control-system-update-first-tech-challenge-edition",
      },
      {
        title: "WPILib: SystemcoreTesting guide",
        url: "https://github.com/wpilibsuite/SystemcoreTesting",
      },
      {
        title: "WPILib docs (2027): Digital Inputs, Hardware",
        url: "https://docs.wpilib.org/en/2027/docs/hardware/sensors/digital-inputs-hardware.html",
      },
    ],
  },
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
        title: "How Sensors Talk to the Robot Controller: DIO, Analog, and CAN",
        path: "/guides/programming-software/sensing-fundamentals/sensor-interfaces",
      },
    ],
    raised:
      "Both lessons taught the roboRIO's DIO behavior as the whole story. The limit switch example inverts the reading with \"boolean atTop = !topLimit.get();   // invert: pull-up makes open == true\", and the interfaces lesson said \"Every DIO port has a built-in pull-up resistor between power and signal, so a normally-open switch wired between signal and ground reads true (high) when open and false (low) when pressed\". FIRST requires Systemcore for the 2027 season, and its Smart I/O ports use pull-down resistors at 3.3V, so that code and wiring read backwards on the new controller.",
    outcome:
      "Fixed on 2026-12-05. The roboRIO material stays, and each lesson now has a labeled 2027 note: on Systemcore a switch is wired between signal and the 3.3V power pin, an open switch reads false and a pressed one reads true, so the limit switch code drops the inversion. Both notes say the power pins supply 3.3V instead of 5V, so check a sensor's datasheet before moving it over. Update on 2026-12-06: this fix described the alpha units, not production ones. FIRST changed production units to pull-up resistors, matching the roboRIO, so both notes were rewritten the next day. See the 2026-12-06 entry on these lessons.",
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
    outcome:
      "The lesson now carries the exception and cites the rule number. Update on 2026-12-06: FIRST's 2027 rule preview moves events in China to the new VH-109 V2 radio, so the lesson now says the 2026 manual required an OpenMesh radio there and adds the 2027 change.",
    quote:
      "Those radios are no longer used in most of the world, but the 2026 manual (R702) still required an OpenMesh radio at events held in China.",
    sources: [
      {
        title: "FIRST — Competition Manual and Q&A System",
        url: "https://www.firstinspires.org/resource-library/frc/competition-manual-qa-system",
      },
      {
        title: "FIRST: 2027 Event and Robot Rule Preview, Part 2",
        url: "https://www.firstinspires.org/community-blog/2026-event-robot-rule-preview-for-2027-season-part-2",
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
