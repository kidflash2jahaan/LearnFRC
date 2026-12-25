import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { getArticles } from "@/lib/queries";
import { getPathBySlug, stepHref, SYSTEMCORE_PATH_SLUG } from "@/lib/paths-data";
import { JsonLd } from "@/components/json-ld";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow, ArrowOut } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { PhotoBand } from "@/components/ui/photo-band";
import { LessonRows } from "@/components/blog/article-next-step";
import { SYSTEMCORE_PATH_HREF, systemcorePathLessons } from "@/components/blog/systemcore-path";
import { KickoffCountdown, KickoffPhaseText } from "./_countdown";
import { kickoffPhase, type KickoffPhase } from "./_phase";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

const TITLE = "FRC 2027 Kickoff Countdown: BIOCORE Reveal, Jan 9";
const DESCRIPTION =
  "The 2027 FRC Kickoff is January 9 at 12:00 p.m. ET: what FIRST has confirmed, a checklist for Kickoff weekend, and how to get your Systemcore ready.";

export const metadata: Metadata = {
  // Already a full title tag, so skip the " · LearnFRC" template.
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/kickoff" },
  openGraph: {
    type: "website",
    url: `${SITE}/kickoff`,
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

// Article titles come from the live catalog, and the words switch at the
// broadcast (12:00 and 1:30 p.m. ET Jan 9). 15 minutes keeps the cached HTML
// close to the clock; KickoffPhaseText corrects it on screen in between.
export const revalidate = 900;

const FIRST_KICKOFF = "https://www.firstinspires.org/robotics/frc/kickoff";
const FIRST_CALENDAR = "https://www.firstinspires.org/programs/calendar?program=frc";
const FIRST_SYSTEMCORE =
  "https://www.firstinspires.org/community-blog/2026-systemcore-pricing-and-availability";
const WPILIB_2027 = "https://docs.wpilib.org/en/2027/docs/yearly-overview/yearly-changelog.html";
const WPILIB_RELEASES = "https://github.com/wpilibsuite/allwpilib/releases";
const FIRST_KIT = "https://www.firstinspires.org/resources/library/frc/kit-of-parts";
const WPILIB_DOCS = "https://docs.wpilib.org/en/latest/docs";
const WPILIB_RETURNING = `${WPILIB_DOCS}/yearly-overview/returning-quickstart.html`;

/**
 * What's on record before the reveal. Each line is something FIRST or WPILib
 * has published, with the page that says it. Checked Dec 25, 2026. Nothing
 * here is a guess about the game itself.
 */
const CONFIRMED: {
  title: string;
  /** The title once Kickoff starts, when the first one stops being true. */
  titleAfter?: string;
  detail: string;
  source: { label: string; href: string };
}[] = [
  {
    title: "The game is BIOCORE presented by Haas",
    detail:
      "Revealed Saturday, January 9, 2027 at 12:00 p.m. ET on the FIRST Robotics Competition YouTube channel, with field tours and the game manual's encryption code in the same broadcast.",
    source: { label: "FIRST, Kickoff", href: FIRST_KICKOFF },
  },
  {
    title: "Systemcore is the required robot controller",
    detail:
      "Every FRC team gets a 4 GB Systemcore in the 2027 Kickoff Kit and has to use it for the 2027 season. It replaces the roboRIO.",
    source: { label: "FIRST, Systemcore pricing and availability", href: FIRST_SYSTEMCORE },
  },
  {
    title: "The 2027 season calendar is set",
    detail:
      "Kickoff January 9, payment for added events due January 21, Week Zero on February 20, Weeks 1 to 7 from March 3 to April 18, and the FIRST Championship in Houston from April 28 to May 1.",
    source: { label: "FIRST, season calendar", href: FIRST_CALENDAR },
  },
  {
    title: "WPILib 2027 is still a prerelease",
    titleAfter: "WPILib 2027 was a prerelease in December",
    detail:
      "WPILib's 2027 software, the first built for Systemcore, went into beta on December 19. On December 25 that first beta was still the newest release on GitHub.",
    source: { label: "WPILib, releases on GitHub", href: WPILIB_RELEASES },
  },
];

/**
 * Kickoff weekend, in order. The advice is our Kickoff article's; the two kit
 * deadlines are FIRST's (Kit of Parts page, checked Dec 25, 2026). The
 * Kickoff-day Shorts send people here (#checklist), so keep the section.
 */
const CHECKLIST: { title: string; detail: string; link?: { label: string; href: string } }[] = [
  {
    title: "Pick a rules expert before the stream",
    detail:
      "One person owns the game manual and every Team Update for the rest of the season. Everyone still reads it.",
  },
  {
    title: "Watch the reveal twice",
    detail:
      "It starts Saturday at 12:00 p.m. ET. The second time through, pause it and write down every scoring action.",
  },
  {
    title: "Read the whole manual as a team",
    detail:
      "Split it up if you have to, but everyone reads the game rules and the scoring section, not just the summary.",
  },
  {
    title: "List every way to score",
    detail: "Next to each one, write what it's worth and how hard it looks.",
    link: { label: "Scouting and strategy lessons", href: "/guides/scouting-strategy" },
  },
  {
    title: "Decide what the robot has to do",
    detail: "Choose two or three scoring jobs before anyone draws a mechanism.",
  },
  {
    title: "Count everything in your Kickoff Kit",
    detail:
      "FIRST takes one request per team for missing or damaged parts. Send it within five business days of getting your kit, and before noon ET on January 16.",
    link: { label: "FIRST, Kit of Parts", href: FIRST_KIT },
  },
  {
    title: "Rank your FIRST Choice parts",
    detail:
      "FIRST Choice is where your team spends its parts credits. The priority list closes at noon ET on January 18.",
    link: { label: "FIRST, Kit of Parts", href: FIRST_KIT },
  },
  {
    title: "Prototype before you lock a design",
    detail:
      "Most teams don't settle on a robot that weekend. Build rough versions the week after and let them decide.",
  },
];

/**
 * WPILib's own order for returning teams, checked Dec 25, 2026. The third
 * Kickoff-day Short sends people here (#systemcore-ready).
 */
const SYSTEMCORE_READY: { title: string; detail: string; link?: { label: string; href: string } }[] = [
  {
    title: "Install the FIRST Driver Station",
    detail: "2027 has a new Driver Station made for Systemcore.",
    link: {
      label: "Our install lesson",
      href: "/guides/programming-software/foundations-tools-and-first-program/installing-the-toolchain",
    },
  },
  {
    title: "Install the newest WPILib 2027 build",
    detail: "This is for Java and C++ teams. Python teams set up RobotPy instead.",
    link: { label: "WPILib, installation guide", href: `${WPILIB_DOCS}/zero-to-motion/wpilib-setup.html` },
  },
  {
    title: "Update your vendor libraries",
    detail: "Motor controller and sensor libraries from 2026 don't carry over, so get each one's 2027 version.",
    link: {
      label: "WPILib, 3rd party libraries",
      href: `${WPILIB_DOCS}/software/vscode-overview/3rd-party-libraries.html`,
    },
  },
  {
    title: "Reimage the Systemcore",
    detail: "You load the new image from the Systemcore's own web page.",
    link: {
      label: "WPILib, imaging your Systemcore",
      href: `${WPILIB_DOCS}/zero-to-motion/imaging-your-systemcore.html`,
    },
  },
  {
    title: "Update your radio, then program it",
    detail: "Put the latest firmware on the VH-109 first, then set it up with your team number.",
  },
  {
    title: "Import last year's project",
    detail:
      "2026 Java and C++ projects have to be imported before they'll work in 2027, and so do ones you made with a 2027 alpha.",
    link: {
      label: "WPILib, importing last year's robot code",
      href: `${WPILIB_DOCS}/software/vscode-overview/importing-last-years-robot-code.html`,
    },
  },
  {
    title: "Pick a new dashboard if you used an old one",
    detail: "Shuffleboard and SmartDashboard are both removed for 2027.",
    link: { label: "WPILib, choosing a dashboard", href: `${WPILIB_DOCS}/software/dashboards/dashboard-intro.html` },
  },
];

/** The two articles that set up the season, plus what the day itself is like. */
const READING = ["frc-2027-biocore", "frc-systemcore", "what-happens-at-frc-kickoff"];

/**
 * /kickoff: one page for the run-up to January 9.
 *
 * The countdown, what's confirmed (each line linked to FIRST or WPILib), the
 * Systemcore path to start now, the articles that set up the season, an empty
 * "What was revealed" section that gets filled in after the broadcast, and
 * the new-member path in the closing band.
 *
 * Every line that's only true before the reveal has a during and after
 * version (KickoffPhaseText), so the page never says "not shown yet" next to
 * a countdown card that says it was. The real reveal summary still has to be
 * written by hand after the broadcast (see .claude-scratch/PENDING.md).
 *
 * Server Component apart from the countdown and the phase switches.
 */
// the phase by the server's clock, for the cached HTML
function serverPhase(): KickoffPhase {
  return kickoffPhase(Date.now());
}

export default async function KickoffPage() {
  const phase = serverPhase();
  const articles = await getArticles().catch(() => []);
  const reading = READING.flatMap((slug) => {
    const a = articles.find((x) => x.slug === slug);
    return a ? [a] : [];
  });
  const lessons = systemcorePathLessons();
  const systemcore = getPathBySlug(SYSTEMCORE_PATH_SLUG);
  const newMember = getPathBySlug("new-member-onboarding");

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Event",
          name: "2027 FIRST Robotics Competition Kickoff: BIOCORE reveal",
          description:
            "FIRST reveals the 2027 FRC game, BIOCORE presented by Haas, in a live broadcast.",
          startDate: "2027-01-09T12:00:00-05:00",
          endDate: "2027-01-09T13:30:00-05:00",
          eventStatus: "https://schema.org/EventScheduled",
          eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
          location: { "@type": "VirtualLocation", url: FIRST_KICKOFF },
          organizer: { "@type": "Organization", name: "FIRST", url: "https://www.firstinspires.org" },
          isAccessibleForFree: true,
          url: `${SITE}/kickoff`,
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE },
            { "@type": "ListItem", position: 2, name: "2027 Kickoff", item: `${SITE}/kickoff` },
          ],
        }}
      />

      {/* ===================== HERO + COUNTDOWN ===================== */}
      <section className="enter wrap page pb-[clamp(56px,7vw,96px)]" aria-labelledby="kickoff-h">
        <div className="herohead">
          <div className="herohead__title">
            <p className="label" data-enter-item="1">
              2027 FRC Kickoff
            </p>
            <KickoffPhaseText
              serverPhase={phase}
              before={
                <EnterTitle id="kickoff-h" className="h1 mt-3">
                  BIOCORE is revealed January 9
                </EnterTitle>
              }
              live={
                <EnterTitle id="kickoff-h" className="h1 mt-3">
                  BIOCORE is being revealed now
                </EnterTitle>
              }
              after={
                <EnterTitle id="kickoff-h" className="h1 mt-3">
                  BIOCORE was revealed January 9
                </EnterTitle>
              }
            />
          </div>
          <div className="herohead__body">
            <p className="lead mt-6" data-enter-item="2">
              <KickoffPhaseText
                serverPhase={phase}
                before={
                  <>
                    FIRST shows the 2027 game, BIOCORE presented by Haas, on
                    Saturday, January 9 at 12:00 p.m. ET. It&rsquo;s also the
                    first season on Systemcore, so there&rsquo;s plenty you can
                    learn before then.
                  </>
                }
                live={
                  <>
                    FIRST is showing the 2027 game, BIOCORE presented by Haas,
                    live until 1:30 p.m. ET. It&rsquo;s also the first season on
                    Systemcore, and the lessons below don&rsquo;t depend on the
                    game.
                  </>
                }
                after={
                  <>
                    FIRST showed the 2027 game, BIOCORE presented by Haas, on
                    Saturday, January 9. It&rsquo;s also the first season on
                    Systemcore, and the lessons below don&rsquo;t depend on the
                    game.
                  </>
                }
              />
            </p>
            <div className="mt-8 flex flex-wrap gap-3" data-enter-item="3">
              <Link href={SYSTEMCORE_PATH_HREF} className="btn btn--go">
                Start the Systemcore path
                <Arrow />
              </Link>
              <a href={FIRST_KICKOFF} target="_blank" rel="noopener noreferrer" className="btn btn--line">
                Kickoff on FIRST&rsquo;s site
                <ArrowOut />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-[clamp(40px,5vw,64px)]" data-enter-item="4">
          <KickoffCountdown serverPhase={phase} />
        </div>
      </section>

      {/* ===================== KICKOFF WEEKEND ===================== */}
      <section id="checklist" className="wrap pb-[var(--padb)]" aria-labelledby="checklist-h">
        <div className="sechead">
          <h2 id="checklist-h" className="h2">
            Kickoff weekend, in order
          </h2>
          <p className="lead">
            Spend the first two days understanding the game, not drawing a robot
            for it.
          </p>
        </div>
        <StepList steps={CHECKLIST} />
      </section>

      {/* ===================== CONFIRMED ===================== */}
      <section className="wrap pb-[var(--padb)]" aria-labelledby="confirmed-h">
        <div className="sechead">
          <h2 id="confirmed-h" className="h2">
            <KickoffPhaseText
              serverPhase={phase}
              before={<>What&rsquo;s confirmed so far</>}
              after={<>What was confirmed before Kickoff</>}
            />
          </h2>
          <p className="lead">
            <KickoffPhaseText
              serverPhase={phase}
              before={
                <>
                  Only what FIRST and WPILib have published, each with the page
                  that says it. The game itself hasn&rsquo;t been shown yet.
                </>
              }
              after={
                <>
                  Only what FIRST and WPILib published before the reveal, each
                  with the page that says it.
                </>
              }
            />
          </p>
        </div>

        <ul className="border-t border-line">
          {CONFIRMED.map((c) => (
            <li
              key={c.title}
              className="grid gap-x-8 gap-y-2 border-b border-line py-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
            >
              <h3 className="h4">
                {c.titleAfter ? (
                  <KickoffPhaseText serverPhase={phase} before={c.title} after={c.titleAfter} />
                ) : (
                  c.title
                )}
              </h3>
              <div className="min-w-0">
                <p className="max-w-[62ch] text-[16px] leading-[1.55] text-muted">{c.detail}</p>
                <a
                  href={c.source.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tlink tlink--go mt-2"
                >
                  <span>{c.source.label}</span>
                  <ArrowOut />
                </a>
              </div>
            </li>
          ))}
        </ul>
        <p className="small mt-5">
          WPILib&rsquo;s list of what&rsquo;s new for 2027 is on{" "}
          <a href={WPILIB_2027} target="_blank" rel="noopener noreferrer" className="link">
            its 2027 docs
          </a>
          . Checked December 25, 2026.
        </p>
      </section>

      {/* ===================== SYSTEMCORE, STEP BY STEP ===================== */}
      <section
        id="systemcore-ready"
        className="wrap pb-[var(--padb)]"
        aria-labelledby="ready-h"
      >
        <div className="sechead">
          <h2 id="ready-h" className="h2">
            Get your Systemcore ready
          </h2>
          <p className="lead">
            Did your team compete in 2026? This is{" "}
            <a href={WPILIB_RETURNING} target="_blank" rel="noopener noreferrer" className="link">
              WPILib&rsquo;s order for returning teams
            </a>
            .
          </p>
        </div>
        <StepList steps={SYSTEMCORE_READY} />
      </section>

      {/* ===================== THE SYSTEMCORE PATH ===================== */}
      {systemcore && lessons.length > 0 && (
        <section className="wrap pb-[var(--padb)]" aria-labelledby="path-h">
          <div className="split split--wide border-t border-line pt-[clamp(48px,6vw,80px)]">
            <div className="split__text">
              <p className="label flex items-center gap-2.5">
                <Led on size="sm" />
                Start now
              </p>
              <h2 id="path-h" className="h2 mt-3">
                {systemcore.title}
              </h2>
              <p className="lead mt-5">
                <KickoffPhaseText
                  serverPhase={phase}
                  before={
                    <>The game is a secret until January 9. The controller isn&rsquo;t.</>
                  }
                  after={<>Whatever BIOCORE asks for, the robot runs on Systemcore.</>}
                />{" "}
                These {lessons.length} lessons take you from what changes to a
                first command-based program. Free, and no account needed.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={SYSTEMCORE_PATH_HREF} className="btn btn--go">
                  Start the Systemcore path
                  <Arrow />
                </Link>
              </div>
            </div>
            <div className="split__ui">
              <LessonRows lessons={lessons} numbered />
            </div>
          </div>
        </section>
      )}

      {/* ===================== READ UP ===================== */}
      {reading.length > 0 && (
        <section className="wrap pb-[var(--padb)]" aria-labelledby="read-h">
          <div className="sechead">
            <h2 id="read-h" className="h2">
              <KickoffPhaseText
                serverPhase={phase}
                before={<>Read up before the reveal</>}
                after={<>Read up on the season</>}
              />
            </h2>
            <p className="lead">
              What&rsquo;s known about BIOCORE, the Systemcore switch, and what
              Kickoff day looks like for a team.
            </p>
          </div>
          <ul className="grid gap-6 max-sm:gap-4 md:grid-cols-3">
            {reading.map((r) => (
              <li key={r.slug} className="flex">
                <Link href={`/blog/${r.slug}`} className="tile group w-full p-[var(--card-pad)]">
                  <span className="label">{r.readMins} min read</span>
                  <h3 className="h4 mt-2">{r.title}</h3>
                  <span className="mt-2.5 line-clamp-3 text-[15px] leading-[1.55] text-muted">
                    {r.description}
                  </span>
                  <span className="mt-auto inline-flex items-center gap-2 pt-6 font-medium">
                    <span className="uline group-hover:[background-position:left_100%] group-hover:[background-size:100%_1.5px]">
                      Read it
                    </span>
                    <Arrow />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ===================== WHAT WAS REVEALED =====================
          Empty on purpose until the broadcast. Fill it in after January 9
          (replace the box below), and bump KICKOFF_UPDATED in sitemap.ts.
          Until then it says what phase it's in, and after the broadcast it
          points to FIRST. */}
      <section className="wrap pb-[var(--padb)]" aria-labelledby="revealed-h">
        <div className="sechead">
          <h2 id="revealed-h" className="h2">
            What was revealed
          </h2>
          <p className="lead">
            <KickoffPhaseText
              serverPhase={phase}
              before={<>The game, the field and the rules, once FIRST shows them.</>}
              after={<>The game, the field and the rules, from FIRST&rsquo;s reveal.</>}
            />
          </p>
        </div>
        <KickoffPhaseText
          serverPhase={phase}
          before={
            <RevealBox title="Nothing yet">
              This section gets filled in after the reveal on January 9: what
              BIOCORE is, how it scores, and which robot rules changed, each
              linked to the manual. Until then, anything you read about the
              game itself is a guess.
            </RevealBox>
          }
          live={
            <RevealBox title="Happening now" on>
              FIRST is showing BIOCORE live until 1:30 p.m. ET. This section
              gets filled in after the broadcast: what BIOCORE is, how it
              scores, and which robot rules changed, each linked to the
              manual.
            </RevealBox>
          }
          after={
            <RevealBox title="Being written">
              FIRST showed BIOCORE on January 9. A summary of how it plays, how
              it scores and which robot rules changed, each linked to the
              manual, is on its way here. Until then, the reveal is on{" "}
              <a href={FIRST_KICKOFF} target="_blank" rel="noopener noreferrer" className="link">
                FIRST&rsquo;s Kickoff page
              </a>
              .
            </RevealBox>
          }
        />
      </section>

      {/* ===================== NEW TO THE TEAM ===================== */}
      {newMember && newMember.steps[0] && (
        <PhotoBand
          name={null}
          labelledBy="new-h"
          flushFoot
          aside={
            <>
              <p className="lead">
                {newMember.steps.length} steps, from how a season works to shop
                safety and your first hands-on build.{" "}
                <KickoffPhaseText
                  serverPhase={phase}
                  before={
                    <>A good way to spend the weeks before Kickoff if this is your first season.</>
                  }
                  after={<>A good place to start if this is your first season.</>}
                />
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link href={`/paths/${newMember.slug}`} className="btn btn--go">
                  Start the onboarding path
                  <Arrow />
                </Link>
                <Link href={stepHref(newMember.steps[0])} className="btn btn--night">
                  Open step 1
                </Link>
              </div>
            </>
          }
        >
          <h2 id="new-h" className="h2">
            New to the team?
          </h2>
        </PhotoBand>
      )}
    </>
  );
}

/** Numbered steps in the same rows as the confirmed facts. */
function StepList({
  steps,
}: {
  steps: { title: string; detail: string; link?: { label: string; href: string } }[];
}) {
  return (
    <ol className="border-t border-line">
      {steps.map((s, i) => (
        <li
          key={s.title}
          className="grid gap-x-8 gap-y-2 border-b border-line py-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
        >
          <h3 className="h4 grid grid-cols-[1.6em_minmax(0,1fr)]">
            <span aria-hidden className="tabular-nums text-muted">
              {i + 1}
            </span>
            <span>{s.title}</span>
          </h3>
          <div className="min-w-0">
            <p className="max-w-[62ch] text-[16px] leading-[1.55] text-muted">{s.detail}</p>
            {s.link &&
              (s.link.href.startsWith("/") ? (
                <Link href={s.link.href} className="tlink tlink--go mt-2">
                  <span>{s.link.label}</span>
                  <Arrow />
                </Link>
              ) : (
                <a
                  href={s.link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tlink tlink--go mt-2"
                >
                  <span>{s.link.label}</span>
                  <ArrowOut />
                </a>
              ))}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** The dashed "What was revealed" box, in whichever state the clock is in. */
function RevealBox({
  title,
  on = false,
  children,
}: {
  title: string;
  on?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[12px_minmax(0,1fr)] gap-x-5 rounded-l border border-dashed border-line-strong p-[var(--card-pad)]">
      <Led className="mt-1.5" on={on} pulse={on} />
      <div className="min-w-0">
        <p className="h4">{title}</p>
        <p className="mt-1.5 max-w-[62ch] text-[15px] leading-[1.55] text-muted">{children}</p>
      </div>
    </div>
  );
}
