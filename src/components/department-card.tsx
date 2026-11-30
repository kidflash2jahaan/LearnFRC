import Link from "next/link";
import { cn } from "@/lib/utils";
import { Arrow } from "@/components/ui/icons";
import { DeptPictogram } from "@/components/guides/dept-visuals";

/**
 * One department as a whole-card link (`.tile`): its pictogram, its name, its
 * size, and how far in you are when that is known.
 *
 * The tile lifts 2px on hover, its border firms up, the arrow nudges and the
 * pictogram's green part springs. Server Component: all of that is CSS.
 *
 * Used on /guides and on the dashboard. `index` is still accepted so callers
 * don't have to change; nothing depends on it now that cards don't tilt.
 */
export function DepartmentCard({
  slug,
  name,
  tagline,
  moduleCount,
  lessonCount,
  progressPct,
  className,
}: {
  slug: string;
  name: string;
  tagline: string | null;
  moduleCount?: number;
  lessonCount?: number;
  progressPct?: number;
  /** Accepted for compatibility. No longer used. */
  index?: number;
  className?: string;
}) {
  const hasLessons = typeof lessonCount === "number" && lessonCount > 0;
  const hasModules = typeof moduleCount === "number" && moduleCount > 0;
  const hasProgress = typeof progressPct === "number";
  const pct = hasProgress ? Math.min(100, Math.max(0, Math.round(progressPct))) : 0;

  const size = hasLessons
    ? `${lessonCount} ${lessonCount === 1 ? "lesson" : "lessons"}`
    : hasModules
      ? `${moduleCount} ${moduleCount === 1 ? "module" : "modules"}`
      : null;

  return (
    <Link href={`/guides/${slug}`} className={cn("tile group h-full min-h-[168px]", className)}>
      <DeptPictogram slug={slug} />
      <Arrow className="absolute right-5 top-[22px] max-sm:hidden" />

      <span className="mt-auto pt-4 text-[17px] font-medium leading-[1.25] max-sm:text-[15.5px] sm:pr-6">
        {name}
      </span>
      {size && (
        <span className="small mt-0.5">
          {size}
          {hasModules && hasLessons ? `, ${moduleCount} ${moduleCount === 1 ? "module" : "modules"}` : ""}
        </span>
      )}
      {tagline && (
        <span className="small mt-2 line-clamp-2 max-sm:hidden">{tagline}</span>
      )}

      {hasProgress && (
        <span className="mt-4 flex items-center gap-3">
          <span className="meter block flex-1" aria-hidden="true">
            <span className="meter__bar" style={{ width: `${pct}%` }} />
          </span>
          <span className="num text-[15px] text-muted">
            {pct}%<span className="sr-only"> done</span>
          </span>
        </span>
      )}
    </Link>
  );
}
