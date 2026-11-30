import Link from "next/link";
import { LocalTime } from "@/components/classes/local-time";
import { Badge } from "@/components/ui/badge";
import { Led } from "@/components/ui/led";
import { Arrow } from "@/components/ui/icons";
import { TEACHER_LABEL } from "@/lib/classes/constants";
import type { ClassListing } from "@/lib/classes/types";

/**
 * One class in a listing (classes-design.md section 11): /classes and its
 * "Live now" band.
 *
 * Two shapes from one set of facts:
 *   - ClassCard, a whole-card `.tile` link for a grid (the live band);
 *   - ClassRow, a full-width row for the day-by-day list on /classes, where
 *     the day is already in the label above it.
 *
 * WHO TAUGHT IT. The teacher's @handle shows only when the page passes
 * `showTeacher` AND the listing carries one, and listUpcomingClasses only
 * fills it in for a signed-in viewer. Signed out, every card says "Taught by
 * an FRC student". Never a team number.
 *
 * No hooks, so a Server Component can render it; the time inside is the
 * client LocalTime.
 */

export type ClassCardProps = {
  c: ClassListing;
  /** Show the teacher's @handle when the listing has one (signed-in pages only). */
  showTeacher?: boolean;
  className?: string;
};

/** "60 min", "1 hr 30 min". */
export function lengthLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

/** "9 of 15 seats left", or "Full". */
export function seatsLabel(seats: ClassListing["seats"]): string {
  if (seats.left <= 0) return "Full";
  return `${seats.left} of ${seats.capacity} seat${seats.capacity === 1 ? "" : "s"} left`;
}

function teacherLine(c: ClassListing, showTeacher: boolean): string {
  return showTeacher && c.teacher ? `Taught by @${c.teacher.username}` : TEACHER_LABEL;
}

/** The site-relative link (listing urls are absolute, for the app). */
const hrefFor = (c: ClassListing) => `/classes/${c.id}`;

/** The drawn underline on a row's title, triggered by the whole row's hover. */
const DRAW =
  "bg-[linear-gradient(currentColor,currentColor)] bg-no-repeat bg-size-[0%_1.5px] bg-position-[right_100%] pb-0.5 transition-[background-size] duration-[var(--m-out)] ease-pit group-hover:bg-size-[100%_1.5px] group-hover:bg-position-[left_100%] group-focus-visible:bg-size-[100%_1.5px] group-focus-visible:bg-position-[left_100%]";

/** "Live now" (its light pulses: a live state) and "You're in". */
function Tags({ c }: { c: ClassListing }) {
  if (c.status !== "live" && !c.enrolled) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {c.status === "live" && (
        <Badge variant="go">
          <Led on pulse size="sm" />
          Live now
        </Badge>
      )}
      {c.enrolled && (
        <Badge>
          <Led on size="sm" />
          You&rsquo;re in
        </Badge>
      )}
    </span>
  );
}

export function ClassCard({ c, showTeacher = false, className }: ClassCardProps) {
  return (
    <Link href={hrefFor(c)} className={`tile h-full min-h-[220px] gap-2 ${className ?? ""}`}>
      <Arrow className="absolute right-5 top-[22px]" />
      <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1 pr-8">
        <LocalTime iso={c.startsAt} className="text-[14px] font-medium" />
        <span className="label">{lengthLabel(c.durationMinutes)}</span>
      </span>
      <h3 className="h3 mt-1 break-words">{c.title}</h3>
      {c.topic && <span className="small">On {c.topic.title}</span>}
      <span className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-4">
        <span className="text-[14px]">{teacherLine(c, showTeacher)}</span>
        <span className="label">{seatsLabel(c.seats)}</span>
      </span>
      <Tags c={c} />
    </Link>
  );
}

export function ClassRow({ c, showTeacher = false }: ClassCardProps) {
  return (
    <Link
      href={hrefFor(c)}
      className="nudge group grid min-h-[88px] grid-cols-[minmax(0,1fr)_18px] items-center gap-x-6 gap-y-2 border-b border-line py-5 text-[var(--text)] no-underline transition-colors duration-[var(--m-out)] hover:bg-sunk/40 md:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto_18px]"
    >
      <span className="flex flex-col gap-1">
        <LocalTime iso={c.startsAt} end={c.endsAt} style="range" className="font-medium" />
        <span className="label">{lengthLabel(c.durationMinutes)}</span>
      </span>
      <span className="col-start-1 flex min-w-0 flex-col gap-1 md:col-start-auto">
        <h3 className="h4 break-words">
          <span className={DRAW}>{c.title}</span>
        </h3>
        {c.topic && <span className="small">On {c.topic.title}</span>}
        <span className="text-[14px]">{teacherLine(c, showTeacher)}</span>
        <Tags c={c} />
      </span>
      <span className="label col-start-1 whitespace-nowrap md:col-start-auto">{seatsLabel(c.seats)}</span>
      <Arrow className="col-start-2 row-start-1 text-muted md:col-start-auto md:row-start-auto" />
    </Link>
  );
}
