import type { Metadata } from "next";
import Link from "next/link";
import { getDepartments, getOverviewStats } from "@/lib/queries";
import { DEPT_CATALOG } from "@/lib/dept-catalog";
import { PATHS } from "@/lib/paths-data";
import { GLOSSARY } from "@/lib/glossary-data";
import { TOUR_VIDEO_URL } from "@/lib/tour-video";
import { homeClasses } from "@/lib/classes/static-pages";
import { HomeClassesSection } from "@/components/classes/home-section";
import { SocialProof } from "@/components/social-proof";
import { EnterTitle } from "@/components/motion/primitives";
import { Still } from "@/components/ui/still";
import { Arrow, ArrowOut, CheckCircle, PlayIcon } from "@/components/ui/icons";
import type { StillName } from "@/components/ui/stills";
import { HeroPanel, type HeroPath } from "./_hero-panel";
import { HomeQuiz } from "./_home-quiz";
import { GearDemo } from "./_home-gears";
import { DayOne } from "./_home-dashboard";
import { Pictogram } from "./_home-pictograms";
import s from "./_home.module.css";
import { APP_STORE_URL } from "@/lib/app-store";

// Title/description/OG are inherited from the root layout defaults (which are
// written for the home page); we only pin the self-referential canonical.
export const metadata: Metadata = {
  // Tighter than the sitewide fallback so the home SERP snippet isn't truncated.
  description:
    "Free, structured guides to every department of the FIRST Robotics Competition: mechanical, CAD, programming, electrical, strategy, business and more.",
  alternates: { canonical: "/" },
};

/** The three answers to "Where do I start?", each a real path and a still. */
const HERO_PATHS: {
  slug: string;
  answer: string;
  cta: string;
  first: string;
  still: StillName;
  focus: string;
}[] = [
  {
    slug: "new-member-onboarding",
    answer: "I just joined a team",
    cta: "Start the beginner path",
    first: "5 steps, starting with how FRC works",
    still: "robotOnField",
    focus: "32% 12%",
  },
  {
    slug: "become-a-robot-programmer",
    answer: "I want to code the robot",
    cta: "Start the programmer path",
    first: "5 steps, starting with the FRC basics",
    // the hero's robot again: no trailer still shows code
    still: "robotOnField",
    focus: "32% 12%",
  },
  {
    slug: "build-and-design-track",
    answer: "I want to design and build it",
    cta: "Start the build path",
    first: "5 steps, starting with the build season",
    still: "robotMechanism",
    focus: "40% 45%",
  },
];

/** The six calculators, in the order a build table reaches for them. */
const TOOLS = [
  { href: "/tools/frc-gear-ratio-calculator", name: "Gear Ratio" },
  { href: "/tools/frc-wire-gauge-calculator", name: "Wire Gauge & Voltage Drop" },
  { href: "/tools/frc-current-budget", name: "Current Budget & Brownout" },
  { href: "/tools/frc-tipping-calculator", name: "Tip-Over & Stability" },
  { href: "/tools/frc-deflection-calculator", name: "Structural Deflection" },
  { href: "/tools/frc-budget-calculator", name: "Team Budget" },
];

/** The lesson the homepage quiz question comes from. */
const QUIZ_LESSON = "/guides/getting-started/the-season-and-the-game/how-a-match-works";

/** The 2-minute LearnFRC trailer, the one the stills come from. */
const TRAILER_URL = "https://youtu.be/Si9IBfL8tNQ";

/**
 * The homepage, in the Pit Lane system: five sections and a close.
 *
 *   1. Hero: "Where do I start?" and the path card it slides in
 *   2. Every department as a tile, plus the "browse all" tile
 *   3. One real quiz question that checks itself
 *   4. Six calculators, with a working gear ratio one
 *   5. A free account, shown as its honest day-one dashboard
 *   Close: who made it, on the ink band, with the trailer still framed
 *
 * Live classes slot in under the hero while they're visible (their own
 * section, src/components/classes/home-section.tsx). Nothing animates on
 * scroll: the hero enters once, and the moments are clicks.
 */
