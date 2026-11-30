import { sentence } from "@/components/admin/desk";

/**
 * The standing totals, in three columns of one card.
 *
 * Split by the job a number does: the ones you act on sit in the "Waiting on
 * a person" frame at the top of /admin, the four that say how far the thing
 * has got are the big figures under it, and everything else is here, one row
 * per reading. Figures are the display face with tabular numerals, so a
 * column of them lines up and nothing shifts when one changes overnight.
 *
 * Server Components. Nothing here holds state, so nothing here ships JS.
 */

/** Display names for columns whose view-model name is an old metaphor. */
const COLUMN_NAME: Record<string, string> = { "tally / the binder": "Content" };

/** The card the columns sit in: three across at 1024+, stacked under it. */
export function StatSheet({ children }: { children: React.ReactNode }) {
  return (
    <div className="card card--flush grid grid-cols-1 divide-y divide-line lg:grid-cols-3 lg:divide-x lg:divide-y-0">
      {children}
    </div>
  );
}

/**
 * One column of the sheet: a group of readings about the same thing. `slug`
 * is the view-model's name for it (`tally / reach`), printed in sentence case.
 */
export function StatColumn({
  slug,
  children,
}: {
  /** The identifier the view-model sends, e.g. `tally / reach`. */
  slug: string;
  children: React.ReactNode;
}) {
  const name = COLUMN_NAME[slug] ?? sentence(slug);
  return (
    <section aria-label={name} className="min-w-0 p-[var(--card-pad)]">
      <h3 className="h4">{name}</h3>
      {/* A description list: a term and the figure measured against it. */}
      <dl className="mt-4 divide-y divide-line">{children}</dl>
    </section>
  );
}

export type StatProps = {
  label: string;
  value: number;
  /** Printed hard against the figure, for a percentage. */
  suffix?: string;
  /** The quiet line under the label: what the figure covers, or how it splits. */
  hint?: string;
};

/**
 * One reading. Label and its qualifier on the left, figure on the right.
 *
 * `min-w-0` on the label side is load-bearing: a flex item's automatic
 * minimum is its longest unbreakable word, so without it a long hint refuses
 * to wrap and pushes the figure off a 390px screen. `title` carries the full
 * value for a hover, and the suffix rides inside the figure, because "62" and
 * "%" are one number.
 */
export function Stat({ label, value, suffix, hint }: StatProps) {
  const printed = `${value.toLocaleString()}${suffix ?? ""}`;

  return (
    <div className="flex items-baseline justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <dt className="min-w-0">
        <span className="block text-[15px] leading-snug">{label}</span>
        {hint ? <span className="small mt-0.5 block">{hint}</span> : null}
      </dt>
      <dd className="num shrink-0 text-[24px]" title={printed}>
        {printed}
      </dd>
    </div>
  );
}
