export type ShelfRow = { slug: string; name: string; count: number };

/**
 * The summary beside the bookmark list: how many are saved, how long the
 * whole stack takes to read, and which departments they came from, most
 * saved first. A department is named, never coloured; the count is a figure.
 *
 * Server Component.
 */
export function ShelfIndex({
  shelves,
  readMinutes,
  total,
}: {
  /** Departments with at least one saved lesson, most-saved first. */
  shelves: ShelfRow[];
  /** Summed `estimated_minutes` across the saved lessons. 0 hides the figure. */
  readMinutes: number;
  total: number;
}) {
  const empty = total === 0;

  return (
    <aside aria-labelledby="shelf-index-heading" className="frame">
      <div className="frame__bar">
        <h2 id="shelf-index-heading" className="font-sans text-[13px] font-medium leading-[1.3] tracking-normal text-[var(--text)]">
          What&rsquo;s saved
        </h2>
        <span>By department</span>
      </div>

      <div className="grid grid-cols-2 border-b border-line">
        <p className="flex flex-col-reverse px-5 py-5">
          <span className="label mt-2">Saved</span>
          <span className="num num--l">{total}</span>
        </p>
        {readMinutes > 0 ? (
          <p className="flex flex-col-reverse border-l border-line px-5 py-5">
            <span className="label mt-2">Minutes to read</span>
            <span className="num num--l">{readMinutes}</span>
          </p>
        ) : null}
      </div>

      {empty ? (
        <p className="small px-5 py-5">
          Nothing saved yet. Bookmark a lesson and its department shows up here.
        </p>
      ) : (
        <dl className="px-5 py-2">
          {shelves.map((s) => (
            <div
              key={s.slug}
              className="flex items-baseline justify-between gap-4 border-b border-line py-3 last:border-b-0"
            >
              <dt className="min-w-0 text-[15px] leading-snug">{s.name}</dt>
              <dd className="num shrink-0 text-[16px]">{s.count}</dd>
            </div>
          ))}
        </dl>
      )}
    </aside>
  );
}
