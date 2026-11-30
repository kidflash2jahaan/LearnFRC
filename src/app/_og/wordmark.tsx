import { WORDMARK } from "@/components/wordmark";
import { OG } from "@/app/_og/pit-lane";

/**
 * The wordmark for link previews: the same outlines the site draws
 * (components/wordmark.tsx), with the colours written out because Satori
 * can't read CSS variables. `height` is the box's height in pixels; the
 * site's 0.85em, so 34 sits where a 40px "learn" used to.
 */
export function ogWordmark(height: number) {
  const width = Math.round((height * WORDMARK.width) / WORDMARK.height);
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${WORDMARK.width} ${WORDMARK.height}`}
      style={{ display: "flex", flexShrink: 0 }}
    >
      <path fill={OG.ink} d={WORDMARK.learn} />
      <path fill={OG.go} d={WORDMARK.box} />
      <path fill={OG.ink} stroke={OG.ink} strokeWidth={WORDMARK.frcStroke} d={WORDMARK.frc} />
    </svg>
  );
}
