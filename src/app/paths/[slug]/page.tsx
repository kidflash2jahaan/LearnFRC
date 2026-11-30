import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPathBySlug, getAllPathSlugs } from "@/lib/paths-data";
import { getDepartmentBySlug } from "@/lib/queries";
import { JsonLd } from "@/components/json-ld";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow, ArrowBack, CheckCircle } from "@/components/ui/icons";
import { Still } from "@/components/ui/still";
import { PhotoBand } from "@/components/ui/photo-band";
import type { StillName } from "@/components/ui/stills";
import { RouteStopRow } from "./_route-line";
import { undash } from "@/components/guides/undash";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

export function generateStaticParams() {
  return getAllPathSlugs().map((slug) => ({ slug }));
}

/** Query-matching title tags + ≤160-char meta descriptions per path.
    The bare route name ("Game Day Ready") matches nothing anyone searches;
    these mirror how people actually phrase the goal. */
const SEO_META: Record<string, { title: string; description: string }> = {
  "new-member-onboarding": {
    title: "How to Start on an FRC Team: Free Onboarding Path",
    description:
      "A guided route for brand-new FRC members: how the season works, shop safety, your first build, wiring basics, and picking a department. Free, no login.",
  },
  "become-a-robot-programmer": {
    title: "How to Become an FRC Robot Programmer: Free Path",
    description:
      "A guided route from zero code to competition-ready FRC software: WPILib setup, command-based subsystems, sensors, PID, and autonomous. Free, no login.",
  },
  "build-and-design-track": {
    title: "How to Design and Build an FRC Robot: Free Path",
    description:
      "A guided route through the FRC build pipeline: CAD in Onshape, fabrication and fasteners, gearboxes, wiring your mechanism, and shop safety. Free.",
  },
  "win-the-impact-award": {
    title: "How to Win the FIRST Impact Award: Free Path",
    description:
      "A guided route to a winning FIRST Impact Award entry: team sustainability, funding, outreach and media, then the essay and presentation. Free, no login.",
  },
  "game-day-ready": {
    title: "How to Prepare for an FRC Competition: Free Path",
    description:
      "A guided route to competition day: scouting and picklists, match strategy, drive team roles, and running a safe, inspection-ready pit. Free, no login.",
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const path = getPathBySlug(slug);
  if (!path) return { title: "Path" };
  const seo = SEO_META[slug];
  const title = seo?.title ?? `${path.title}: Free FRC Learning Path`;
  const description = seo?.description ?? path.description;
  return {
    // The root template appends " · LearnFRC"; these are already full-length
    // title tags, so emit them as-is.
    title: { absolute: title },
    description,
    alternates: { canonical: `/paths/${slug}` },
    openGraph: {
      title,
      description,
      url: `/paths/${slug}`,
      type: "website",
    },
  };
}

/** The trailer still beside each path's title, picked for the path's job.
    The close band uses the lit robot, or the wide field when the hero
    already has the robot, so no still shows twice on a page. A path no
    still shows (the Impact Award: an essay, a presentation and the team's
    outreach, not the robot) has none, so its hero is type-led and its
    close band is plain ink. */
const HERO_STILL: Record<string, StillName | null> = {
  "new-member-onboarding": "robotOnField",
  "become-a-robot-programmer": "robotWithPhone",
  "build-and-design-track": "robotMechanism",
  "win-the-impact-award": null,
  "game-day-ready": "fieldWide",
};

/**
 * One path, opened.
 *
 * The page has one job: show the order, and get the reader into step one. So
 * it is four things. A hero that names the path, says how big it is in one
 * quiet line and starts it, with a still beside it. The steps on a lane, each
 * step one linked card. What you can do at the end. Then the dark photo band
 * that hands you the first step again, joined to the footer.
 *
 * Server Component. Same fetches as before, only the presentation is new.
 */
export default async function PathPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const path = getPathBySlug(slug);
  if (!path) notFound();

  // One cached fetch per department on the route, the same cache entries the
  // department pages use, so these are warm in practice. They give us the real
  // department names for the route AND the real lesson-minute total behind the
  // Course schema, so the declared workload isn't invented.
  const routeSlugs = [...new Set(path.steps.map((s) => s.deptSlug))];
  const routeDepts = await Promise.all(
    routeSlugs.map((s) => getDepartmentBySlug(s).catch(() => null)),
  );
  const nameBySlug = new Map(
    routeDepts.flatMap((d) => (d ? ([[d.slug, d.name]] as const) : [])),
  );
  const totalMinutes = routeDepts.reduce(
    (sum, d) =>
      sum +
      (d?.modules ?? []).reduce(
        (mAcc, mod) =>
          mAcc +
          (mod.lessons ?? []).reduce(
            (lAcc, lesson) => lAcc + (lesson.estimated_minutes ?? 0),
            0,
          ),
          0,
      ),
    0,
  );
  const workloadHours = Math.max(1, Math.ceil(totalMinutes / 60));

  const firstStep = path.steps[0];
  const lastStep = path.steps[path.steps.length - 1];
  const deptsVisited = routeSlugs.length;
  const pathCount = getAllPathSlugs().length;
  const pick = HERO_STILL[path.slug];
  const heroStill: StillName | null = pick === undefined ? "robotOnField" : pick;
  const bandStill: StillName | null =
    heroStill === null ? null : heroStill === "robotOnField" ? "fieldWide" : "robotOnField";

  const firstName = firstStep
    ? (nameBySlug.get(firstStep.deptSlug) ?? firstStep.label)
    : "";
  const lastName = lastStep
    ? (nameBySlug.get(lastStep.deptSlug) ?? lastStep.label)
    : "";

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Course",
          name: path.title,
          description: path.description,
          url: `${SITE}/paths/${path.slug}`,
          isAccessibleForFree: true,
          inLanguage: "en",
          provider: {
            "@type": "Organization",
            name: "LearnFRC",
            url: SITE,
          },
          hasCourseInstance: {
            "@type": "CourseInstance",
            courseMode: "online",
            courseWorkload: `PT${workloadHours}H`,
          },
          offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
          },
          teaches: path.outcomes,
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE },
            {
              "@type": "ListItem",
              position: 2,
              name: "Learning paths",
              item: `${SITE}/paths`,
            },
            {
              "@type": "ListItem",
              position: 3,
              name: path.title,
              item: `${SITE}/paths/${path.slug}`,
            },
          ],
        }}
      />

      {/* ===================== HERO ===================== */}
      <section
        className={
          heroStill
            ? "enter wrap page lg:flex lg:min-h-[calc(100svh-var(--nav))] lg:flex-col lg:justify-center"
            : "enter wrap page pb-[clamp(56px,7vw,96px)]"
        }
        aria-labelledby="path-h"
      >
        <Link href="/paths" className="tlink tlink--muted nudge -mt-2">
          <ArrowBack />
          <span>All {pathCount} paths</span>
        </Link>

        <div className="g12 mt-4 items-center gap-y-10">
          <div className={heroStill ? "col-span-12 lg:col-span-6" : "col-span-12 lg:col-span-8"}>
            <EnterTitle id="path-h" className="h1">
              {path.title}
            </EnterTitle>
            <p className="lead mt-6" data-enter-item="1">
              {undash(path.description)}
            </p>

            {/* How big the path is, in one quiet line rather than a row of
                big figures: it describes one thing, not four decisions. */}
            <p
              className="mt-6 flex flex-wrap gap-x-6 gap-y-1 text-[15px] text-muted"
              data-enter-item="2"
            >
              <span>{path.steps.length} steps</span>
              <span>
                {deptsVisited} {deptsVisited === 1 ? "department" : "departments"}
              </span>
              <span>{path.outcomes.length} skills at the end</span>
              <span>
                About {workloadHours} {workloadHours === 1 ? "hour" : "hours"} of reading
              </span>
            </p>

            <div className="mt-9 flex flex-wrap gap-3" data-enter-item="3">
              {firstStep && (
                <Link href={`/guides/${firstStep.deptSlug}`} className="btn btn--go">
                  Start step 1
                  <Arrow />
                </Link>
              )}
              <Link href="#outcomes" className="btn btn--line">
                What you can do at the end
              </Link>
            </div>
          </div>

          {/* Square for the close-ups. The wide field gets 4:3 so the robot
              isn't pinned to the edge. Cover overflows a square frame by
              16/9, so sizes asks for that much more than the frame. */}
          {heroStill ? (
            <div className="col-span-12 max-lg:max-w-[520px] lg:col-span-5 lg:col-start-8" data-enter-media data-enter-photo>
              {heroStill === "fieldWide" ? (
                <Still
                  name="fieldWide"
                  ratio="4 / 3"
                  focus="4% 80%"
                  preload
                  sizes="(min-width: 1024px) 48vw, (min-width: 640px) 700px, 120vw"
                />
              ) : (
                <Still
                  name={heroStill}
                  ratio="1 / 1"
                  preload
                  sizes="(min-width: 1024px) 64vw, (min-width: 640px) 925px, 160vw"
                />
              )}
            </div>
          ) : null}
        </div>
      </section>

      {/* ===================== THE STEPS ===================== */}
      <section className="wrap pb-[var(--padb)]" aria-labelledby="route-heading">
        <div className="sechead">
          <h2 id="route-heading" className="h2">
            The order to read it in
          </h2>
          <p className="lead">
            Every step is a department guide you can also open on its own. Skip
            one you already do all season. Nothing is locked, and nothing needs
            an account.
          </p>
        </div>

        <ol className="grid gap-3">
          {path.steps.map((step, i) => (
            <RouteStopRow
              key={step.deptSlug + i}
              index={i}
              last={i === path.steps.length - 1}
              deptSlug={step.deptSlug}
              deptName={nameBySlug.get(step.deptSlug) ?? step.label}
              label={undash(step.label)}
              note={undash(step.note)}
            />
          ))}
        </ol>

        <p className="small mt-6 pl-7 sm:pl-[36px]">
          Starts in {firstName}, ends in {lastName}.
        </p>
      </section>

      {/* ===================== THE PAYOFF =====================
          The outcomes are the same list the Course structured data declares,
          so a reader can count them against the steps above. */}
      <section
        id="outcomes"
        className="wrap scroll-mt-[calc(var(--nav)+24px)] pb-[var(--padb)]"
        aria-labelledby="outcomes-heading"
      >
        <div className="split border-t border-line pt-[clamp(48px,6vw,80px)]">
          <div className="split__text lg:col-span-5">
            <h2 id="outcomes-heading" className="h2">
              What you can do at the end
            </h2>
            <p className="lead mt-5">
              Not topics covered. These are the jobs you can be handed on a real
              team once the path is behind you, each one checked by a quiz.
            </p>
          </div>

          <ul className="split__ui lg:col-span-6 lg:col-start-7 grid gap-0">
            {path.outcomes.map((outcome) => (
              <li
                key={outcome}
                className="flex items-start gap-3.5 border-b border-line py-4 first:pt-0 text-[17px] leading-[1.5]"
              >
                <CheckCircle className="mt-[3px] size-[20px] shrink-0 text-go-ink" />
                <span>{outcome}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ===================== THE WAY IN =====================
          The one dark band, last before the footer, so they join. */}
      {firstStep && (
        // The wide field's rail runs across the band's lower half, so that
        // still sits higher and darker, and the words are lifted off the
        // rail at 1024 and up, keeping them on the plain wall.
        <PhotoBand
          name={bandStill}
          labelledBy="start-h"
          flushFoot
          {...(bandStill === "fieldWide" ? { focus: "20% 0%", tint: 0.45 } : {})}
        >
          <div className={bandStill === "fieldWide" ? "lg:pb-20" : undefined}>
            <h2 id="start-h" className="h2">
              It starts in {firstName}
            </h2>
            {/* Step one's own note is already on its card above, so the band
                says where the path goes instead of repeating it. */}
            <p className="lead mt-5">
              {path.steps.length} steps, ending in {lastName}. Stop at any step
              and stay in that department for the rest of the season.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href={`/guides/${firstStep.deptSlug}`} className="btn btn--go">
                Start step 1
                <Arrow />
              </Link>
              <Link href="/paths" className="btn btn--night">
                Compare the other paths
              </Link>
            </div>
          </div>
        </PhotoBand>
      )}
    </>
  );
}
