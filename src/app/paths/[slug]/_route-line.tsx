import Link from "next/link";
import { Arrow } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";

/**
 * One step on a path, on the lane: an LED in the left gutter (lit on step
 * one, because that is where you start), a line down to the next step, and
 * the step itself as one linked card. The step's name and department sit on
 * the left of the card, the note that says why it comes here on the right.
 *
 * The file keeps its name because other code may still point at it.
 *
 * Server Component. The hover is the .tile's own CSS.
 */
export function RouteStopRow({
  index,
  last,
  deptSlug,
  deptName,
  label,
  note,
  href,
}: {
  /** Zero-based position on the path. Printed one-based. */
  index: number;
  /** The last step draws no line down to a next one. */
  last: boolean;
  deptSlug: string;
  /** Real department name where the catalogue could be read, else the step
      label, so the row never prints an empty line. */
  deptName: string;
  label: string;
  note: string;
  /** Where the card goes. Defaults to the department; a lesson-level step
      passes its lesson. */
  href?: string;
}) {
  return (
    <li className="relative grid grid-cols-[12px_minmax(0,1fr)] gap-x-4 sm:gap-x-6">
      {/* the lane: this step's LED and the line down to the next one */}
      <span aria-hidden="true" className="relative">
        <Led on={index === 0} className="mt-[30px]" />
        {!last && (
          <span className="absolute bottom-[-36px] left-[5px] top-[50px] w-0.5 rounded-full bg-line" />
        )}
      </span>

      <Link
        href={href ?? `/guides/${deptSlug}`}
        aria-label={`Step ${index + 1}, ${label}, in ${deptName}`}
        className="tile grid gap-x-8 gap-y-2 p-[var(--card-pad)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)_18px] lg:items-start"
      >
        <span className="min-w-0">
          <span className="label block">
            Step {index + 1}, {deptName}
          </span>
          <h3 className="h3 mt-1.5">{label}</h3>
        </span>
        <span className="block max-w-[62ch] text-[15px] leading-[1.55] text-muted lg:pt-6">
          {note}
        </span>
        <Arrow className="hidden lg:mt-7 lg:block" />
      </Link>
    </li>
  );
}
