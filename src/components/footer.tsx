import Link from "next/link";
import { ViewerLinks } from "@/components/viewer-links";
import { signedInHref } from "@/lib/signed-in-routes";
import { Logo } from "@/components/logo";
import { NewsletterForm } from "@/components/newsletter-form";
import { getOverviewStats } from "@/lib/queries";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/email";
import { ArrowOut } from "@/components/ui/icons";
import { APP_STORE_URL } from "@/lib/app-store";
import { DISCORD_URL, GITHUB_URL } from "@/lib/community";

/**
 * The footer: one ink band at the foot of every page. Every destination
 * written out, the live counts, the note about how the lessons are made, and
 * FIRST's trademark notice.
 *
 * The columns are grouped by what a person is trying to do, not by which part
 * of the codebase owns the route. "the record" is the one worth naming: About,
 * Contributions and Corrections are where the site says who wrote it and what
 * it got wrong, and burying a corrections log in the fine print is the same as
 * not having one. While live classes are visible, "Teach a class" closes that
 * column because it is the same subject from the other side: how somebody
 * else joins in. It's the only application LearnFRC takes (/apply/teach);
 * while classes are hidden there's no apply link at all.
 */
const LEARN = [
  { label: "Guides", href: "/guides" },
  { label: "Articles", href: "/blog" },
  { label: "2027 Kickoff", href: "/kickoff" },
  { label: "Learning paths", href: "/paths" },
  { label: "Glossary", href: "/glossary" },
  { label: "Tools and calculators", href: "/tools" },
  { label: "Resources", href: "/resources" },
];

/**
 * Second in "learn" while classes are visible, matching its place in the nav
 * (classes-design.md section 11).
 */
const LIVE_CLASSES = { label: "Live classes", href: "/classes" };

function learnLinks(classesVisible: boolean) {
  return classesVisible ? [LEARN[0], LIVE_CLASSES, ...LEARN.slice(1)] : LEARN;
}

const TEAM = [
  { label: "For teams", href: "/for-teams" },
  { label: "Dashboard", href: "/dashboard" },
  { label: "Leaderboard", href: "/leaderboard" },
  { label: "Sign in", href: "/login" },
  { label: "Get started", href: "/signup" },
];

/**
 * The team column for a signed-in reader, swapped in once the navbar knows
 * (components/viewer-links.tsx). "For teams" becomes their own team, the way
 * the navbar's tab does (src/lib/signed-in-routes.ts), and Log in and Get
 * started become the two account pages the avatar menu also lists. Same
 * length as TEAM, so the footer doesn't move when it swaps.
 */
const TEAM_SIGNED_IN = [
  { label: "My team", href: signedInHref("/for-teams") },
  { label: "Dashboard", href: "/dashboard" },
  { label: "Leaderboard", href: "/leaderboard" },
  { label: "Profile", href: "/profile" },
  { label: "Settings", href: "/settings" },
];

const RECORD = [
  { label: "Who made this", href: "/about" },
  { label: "Contributions", href: "/contributions" },
  { label: "Corrections", href: "/corrections" },
  { label: "Contact", href: "/contact" },
];

/** Last in "the record" while classes are visible (classes-design.md section 11). */
const TEACH = { label: "Teach a class", href: "/apply/teach" };

function recordLinks(classesVisible: boolean) {
  return classesVisible ? [...RECORD, TEACH] : RECORD;
}

const ELSEWHERE = [
  { label: "LearnFRC for iPhone and iPad", href: APP_STORE_URL },
  { label: "LearnFRC Discord", href: DISCORD_URL },
  { label: "LearnFRC on GitHub", href: GITHUB_URL },
  { label: "FIRST Inspires", href: "https://www.firstinspires.org/robotics/frc" },
  { label: "WPILib docs", href: "https://docs.wpilib.org" },
  { label: "Chief Delphi", href: "https://www.chiefdelphi.com" },
  { label: "The Blue Alliance", href: "https://www.thebluealliance.com" },
];

/**
 * FIRST's own disclaimer, in the words its trademark policy asks for: the
 * "Policy on the Use of FIRST Trademarks and Copyrighted Materials" (rev.
 * 04/19/25), section IV.A. The policy gives the sentence for FIRST, FIRST
 * Robotics Competition and FIRST Tech Challenge and says a disclaimer must
 * name the marks actually used, so the list adds the other registered marks
 * the lessons use (FRC, FTC, Gracious Professionalism, Coopertition). The rest
 * is FIRST's wording, punctuation included. FIRST is set in italics because
 * section III.A.5 of the same policy says the word mark is always written that
 * way.
 *
 * Exported so the terms can print the same sentence instead of a paraphrase.
 */
