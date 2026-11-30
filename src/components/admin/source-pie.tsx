/**
 * Where the traffic came from, drawn as a ranked list of bars.
 *
 * WHY THIS IS NOT A PIE (the file keeps its name, the chart does not)
 * -------------------------------------------------------------------
 * A pie or a stacked band needs a colour per source to say which slice is
 * which, and this palette has one accent. So each source gets its own row:
 * its name, its count, its share, and a meter whose length is the share.
 * Every source is told apart by its printed name, never by fill, so the list
 * survives greyscale and colour blindness, and every number a reader needs
 * is printed.
 *
 * Server Component. It holds no state and nothing in it animates.
 */

/** Rows shown before the tail collapses into one "N more" line. */
const MAX_ROWS = 10;

/**
 * Locale-independent thousands separators. This renders inside a client tree
 * (the toggles above it own state), so it is server-rendered and then
 * hydrated, and `toLocaleString` can disagree between the Node ICU build and
 * the browser's. A hydration mismatch on a figure is worse than a comma.
 */
function fmt(n: number) {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function SourceChart({
  data,
  /** What is being counted, printed under the total. */
  noun,
  /**
   * The real total, when the rows CANNOT be summed to get one.
   *
   * Signups have exactly one source each, so adding those rows is right. A
   * visitor does not: someone who arrives direct on Monday and from Google on
   * Friday is one visitor but appears in both rows. Adding them gave 10,637
   * against a true 8,937, a 19% overcount presented as a headline figure.
   *
   * Row shares still divide by the row sum, which is the correct denominator
   * for "share of attributed traffic". Only the headline changes.
   *
   * It MUST cover the same window as `data`. A total for a wider span is not a
   * safer number than the sum, it is a bigger wrong one.
   */
  authoritativeTotal,
}: {
  data: { name: string; count: number }[];
  noun: string;
  authoritativeTotal?: number;
}) {
  const rowSum = data.reduce((s, d) => s + d.count, 0) || 1;
  // A zero here means the total was never measured (the query failed and the
  // caller's fallback is 0), not that nobody came: rows exist, so somebody
  // did. Printing that zero over a populated legend would be the confidently
  // wrong number this component was rewritten to stop, so fall back to the row
  // sum, which the caveat below then qualifies.
  const measuredTotal =
    authoritativeTotal != null && authoritativeTotal > 0
      ? authoritativeTotal
      : null;
  const total = measuredTotal ?? rowSum;
  const overlaps = measuredTotal != null && rowSum > measuredTotal;

  const segs = data.map((d) => ({
    ...d,
    pct: (d.count / rowSum) * 100,
  }));

  const visible = segs.slice(0, MAX_ROWS);
  const hidden = segs.slice(MAX_ROWS);
  const hiddenCount = hidden.reduce((s, d) => s + d.count, 0);
  return (
    <div className="min-w-0">
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <b className="num num--l">{fmt(total)}</b>
        <span className="label">{noun} attributed</span>
      </p>

      {overlaps ? (
        <p className="small mt-2 max-w-[60ch]">
          Rows below add up to more than this. One person can arrive from two
          sources in the same period and is counted under each, so the shares
          are honest but their sum is not a headcount.
        </p>
      ) : null}

      <ol className="mt-5 min-w-0 divide-y divide-line">
        {visible.map((s) => (
          <li key={s.name} className="py-3 first:pt-0">
            <div className="flex min-w-0 items-baseline gap-3">
              <span className="min-w-0 flex-1 truncate text-[15px]" title={s.name}>
                {s.name}
              </span>
              <span className="shrink-0 text-[14px] tabular-nums text-muted">{fmt(s.count)}</span>
              <span className="num w-[4ch] shrink-0 text-right text-[17px]">{Math.round(s.pct)}%</span>
            </div>
            {/* The share as a length. The figures above carry the value, so
                the meter is hidden from the accessibility tree. */}
            <span aria-hidden="true" className="meter mt-2 block">
              <span className="meter__bar" style={{ width: `${s.pct}%` }} />
            </span>
          </li>
        ))}
      </ol>

      {hidden.length > 0 ? (
        <p className="small mt-3">
          {hidden.length} more {hidden.length === 1 ? "source" : "sources"},{" "}
          {fmt(hiddenCount)} between them
        </p>
      ) : null}
    </div>
  );
}
