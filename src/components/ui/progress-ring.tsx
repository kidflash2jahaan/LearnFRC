import { cn } from "@/lib/utils";

/**
 * A progress ring: a sunk track, a green fill, and a drawn check once it is
 * full. Print the figure beside it as well; the ring alone is decoration for
 * anyone who can't judge the arc.
 *
 * The fill eases when `value` changes on the client (900ms on --ease-enter),
 * and sits still on first paint, so a server render never animates.
 *
 *   <ProgressRing value={2} max={3} label="2 of 3 questions right" />
 */
export function ProgressRing({
  value,
  max = 100,
  size = 64,
  stroke = 6,
  label,
  className,
}: {
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  /** What it measures, read out to screen readers: "12 of 28 lessons done". */
  label: string;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const done = pct >= 1;
  const mid = size / 2;
  const k = size / 64;
  return (
    <svg
      className={cn("pring", className)}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
    >
      <circle className="ring__track" cx={mid} cy={mid} r={r} strokeWidth={stroke} />
      <circle
        className="ring__fill"
        cx={mid}
        cy={mid}
        r={r}
        strokeWidth={stroke}
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        style={pct === 0 ? { opacity: 0 } : undefined}
      />
      {done ? (
        <path
          className="ring__check"
          strokeWidth={3}
          d={`M${22 * k} ${32.5 * k}l${7 * k} ${7 * k} ${13 * k} ${-14 * k}`}
        />
      ) : null}
    </svg>
  );
}
