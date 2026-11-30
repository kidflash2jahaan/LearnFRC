import type { Metadata } from "next";
import Link from "next/link";
import { getDepartments, getCompletedLessonIds } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CatalogueWall } from "./_pit-row";
import { EnterTitle } from "@/components/motion/primitives";
import { JsonLd } from "@/components/json-ld";
import { Arrow } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { Still } from "@/components/ui/still";
import { PhotoBand } from "@/components/ui/photo-band";
import { EmptyState } from "@/components/ui/empty-state";

const SITE =
  process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

export const metadata: Metadata = {
  title: "FRC Guides: Learn Every Department, Free",
  description:
    "Explore every FRC department: mechanical, CAD, programming, electrical, business, outreach, scouting, drive team and more. Structured guides from fundamentals to advanced.",
  alternates: { canonical: `${SITE}/guides` },
  openGraph: {
    title: "FRC Guides: Learn Every Department, Free · LearnFRC",
    description:
      "Explore every FRC department: mechanical, CAD, programming, electrical, business, outreach, scouting, drive team and more. Structured guides from fundamentals to advanced.",
    url: `${SITE}/guides`,
    type: "website",
  },
};

/**
 * /guides: the contents page.
 *
 * A person arrives here to do one thing: pick which department to read. So
 * the page is three blocks: a hero that says what is here with the real
 * counts, the departments as tiles, and one dark photo band saying it is all
 * free. The counts are printed in the hero and once in the band, nowhere else.
 */