export default async function HomePage() {
  const [departmentsRaw, stats, classes] = await Promise.all([
    getDepartments().catch(() => []),
    getOverviewStats().catch(() => ({
      deptCount: 11,
      moduleCount: 101,
      lessonCount: 394,
      learners: 0,
    })),
    // Live classes: null while they're hidden (no hero line, no section, and
    // no database read while the env switch is off), else the next three,
    // cached and without handles. See src/lib/classes/static-pages.ts.
    homeClasses(),
  ]);

  const departments =
    departmentsRaw.length > 0
      ? departmentsRaw
      : DEPT_CATALOG.map((c, i) => ({
          ...c,
          id: c.slug,
          description: null,
          tagline: c.tagline,
          moduleCount: 0,
          lessonCount: 0,
          sort_order: i,
        }));

  const deptCount = stats.deptCount || departments.length;
  const deptName = new Map(departments.map((d) => [d.slug, d.name]));
  const safetyLessons = departments.find((d) => d.slug === "safety")?.lessonCount ?? 0;

  // The chooser's cards come straight from the real paths data.
  const heroPaths: HeroPath[] = HERO_PATHS.flatMap((h) => {
    const p = PATHS.find((x) => x.slug === h.slug);
    if (!p) return [];
    return [
      {
        ...h,
        title: p.title,
        steps: p.steps.map((st) => ({ label: st.label, dept: deptName.get(st.deptSlug) ?? "" })),
      },
    ];
  });

  return (
    <>
      {/* ===================== 1. HERO =====================
          The words and the chooser on the left, the chosen path's card on
          the right. Enters once on load; picking an answer is the moment. */}
      <section className={`enter ${s.hero}`} aria-labelledby="hero-h">
        <div className="wrap g12 items-start">
          <HeroPanel
            paths={heroPaths}
            intro={
              <>
                <EnterTitle className="h1" id="hero-h">
                  Free lessons for every job on an FRC team
                </EnterTitle>
                <p className="lead mt-6 max-sm:mt-4 max-sm:text-[17px]" data-enter-item="1">
                  {stats.lessonCount.toLocaleString()} lessons in {deptCount} departments, from
                  wiring to the Impact Award. Each one ends in a short quiz, and you can read
                  all of it without an account.
                </p>
              </>
            }
            more={
              <Link className="tlink" href="/paths">
                <span>See all {PATHS.length} paths</span>
                <Arrow />
              </Link>
            }
            note={
              classes ? (
                <Link className="tlink tlink--go" href="/classes">
                  <span>New: free live classes, taught by FRC students</span>
                  <Arrow />
                </Link>
              ) : null
            }
          />
        </div>
      </section>

      {/* Live classes, only while they're visible. No handles, signed in or
          not, because this page is cached and shared by everyone. */}
      {classes ? <HomeClassesSection classes={classes} /> : null}

      {/* ===================== 2. DEPARTMENTS =====================
          Eleven tiles and the ink "browse all" tile fill a 4x3 grid. */}
      <section className="section section--screen" id="departments" aria-labelledby="dep-h">
        <div className="wrap">
          <div className="sechead">
            <h2 className="h2" id="dep-h">
              {deptCount} departments, one for every job on a team
            </h2>
            <p className="lead text-[18px]">
              Each one is split into modules of short lessons. Start with any of them: nothing
              is locked, and there&rsquo;s nothing to buy.
            </p>
          </div>
          <ul className="grid grid-cols-4 gap-6 max-xl:gap-4 max-lg:grid-cols-3 max-sm:grid-cols-2 max-sm:gap-3">
            {departments.map((d) => {
              const lessons = d.lessonCount ?? 0;
              return (
                <li key={d.slug} className="flex">
                  <Link
                    href={`/guides/${d.slug}`}
                    className="tile min-h-[150px] w-full max-xl:p-[18px] max-sm:min-h-[136px] max-sm:p-4 sm:max-lg:min-h-[136px]"
                  >
                    <Pictogram slug={d.slug} />
                    <Arrow className="absolute right-5 top-[22px] max-sm:hidden" />
                    <span className="mt-auto pr-6 pt-2.5 text-[17px] font-medium leading-[1.25] max-sm:pr-0 max-sm:text-[15.5px]">
                      {d.name}
                    </span>
                    {lessons > 0 ? <span className="small mt-0.5">{lessons} lessons</span> : null}
                  </Link>
                </li>
              );
            })}
            <li className="flex">
              <Link
                href="/guides"
                className="tile tile--ink min-h-[150px] w-full max-xl:p-[18px] max-sm:min-h-[136px] max-sm:p-4 sm:max-lg:min-h-[136px]"
              >
                <span className="num text-[44px] max-sm:text-[34px]">
                  {stats.lessonCount.toLocaleString()}
                </span>
                <Arrow className="absolute right-5 top-[22px] max-sm:hidden" />
                <span className="mt-auto pr-6 pt-2.5 text-[17px] font-medium leading-[1.25] max-sm:pr-0 max-sm:text-[15.5px]">
                  Browse all the lessons
                </span>
                <span className="small mt-0.5">
                  {stats.moduleCount > 0 ? `${stats.moduleCount} modules in ` : "In "}
                  {deptCount} departments
                </span>
              </Link>
            </li>
          </ul>
        </div>
      </section>

      {/* ===================== 3. THE QUIZ =====================
          A real question from a real lesson, beside the three plain facts
          about how lessons are made. */}
      <section className="section section--screen" id="quiz" aria-labelledby="quiz-h">
        <div className="wrap split">
          <div className="split__text">
            <h2 className="h2" id="quiz-h">
              Every lesson ends in a short quiz
            </h2>
            <p className="lead mt-5">
              This question comes from How a Match Works. Pick an answer and it tells you why
              it&rsquo;s right or wrong.
            </p>
            <ul className="my-9 grid max-w-[46ch] gap-3.5">
              <li className="grid grid-cols-[22px_1fr] gap-3">
                <CheckCircle className="mt-0.5 size-5 text-go-ink" />
                <span>Lessons are AI-assisted drafts, checked by hand before they go up.</span>
              </li>
              <li className="grid grid-cols-[22px_1fr] gap-3">
                <CheckCircle className="mt-0.5 size-5 text-go-ink" />
                <span>Every lesson lists its sources at the bottom.</span>
              </li>
              <li className="grid grid-cols-[22px_1fr] gap-3">
                <CheckCircle className="mt-0.5 size-5 text-go-ink" />
                <span>
                  Mistakes get fixed in public, in the{" "}
                  <Link className="link" href="/corrections">
                    corrections log
                  </Link>
                  .
                </span>
              </li>
            </ul>
            <Link className="btn btn--line max-sm:w-full" href={QUIZ_LESSON}>
              Read the full lesson
              <Arrow />
            </Link>
          </div>
          <div className="split__ui">
            <HomeQuiz />
          </div>
        </div>
      </section>

      {/* ===================== 4. CALCULATORS =====================
          The list on the left, a working gear ratio calculator on the right. */}
      <section className="section section--screen" id="tools" aria-labelledby="tools-h">
        <div className="wrap split">
          <div className="split__text">
            <h2 className="h2" id="tools-h">
              Six calculators for robot math
            </h2>
            <p className="lead mt-5">
              Put in your own numbers and get the answer at the build table. They cover gears,
              wiring, power, stability, frames and money.
            </p>
            <ul className="rows mt-8 max-w-[520px]">
              {TOOLS.map((t) => (
                <li key={t.href}>
                  <Link href={t.href}>
                    <span>{t.name}</span>
                    <Arrow />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="small mt-5 max-w-[52ch]">
              Stuck on a word? The{" "}
              <Link className="link" href="/glossary">
                glossary
              </Link>{" "}
              explains {GLOSSARY.length} FRC terms. Robot down before a match? The{" "}
              <Link className="link" href="/blog">
                articles
              </Link>{" "}
              start with the likeliest cause.
            </p>
          </div>
          <div className="split__ui">
            <GearDemo />
          </div>
        </div>
      </section>

      {/* ===================== 5. A FREE ACCOUNT =====================
          The day-one dashboard, honest zeros and all, then the two asks. */}
      <section className="section section--screen" id="account" aria-labelledby="acc-h">
        <div className="wrap">
          <div className="sechead lg:mb-14">
            <h2 className="h2" id="acc-h">
              Reading is free. An account keeps score.
            </h2>
            <p className="lead text-[18px]">
              A free account earns XP and badges, puts you on the weekly, all-time and team
              leaderboards, and gives you a department&rsquo;s certificate once you clear all
              its quizzes.
            </p>
          </div>
          <DayOne deptCount={deptCount} safetyLessons={safetyLessons} />
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <Link className="btn btn--go max-sm:w-full" href="/signup">
              Create a free account
            </Link>
            <Link className="btn btn--line max-sm:w-full" href="/for-teams">
              Share it with your team
            </Link>
            <p className="small xl:ml-3">
              No ads, nothing to buy. Also on{" "}
              <a className="link" href={APP_STORE_URL}>
                iPhone and iPad
              </a>
              .
            </p>
          </div>
          <SocialProof className="mt-6" />
        </div>
      </section>

      {/* ===================== CLOSE =====================
          On the ink band, as in the mockup: the words on the left, the wide
          field framed on the right and linked to the trailer (the lit robot
          is already the hero card's photo, and a still never shows twice on
          a page). No bottom padding: the ink footer carries on under it. */}
      <section
        className="section band-night pb-0"
        aria-labelledby="close-h"
        data-flush-foot
      >
        <div className="wrap split">
          <div className="split__text">
            <h2 className="h2" id="close-h">
              Started by a student on FRC team 5835
            </h2>
            <p className="lead mt-5">
              Jahaan couldn&rsquo;t find every job on an FRC team explained in one place, so he
              started writing it down. It&rsquo;s free for every team.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link className="btn btn--go max-sm:w-full" href="/paths/new-member-onboarding">
                Start the beginner path
                <Arrow />
              </Link>
              <a className="btn btn--night max-sm:w-full" href={TRAILER_URL}>
                Watch the 2-minute trailer
                <PlayIcon />
              </a>
            </div>
            <a
              className="tlink mt-4"
              href={TOUR_VIDEO_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>See a rookie season in 60 seconds</span>
              <ArrowOut />
            </a>
          </div>
          <div className="split__ui max-lg:mt-10">
            <Still
              name="fieldWide"
              ratio="4 / 3"
              focus="18% 80%"
              href={TRAILER_URL}
              play
              label="Watch the 2-minute trailer on YouTube"
              sizes="(min-width: 1280px) 694px, (min-width: 1024px) 54vw, 134vw"
            />
          </div>
        </div>
      </section>
    </>
  );
}
