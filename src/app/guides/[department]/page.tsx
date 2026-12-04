import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDepartmentBySlug, getAllDepartmentSlugs, flattenLessons } from "@/lib/queries";
import { JsonLd } from "@/components/json-ld";
import type { Resource } from "@/lib/types";
import { MyProgressProvider } from "@/components/progress/my-progress";
import { EnterTitle } from "@/components/motion/primitives";
import { ArrowOut, CheckCircle } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { Still } from "@/components/ui/still";
import { PhotoBand } from "@/components/ui/photo-band";
import { deptStill } from "@/components/guides/dept-visuals";
import { undash } from "@/components/guides/undash";
import { TITLE_BLOCK_CELL, TITLE_BLOCK_FIGURE } from "./_mastery-panel";
import {
  DeptMastery,
  DeptCtaRow,
  DeptFooterHeading,
  DeptModules,
  DeptSuggest,
  DeptWeekGoal,
} from "./_progress-islands";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

/** A source's host, minus www., shown beside it. */
function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

// Static/ISR: the catalog is identical for everyone and crawlers, so this page
// is prerendered and revalidated on the catalog window. Per-user progress
// (ticks, continue state, mastery) hydrates client-side from
// /api/me/progress, see the `Dept*` islands below. (Previously force-dynamic
// only to read the session; that read now lives entirely on the client.)
export const revalidate = 86400; // daily background ISR floor; content edits push live via /api/revalidate (hourly was needless ISR-write churn)
export const dynamicParams = true; // unknown slugs still render on-demand → notFound

export async function generateStaticParams() {
  const slugs = await getAllDepartmentSlugs();
  return slugs.map((department) => ({ department }));
}

/** Query-matching title tags + ≤160-char meta descriptions per department.
    The bare dept name ("Safety") can't match any real search; these can. */
const SEO_META: Record<string, { title: string; description: string }> = {
  "getting-started": {
    title: "Getting Started with FRC: A Rookie's Complete Guide",
    description:
      "New to FIRST Robotics? Free structured lessons on how FRC works: the season, the robot, the team roles. Zero to your first competition.",
  },
  "mechanical-build": {
    title: "FRC Mechanical & Build Guide: Drivetrain to Pneumatics",
    description:
      "Free FRC mechanical lessons on drivetrains, power transmission, pneumatics, intakes, and fabrication. From first bolt to competition-ready robot.",
  },
  "programming-software": {
    title: "FRC Programming Guide: WPILib, Java & Command-Based",
    description:
      "Learn FRC programming free with hands-on lessons and quizzes: WPILib setup, Java, command-based structure, closed-loop control, and vision.",
  },
  "electrical-wiring": {
    title: "FRC Electrical & Wiring Guide: PDH, CAN & Breakers",
    description:
      "Wire an FRC robot the right way in free step-by-step electrical lessons: PDH, CAN bus, breakers, brownouts, and troubleshooting.",
  },
  "cad-design": {
    title: "FRC CAD & Design: Free Onshape Robot Design Course",
    description:
      "A free structured CAD course on designing FRC robots in Onshape: sketches, assemblies, swerve drivebase layout, and worked mini-projects.",
  },
  "scouting-strategy": {
    title: "FRC Scouting & Strategy: OPR, EPA & Picklists",
    description:
      "Free FRC scouting and strategy lessons: data collection, OPR/EPA, match strategy, alliance selection, and picklist building that wins matches.",
  },
  "drive-team": {
    title: "FRC Drive Team Guide: Driver, Operator & Coach",
    description:
      "Free structured lessons on everything the FRC drive team needs: driver practice, operator flow, coach calls, and match-day routines.",
  },
  "business-operations": {
    title: "FRC Team Business & Fundraising Guide: Budgets, Grants",
    description:
      "Run the business side of an FRC team with free lessons and real templates: budgets, sponsors, grants, and sustainability.",
  },
  "media-outreach": {
    title: "FRC Media, Branding & Outreach Guide",
    description:
      "Build your FRC team's brand in free structured lessons: social media, outreach events, storytelling, and award documentation.",
  },
  "impact-award": {
    title: "FIRST Impact Award Guide: Essay, Submission & Judging",
    description:
      "Win the FIRST Impact Award with free lessons from real submissions: essay writing, executive summaries, judging prep, and documentation.",
  },
  safety: {
    title: "FRC Robot Safety Guide: Shop, Battery & Pit Rules",
    description:
      "FRC safety done right: shop practices, battery handling, pit conduct, and inspection rules, in free lessons your whole team can take.",
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ department: string }>;
}): Promise<Metadata> {
  const { department } = await params;
  const dept = await getDepartmentBySlug(department).catch(() => null);
  if (!dept) return { title: "Department" };
  const url = `${SITE}/guides/${department}`;
  const seo = SEO_META[department];
  // Meta description must stay snippet-length; the long dept.description
  // belongs on the page, not in the tag.
  const mods = dept.modules ?? [];
  const totalModules = mods.length;
  const totalLessons = mods.reduce((s, m) => s + (m.lessons?.length ?? 0), 0);
  const richFallback = `Learn ${dept.name} for FRC: ${totalLessons} free lessons across ${totalModules} modules. ${dept.tagline ?? ""}`.trim();
  const title = seo?.title ?? `${dept.name}, FRC Guide`;
  const description = seo?.description ?? richFallback;
  return {
    // The root template appends " · LearnFRC"; these titles are already full
    // 50-60 char tags, so emit them as-is.
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "website",
    },
  };
}

