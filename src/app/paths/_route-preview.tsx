import Link from "next/link";
import { Arrow } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";

export type RouteStop = { deptSlug: string; label: string; deptName: string };

/**
 * One path on the /paths index, drawn as the home page's path card: how many
 * steps, the name, then every step on a lane with its LED, the first one lit
 * because that is where you start.
 *
 * The whole card is one link, so the target is the size of the card and a
 * keyboard never walks past nested links inside it. The file keeps its old
 * name because other code may still point at it.
 *
 * Server Component. The hover (lift, underline, arrow) is the .tile's own CSS.
 */
export function PathCard({
  slug,
  title,
  stops,
  outcomeCount,
}: {
  slug: string;
  title: string;
  stops: RouteStop[];
  outcomeCount: number;
}) {
  return (
    <Link
      href={`/paths/${slug}`}
      aria-label={`Open the ${title} path`}
      className="tile group w-full p-[var(--card-pad)]"
    >
      <p className="label">
        {stops.length} steps, {outcomeCount} skills at the end
      </p>
      <h3 className="h3 mt-1.5">{title}</h3>

      <ol className="lane mt-6">
        {stops.map((stop, i) => (
          <li key={stop.deptSlug + i} className={i === 0 ? "is-on" : undefined}>
            <Led />
            <span>
              <b>{stop.label}</b>
              <small>{stop.deptName}</small>
            </span>
          </li>
        ))}
      </ol>

      <span className="mt-auto inline-flex items-center gap-2 pt-7 font-medium">
        <span className="uline group-hover:[background-position:left_100%] group-hover:[background-size:100%_1.5px]">
          Open the path
        </span>
        <Arrow />
      </span>
    </Link>
  );
}
