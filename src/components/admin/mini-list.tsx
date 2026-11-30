import { clampPct } from "@/lib/utils";

/**
 * The lists inside a panel: top lessons, top departments, top teams, top
 * recruiters, article views, achievements, and the activation funnel.
 *
 * A row is a name, a figure and, where the comparison is the point, a meter.
 * The meter is never the only way to read the number: the figure sits beside
 * it, always, so the list still works printed in greyscale or read aloud.
 *
 * Server Components, both of them: a number written on a page is already
 * written, so nothing counts up or staggers in.
 */

export type MiniRow = {
  /** Main text. Truncates; the full string stays available via `title`. */
  label: string;
  /** Secondary text after the label, muted. */
  sub?: string;
  /** Right-aligned number. */
  value: number;
  valueSuffix?: string;
  /** 0 to 100. When present, a meter is drawn under the row. */
  pct?: number;
};

function Row({ row }: { row: MiniRow }) {
  const pct = row.pct == null ? null : clampPct(row.pct);

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex min-w-0 items-baseline justify-between gap-4">
        <span className="min-w-0 truncate text-[15px] leading-snug" title={row.label}>
          {row.label}
          {row.sub ? <span className="ml-2 text-[14px] text-muted">{row.sub}</span> : null}
        </span>
        <span className="num shrink-0 text-[17px]">
          {row.value.toLocaleString()}
          {row.valueSuffix ?? ""}
        </span>
      </div>

      {pct !== null ? (
        // aria-hidden: the figure above already carries the value, and a
        // progressbar role on every row of a twelve-row list is noise.
        <span aria-hidden="true" className="meter mt-2 block">
          <span className="meter__bar" style={{ width: `${pct}%` }} />
        </span>
      ) : null}
    </li>
  );
}

export function MiniList({
  rows,
  empty,
}: {
  rows: MiniRow[];
  empty?: string;
}): React.JSX.Element {
  if (rows.length === 0) {
    return <p className="small py-1">{empty ?? "Nothing recorded yet."}</p>;
  }

  return (
    <ul className="min-w-0 divide-y divide-line">
      {rows.map((row, i) => (
        <Row key={`${i}-${row.label}`} row={row} />
      ))}
    </ul>
  );
}

/**
 * Two related lists sharing one panel: side by side from 640px, stacked
 * below it. Each half is a labelled region, so a screen reader says which
 * list it is in rather than reading twenty numbers in a row.
 */
export function MiniListPair({
  left,
  right,
}: {
  left: { title: string; rows: MiniRow[]; empty?: string };
  right: { title: string; rows: MiniRow[]; empty?: string };
}): React.JSX.Element {
  return (
    <div className="grid min-w-0 gap-x-8 gap-y-8 sm:grid-cols-2">
      {[left, right].map((col) => (
        <section key={col.title} aria-label={col.title} className="min-w-0">
          <h3 className="label mb-3 border-b border-line pb-2">{col.title}</h3>
          <MiniList rows={col.rows} empty={col.empty} />
        </section>
      ))}
    </div>
  );
}