/**
 * One department.
 *
 * A person here has already chosen. What they need is the shape of the thing
 * (how big, how long, how far in am I) and then the path itself. So it is
 * three blocks: a hero with the figures printed once and the still that suits
 * the job, the modules with the department's notes beside them, and one dark
 * photo band that starts or resumes the path.
 */
export default async function DepartmentPage({
  params,
}: {
  params: Promise<{ department: string }>;
}) {
  const { department } = await params;
  const dept = await getDepartmentBySlug(department);
  if (!dept) notFound();

  const flat = flattenLessons(dept);
  const totalLessons = flat.length;
  const totalModules = dept.modules.length;
  // Ordered lesson refs the client islands use to derive progress (completed
  // set → counts, mastery %, and the continue/next destination) after hydration.
  // Titles ride along so the resume affordance can NAME the next lesson instead
  // of saying "continue". One array, passed by reference to every island, so
  // the RSC payload carries it exactly once.
  const lessons = flat.map((l) => ({
    id: l.id,
    moduleSlug: l.moduleSlug,
    slug: l.slug,
    title: l.title,
    moduleTitle: l.moduleTitle,
  }));

  const learn = (dept.what_youll_learn ?? []) as string[];
  const tools = (dept.tools ?? []) as string[];
  const prereqs = (dept.prerequisites ?? []) as string[];
  const sources = (dept.sources ?? []) as Resource[];
  // The notes beside the modules. The sources sit under the modules instead,
  // so the two columns end near each other rather than the notes running on
  // for a screen past the last module.
  const hasMargin = learn.length > 0 || tools.length > 0 || prereqs.length > 0;

  // Estimated total time across every lesson, surfaced as an at-a-glance stat.
  const totalMinutes = flat.reduce((sum, l) => sum + (l.estimated_minutes ?? 0), 0);
  const totalHours = Math.max(1, Math.round(totalMinutes / 60));
  // Whole-hour workload for the Course schema (ISO-8601 duration, rounded up).
  const workloadHours = Math.max(1, Math.ceil(totalMinutes / 60));

  // The still beside the hero, or null when no still shows this job.
  const heroStill = deptStill(dept.slug);

  // Every figure on this page, printed once. Three are catalogue facts and
  // render on the server; only "done" needs to know who is reading, so only
  // that cell is an island.
  const figures = (className: string) => (
    <dl className={className}>
      <div className={TITLE_BLOCK_CELL}>
        <dt className="label">Modules</dt>
        <dd className={TITLE_BLOCK_FIGURE}>{totalModules}</dd>
      </div>
      <div className={TITLE_BLOCK_CELL}>
        <dt className="label">Lessons</dt>
        <dd className={TITLE_BLOCK_FIGURE}>{totalLessons}</dd>
      </div>
      <div className={TITLE_BLOCK_CELL}>
        <dt className="label">Reading time</dt>
        <dd className={TITLE_BLOCK_FIGURE}>
          {totalHours}
          <span className="text-[16px] text-muted"> {totalHours === 1 ? "hour" : "hours"}</span>
        </dd>
      </div>
      <DeptMastery lessons={lessons} />
    </dl>
  );

  return (
    <MyProgressProvider>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Course",
          name: dept.name,
          description: dept.tagline ?? dept.description ?? undefined,
          url: `${SITE}/guides/${dept.slug}`,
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
          educationalCredentialAwarded: `${dept.name} certificate`,
          ...(learn.length > 0 ? { teaches: learn } : {}),
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE },
            { "@type": "ListItem", position: 2, name: "Guides", item: `${SITE}/guides` },
            {
              "@type": "ListItem",
              position: 3,
              name: dept.name,
              item: `${SITE}/guides/${dept.slug}`,
            },
          ],
        }}
      />

      {/* ===================== HERO =====================
          The name, what it is, the way in, and the department's figures,
          with the trailer still that suits the job beside it. A department
          no still shows gets a type-led hero instead: the words on seven
          columns and the figures as a card on the other five, only as tall
          as they are. The visible trail matches the BreadcrumbList above.
          Enters once on load. */}
      <section
        className={
          heroStill
            ? "enter wrap page pb-[clamp(24px,3vw,40px)] lg:flex lg:min-h-[min(calc(100svh-var(--nav)),880px)] lg:items-center"
            : "enter wrap page pb-[clamp(40px,5vw,64px)]"
        }
      >
        <div className={heroStill ? "g12 w-full items-center gap-y-10" : "g12 w-full items-end gap-y-10"}>
          <div className="col-span-7 max-lg:col-span-12">
            <nav aria-label="Breadcrumb" data-enter-item="1">
              <ol className="m-0 flex list-none flex-wrap items-center gap-x-2 p-0 text-[14px] text-muted">
                <li className="flex items-center gap-2 after:text-line-strong after:content-['/']">
                  <Link href="/" className="inline-flex min-h-11 items-center hover:text-ink">
                    <span className="uline">Home</span>
                  </Link>
                </li>
                <li className="flex items-center gap-2 after:text-line-strong after:content-['/']">
                  <Link href="/guides" className="inline-flex min-h-11 items-center hover:text-ink">
                    <span className="uline">Guides</span>
                  </Link>
                </li>
                <li aria-current="page" className="inline-flex min-h-11 items-center text-ink">
                  {dept.name}
                </li>
              </ol>
            </nav>

            <EnterTitle className={heroStill ? "h1 mt-6 max-w-[16ch]" : "h1 mt-6 max-w-[20ch]"}>
              {dept.name}
            </EnterTitle>

            {dept.tagline && (
              <p className="lead mt-6" data-enter-item="2">
                {undash(dept.tagline)}
              </p>
            )}

            <div className="mt-10" data-enter-item="3">
              <DeptCtaRow variant="hero" deptSlug={dept.slug} lessons={lessons} />
            </div>

            {/* Beside the still, the figures stay under the words. */}
            {heroStill ? (
              <div className="mt-12" data-enter-item="4">
                {figures("grid grid-cols-4 gap-6 border-t border-line pt-6 max-sm:grid-cols-2 max-sm:gap-y-8")}
              </div>
            ) : null}
          </div>

          {/* No still: the figures take the right-hand columns as a card, so
              the first screen has no empty half. */}
          {!heroStill ? (
            <div
              className="col-start-8 col-span-5 max-lg:col-span-12 max-lg:col-start-1"
              data-enter-media
            >
              {figures("card grid grid-cols-2 gap-x-6 gap-y-8")}
            </div>
          ) : null}

          {heroStill ? (
            <div
              className="col-start-8 col-span-5 max-lg:col-span-12 max-lg:col-start-1"
              data-enter-media
            >
              <div data-enter-photo>
                <Still
                  name={heroStill}
                  ratio="4 / 5"
                  preload
                  className="max-lg:aspect-[16/10]"
                  sizes="(min-width: 1280px) 520px, (min-width: 1024px) 40vw, 100vw"
                />
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* ===================== THE PATH, AND THE NOTES =====================
          The modules in order, with the notes that don't belong in the path
          beside them. */}
      <section className="wrap pb-[var(--padb)] pt-[clamp(40px,5vw,64px)]" aria-labelledby="path-h">
        {/* Rows at 1024+: the modules, then the sources straight under them.
            The notes span both, and a long set of notes stretches only the
            second (1fr) row, so it never opens a gap above the sources. */}
        <div className="g12 gap-y-16 lg:grid-rows-[auto_1fr]">
          <div className="col-span-8 flex min-w-0 flex-col max-lg:col-span-12 lg:row-start-1">
            {/* Week rhythm, resume, next badge. Renders nothing for a reader
                with no tracked progress, so the static HTML is untouched. */}
            <DeptWeekGoal
              deptSlug={dept.slug}
              deptName={dept.name}
              lessons={lessons}
            />

            <h2 className="h2" id="path-h">
              Modules and lessons
            </h2>
            {dept.description && (
              <p className="lead mt-5 max-w-[60ch] max-sm:text-[17px]">{undash(dept.description)}</p>
            )}

            <div className="mt-10">
              <DeptModules departmentSlug={dept.slug} modules={dept.modules} />
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-1">
              <p className="small">Know something this department is missing?</p>
              <DeptSuggest
                departmentId={dept.id}
                departmentName={dept.name}
                modules={dept.modules.map((m) => ({ id: m.id, title: m.title }))}
                loginPath={`/signup?next=${encodeURIComponent(`/guides/${dept.slug}`)}`}
              />
            </div>
          </div>

          {/* Where the department's facts come from: rows with the host
              beside each one, the way a lesson lists its sources. Under 1024
              they come last, after the notes. */}
          {sources.length > 0 && (
            <section
              aria-labelledby="dept-src-h"
              className="col-span-8 min-w-0 max-lg:order-last max-lg:col-span-12 lg:row-start-2"
            >
              <h3 className="h3" id="dept-src-h">
                Where this comes from
              </h3>
              <ul className="rows mt-4">
                {sources.slice(0, 8).map((s, i) => (
                  <li key={i}>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="nudge text-[15px]"
                    >
                      <span className="min-w-0 leading-snug">
                        {undash(s.title)}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-4">
                        <span className="row-meta max-sm:hidden">{hostOf(s.url)}</span>
                        <ArrowOut />
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* The notes. Not sticky: on a real department this runs taller
              than the viewport, and a sticky element taller than the window
              pins its own tail out of reach. */}
          {hasMargin && (
            <aside
              aria-label="About this department"
              className="col-start-10 col-span-3 grid content-start gap-10 max-lg:col-span-12 max-lg:col-start-1 max-lg:border-t max-lg:border-line max-lg:pt-10 lg:row-span-2 lg:row-start-1 lg:pt-3"
            >
              {learn.length > 0 && (
                <section aria-labelledby="learn-h">
                  <h3 className="h4" id="learn-h">
                    What you&rsquo;ll learn
                  </h3>
                  <ul className="mt-4 grid list-none gap-3 p-0 text-[15px] leading-snug">
                    {learn.map((item, i) => (
                      <li key={i} className="flex gap-3">
                        <CheckCircle className="mt-px size-[18px] shrink-0 text-go-ink" />
                        <span className="min-w-0">{undash(item)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* A parts list. These are real part numbers ("REV Power
                  Distribution Hub (PDH, REV-11-1850)"), so they wrap rather
                  than sit in nowrap chips that would run off the column. */}
              {tools.length > 0 && (
                <section aria-labelledby="tools-h">
                  <h3 className="h4" id="tools-h">
                    Tools you&rsquo;ll touch
                  </h3>
                  <ul className="mt-4 grid list-none gap-2 p-0 text-[15px] leading-snug text-muted">
                    {tools.map((t, i) => (
                      <li key={i} className="break-words">
                        {undash(t)}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {prereqs.length > 0 && (
                <section aria-labelledby="prereq-h">
                  <h3 className="h4" id="prereq-h">
                    Before you start
                  </h3>
                  <ul className="mt-4 grid list-none gap-2.5 p-0 text-[15px] leading-snug">
                    {prereqs.map((p, i) => (
                      <li key={i} className="flex gap-3">
                        <Led size="sm" className="mt-[6px]" />
                        <span className="min-w-0">{undash(p)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

            </aside>
          )}
        </div>
      </section>

      {/* ===================== THE CLOSE =====================
          The one dark band, plain ink: the line that tracks the reader's
          progress, and the button that starts or resumes it. Joins the ink
          footer with no gap. */}
      <PhotoBand
        name={null}
        labelledBy="dept-close-h"
        flushFoot
        aside={
          <>
            <p className="lead">
              {totalModules} {totalModules === 1 ? "module" : "modules"} and{" "}
              {totalLessons} lessons, free to read without an account, with the
              sources listed on every lesson. Sign in when you want your progress
              to stick and the certificate at the end.
            </p>

            <div className="mt-9">
              <DeptCtaRow variant="footer" deptSlug={dept.slug} lessons={lessons} />
            </div>
          </>
        }
      >
        <DeptFooterHeading deptName={dept.name} lessons={lessons} />
      </PhotoBand>
    </MyProgressProvider>
  );
}
