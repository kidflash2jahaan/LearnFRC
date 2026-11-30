export type DeskCount = {
  /** What the desk is called, e.g. "In the Pit". */
  label: string;
  /** Anchor id of that desk's group further down the page. */
  slug: string;
  /** How many articles are filed on it. */
  count: number;
};

/**
 * The jump links to each desk: one chip per desk that has articles, in
 * reading order, with its count. They are plain in-page anchors, so they work
 * with no JavaScript, and each one is a 44px target.
 *
 * Server Component.
 */
export function DeskIndex({ desks }: { desks: DeskCount[] }) {
  if (desks.length === 0) return null;

  return (
    <nav aria-label="Jump to a desk" className="flex flex-wrap gap-2">
      {desks.map((d) => (
        <a key={d.slug} href={`#${d.slug}`} className="chip">
          {d.label}
          <span className="text-muted tabular-nums">{d.count}</span>
        </a>
      ))}
    </nav>
  );
}
