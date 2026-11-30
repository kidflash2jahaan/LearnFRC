import type { Metadata } from "next";
import { loadResources, SOURCES_PER_DEPT } from "@/lib/app/resources";
import { FeedbackForm } from "@/components/feedback-form";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow } from "@/components/ui/icons";
import { Still } from "@/components/ui/still";
import { EmptyState } from "@/components/ui/empty-state";
import { undash } from "@/components/guides/undash";
import { ShelfBin } from "./_toolbox-panel";
import { ShelfRail, type RailItem } from "./_shelf-rail";

export const metadata: Metadata = {
  title: "FRC Resources: Tools, Docs & Links",
  description:
    "The essential FRC links: official docs, software, vendors, community, and learning resources, plus the sources behind every LearnFRC guide.",
  alternates: { canonical: "/resources" },
};

/** Anchor id, so the rail and the bins agree on the jump target. */
function shelfId(slug: string): string {
  return `shelf-${slug}`;
}

/**
 * /resources: other people's manuals.
 *
 * Nobody reads this page. They arrive with a name they half-remember, find it,
 * and leave, so every decision here serves scan-and-go: a short hero, then the
 * shelves as rows with an index beside them that follows you down, and every
 * link printing the host it goes to, because the domain is how you recognise a
 * doc you already trust.
 *
 * The second half is the works-cited table, because what it answers is a
 * lookup ("what are the electrical lessons built on") rather than a read.
 *
 * Server Component. Same single cached catalogue fetch as before. The shelves,
 * the citations and every count come from loadResources
 * (src/lib/app/resources.ts), which GET /api/app/resources also serves, so the
 * app's Resources screen lists exactly what this page lists.
 */
