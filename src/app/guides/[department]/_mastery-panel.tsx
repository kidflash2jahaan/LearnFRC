/**
 * Shared geometry for the department's fact row (modules, lessons, reading
 * time, and how far in you are).
 *
 * These live on the leaf because the row is assembled in the page (a Server
 * Component) but one of its cells is a client island, and a constant is the
 * only thing the two can share without dragging server imports into the
 * client bundle. The page's loading.tsx reads them too, so the placeholder
 * can't drift out of line with the real row.
 */

/**
 * One cell: a figure over its label, the site's stat. The markup stays
 * dt-then-dd (a label, then its value, for a screen reader); the column runs
 * reversed so the figure draws on top.
 */
export const TITLE_BLOCK_CELL = "flex min-w-0 flex-col-reverse justify-end gap-2";

/** The figure over the label. Display face, tabular, 30px. */
export const TITLE_BLOCK_FIGURE = "num num--l";

/**
 * The fourth cell: how much of this department the reader has done.
 *
 * The figure is always printed beside the meter, never encoded in its length
 * alone, and it is the same percentage the module list and the buttons read,
 * so a reader never sees two answers to "how far in am I".
 *
 * No hooks and no state: it renders what the island hands it.
 */
export function MasteryPanel({
  pct,
  doneCount,
  totalLessons,
  tracked,
}: {
  pct: number;
  doneCount: number;
  totalLessons: number;
  /** True once there is progress to show, from an account or from this browser. */
  tracked: boolean;
}) {
  const safe = Math.min(100, Math.max(0, pct));
  const complete = tracked && totalLessons > 0 && doneCount >= totalLessons;

  // Same order as the other cells (figure, then label), with the meter and
  // its note as a second value under them: dt, dd, dd in the markup.
  return (
    <div className="grid min-w-0 content-start gap-y-2">
      <dt className="label row-start-2">Done</dt>
      <dd className="m-0 row-start-1">
        <p className={TITLE_BLOCK_FIGURE}>{safe}%</p>
      </dd>
      <dd className="m-0 row-start-3">
        <span className="meter mt-1 block max-w-[9rem]" aria-hidden="true">
          <span className="meter__bar" style={{ width: `${safe}%` }} />
        </span>
        <p className="small mt-2">
          {!tracked
            ? "Reading is free, no account needed"
            : complete
              ? "Finished, certificate unlocked"
              : `${doneCount} of ${totalLessons} lessons done`}
        </p>
      </dd>
    </div>
  );
}
