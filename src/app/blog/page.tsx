import type { Metadata } from "next";
import Link from "next/link";
import { type Article } from "@/lib/blog-data";
import { getArticles } from "@/lib/queries";
import { NewsletterForm } from "@/components/newsletter-form";
import { JsonLd } from "@/components/json-ld";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow } from "@/components/ui/icons";
import { Still } from "@/components/ui/still";
import { PhotoBand } from "@/components/ui/photo-band";
import { EmptyState } from "@/components/ui/empty-state";
import { DeskIndex, type DeskCount } from "./_desk-index";
import { undash } from "@/components/guides/undash";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

// Metadata is frozen: these strings are what the site already ranks on, so
// they are carried over character for character rather than rewritten.
export const metadata: Metadata = {
  title: "FRC Guides & Articles",
  description:
    "In-depth FRC guides: how to start a team, swerve drive explained, how to win the Impact Award, and more. Free, from an FRC student.",
  alternates: { canonical: `${SITE}/blog` },
  openGraph: {
    title: "FRC Guides & Articles · LearnFRC",
    description:
      "In-depth FRC guides for every department. Free, from an FRC student.",
    url: `${SITE}/blog`,
    type: "website",
  },
};

function fmtDate(d: string) {
  return new Date(`${d}T12:00:00`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * Editorial "desks", the real shelves the library is filed on. Ordered by
 * reading order, not size: someone landing here cold should meet "Start here"
 * and the competition-day troubleshooting shelf before the deep technical ones.
 *
 * Rules are matched against the slug FIRST (deterministic, every one of the
 * current articles lands on a real desk, none fall through), with the keyword
 * list as a second pass so future articles still file themselves. Purely
 * presentational grouping: no article is invented, duplicated, or dropped.
 */
const DESKS: { label: string; slug: string; blurb: string; test: RegExp }[] = [
  {
    label: "Start here",
    slug: "start-here",
    blurb: "What FRC is, how a season runs, and how to get on a team.",
    test: /^what-is-frc|start-an-frc|joining-your-first|vs-ftc-vs-vex|rookie-mistakes|kickoff|how-frc-competitions-work|game-manual|team-structure|mentor-guide|gracious/i,
  },
  {
    label: "In the pit",
    slug: "in-the-pit",
    blurb: "Competition-day failures, and how to diagnose them fast.",
    test: /troubleshoot|inspection|pit-checklist|status-lights|no-robot-code|bumpers|robot-rules|battery|first-frc-competition|radio-networking|module-offsets/i,
  },
  {
    label: "Drivetrain & mechanisms",
    slug: "drivetrain-mechanisms",
    blurb: "Swerve, gearing, intakes, elevators, shooters, and how to build them.",
    test: /swerve|drivetrain|gear-ratio|wheels|chain-vs-belt|intake|elevator|shooter|manufacturing|pneumatics|robot-design-process/i,
  },
  {
    label: "Programming",
    slug: "programming",
    blurb: "WPILib, command-based structure, autonomous, and tuning.",
    test: /program|wpilib|code|software|pid|simulation|pathplanner|choreo|odometry|dashboards|advantagescope|java-vs/i,
  },
  {
    label: "Electrical & power",
    slug: "electrical-power",
    blurb: "Wiring, the control system, motors, and the vendor ecosystems.",
    test: /wire|electrical|can-bus|pdh|roborio|motors|control-system|power|ctre|rev-robotics|phoenix|spark|talon/i,
  },
  {
    label: "Vision & sensors",
    slug: "vision-sensors",
    blurb: "AprilTags, Limelight, PhotonVision, encoders and gyros.",
    test: /apriltag|limelight|photonvision|vision|sensors/i,
  },
  {
    label: "CAD & design",
    slug: "cad-design",
    blurb: "Choosing a CAD package, and modelling your first parts.",
    test: /cad|onshape|solidworks/i,
  },
  {
    label: "Scouting & strategy",
    slug: "scouting-strategy",
    blurb: "Match data, picklists, alliance selection, and drive team.",
    test: /scout|picklist|opr|epa|statbotics|blue-alliance|alliance-selection|defense|ranking-points|districts|world-championship|drive-team/i,
  },
  {
    label: "Awards, money & outreach",
    slug: "awards-money-outreach",
    blurb: "Impact Award, sponsorship, grants, budgets and scholarships.",
    test: /impact|award|sponsor|grant|scholarship|budget|fund/i,
  },
  {
    label: "Season & events",
    slug: "season-events",
    blurb: "Calendars, kickoff, the offseason, and what is coming in 2027.",
    test: /2027|calendar|offseason|biocore|systemcore|kit-of-parts|build-season/i,
  },
];
const FALLBACK_DESK = {
  label: "Field notes",
  slug: "field-notes",
  blurb: "Everything else worth writing down.",
};

function deskFor(a: Article) {
  const hay = `${a.slug} ${a.keywords.join(" ")}`;
  return (
    DESKS.find((d) => d.test.test(a.slug)) ??
    DESKS.find((d) => d.test.test(hay)) ??
    FALLBACK_DESK
  );
}

/**
 * The six we would hand a stranger first. Chosen deliberately, not by recency:
 * the three the site already advertises in its own meta description (starting
 * a team, swerve, the Impact Award), the single most-read article in the
 * library, and the two pieces that explain the whole competition end to end.
 * They also appear in their desk below, because this set is a front door and
 * not a separate shelf.
 */
const FEATURED_SLUGS = [
  "what-is-frc",
  "how-to-start-an-frc-team",
  "frc-vs-ftc-vs-vex",
  "how-frc-competitions-work",
  "swerve-drive-explained",
  "how-to-win-the-impact-award",
];

/**
 * /blog: every article, filed on its desk.
 *
 * A hero with the phone-on-the-robot still beside it, then the six to read
 * first as tiles, then every article as rows under its desk with one row of
 * jump links above them, then the newsletter on the one dark photo band,
 * joined to the footer. Rows rather than cards for the full list: it is a
 * list to scan for one title.
 */
export default async function BlogPage() {
  const articles = await getArticles();
  const totalMins = articles.reduce((sum, a) => sum + a.readMins, 0);

  // The curated front door. Filtered against the live library so a renamed or
  // retired article silently drops out instead of leaving a dead link.
  const bySlug = new Map(articles.map((a) => [a.slug, a]));
  const featured = FEATURED_SLUGS.map((s) => bySlug.get(s)).filter(
    (a): a is Article => Boolean(a)
  );

  // Group the library onto its shelves, kept in DESKS order (reading order),
  // with any empty desk dropped so we never render a hollow heading.
  const grouped = [...DESKS, FALLBACK_DESK]
    .map((d) => ({
      desk: d,
      items: articles.filter((a) => deskFor(a).label === d.label),
    }))
    .filter((g) => g.items.length > 0);

  // The jump links get every desk that actually has articles on it, in the
  // same order as the list below.
  const deskIndex: DeskCount[] = grouped.map((g) => ({
    label: g.desk.label,
    slug: g.desk.slug,
    count: g.items.length,
  }));

  // Collection structured data, the full article library as an ordered list.
  const collectionLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "FRC guides & articles",
    itemListElement: articles.map((a, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${SITE}/blog/${a.slug}`,
      name: a.title,
    })),
  };

  return (
    <>
      <JsonLd data={collectionLd} />

      {/* ===================== HERO ===================== */}
      <section className="enter wrap page lg:flex lg:min-h-[calc(100svh-var(--nav))] lg:flex-col lg:justify-center" aria-labelledby="blog-h">
        <div className="g12 items-center gap-y-10">
          <div className="col-span-12 lg:col-span-6">
            <EnterTitle id="blog-h" className="h1">
              Articles on the questions every FRC team ends up googling
            </EnterTitle>
            <p className="lead mt-6" data-enter-item="1">
              {articles.length} write-ups of the things that break, the things
              nobody explains, and the parts of a season you only learn by
              losing a match. {totalMins.toLocaleString()} minutes of reading,
              and none of it needs an account.
            </p>
            <div className="mt-9 flex flex-wrap gap-3" data-enter-item="2">
              {featured.length > 0 && (
                <a href="#start-here-six" className="btn btn--go">
                  Start with these {featured.length}
                  <Arrow />
                </a>
              )}
              <Link href="/guides" className="btn btn--line">
                Browse the lessons
              </Link>
            </div>
          </div>

          {/* Cover overflows a square frame by 16/9, so sizes asks for that
              much more than the frame, or the phone's screen goes soft. */}
          <div className="col-span-12 max-lg:max-w-[520px] lg:col-span-5 lg:col-start-8" data-enter-media data-enter-photo>
            <Still
              name="robotWithPhone"
              ratio="1 / 1"
              preload
              sizes="(min-width: 1024px) 64vw, (min-width: 640px) 925px, 160vw"
            />
          </div>
        </div>
      </section>

      {/* ===================== THE FIRST SIX =====================
          The six to hand a stranger first, in the order to read them. They
          also appear on their desk below: this is a front door, not a shelf. */}
      {featured.length > 0 && (
        <section
          id="start-here-six"
          className="wrap scroll-mt-[calc(var(--nav)+24px)] pb-[var(--padb)]"
          aria-labelledby="six-h"
        >
          <div className="sechead">
            <h2 id="six-h" className="h2">
              If you only read {featured.length}
            </h2>
            <p className="lead">
              What FRC actually is, how to get a team off the ground, how a
              competition day runs, and the two topics every team ends up
              arguing about at 1am.
            </p>
          </div>

          <ol className="grid gap-6 max-sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
            {featured.map((a) => (
              <li key={a.slug} className="flex">
                <Link href={`/blog/${a.slug}`} className="tile group w-full p-[var(--card-pad)]">
                  <span className="label">{a.readMins} min read</span>
                  <h3 className="h3 mt-2">{undash(a.title)}</h3>
                  <span className="mt-3 line-clamp-3 text-[15px] leading-[1.55] text-muted">
                    {undash(a.description)}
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
          </ol>
        </section>
      )}

      {/* ===================== EVERY ARTICLE =====================
          Rows rather than cards: this is a list to scan for one title, and a
          hundred cards would be a hundred equally loud invitations. */}
      <section className="wrap pb-[var(--padb)]" aria-labelledby="all-h">
        <div className="border-t border-line pt-[clamp(48px,6vw,80px)]">
          <h2 id="all-h" className="h2">
            All {articles.length} articles, by desk
          </h2>
          <p className="lead mt-5">
            Everything in print, filed where a person would go looking for it.
            Jump to a desk, or read down the page.
          </p>
          <div className="mt-8">
            <DeskIndex desks={deskIndex} />
          </div>
        </div>

        {articles.length === 0 && (
          <div className="mt-10 max-w-[560px]">
            <EmptyState title="No articles yet">
              The first one shows up here as soon as it is published.
            </EmptyState>
          </div>
        )}

        {grouped.map((g) => (
          <section
            key={g.desk.slug}
            id={g.desk.slug}
            className="mt-[clamp(56px,7vw,88px)] scroll-mt-[calc(var(--nav)+24px)]"
            aria-labelledby={`${g.desk.slug}-h`}
          >
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
              <div>
                <h3 id={`${g.desk.slug}-h`} className="h3">
                  {g.desk.label}
                </h3>
                <p className="small mt-1.5">{g.desk.blurb}</p>
              </div>
              <p className="small tabular-nums">
                {g.items.length} {g.items.length === 1 ? "article" : "articles"}
              </p>
            </div>

            <ul className="mt-5 border-t border-line">
              {g.items.map((a) => (
                <li key={a.slug}>
                  <Link
                    href={`/blog/${a.slug}`}
                    className="group grid gap-x-8 gap-y-1.5 border-b border-line py-5 text-[var(--text)] no-underline lg:grid-cols-12 lg:items-baseline"
                  >
                    <span className="min-w-0 lg:col-span-9">
                      <span className="block text-[18px] font-medium leading-snug">
                        <span className="uline group-hover:[background-position:left_100%] group-hover:[background-size:100%_1.5px]">
                          {undash(a.title)}
                        </span>
                      </span>
                      <span className="mt-1.5 block max-w-[72ch] text-[15px] leading-[1.55] text-muted">
                        {undash(a.description)}
                      </span>
                    </span>
                    <span className="flex items-center justify-between gap-4 text-[14px] text-muted lg:col-span-3 lg:justify-end">
                      <span className="flex flex-wrap gap-x-3">
                        <span>{a.readMins} min read</span>
                        <span>{fmtDate(a.date)}</span>
                      </span>
                      <Arrow className="text-muted group-hover:[transform:translateX(3px)] group-hover:text-[var(--text)]" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>

      {/* ===================== THE NEWSLETTER =====================
          One ask, at the bottom, after the reader has seen everything on
          offer. The page's one dark band, joined to the footer. */}
      {/* The wide field, high and dark: its plain wall is the darkest quiet
          side of any still, so the form's small hint stays readable. At 1024
          and up the words sit at the top and the band is tall enough that the
          rail (61% down the photo) runs below the hint. The form's own hint
          already promises one email and nothing else, so the lead doesn't say
          it twice. data-own-newsletter hides the footer's copy of the same
          form, so the page asks once. */}
      <PhotoBand
        name="fieldWide"
        labelledBy="news-h"
        focus="20% 0%"
        tint={0.45}
        flushFoot
        className="lg:min-h-[760px] lg:items-start xl:min-h-[840px]"
      >
        <div data-own-newsletter="">
          <h2 id="news-h" className="h2">
            One email when a new article goes up
          </h2>
          <p className="lead mt-5">
            The articles stay free and readable without an account either way.
            This is only for people who would rather not check back.
          </p>
          <NewsletterForm className="mt-8" />
        </div>
      </PhotoBand>
    </>
  );
}
