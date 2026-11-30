import type { Metadata } from "next";
import Link from "next/link";
import { PATHS } from "@/lib/paths-data";
import { JsonLd } from "@/components/json-ld";
import { DEPT_CATALOG } from "@/lib/dept-catalog";
import { EnterTitle } from "@/components/motion/primitives";
import { ViewerSwapLink } from "@/components/viewer-links";
import { signedInHref } from "@/lib/signed-in-routes";
import { Arrow } from "@/components/ui/icons";
import { Still } from "@/components/ui/still";
import { PhotoBand } from "@/components/ui/photo-band";
import { PathCard } from "./_route-preview";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

export const metadata: Metadata = {
  // The root template appends " · LearnFRC"; this is already a full-length
  // title tag, so emit it as-is.
  title: { absolute: "FRC Learning Paths: Guided Tracks by Goal" },
  description:
    "Free, guided FRC learning paths: new-member onboarding, robot programming, build & design, the FIRST Impact Award, and competition day. No login needed.",
  alternates: { canonical: "/paths" },
  openGraph: {
    title: "FRC Learning Paths: Guided Tracks by Goal",
    description:
      "Free, guided FRC learning paths: onboarding, robot programming, build & design, the Impact Award, and competition day.",
    url: "/paths",
    type: "website",
  },
};

/** Department names by slug, from the static catalog (no fetch), so a step
    can say where it goes in words instead of printing its slug. */
const DEPT_NAME = new Map(DEPT_CATALOG.map((d) => [d.slug, d.name]));

/**
 * /paths: the five guided paths, side by side.
 *
 * A person arrives here knowing roughly what job they want on the team and
 * not knowing which of eleven departments to open first. So the page answers
 * that and nothing else: a short hero with the wide field beside it, then
 * every path as a card with all of its steps showing on a lane, so the choice
 * is made by reading the steps rather than clicking through five pages. The
 * sixth cell is the way out for someone none of them fits. The close is the
 * one dark band, for the person setting this up for a whole team.
 *
 * Server Component. Every path is static data; nothing here is per-user
 * except the team button's label, which swaps once the navbar knows.
 */
export default function PathsPage() {
  const totalStops = PATHS.reduce((sum, p) => sum + p.steps.length, 0);
  const first = PATHS[0];

  return (
    <>
      {/* The hub lists the individual path Courses; each detail page carries
          the full Course markup for itself. */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "FRC learning paths",
          description:
            "Guided, multi-department routes through the LearnFRC curriculum.",
          url: `${SITE}/paths`,
          numberOfItems: PATHS.length,
          itemListElement: PATHS.map((p, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: p.title,
            url: `${SITE}/paths/${p.slug}`,
          })),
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
          ],
        }}
      />

      {/* ===================== HERO ===================== */}
      <section className="enter wrap page lg:flex lg:min-h-[calc(100svh-var(--nav))] lg:flex-col lg:justify-center" aria-labelledby="paths-h">
        <div className="g12 items-center gap-y-10">
          <div className="col-span-12 lg:col-span-6">
            <EnterTitle id="paths-h" className="h1">
              Pick a path for the job you want on the team
            </EnterTitle>
            <p className="lead mt-6" data-enter-item="1">
              {PATHS.length} paths, {totalStops} steps in all. Each step is a
              whole department, in the order that makes the next one easier.
              Nothing is locked, and none of it needs an account.
            </p>
            <div className="mt-9 flex flex-wrap gap-3" data-enter-item="2">
              {first && (
                <Link href={`/paths/${first.slug}`} className="btn btn--go">
                  {first.slug === "new-member-onboarding"
                    ? "Start the beginner path"
                    : "Start the first path"}
                  <Arrow />
                </Link>
              )}
              <Link href="/guides" className="btn btn--line">
                Browse all departments
              </Link>
            </div>
          </div>

          {/* 4:3 rather than square: the wide field needs its width, or the
              robot ends up pinned to the frame's edge. Cover overflows the
              frame by a third, so sizes asks for that much more. */}
          <div className="col-span-12 max-lg:max-w-[520px] lg:col-span-5 lg:col-start-8" data-enter-media data-enter-photo>
            <Still
              name="fieldWide"
              ratio="4 / 3"
              focus="4% 80%"
              preload
              sizes="(min-width: 1024px) 48vw, (min-width: 640px) 700px, 120vw"
            />
          </div>
        </div>
      </section>

      {/* ===================== THE PATHS =====================
          Five cards and an ink sixth, so the grid fills 3x2 and 2x3 without a
          hole. The ink tile is for the reader none of the five fits. */}
      <section className="wrap pb-[var(--padb)]" aria-labelledby="all-paths">
        <div className="sechead">
          <h2 id="all-paths" className="h2">
            All {PATHS.length} paths, with every step showing
          </h2>
          <p className="lead">
            Pick by the steps, not the title. You can leave a path at any step
            and stay in that department for the rest of the season.
          </p>
        </div>

        <ul className="grid gap-6 max-sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
          {PATHS.map((p) => (
            <li key={p.slug} className="flex">
              <PathCard
                slug={p.slug}
                title={p.title}
                stops={p.steps.map((s) => ({
                  deptSlug: s.deptSlug,
                  label: s.label,
                  deptName: DEPT_NAME.get(s.deptSlug) ?? s.label,
                }))}
                outcomeCount={p.outcomes.length}
              />
            </li>
          ))}
          <li className="flex">
            <Link
              href="/guides"
              className="tile tile--ink w-full min-h-[240px] p-[var(--card-pad)]"
            >
              <span className="num num--xl">{DEPT_CATALOG.length}</span>
              <Arrow className="absolute right-6 top-7" />
              <span className="mt-auto pt-10 text-[17px] font-medium">
                None of these fit? Open a department.
              </span>
              <span className="small mt-1.5">
                All {DEPT_CATALOG.length} stand on their own, with their modules
                already in the order a rookie should read them.
              </span>
            </Link>
          </li>
        </ul>
      </section>

      {/* ===================== FOR A WHOLE TEAM =====================
          The one dark band, last before the footer, so they join. */}
      <PhotoBand name="robotOnField" labelledBy="teams-h" flushFoot>
        <h2 id="teams-h" className="h2">
          Hand a path to your whole team
        </h2>
        <p className="lead mt-5">
          Everyone who signs up with the same FRC team number is grouped
          together, so you can give new members a path and then see who
          actually finished it.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          {/* Signed in, /for-teams only redirects to your team, so the
              button goes there and says so, in the words of the pitch
              page's own buttons. */}
          <ViewerSwapLink
            link={{ label: "How teams use this", href: "/for-teams" }}
            signedInLink={{ label: "Go to your team", href: signedInHref("/for-teams") }}
            className="btn btn--go"
          />
        </div>
      </PhotoBand>
    </>
  );
}
