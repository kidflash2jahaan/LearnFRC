/**
 * The route template. A template remounts on every navigation, which is why
 * the old site hung a page transition here. Pit Lane has none: a page that
 * fades in on every click is latency you can't skip, and the hero entrance
 * (`.enter`) already marks the arrival on the pages that have one.
 *
 * The wrapper div stays so the tree under <main> keeps the same shape it has
 * always had. No transform and no animation on it, so it never becomes the
 * containing block for a `position: fixed` child.
 *
 * Server Component. It holds no state and must not become a client boundary.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="route">{children}</div>;
}
