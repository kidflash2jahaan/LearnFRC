import { cn } from "@/lib/utils";

/**
 * The LearnFRC wordmark as drawn outlines: "learn" in Funnel Display 700, then
 * "FRC" in ink inside the rounded green box. Outlines rather than live text,
 * so the spacing, the box and the letters inside it sit exactly where they were
 * set, in every browser, before the web font arrives, and in the OG images.
 *
 * How it is set (100 units = 1em of the font):
 * - "learn" is spaced by hand. The font's own spacing with -0.04em tracking
 *   made the r touch the n, so the word read "leam". Each pair now has its own
 *   gap, wider between the r and the n.
 * - The box is centred on the l and overshoots its top and the baseline by
 *   the same 7.5 units, so it reads as one line with the word, not a tag
 *   floating beside it. Its corner is 21% of its height.
 * - FRC is 0.43em tall, centred on its cap height, set a little open for
 *   small sizes, and carries a 1.67-unit ink stroke so it matches the weight
 *   of "learn" at its smaller size.
 *
 * The paths are the font's own glyph outlines (Funnel Display 700, OFL),
 * extracted with fontTools and placed with the numbers above: pair gaps of
 * 62, 40, 30 and 60 font units for l-e, e-a, a-r and r-n (1200 to the em),
 * 200 between the n and the box, the box from 90 below the baseline to 930
 * above it, FRC caps 520 tall. Regenerate from the font to change them; don't
 * nudge points by hand.
 */
export const WORDMARK = {
  width: 410.7,
  height: 85,
  learn:
    "M0 77.5V7.5H13.8V77.5ZM45.6 78.5Q37.5 78.5 31.5 75.3Q25.5 72.1 22.2 66.2Q19 60.3 19 52.3Q19 44.3 22.2 38.5Q25.3 32.8 31.2 29.6Q37.1 26.5 45.1 26.5Q52.9 26.5 58.5 29.5Q64.2 32.5 67.2 38.1Q70.2 43.7 70.2 51.4V56.1H32.2Q33.1 61.7 36.5 64.6Q39.9 67.5 45.5 67.5Q49.9 67.5 52.5 66Q55.1 64.5 56.2 61.4H70Q68.3 69.4 61.9 74Q55.5 78.5 45.6 78.5ZM32.6 46.9H56.9Q56.2 42.2 53.2 39.8Q50.2 37.4 45.2 37.4Q40.1 37.4 36.9 39.8Q33.7 42.2 32.6 46.9ZM92.3 78.4Q83.5 78.4 78.5 74.1Q73.5 69.8 73.5 62.8Q73.5 55.4 78.7 51.4Q83.8 47.4 93.5 47.4H107.8V45.5Q107.8 37.4 98.2 37.4Q89.7 37.4 88 43.2H74.2Q75.9 35 82 30.8Q88.1 26.5 98.2 26.5Q109.3 26.5 115.2 31.5Q121.1 36.5 121.1 46.1V63.8H127.6V77.5H113.6V69.3H110.1Q107.5 73.7 103.2 76Q98.8 78.4 92.3 78.4ZM94.4 67.9Q98.3 67.9 101.3 66.5Q104.3 65.1 106.1 62.7Q107.8 60.3 107.8 57.3V56.6H94.2Q86.7 56.6 86.7 62.2Q86.7 64.9 88.7 66.4Q90.8 67.9 94.4 67.9ZM136.9 77.5V41.2H130.1V27.5H144.1V37.3H147.6Q149.6 32.1 153.9 29.5Q158.2 26.9 163.7 26.9H167.9V38.9H163.1Q156.6 38.9 153.5 42.6Q150.5 46.2 150.5 52.2V77.5ZM179.8 77.5V41.2H172.9V27.5H186.9V35.7H190.4Q193.3 31.3 197.8 29Q202.2 26.6 208.8 26.6Q219.2 26.6 224.9 32.3Q230.6 38 230.6 47.6V77.5H216.8V50.2Q216.8 44.7 213.8 41.8Q210.8 38.9 205.2 38.9Q199.5 38.9 196.5 41.8Q193.6 44.7 193.6 50.2V77.5Z",
  box: "M265.2 0H392.8C402.6 0 410.7 8 410.7 17.9V67.1C410.7 77 402.6 85 392.8 85H265.2C255.3 85 247.2 77 247.2 67.1V17.9C247.2 8 255.3 0 265.2 0Z",
  frc: "M276.3 64.2H267.2V20.8H298.3V28.8H276.3V38.4H296.5V46.3H276.3ZM305.6 64.2V20.8H328Q334.9 20.8 338.9 24Q342.8 27.1 342.8 32.6Q342.8 36.1 341.2 38.5Q339.5 41 336.6 42V42.3Q339.5 42.3 341.2 43.9Q342.8 45.4 342.8 48.6V64.2H333.7V47.7H314.6V64.2ZM314.6 39.8H327.4Q330.5 39.8 332.2 38.4Q333.9 36.9 333.9 34.3Q333.9 31.6 332.2 30.1Q330.5 28.7 327.4 28.7H314.6ZM372.5 65Q365.9 65 361 62.2Q356 59.5 353.3 54.4Q350.5 49.3 350.5 42.6Q350.5 35.8 353.3 30.7Q356 25.7 361 22.9Q365.9 20.2 372.5 20.2Q377.9 20.2 382 22Q386.2 23.9 388.8 27.3Q391.5 30.7 392.2 35.5H382.8Q382.2 32 379.4 30.1Q376.7 28.2 372.5 28.2Q366.5 28.2 363.1 32Q359.6 35.8 359.6 42.6Q359.6 49.3 363.1 53.2Q366.5 57 372.5 57Q376.7 57 379.4 55.1Q382.2 53.1 382.8 49.7H392.2Q391.5 54.4 388.8 57.9Q386.2 61.3 382 63.2Q377.9 65 372.5 65Z",
  frcStroke: 1.67,
} as const;

/**
 * The wordmark itself. Size it with font-size on a parent or on `className`:
 * it is 0.85em tall (rounded to whole pixels by .wordmark__svg so the box
 * edges stay sharp). "learn" takes `currentColor`, so it turns white on a
 * night band by itself; the box and FRC stay green and ink everywhere.
 *
 * Decorative by default, for when the text beside it or a link label already
 * says LearnFRC. Pass `label` where the mark is the only name on the page.
 */
export function Wordmark({ className, label }: { className?: string; label?: string }) {
  const a11y = label
    ? ({ role: "img", "aria-label": label } as const)
    : ({ "aria-hidden": true } as const);
  return (
    <svg
      className={cn("wordmark__svg", className)}
      viewBox={`0 0 ${WORDMARK.width} ${WORDMARK.height}`}
      focusable="false"
      {...a11y}
    >
      <path className="wordmark__learn" d={WORDMARK.learn} />
      <g className="wordmark__frc">
        <path className="wordmark__box" d={WORDMARK.box} />
        <path className="wordmark__letters" d={WORDMARK.frc} strokeWidth={WORDMARK.frcStroke} />
      </g>
    </svg>
  );
}
