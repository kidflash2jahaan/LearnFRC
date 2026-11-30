import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getDepartmentBySlug,
  getLessonContent,
  getAllDepartmentSlugs,
  flattenLessons,
} from "@/lib/queries";
import { Markdown, extractHeadings } from "@/components/markdown";
import { JsonLd } from "@/components/json-ld";
import type { Resource, QuizQuestion } from "@/lib/types";
import { MyProgressProvider } from "@/components/progress/my-progress";
import {
  LessonOpenBeacon,
  LessonStatusChip,
  LessonActionsIsland,
  ReadingRailIsland,
  LessonCompleteIsland,
  MobileProgressCard,
  LessonStatusDot,
  SuggestEditIsland,
} from "./_progress-islands";
import { LessonSignupHook } from "@/components/lesson/lesson-signup-hook";
import { Provenance } from "@/components/lesson/provenance";
import { LessonReadNext } from "@/components/lesson/lesson-read-next";
import { YouTubeFacade } from "@/components/youtube-facade";
import {
  LessonNextStep,
  type NextStepLink,
} from "@/components/lesson/lesson-next-step";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow, ArrowBack, Caret } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { stills, type StillName } from "@/components/ui/stills";
import { deptStill } from "@/components/guides/dept-visuals";
import { undash } from "@/components/guides/undash";
import { OnThisPage, type RailLesson } from "./_reading-rail";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

/** Short topic qualifier appended to lesson <title>s ("…, FRC CAD in
    Onshape") so lessons can match FRC-modified searches. */
const DEPT_TITLE_KEYWORD: Record<string, string> = {
  "getting-started": "Rookie Guide",
  "mechanical-build": "Mechanical",
  "programming-software": "Programming",
  "electrical-wiring": "Electrical",
  "cad-design": "CAD in Onshape",
  "scouting-strategy": "Scouting",
  "drive-team": "Drive Team",
  "business-operations": "Team Business",
  "media-outreach": "Outreach",
  "impact-award": "Impact Award",
  safety: "Safety",
};

// Static/ISR: the lesson body is identical for everyone and crawlers, so this
// page is prerendered and revalidated on the catalog window. Per-user progress
// (completed state, bookmarks, mastery rail, mark-complete/quiz) hydrates
// client-side from /api/me/progress, see the `Lesson*` islands below.
// (Previously force-dynamic only to read the session; that read is now client.)
export const revalidate = 86400; // daily background ISR floor; content edits push live via /api/revalidate (hourly was needless ISR-write churn)
export const dynamicParams = true; // lessons not prebuilt still render on-demand

export async function generateStaticParams() {
  const slugs = await getAllDepartmentSlugs();
  const out: { department: string; module: string; lesson: string }[] = [];
  for (const department of slugs) {
    const dept = await getDepartmentBySlug(department);
    if (!dept) continue;
    for (const m of dept.modules) {
      for (const l of m.lessons) {
        out.push({ department, module: m.slug, lesson: l.slug });
      }
    }
  }
  return out;
}

