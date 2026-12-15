import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPathBySlug, getAllPathSlugs, isLessonPath, stepHref } from "@/lib/paths-data";
import { getDepartmentBySlug } from "@/lib/queries";
import { JsonLd } from "@/components/json-ld";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow, ArrowBack, CheckCircle } from "@/components/ui/icons";
import { PhotoBand } from "@/components/ui/photo-band";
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
  "systemcore-first-program": {
    title: "Systemcore for FRC: Your First Program, Free Path",
    description:
      "Six free lessons for the 2027 Systemcore: what changes from the roboRIO, wiring, WPILib setup, deploying, then command-based code. No login needed.",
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

/**
 * One path, opened.
 *
 * The page has one job: show the order, and get the reader into step one. So
 * it is four things. A type-led hero that names the path, says how big it is
 * in one quiet line and starts it. The steps on a lane, each step one linked
 * card. What you can do at the end. Then the plain ink band that hands you
 * the first step again, joined to the footer. No trailer still: a path is a
 * list of departments, and no one picture shows that.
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
  // A path made of single lessons is only as long as those lessons, not the
  // departments they sit in.
  const lessonPath = isLessonPath(path);
  const stepHrefs = new Set(path.steps.map(stepHref));
  const lessonMinutes = routeDepts.reduce(
    (sum, d) =>
      sum +
      (d?.modules ?? []).reduce(
        (mAcc, mod) =>
          mAcc +
          (mod.lessons ?? []).reduce(
            (lAcc, lesson) =>
              stepHrefs.has(`/guides/${d?.slug}/${mod.slug}/${lesson.slug}`)
                ? lAcc + (lesson.estimated_minutes ?? 0)
                : lAcc,
            0,
          ),
        0,
      ),
    0,
  );
  const workloadHours = Math.max(
    1,
    Math.ceil((lessonPath ? lessonMinutes : totalMinutes) / 60),
  );

  const firstStep = path.steps[0];
  const lastStep = path.steps[path.steps.length - 1];
  const deptsVisited = routeSlugs.length;
  const pathCount = getAllPathSlugs().length;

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
      <section className="enter wrap page pb-[clamp(56px,7vw,96px)]" aria-labelledby="path-h">
        <Link href="/paths" className="tlink tlink--muted nudge -mt-2">
          <ArrowBack />
          <span>All {pathCount} paths</span>
        </Link>

        <div className="herohead mt-4">
          <div className="herohead__title">
            <EnterTitle id="path-h" className="h1">
              {path.title}
            </EnterTitle>
          </div>
          <div className="herohead__body">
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
                <Link href={stepHref(firstStep)} className="btn btn--go">
                  Start step 1
                  <Arrow />
                </Link>
              )}
              <Link href="#outcomes" className="btn btn--line">
                What you can do at the end
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== THE STEPS ===================== */}
      <section className="wrap pb-[var(--padb)]" aria-labelledby="route-heading">
        <div className="sechead">
          <h2 id="route-heading" className="h2">
            The order to read it in
          </h2>
          <p className="lead">
            {lessonPath
              ? "Every step is one lesson you can also open on its own. Skip one you already know. Nothing is locked, and nothing needs an account."
              : "Every step is a department guide you can also open on its own. Skip one you already do all season. Nothing is locked, and nothing needs an account."}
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
              href={stepHref(step)}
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
          The one dark band, plain ink, last before the footer, so they
          join. */}
      {firstStep && (
        <PhotoBand
          name={null}
          labelledBy="start-h"
          flushFoot
          aside={
            <>
              {/* Step one's own note is already on its card above, so the
                  band says where the path goes instead of repeating it. */}
              <p className="lead">
                {lessonPath
                  ? `${path.steps.length} lessons, ending in ${lastName}. Each one stands on its own, so you can stop after any of them.`
                  : `${path.steps.length} steps, ending in ${lastName}. Stop at any step and stay in that department for the rest of the season.`}
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link href={stepHref(firstStep)} className="btn btn--go">
                  Start step 1
                  <Arrow />
                </Link>
                <Link href="/paths" className="btn btn--night">
                  Compare the other paths
                </Link>
              </div>
            </>
          }
        >
          <h2 id="start-h" className="h2">
            It starts in {firstName}
          </h2>
        </PhotoBand>
      )}
    </>
  );
}
