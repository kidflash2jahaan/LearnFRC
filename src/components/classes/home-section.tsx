import Link from "next/link";
import type { ClassListing } from "@/lib/classes/types";
import { HomeClassTime } from "@/components/classes/home-class-time";
import { lengthLabel, seatsLabel } from "@/components/classes/home-format";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Led } from "@/components/ui/led";
import { Arrow } from "@/components/ui/icons";

/**
 * Live classes on the homepage (classes-design.md section 11): one line in
 * the hero and a section of its own.
 *
 * The page renders these only when homeClasses() (src/lib/classes/
 * static-pages.ts) returns a list, which it does only while classes are
 * visible. The homepage is cached and the same for everyone, so nothing here
 * carries a handle, an avatar or a team number, signed in or not: a class is
 * "Taught by an FRC student" and its time is UTC until the browser swaps in
 * the reader's own.
 *
 * Server Components. The only client leaf is the time.
 */

/** The hero's one line about classes, under its buttons. */
export function HomeClassesHeroLine() {
  return (
    <p className="mt-4">
      <Link href="/classes" className="tlink">
        <span>New: free live classes, taught by FRC students</span>
        <Arrow />
      </Link>
    </p>
  );
}

/**
 * One class as a whole-card tile. The dashboard's live classes section uses
 * it too (dashboard-classes.tsx), from the same cached, handle-free listing.
 * `i` is accepted for callers that pass it and has no visual effect.
 */
export function HomeClassCard({ c }: { c: ClassListing; i?: number }) {
  const live = c.status === "live";
  const seats = seatsLabel(c.seats);
  const topic = c.topic?.title.trim() || null;
  return (
    <li className="flex">
      <Link href={`/classes/${c.id}`} className="tile w-full min-h-[220px] gap-2">
        <Arrow className="absolute right-5 top-[22px]" />
        <span className="flex flex-wrap items-center gap-x-3 gap-y-2 pr-8 text-[14px] font-medium">
          {live ? (
            <Badge variant="go">
              <Led on pulse size="sm" />
              Live now
            </Badge>
          ) : null}
          <HomeClassTime iso={c.startsAt} />
        </span>
        <h3 className="h3 mt-1 break-words">{c.title}</h3>
        {topic ? <span className="small break-words">On {topic}</span> : null}
        {/* Never a handle here, even if a listing carried one: this page is
            cached and shared by everyone. */}
        <span className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-line pt-4">
          <span className="text-[14px]">{c.teacherLabel}</span>
          <span className="label">
            {lengthLabel(c.durationMinutes)}, {seats === "full" ? "Full" : seats}
          </span>
        </span>
      </Link>
    </li>
  );
}

/**
 * The homepage section. Up to three classes as tiles, soonest first, or the
 * empty state when none is scheduled yet. Either way it ends with the two
 * ways in: the full list and teaching one.
 */
export function HomeClassesSection({ classes }: { classes: ClassListing[] }) {
  const empty = classes.length === 0;
  return (
    <section id="classes" aria-labelledby="classes-heading" className="section">
      <div className="wrap">
        <div className="sechead">
          <h2 id="classes-heading" className="h2">
            Free live classes, taught by FRC students
          </h2>
          <p className="lead">
            Online classes on LearnFRC lessons, 15 to 90 minutes long, for
            students 13 to 17. Every class is recorded and reviewed, student
            cameras stay off, and the class chat is filtered.
          </p>
        </div>

        {empty ? (
          <EmptyState title="The first classes are being scheduled" className="max-w-[40rem]">
            Want to teach one? Teachers are FRC students who&rsquo;ve finished a
            full season.
          </EmptyState>
        ) : (
          <ul className="grid list-none grid-cols-1 gap-6 p-0 md:grid-cols-3 max-sm:gap-3">
            {classes.map((c, i) => (
              <HomeClassCard key={c.id} c={c} i={i} />
            ))}
          </ul>
        )}

        <div className="mt-10 flex flex-wrap gap-3">
          {empty ? (
            <>
              <Link href="/apply/teach" className="btn btn--go">
                Teach a class
                <Arrow />
              </Link>
              <Link href="/classes" className="btn btn--line">
                How classes work
              </Link>
            </>
          ) : (
            <>
              <Link href="/classes" className="btn btn--go">
                See all classes
                <Arrow />
              </Link>
              <Link href="/apply/teach" className="btn btn--line">
                Teach a class
              </Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