/** Strip common markdown syntax down to plain prose for meta descriptions. */
function stripMarkdown(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/[*_>#~|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ department: string; module: string; lesson: string }>;
}): Promise<Metadata> {
  const { department, module: moduleSlug, lesson } = await params;
  const dept = await getDepartmentBySlug(department).catch(() => null);
  const les = dept?.modules
    .find((m) => m.slug === moduleSlug)
    ?.lessons.find((l) => l.slug === lesson);
  if (!les) return { title: "Lesson" };
  const url = `${SITE}/guides/${department}/${moduleSlug}/${lesson}`;
  const ogImage = `${SITE}/guides/${department}/opengraph-image`;
  // Description falls back to the department tagline, then a plain-text excerpt
  // of the lesson body, when the lesson has no summary of its own.
  const stripped = les.content ? stripMarkdown(les.content) : "";
  const excerpt = stripped
    ? `${stripped.slice(0, 155).trim()}${stripped.length > 155 ? "…" : ""}`
    : undefined;
  const description =
    (les.summary && les.summary.trim()) ||
    (dept?.tagline ?? undefined) ||
    excerpt;
  // Qualify the title with "FRC <department topic>" so the page can match the
  // FRC-modified queries people actually type ("Assemblies and Mates" alone
  // matches nothing). Skip the qualifier when it would blow past ~60 chars.
  const keyword = DEPT_TITLE_KEYWORD[department];
  const qualified = keyword ? `${les.title}, FRC ${keyword}` : les.title;
  const pageTitle = qualified.length <= 62 ? qualified : les.title;
  return {
    title: { absolute: pageTitle },
    description,
    alternates: { canonical: url },
    openGraph: {
      title: pageTitle,
      description,
      url,
      type: "article",
      images: [{ url: ogImage, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description,
      images: [ogImage],
    },
  };
}

export default async function LessonPage({
  params,
}: {
  params: Promise<{ department: string; module: string; lesson: string }>;
}) {
  const { department, module: moduleSlug, lesson } = await params;
  const dept = await getDepartmentBySlug(department);
  if (!dept) notFound();
  const mod = dept.modules.find((m) => m.slug === moduleSlug);
  if (!mod) notFound();
  const les = mod.lessons.find((l) => l.slug === lesson);
  if (!les) notFound();

  const flat = flattenLessons(dept);
  const idx = flat.findIndex((l) => l.id === les.id);
  const prev = idx > 0 ? flat[idx - 1] : null;
  const next = idx < flat.length - 1 ? flat[idx + 1] : null;
  // Every lesson id in the department, the client islands derive per-dept
  // progress (reading rail + mobile card) from these + the fetched completion set.
  const flatIds = flat.map((l) => l.id);

  // The heavy lesson body (markdown, takeaways, resources, quiz) is fetched and
  // cached separately so list/nav queries never carry lesson content. It's the
  // same for everyone, so it stays server-rendered; per-user progress hydrates
  // client-side (see the Lesson* islands below).
  const body = await getLessonContent(les.id);
  const lessonPath = `/guides/${dept.slug}/${mod.slug}/${les.slug}`;

  const content = body?.content ?? "";
  const takeaways = (body?.key_takeaways ?? []) as string[];
  const resources = (body?.resources ?? []) as Resource[];
  const quiz = (body?.quiz ?? []) as QuizQuestion[];
  const nextHref = next
    ? `/guides/${dept.slug}/${next.moduleSlug}/${next.slug}`
    : `/guides/${dept.slug}`;

  const readMins = Math.max(1, Math.round((content?.split(/\s+/).length ?? 0) / 200));

  // Same extraction the Markdown renderer uses, so the rail's ids match the
  // article's rendered heading ids exactly.
  const headings = extractHeadings(content);

  // ---- end-of-lesson continuation data (see <LessonNextStep/>) -------------
  // All derived server-side from the department tree we already loaded, so the
  // whole block is static HTML, crawler-visible, zero extra queries, no CLS.
  const moduleHref = `/guides/${dept.slug}/${mod.slug}`;
  const posInModule = mod.lessons.findIndex((l) => l.id === les.id) + 1;
  const toLink = (l: {
    title: string;
    summary: string | null;
    slug: string;
    moduleSlug?: string;
  }): NextStepLink => ({
    title: undash(l.title),
    summary: undash(l.summary),
    href: `/guides/${dept.slug}/${l.moduleSlug ?? mod.slug}/${l.slug}`,
  });

  // "Related" means same module first, those are genuinely adjacent in scope.
  // Only if this module has nothing else to offer do we fall back to the
  // nearest lessons in the department, and the label says so.
  const skip = new Set([les.id, next?.id].filter(Boolean) as string[]);
  const siblings = mod.lessons.filter((l) => !skip.has(l.id));
  const related: NextStepLink[] = siblings.length
    ? siblings.slice(0, 4).map((l) => toLink(l))
    : flat
        .filter((l) => !skip.has(l.id))
        .slice(Math.max(0, idx - 2), Math.max(0, idx - 2) + 4)
        .map((l) => toLink(l));
  const relatedLabel = siblings.length
    ? `More in ${mod.title}`
    : `More in ${dept.name}`;

  const first = flat[0];
  const startHref = first
    ? `/guides/${dept.slug}/${first.moduleSlug}/${first.slug}`
    : `/guides/${dept.slug}`;

  const ARTICLE_ID = "lesson-body";

  // The module rail's rows, and the anchors "On this page" lists after the
  // article's own headings. All derived from data already loaded.
  const railLessons: RailLesson[] = mod.lessons.map((l) => ({
    id: l.id,
    title: undash(l.title),
    href: `/guides/${dept.slug}/${mod.slug}/${l.slug}`,
  }));
  const tocExtras = [
    ...(takeaways.length > 0 ? [{ id: "takeaways", text: "Key takeaways" }] : []),
    { id: "lesson-quiz", text: quiz.length > 0 ? "Quiz" : "Finish the lesson" },
    { id: "sources", text: resources.length > 0 ? "Sources" : "Corrections" },
  ];

  // The video's poster. YouTube's own thumbnails were drawn in the old
  // notebook look (graph paper, tape, marker), so the poster is the trailer
  // still that suits the department instead. The stills with words or an old
  // screen burned in fall back to the lit robot.
  const deptPick = deptStill(dept.slug).name;
  const posterName: StillName =
    deptPick === "canWiring" || deptPick === "robotWithPhone" ? "robotOnField" : deptPick;

  return (
    <MyProgressProvider>
      {/* Records `lesson_opened`. Renders nothing, and it is mounted at the top
          of the tree so the milestone does not depend on how far down the page
          a reader scrolls or on which optional block happens to render. */}
      <LessonOpenBeacon />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "LearningResource",
          name: les.title,
          description: les.summary ?? undefined,
          learningResourceType: "lesson",
          url: `${SITE}${lessonPath}`,
          inLanguage: "en",
          isAccessibleForFree: true,
          timeRequired: `PT${readMins}M`,
          educationalLevel: "Beginner",
          about: "FIRST Robotics Competition",
          image: `${SITE}/guides/${dept.slug}/opengraph-image`,
          isPartOf: {
            "@type": "Course",
            name: dept.name,
            url: `${SITE}/guides/${dept.slug}`,
          },
          provider: { "@type": "Organization", name: "LearnFRC", url: SITE },
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          // Mirrors the on-page breadcrumb, module tier included, the
          // standalone module route exists now, so this no longer skips a level.
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE },
            { "@type": "ListItem", position: 2, name: "Guides", item: `${SITE}/guides` },
            {
              "@type": "ListItem",
              position: 3,
              name: dept.name,
              item: `${SITE}/guides/${dept.slug}`,
            },
            {
              "@type": "ListItem",
              position: 4,
              name: mod.title,
              item: `${SITE}/guides/${dept.slug}/${mod.slug}`,
            },
            {
              "@type": "ListItem",
              position: 5,
              name: les.title,
              item: `${SITE}${lessonPath}`,
            },
          ],
        }}
      />

      {/* ================= THE READING PAGE =================
          Three quiet zones at 1280+: the module rail (columns 1-3), the
          628px reading column (5-10) and "On this page" (11-12). At 1024 to
          1279 the contents move into the rail and the article takes 4-12.
          Under 1024 it is one column, with the rail after the article. */}
      <div className="wrap page">
        <div className="g12 items-start">
          <article
            id={ARTICLE_ID}
            className="col-span-12 row-start-1 min-w-0 max-w-[680px] lg:col-span-9 lg:col-start-4 xl:col-span-6 xl:col-start-5 xl:max-w-none"
          >
            {/* ---- the head: trail, title, meta, lede, the two controls ---- */}
            <header className="enter">
              <nav aria-label="Breadcrumb" data-enter-item="1">
                <ol className="m-0 flex list-none flex-wrap items-center gap-x-2 p-0 text-[14px] text-muted">
                  <li className="flex items-center gap-2 after:text-line-strong after:content-['/']">
                    <Link href="/guides" className="inline-flex min-h-11 items-center hover:text-ink">
                      <span className="uline">Guides</span>
                    </Link>
                  </li>
                  <li className="flex items-center gap-2 after:text-line-strong after:content-['/']">
                    <Link
                      href={`/guides/${dept.slug}`}
                      className="inline-flex min-h-11 items-center hover:text-ink"
                    >
                      <span className="uline">{undash(dept.name)}</span>
                    </Link>
                  </li>
                  <li className="flex items-center">
                    <Link href={moduleHref} className="inline-flex min-h-11 items-center hover:text-ink">
                      <span className="uline">{undash(mod.title)}</span>
                    </Link>
                  </li>
                </ol>
              </nav>

              <EnterTitle className="h1 mt-2.5 text-[clamp(34px,3.7vw,52px)] leading-[1.05] tracking-[-0.028em]">
                {undash(les.title)}
              </EnterTitle>

              <div
                className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-0 text-[15px] text-muted"
                data-enter-item="2"
              >
                <span className="inline-flex min-h-11 items-center gap-2">
                  <svg
                    viewBox="0 0 18 18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    aria-hidden="true"
                    className="size-[17px]"
                  >
                    <circle cx="9" cy="9" r="7" />
                    <path d="M9 5.2V9l2.6 1.6" />
                  </svg>
                  {readMins} min read
                </span>
                <span className="inline-flex min-h-11 items-center">
                  Lesson {posInModule} of {mod.lessons.length}
                </span>
                {body?.youtube_id && (
                  <a href="#lesson-video" className="tlink tlink--go text-[15px]">
                    <svg
                      viewBox="0 0 18 18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="size-[17px]"
                    >
                      <circle cx="9" cy="9" r="7.2" />
                      <path d="M7.4 6.2v5.6L11.8 9z" fill="currentColor" />
                    </svg>
                    <span>Watch it narrated</span>
                  </a>
                )}
                <LessonStatusChip lessonId={les.id} />
              </div>

              {les.summary && (
                <p
                  className="mt-3 max-w-[60ch] text-[20px] leading-[1.5] text-ink max-sm:text-[18px]"
                  data-enter-item="3"
                >
                  {undash(les.summary)}
                </p>
              )}

              <div className="mt-7" data-enter-item="4">
                <LessonActionsIsland
                  lessonId={les.id}
                  deptSlug={dept.slug}
                  lessonPath={lessonPath}
                  quizRequired={quiz.length > 0}
                />
              </div>
            </header>

            {/* The video version, when the lesson has one. Above the text so a
                student who'd rather watch finds it first, and a poster until
                pressed, so readers who scroll past pay for one image. */}
            {body?.youtube_id && (
              <section
                id="lesson-video"
                aria-label="Video version of this lesson"
                className="mt-10"
              >
                {/* Said above the video, never as a caption under it. */}
                <p className="small mb-3">
                  The same lesson as a narrated video.{" "}
                  <a
                    href={`https://www.youtube.com/watch?v=${body.youtube_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link"
                  >
                    Watch it on YouTube
                  </a>
                </p>
                <YouTubeFacade
                  videoId={body.youtube_id}
                  poster={stills[posterName].src}
                  title={`${les.title}, the LearnFRC video`}
                  sizes="(min-width: 1280px) 628px, (min-width: 1024px) 66vw, 100vw"
                  label="Play the video"
                  playLabel={`Play the video version of ${les.title}`}
                />
              </section>
            )}

            {/* The prose fills the column, so its right edge is the same edge
                every box below it ends on. */}
            <div className="mt-10 border-t border-line pt-10 max-sm:mt-7 max-sm:pt-7 [&_.prose]:max-w-none">
              <Markdown content={content} />
            </div>

            {/* Key takeaways: each one lit, the "done" light of the page. */}
            {takeaways.length > 0 && (
              <section
                id="takeaways"
                aria-labelledby="takeaways-heading"
                className="card mt-12"
              >
                <h2 id="takeaways-heading" className="h3">
                  Key takeaways
                </h2>
                <ul className="m-0 mt-4 grid list-none gap-3.5 p-0 text-[17px] leading-[1.6]">
                  {takeaways.map((t, i) => (
                    <li key={i} className="grid grid-cols-[12px_minmax(0,1fr)] gap-4">
                      <Led on className="mt-[0.5em]" />
                      <span>{undash(t)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* The quiz, one question at a time, and the done panel it turns
                into. Its id, "lesson-quiz", is what every "Take the quiz" link
                on the page points at. */}
            <LessonCompleteIsland
              lessonId={les.id}
              deptSlug={dept.slug}
              lessonPath={lessonPath}
              quiz={quiz}
              nextHref={nextHref}
            />

            {/* The quiet "save your progress" prompt for a signed-out reader.
                It unmounts once the store confirms the reader is signed in. */}
            <LessonSignupHook
              department={dept.name}
              count={flat.length}
              position={idx + 1}
              lessonPath={lessonPath}
              lessonIds={flatIds}
            />

            {/* Where to go next: the next lesson, the module, related lessons. */}
            <LessonNextStep
              deptName={dept.name}
              deptHref={`/guides/${dept.slug}`}
              moduleTitle={undash(mod.title)}
              moduleHref={moduleHref}
              moduleLessonCount={mod.lessons.length}
              positionInModule={posInModule}
              next={next ? { title: undash(next.title), summary: undash(next.summary), href: nextHref } : null}
              nextIsNewModule={!!next && next.moduleSlug !== mod.slug}
              related={related}
              relatedLabel={relatedLabel}
              startHref={startHref}
              showStart={idx > 0}
            />

            {/* Where the lesson came from, its last logged correction, and the
                suggest-an-edit control. */}
            <Provenance kind="lesson" path={lessonPath} sources={resources}>
              <SuggestEditIsland
                contentType="lesson"
                targetId={les.id}
                title={les.title}
                path={lessonPath}
                content={content}
                dense
              />
            </Provenance>

            {/* Into the articles. */}
            <LessonReadNext lessonId={les.id} />

            {/* Under 1024: what the rail's department block carries. */}
            <MobileProgressCard deptName={dept.name} lessonIds={flatIds} />

            {/* ---- previous and next ---- */}
            <nav aria-label="Lesson pagination" className="mt-14 grid grid-cols-2 gap-4 max-sm:grid-cols-1">
              {/* The first lesson has nothing before it, so its next tile
                  keeps the right-hand cell on its own. */}
              {prev && (
                <Link
                  href={`/guides/${dept.slug}/${prev.moduleSlug}/${prev.slug}`}
                  className="card lift nudge flex min-w-0 flex-col gap-1.5"
                  rel="prev"
                >
                  <span className="label flex items-center gap-1.5">
                    <ArrowBack className="size-[15px]" />
                    Previous lesson
                  </span>
                  <span className="font-display text-[18px] font-medium leading-snug tracking-[-0.01em]">
                    {undash(prev.title)}
                  </span>
                </Link>
              )}

              <Link
                href={next ? `/guides/${dept.slug}/${next.moduleSlug}/${next.slug}` : `/guides/${dept.slug}`}
                className="card lift nudge col-start-2 flex min-w-0 flex-col gap-1.5 text-right max-sm:col-start-1 max-sm:text-left"
                {...(next ? { rel: "next" } : {})}
              >
                <span className="label flex items-center justify-end gap-1.5 max-sm:justify-start">
                  {next ? "Next lesson" : "Back to the department"}
                  <Arrow className="size-[15px]" />
                </span>
                <span className="font-display text-[18px] font-medium leading-snug tracking-[-0.01em]">
                  {next ? undash(next.title) : undash(dept.name)}
                </span>
              </Link>
            </nav>

            {/* ---- the whole department, folded away ----
                Closed by default: a reader mid-lesson didn't ask for a
                394-line index. Open, it is the contents: modules, their
                lessons, the one you are on marked by weight, its fill and
                aria-current, never colour alone. It opens instantly. */}
            <details className="group card card--flush mt-12">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-[var(--card-pad)] py-3 font-medium [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 sm:truncate">
                  All {flat.length} lessons in {undash(dept.name)}
                </span>
                <Caret className="transition-[rotate] duration-[260ms] ease-spring group-open:rotate-180" />
              </summary>

              <div className="border-t border-line px-[var(--card-pad)] pb-[var(--card-pad)] pt-2 sm:columns-2 sm:gap-x-10">
                {dept.modules.map((m) => (
                  <div key={m.id} className="mt-5 break-inside-avoid">
                    <p className="label border-b border-line pb-2">{undash(m.title)}</p>
                    <ul className="m-0 mt-1 list-none p-0">
                      {m.lessons.map((l) => {
                        const active = l.id === les.id;
                        return (
                          <li key={l.id}>
                            <Link
                              href={`/guides/${dept.slug}/${m.slug}/${l.slug}`}
                              aria-current={active ? "page" : undefined}
                              className={
                                active
                                  ? "-mx-2 flex min-h-11 items-center gap-3 rounded-s bg-sunk px-2 py-1.5 text-[15px] font-medium leading-snug"
                                  : "-mx-2 flex min-h-11 items-center gap-3 rounded-s px-2 py-1.5 text-[15px] leading-snug text-muted transition-colors duration-[var(--m-out)] hover:bg-sunk hover:text-ink"
                              }
                            >
                              <LessonStatusDot lessonId={l.id} />
                              <span className="min-w-0 flex-1">{undash(l.title)}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </details>
          </article>

          {/* ---- the module rail ----
              Beside the article at 1024+, sticky; after it below that. */}
          <aside
            aria-label={`Lessons in ${mod.title}`}
            className="col-span-12 row-start-2 mt-14 max-w-[680px] border-t border-line pt-8 lg:sticky lg:top-[calc(var(--nav)+24px)] lg:col-span-3 lg:col-start-1 lg:row-start-1 lg:-ml-2.5 lg:mt-0 lg:max-h-[calc(100svh-var(--nav)-48px)] lg:max-w-none lg:overflow-y-auto lg:overflow-x-hidden lg:border-t-0 lg:pl-2.5 lg:pt-1.5"
          >
            <ReadingRailIsland
              deptName={undash(dept.name)}
              deptSlug={dept.slug}
              moduleTitle={undash(mod.title)}
              moduleHref={moduleHref}
              moduleLessons={railLessons}
              currentId={les.id}
              lessonIds={flatIds}
              lessonPath={lessonPath}
              toc={
                // 1024 to 1279: the contents live in the rail, straight under
                // the module's lessons, above the progress readouts.
                <div className="mt-8 hidden border-t border-line pt-6 lg:block xl:hidden">
                  <OnThisPage headings={headings} extras={tocExtras} labelId="toc-rail-h" />
                </div>
              }
            />
          </aside>

          {/* ---- on this page (1280+) ---- */}
          <div className="col-span-2 col-start-11 row-start-1 hidden pt-1.5 xl:sticky xl:top-[calc(var(--nav)+24px)] xl:block xl:max-h-[calc(100svh-var(--nav)-48px)] xl:overflow-y-auto xl:overflow-x-hidden">
            <OnThisPage headings={headings} extras={tocExtras} labelId="toc-h" />
          </div>
        </div>
      </div>
    </MyProgressProvider>
  );
}