export function FirstTrademarkNotice() {
  return (
    <>
      <i>FIRST</i>&reg;, <i>FIRST</i>&reg; Robotics Competition, FRC&reg;,{" "}
      <i>FIRST</i>&reg; Tech Challenge, FTC&reg;, Gracious Professionalism&reg;,
      and Coopertition&reg; are registered trademarks of <i>FIRST</i>&reg; (
      <a
        href="https://www.firstinspires.org"
        target="_blank"
        rel="noopener noreferrer"
        className="link"
      >
        www.firstinspires.org
      </a>
      ) which is not overseeing, involved with, or responsible for this
      activity, product, or service.
    </>
  );
}

/** A footer link: white, an underline that draws on hover, 44px tall on touch screens. */
const COL_LINK = "foot-link";

export async function Footer({ classesVisible = false }: { classesVisible?: boolean } = {}) {
  // Read, never hardcode. The footer is on every page, so a stale figure here
  // is the most-seen wrong number on the site. Cached for a day and refreshed
  // by the "catalog" tag when content changes.
  const { lessonCount, deptCount } = await getOverviewStats().catch(() => ({
    lessonCount: 0,
    deptCount: 0,
  }));
  const catalogue =
    lessonCount > 0 && deptCount > 0
      ? `${lessonCount.toLocaleString()} lessons across ${deptCount} departments`
      : null;
  const year = new Date().getFullYear();

  return (
    <footer className="site-foot band-night">
      <div className="wrap">
        <div className="site-foot__top">
          <div className="site-foot__brand">
            <Logo />
            <p className="mt-4 max-w-[36ch] text-[15px] leading-[1.55] text-[var(--night-muted)]">
              {catalogue ? `${catalogue}, ` : ""}from swerve geometry to the Impact Award
              essay. Written by a high-school student who needed this and couldn&rsquo;t find
              it. Free to read, no account needed.
            </p>

            {/* hidden by globals.css on a page that already asks (data-own-newsletter) */}
            <div className="site-foot__news mt-8">
              <p className="mb-3 font-medium text-white">New lessons in your inbox</p>
              <NewsletterForm />
            </div>
          </div>

          <div className="site-foot__cols">
            {[
              { title: "Learn", links: learnLinks(classesVisible) },
              { title: "Team", links: TEAM },
              { title: "The record", links: recordLinks(classesVisible) },
            ].map((col) => (
              <nav key={col.title} aria-label={col.title}>
                <h2>{col.title}</h2>
                <ul>
                  {col.title === "Team" ? (
                    <ViewerLinks links={TEAM} signedInLinks={TEAM_SIGNED_IN} className={COL_LINK} />
                  ) : (
                    col.links.map((l) => (
                      <li key={l.href}>
                        <Link href={l.href} className={COL_LINK}>
                          {l.label}
                        </Link>
                      </li>
                    ))
                  )}
                </ul>
              </nav>
            ))}

            <nav aria-label="Elsewhere">
              <h2>Elsewhere</h2>
              <ul>
                {ELSEWHERE.map((l) => (
                  <li key={l.href}>
                    <a
                      href={l.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${COL_LINK} nudge`}
                    >
                      {/* the arrow is glued to the last word, so it never
                          wraps onto a line of its own in a narrow column */}
                      <span>
                        {l.label.split(" ").slice(0, -1).join(" ")}{" "}
                        <span className="whitespace-nowrap">
                          {l.label.split(" ").at(-1)}
                          <ArrowOut className="inline-block align-middle" />
                        </span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>

        {/* Written down rather than buried: the pages are AI-assisted, and the
            two places that track what that costs are linked from here. */}
        <p className="site-foot__note">
          Lessons are AI-assisted: drafted from primary sources like the WPILib docs, the game
          manual and vendor sites, then reviewed for accuracy. If something looks wrong,{" "}
          <Link href="/guides" className="link">
            open the lesson and suggest an edit
          </Link>
          . Every open suggestion is public on the{" "}
          <Link href="/contributions" className="link">
            contributions page
          </Link>
          , and every fix we make to a fact is written down in the{" "}
          <Link href="/corrections" className="link">
            corrections log
          </Link>
          .
        </p>

        <div className="site-foot__legal">
          {/* FIRST is a registered mark, and this line exists to respect it, so
              it carries the symbol on first use. */}
          <p className="m-0 py-3">
            &copy; {year} LearnFRC. Built by{" "}
            <span className="font-medium text-white">Jahaan Pardhanani</span>. Not affiliated
            with or endorsed by FIRST&reg;.
          </p>
          <div className="row">
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            {/* The public contact address, on every page because the policy
                and the terms both send people to it. Allowed to break anywhere
                so it can never push a 320px screen sideways. */}
            <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`}>{PUBLIC_CONTACT_EMAIL}</a>
            {catalogue ? (
              <span>
                {lessonCount.toLocaleString()} lessons in {deptCount} departments
              </span>
            ) : null}
          </div>
        </div>

        {/* The formal notice FIRST's policy asks an independent site to carry,
            with the marks named, on every page. */}
        <p className="site-foot__tm">
          LearnFRC is an independent project. <FirstTrademarkNotice />
        </p>
      </div>
    </footer>
  );
}
