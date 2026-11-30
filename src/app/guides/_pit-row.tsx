import Link from "next/link";
import { DepartmentCard } from "@/components/department-card";
import { Arrow } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";

export type WallDept = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  moduleCount: number;
  lessonCount: number;
};

/** Kept for the loading skeleton and any caller that sized the old wall. */
export const WALL_CELLS = 12;

/**
 * Every department as a tile, in a 4 / 3 / 2 column grid. Eleven departments
 * leave one cell of a 4x3 grid, so the twelfth is the one ink tile: the note
 * for someone who doesn't know which job they have yet. It points at the
 * same place the old closing note did.
 *
 * An ordered list, because the order is real: it is the catalogue order, the
 * order the ItemList structured data declares, and the order a rookie should
 * read in. Server Component; the hover is CSS.
 */
export function CatalogueWall({
  departments,
  progress,
  className,
}: {
  departments: WallDept[];
  /** Per-department completion, keyed by id. Absent for a signed-out reader. */
  progress?: Record<string, number>;
  className?: string;
}) {
  return (
    <ol
      className={[
        "m-0 grid list-none grid-cols-4 gap-6 p-0 max-[1279px]:gap-4 max-lg:grid-cols-3 max-sm:grid-cols-2 max-sm:gap-3",
        className ?? "",
      ].join(" ")}
    >
      {departments.map((d) => (
        <li key={d.slug} className="min-w-0">
          <DepartmentCard
            slug={d.slug}
            name={d.name}
            tagline={d.tagline}
            moduleCount={d.moduleCount}
            lessonCount={d.lessonCount}
            progressPct={progress?.[d.id]}
          />
        </li>
      ))}
      <li className="min-w-0">
        <Link
          href="/guides/getting-started"
          className="tile tile--ink h-full min-h-[168px]"
        >
          {/* The LED stands in the pictogram's 52px slot, so this tile's
              words start on the same line as every other tile's name. */}
          <span className="flex h-[52px] shrink-0 items-start pt-1 max-sm:h-11">
            <Led on />
          </span>
          <Arrow className="absolute right-5 top-[22px] max-sm:hidden" />
          <span className="pt-5 text-[17px] font-medium leading-[1.25] max-sm:pt-4 max-sm:text-[15.5px] sm:pr-6">
            Not sure where you fit?
          </span>
          <span className="small mt-0.5">
            Start with Getting Started. It walks the whole map.
          </span>
        </Link>
      </li>
    </ol>
  );
}
