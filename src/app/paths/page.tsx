import type { Metadata } from "next";
import Link from "next/link";
import { PATHS } from "@/lib/paths-data";
import { JsonLd } from "@/components/json-ld";
import { DEPT_CATALOG } from "@/lib/dept-catalog";
import { EnterTitle } from "@/components/motion/primitives";
import { ViewerSwapLink } from "@/components/viewer-links";
import { signedInHref } from "@/lib/signed-in-routes";
import { Arrow } from "@/components/ui/icons";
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

/** The ink tile's span: the rest of its row at 2 and 3 columns. Written out
    in full so Tailwind sees every class. */
const INK_SPAN = [
  PATHS.length % 2 === 0 ? "md:col-span-2" : "md:col-span-1",
  ["lg:col-span-3", "lg:col-span-2", "lg:col-span-1"][PATHS.length % 3],
].join(" ");

/** Department names by slug, from the static catalog (no fetch), so a step
    can say where it goes in words instead of printing its slug. */
const DEPT_NAME = new Map(DEPT_CATALOG.map((d) => [d.slug, d.name]));

/**
 * /paths: every guided path, side by side.
 *
 * A person arrives here knowing roughly what job they want on the team and
 * not knowing which of eleven departments to open first. So the page answers
 * that and nothing else: a short hero with the wide field beside it, then
 * every path as a card with all of its steps showing on a lane, so the choice
 * is made by reading the steps rather than clicking through each page. The
 * last cell is the way out for someone none of them fits. The close is the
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
      <section className="enter wrap page pb-[clamp(48px,6vw,80px)]" aria-labelledby="paths-h">
        <div className="herohead">
          <div className="herohead__title">
            <EnterTitle id="paths-h" className="h1">
              Pick a path for the job you want on the team
            </EnterTitle>
          </div>
          <div className="herohead__body">
            <p className="lead mt-6" data-enter-item="1">
              {PATHS.length} paths, {totalStops} steps in all. Each step is a
              whole department or a single lesson, in the order that makes the
              next one easier. Nothing is locked, and none of it needs an
              account.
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
        </div>
      </section>

      {/* ===================== THE PATHS =====================
          The path cards and an ink tile last. The ink tile spans whatever is
          left of its row (INK_SPAN), so the grid never ends on a hole. It's
          for the reader none of the paths fits. */}
      <section className="wrap pb-[var(--padb)]" aria-labelledby="all-paths">
        <div className="sechead">
          <h2 id="all-paths" className="h2">
            All {PATHS.length} paths, with every step showing
          </h2>
          <p className="lead">
            Pick by the steps, not the title. You can leave a path at any step
            and keep going in that step&rsquo;s department.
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
          <li className={`flex ${INK_SPAN}`}>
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
          The one dark band, plain ink, last before the footer, so they
          join. */}
      <PhotoBand
        name={null}
        labelledBy="teams-h"
        flushFoot
        aside={
          <>
            <p className="lead">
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
          </>
        }
      >
        <h2 id="teams-h" className="h2">
          Hand a path to your whole team
        </h2>
      </PhotoBand>
    </>
  );
}
