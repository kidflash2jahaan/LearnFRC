import Link from "next/link";
import type { ClassListing } from "@/lib/classes/types";
import { HomeClassCard } from "@/components/classes/home-section";
import { EmptyState } from "@/components/ui/empty-state";

/**
 * Live classes on the dashboard. A signed-in reader who opens "/" lands on
 * /dashboard, so the homepage's classes section has to show up here too, in
 * a smaller form: the next three classes (the same cached listing as the
 * homepage, homeClasses in src/lib/classes/static-pages.ts, and the same
 * tiles), a link to /classes and, for a teacher, their teaching page.
 *
 * The page renders this only when homeClasses() returns a list, which it does
 * only while classes are visible. A Server Component, like the homepage's.
 *
 * Spaced like the dashboard's other sections (a top margin, no padding of
 * its own), so no extra band opens up under it.
 */
export function DashboardClasses({ classes, teaches }: { classes: ClassListing[]; teaches: boolean }) {
  return (
    <section aria-labelledby="dash-classes" className="mt-[clamp(64px,8vw,112px)]">
      <div className="wrap">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <h2 id="dash-classes" className="h2 min-w-0">
            Free live classes, taught by FRC students
          </h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/classes" className="btn btn--line btn--sm">
              See all classes
            </Link>
            {teaches ? (
              <Link href="/classes/teaching" className="btn btn--ghost btn--sm">
                Your teaching page
              </Link>
            ) : null}
          </div>
        </div>

        {classes.length === 0 ? (
          <EmptyState title="No classes are scheduled right now">
            New ones show up here.
          </EmptyState>
        ) : (
          <ul className="grid list-none grid-cols-1 gap-6 p-0 md:grid-cols-3 max-sm:gap-3">
            {classes.map((c, i) => (
              <HomeClassCard key={c.id} c={c} i={i} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