export default async function GuidesPage() {
  const [departments, { user }] = await Promise.all([
    getDepartments(),
    getSession(),
  ]);

  const progress: Record<string, number> = {};
  // Hoisted out of the block below so the first-run entry point can read it.
  // Only ever compared against zero: PostgREST truncates a large select at 1000
  // rows, but truncation can never turn a non-empty history into an empty one,
  // so `=== 0` is safe on this unpaged read in a way that a count would not be.
  let completedCount = 0;
  if (user) {
    const supabase = await createClient();
    const [{ data: lessons }, completed] = await Promise.all([
      supabase.from("lessons").select("id, modules(department_id)"),
      getCompletedLessonIds(user.id),
    ]);
    completedCount = completed.size;
    const totals: Record<string, number> = {};
    const done: Record<string, number> = {};
    for (const l of lessons ?? []) {
      const dep = (l.modules as { department_id?: string } | null)?.department_id;
      if (!dep) continue;
      totals[dep] = (totals[dep] ?? 0) + 1;
      if (completed.has(l.id as string)) done[dep] = (done[dep] ?? 0) + 1;
    }
    for (const d of departments)
      progress[d.id] = totals[d.id]
        ? Math.round(((done[d.id] ?? 0) / totals[d.id]) * 100)
        : 0;
  }

  const totalModules = departments.reduce((s, d) => s + d.moduleCount, 0);
  const totalLessons = departments.reduce((s, d) => s + d.lessonCount, 0);

  /**
   * THE ENTRY POINT FOR ACCOUNTS THAT NEVER STARTED.
   *
   * 156 of 347 accounts (45%) have never completed a lesson, and every one of
   * them predates /start, and the post-signup redirect only catches people who
   * sign up from now on. This is how the existing 156 find it.
   *
   * WHY HERE. This page is the choosing surface, and the choosing is exactly
   * where those accounts are lost: 11 departments and 394 lessons is the
   * problem /start exists to collapse, so the alternative belongs beside it.
   * It is also already a per-user render (it reads the session for the
   * per-department progress), so showing it costs no extra dynamism.
   *
   * WHY IT IS NOT A NAG. Signed-out visitors never see it (they get the normal
   * public masthead), it disappears permanently the moment one lesson is done,
   * it is one note inside the page's own content, not a banner, modal, toast or
   * interstitial, and it is dismissible by simply doing nothing.
   */
  const showFirstRunEntry = !!user && completedCount === 0;

  // Catalog structured data: tells search engines this is a browsable set of
  // FRC department guides, each linking to its own curriculum.
  const catalogLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "FRC guides by department",
    itemListElement: departments.map((d, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: d.name,
      url: `${SITE}/guides/${d.slug}`,
    })),
  };

  return (
    <>
      <JsonLd data={catalogLd} />

      {/* ===================== HERO =====================
          What this page is for, one hard fact, two ways in, and the
          mechanism close-up beside it. Enters once on load. */}
      <section className="enter wrap page pb-[clamp(48px,6vw,80px)] lg:flex lg:min-h-[min(calc(100svh-var(--nav)),880px)] lg:items-center">
        <div className="g12 w-full items-center gap-y-10">
          <div className="col-span-7 max-lg:col-span-12">
            <EnterTitle className="h1 max-w-[14ch]">
              Pick the department you work on
            </EnterTitle>

            <p className="lead mt-6" data-enter-item="1">
              {totalLessons.toLocaleString()} lessons in {departments.length} departments,
              one for every job on an FRC team. Every lesson ends in a short quiz.
            </p>

            <div className="mt-10 flex flex-wrap gap-3" data-enter-item="2">
              <Link href="/guides/getting-started" className="btn btn--go max-sm:w-full">
                Start with the basics
                <Arrow />
              </Link>
              <Link href="/glossary" className="btn btn--line max-sm:w-full">
                Decode the acronyms
              </Link>
            </div>

            {showFirstRunEntry && (
              <div
                className="well mt-8 flex max-w-[34rem] items-start gap-3.5"
                data-enter-item="3"
              >
                <Led className="mt-1.5" />
                <p>
                  You&rsquo;re signed in, but nothing is done yet. Answer one
                  question and these {totalLessons} lessons narrow down to the five
                  worth doing first.{" "}
                  <Link href="/start" className="link">
                    Build my plan
                  </Link>
                  .
                </p>
              </div>
            )}
          </div>

          <div
            className="col-start-8 col-span-5 max-lg:col-span-12 max-lg:col-start-1"
            data-enter-media
          >
            <div data-enter-photo>
              {/* a 16:9 still cropped to 4:3 is drawn 4/3 wider than its frame */}
              <Still
                name="robotMechanism"
                ratio="4 / 3"
                preload
                sizes="(min-width: 1280px) 694px, (min-width: 1024px) 54vw, 134vw"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ===================== THE DEPARTMENTS =====================
          One idea: choose. Eleven tiles and the one ink tile for anyone who
          doesn't know their job yet. */}
      <section className="pb-[var(--padb)]" aria-labelledby="wall-h">
        <div className="wrap">
          <div className="sechead">
            <h2 className="h2" id="wall-h">
              All {departments.length} departments
            </h2>
            <p className="lead">
              Each one is split into modules of short lessons. Start with any of
              them: nothing is locked.
            </p>
          </div>

          {departments.length > 0 ? (
            <CatalogueWall
              departments={departments}
              progress={user ? progress : undefined}
            />
          ) : (
            <EmptyState
              title="The departments didn't load"
              action={
                <Link href="/guides" className="btn btn--line btn--sm">
                  Try again
                </Link>
              }
            >
              Nothing came back from the catalogue just now. Reload the page in a
              moment.
            </EmptyState>
          )}
        </div>
      </section>

      {/* ===================== FREE, ALL OF IT =====================
          The lit 5835 robot as the page's one dark band, flush with the
          footer. It says the one thing left worth saying once the reader has
          seen every department: none of this costs anything. */}
      {/* tint 0.4: the words and figures sit over the lit floor, and the
          default 0.2 leaves the small labels under 3:1 there. */}
      <PhotoBand name="robotOnField" labelledBy="free-h" flushFoot tint={0.4}>
        <h2 className="h2" id="free-h">
          Free to read, all of it
        </h2>
        <p className="lead mt-5">
          No account needed to read a lesson or pass its quiz, and this browser
          keeps your progress. A free account carries it to every device and adds
          XP, a leaderboard rank and the department certificate.
        </p>
        {/* A figure over its label, the site's stat. */}
        <dl className="mt-10 grid max-w-[28rem] grid-cols-3 gap-6">
          <div className="flex flex-col-reverse gap-1.5">
            <dt className="label text-[#DCE4DF]">Departments</dt>
            <dd className="num num--l">{departments.length}</dd>
          </div>
          <div className="flex flex-col-reverse gap-1.5">
            <dt className="label text-[#DCE4DF]">Modules</dt>
            <dd className="num num--l">{totalModules.toLocaleString()}</dd>
          </div>
          <div className="flex flex-col-reverse gap-1.5">
            <dt className="label text-[#DCE4DF]">Lessons</dt>
            <dd className="num num--l">{totalLessons.toLocaleString()}</dd>
          </div>
        </dl>
      </PhotoBand>
    </>
  );
}