export default async function ResourcesPage() {
  const {
    shelves,
    departments: withSources,
    totals: { links: totalLinks, sources: totalSources },
  } = await loadResources();

  const railItems: RailItem[] = shelves.map((shelf) => ({
    id: shelfId(shelf.slug),
    label: shelf.name,
    count: shelf.links.length,
  }));

  return (
    <>
      {/* ===================== HERO ===================== */}
      <section className="enter wrap page lg:flex lg:min-h-[calc(100svh-var(--nav))] lg:flex-col lg:justify-center" aria-labelledby="resources-h">
        <div className="g12 items-center gap-y-10">
          <div className="col-span-12 lg:col-span-6">
            <EnterTitle id="resources-h" className="h1">
              The FRC docs, software and vendors worth bookmarking
            </EnterTitle>
            <p className="lead mt-6" data-enter-item="1">
              {totalLinks} links on {shelves.length} shelves: the official docs,
              the software your code depends on, the vendors you order from, and
              the two forums where the answers actually are.
            </p>
            <div className="mt-9 flex flex-wrap gap-3" data-enter-item="2">
              <a href="#toolbox" className="btn btn--go">
                Go to the links
                <Arrow />
              </a>
              <a href="#sources" className="btn btn--line">
                What the lessons cite
              </a>
            </div>
          </div>

          {/* Cover overflows a square frame by 16/9, so sizes asks for that
              much more than the frame, or the close-up goes soft. */}
          <div className="col-span-12 max-lg:max-w-[520px] lg:col-span-5 lg:col-start-8" data-enter-media data-enter-photo>
            <Still
              name="robotMechanism"
              ratio="1 / 1"
              preload
              sizes="(min-width: 1024px) 64vw, (min-width: 640px) 925px, 160vw"
            />
          </div>
        </div>
      </section>

      {/* ===================== THE TOOLBOX =====================
          The index beside the shelves is the one client leaf: which shelf you
          are looking at is a fact about the scroll position. */}
      <section
        id="toolbox"
        className="wrap scroll-mt-[calc(var(--nav)+24px)] pb-[var(--padb)]"
        aria-labelledby="toolbox-heading"
      >
        <div className="sechead">
          <h2 id="toolbox-heading" className="h2">
            {shelves.length} shelves, filed the way a pit is
          </h2>
          <p className="lead">
            Each shelf holds the links for one job, so the one you want is where
            you would reach for it. Every link leaves this site and opens in a
            new tab.
          </p>
        </div>

        <div className="g12 gap-y-10">
          <div className="col-span-12 lg:col-span-3">
            <ShelfRail items={railItems} />
          </div>

          <div className="col-span-12 grid min-w-0 gap-16 lg:col-span-8 lg:col-start-5">
            {shelves.map((shelf) => (
              <ShelfBin
                key={shelf.slug}
                id={shelfId(shelf.slug)}
                category={shelf.name}
                blurb={shelf.blurb}
                links={shelf.links}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ===================== WHAT THE LESSONS CITE =====================
          A table, because a bibliography is one: these are references to
          check, not tools to open. */}
      <section
        id="sources"
        className="wrap scroll-mt-[calc(var(--nav)+24px)] pb-[var(--padb)]"
        aria-labelledby="sources-heading"
      >
        <div className="border-t border-line pt-[clamp(48px,6vw,80px)]">
          <div className="sechead">
            <h2 id="sources-heading" className="h2">
              What the lessons are built on
            </h2>
            <p className="lead">
              Every lesson is drafted from published references and checked by
              hand. These are them, department by department, so you can check
              the original. Long lists show the first {SOURCES_PER_DEPT}.
            </p>
          </div>

          {withSources.length === 0 ? (
            <EmptyState className="max-w-[560px]" title="No citations listed yet">
              The list fills in as each department&apos;s lessons are published.
              The shelves above are complete either way.
            </EmptyState>
          ) : (
            <>
              <p className="small mb-4">
                {totalSources} cited sources across {withSources.length}{" "}
                {withSources.length === 1 ? "department" : "departments"}.
              </p>
              <div className="card card--flush">
                <div className="scroll-x">
                  {/* Under 640 the table stacks into a plain list, each
                      host printed under its title, rather than a scroller
                      that hides the host column off to the right. */}
                  <table className="table table--boxed max-sm:block sm:min-w-[34rem]">
                    <caption className="sr-only">
                      Sources cited by the LearnFRC lessons, grouped by department
                    </caption>
                    <thead className="max-sm:hidden">
                      <tr>
                        <th scope="col">Source</th>
                        <th scope="col">Host</th>
                      </tr>
                    </thead>

                    {withSources.map((dept) => (
                      <tbody key={dept.slug} className="max-sm:block">
                        <tr className="max-sm:block">
                          {/* A grouping header row, so a screen reader
                              announces the department once for the block
                              instead of repeating it into every line. */}
                          <th
                            scope="colgroup"
                            colSpan={2}
                            className="whitespace-normal border-line pt-7 text-[16px] font-medium text-[var(--text)] max-sm:block"
                          >
                            {dept.name}
                            <span className="ml-3 inline-block whitespace-nowrap text-[14px] font-normal text-muted">
                              {dept.sources.length > SOURCES_PER_DEPT
                                ? `first ${SOURCES_PER_DEPT} of ${dept.sources.length}`
                                : `${dept.sources.length} cited`}
                            </span>
                          </th>
                        </tr>

                        {dept.sources.slice(0, SOURCES_PER_DEPT).map((source, i) => (
                          <tr key={`${dept.slug}-${i}`} className="max-sm:block">
                            {/* The cell padding is zeroed and the height
                                carried by the link, so the 44px target and the
                                table's own padding don't stack. */}
                            <td className="py-0 align-middle max-sm:block">
                              <a
                                href={source.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group flex min-h-11 items-center font-medium text-[var(--text)] no-underline max-sm:py-2.5"
                              >
                                <span>
                                  <span className="uline group-hover:[background-position:left_100%] group-hover:[background-size:100%_1.5px]">
                                    {undash(source.title)}
                                  </span>
                                  <span className="vh"> (opens in a new tab)</span>
                                  <span className="mt-0.5 block text-[13px] font-normal text-muted sm:hidden">
                                    {source.host}
                                  </span>
                                </span>
                              </a>
                            </td>
                            <td className="whitespace-nowrap py-0 align-middle text-[14px] text-muted max-sm:hidden">
                              {source.host}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    ))}
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* ===================== SUGGEST A LINK =====================
          The only thing on the page that asks the reader for something, so it
          is last and small. */}
      <section className="wrap pb-[var(--padb)]" aria-labelledby="suggest-h">
        <div className="split border-t border-line pt-[clamp(48px,6vw,80px)]">
          <div className="split__text lg:col-span-5">
            <h2 id="suggest-h" className="h2">
              Missing a link worth having?
            </h2>
            <p className="lead mt-5">
              If a doc, a tool or a forum thread belongs on one of these shelves,
              say so. Naming the shelf is what turns a suggestion into a to-do.
            </p>
          </div>
          <div id="suggest" className="split__ui card scroll-mt-[calc(var(--nav)+24px)] lg:col-span-6 lg:col-start-7">
            <FeedbackForm page="/resources" />
          </div>
        </div>
      </section>
    </>
  );
}
