/**
 * How far down the page you are: a 2px green line across the very top of
 * the window, above the sticky header. It answers the reader's own scroll
 * frame for frame, so it is a readout, not an entrance, and it stays under
 * reduced motion.
 *
 * Pure CSS: `.nb-progress-x` is a scroll-driven animation on
 * `scroll(root block)` in globals.css, off the main thread, zero bytes of
 * JavaScript. A browser without scroll timelines simply shows no line, which
 * is the safe direction: it is `aria-hidden` and the page's headings say where
 * you are.
 *
 * Server Component.
 */
export function ScrollProgress() {
  return <div aria-hidden="true" className="scroll-bar nb-progress-x" />;
}
