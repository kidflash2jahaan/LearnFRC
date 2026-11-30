import { ProgressRing } from "@/components/ui/progress-ring";

/**
 * THE SEAL.
 *
 * A certificate's mark of authority, drawn cleanly: two fine rings, the words
 * set around the band between them, and in the middle the robot-enabled green
 * with an ink tick, the same "on, done" the LED means everywhere else on the
 * site. Crisp vector geometry, no rubber-stamp misregistration, no tilt, no
 * ink effects. The fills are SVG, so the green prints even with background
 * graphics turned off.
 *
 * Both marks are Server Components with no state and no motion of their own.
 */

/** The earned seal, for the corner of the certificate. */
export function CertificateSeal({
  deptName,
  year,
  size = 132,
}: {
  deptName: string;
  year: number;
  size?: number;
}) {
  // The band text runs once around a circle of r=50, its baseline set so the
  // letters sit centred in the band between the rings. textLength stretches its
  // spacing to close the loop evenly, whatever the year's digits measure.
  const r = 50;
  const loop = 2 * Math.PI * r;
  const band = `LearnFRC certified  ·  ${year}  ·  LearnFRC certified  ·  ${year}  ·`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 140 140"
      role="img"
      aria-label={`Seal: LearnFRC certified, ${deptName}, ${year}`}
      className="block"
    >
      <defs>
        <path
          id="cert-seal-arc"
          d={`M70 ${70 - r} a${r} ${r} 0 1 1 0 ${2 * r} a${r} ${r} 0 1 1 0 ${-2 * r}`}
        />
      </defs>
      <circle cx="70" cy="70" r="68" className="fill-surface stroke-ink" strokeWidth="1.5" />
      <circle cx="70" cy="70" r="62.5" fill="none" className="stroke-line-strong" strokeWidth="1" />
      <circle cx="70" cy="70" r="44" fill="none" className="stroke-line-strong" strokeWidth="1" />
      <text
        className="fill-ink"
        style={{ fontFamily: "var(--f-text)", fontSize: "10.5px", fontWeight: 500 }}
      >
        <textPath href="#cert-seal-arc" textLength={loop - 4} lengthAdjust="spacing">
          {band}
        </textPath>
      </text>
      <circle cx="70" cy="70" r="36" className="fill-go stroke-go-ink" strokeWidth="1.5" />
      <path
        d="M54.5 70.5 65 81l21-22"
        fill="none"
        className="stroke-ink"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * The same seal before it is earned: a progress ring that fills green as the
 * lessons are finished, with the percentage in the middle. The ring carries
 * its own accessible name; the figure inside is for the eye.
 */
export function SealProgress({
  pct,
  done,
  total,
}: {
  pct: number;
  done: number;
  total: number;
}) {
  return (
    <span className="relative inline-grid shrink-0 place-items-center">
      <ProgressRing
        value={done}
        max={total}
        size={128}
        stroke={8}
        label={`Not earned yet, ${done} of ${total} lessons finished`}
      />
      <span aria-hidden="true" className="absolute inset-0 grid place-items-center">
        <span className="num text-[28px]">
          {pct}
          <span className="text-[15px] text-muted">%</span>
        </span>
      </span>
    </span>
  );
}
