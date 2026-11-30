import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";

/**
 * The rank frame beside a public profile's header: who, what rank, how far
 * into the next level, and the three totals under it.
 *
 * No rank colours. There are five tiers and one accent, so the tier is said
 * in words and the level is a figure; the green is only the meter's fill, the
 * one thing on the frame that means "progress so far". The figure is printed
 * beside the bar, always, because a bar alone says nothing exact.
 *
 * Server Component.
 */
export function RankStamp({
  level,
  levelFraction,
  xpToNext,
  tierName,
  avatarName,
  avatarSeed,
  figures,
}: {
  level: number;
  /** 0-1 through the current level. */
  levelFraction: number;
  xpToNext: number;
  /** Rookie / Contender / Veteran / All-Star / Champion. */
  tierName: string;
  avatarName: string;
  avatarSeed: string;
  /** The totals printed under the rank, each a figure over a label. */
  figures?: { value: string; label: string }[];
}) {
  const pct = Math.round(Math.min(1, Math.max(0, levelFraction)) * 100);

  return (
    <div className="frame">
      <div className="frame__bar">
        <b>Rank</b>
        <span>{tierName}</span>
      </div>

      <div className="frame__body">
        <div className="flex items-center gap-4">
          <Avatar name={avatarName} seed={avatarSeed} className="h-14 w-14 text-[17px]" />
          <p className="flex items-baseline gap-2.5">
            <span className="num num--xl">{level}</span>
            <span className="label">Level</span>
          </p>
        </div>

        <Progress
          className="mt-6"
          value={pct}
          label={`${pct}% of the way to level ${level + 1}`}
        />
        <p className="small mt-2.5">
          {pct}% there, {xpToNext} XP to level {level + 1}
        </p>
      </div>

      {figures && figures.length > 0 ? (
        <dl className="grid grid-cols-3 border-t border-line">
          {figures.map((f, i) => (
            <div
              key={f.label}
              // justify-end is the top in a reversed column, so the figures
              // line up if a label wraps; the side padding matches the body's.
              className={`flex min-w-0 flex-col-reverse justify-end px-[18px] py-5 sm:px-7 ${i > 0 ? "border-l border-line" : ""}`}
            >
              <dt className="label mt-2">{f.label}</dt>
              <dd className="num text-[clamp(24px,2.4vw,32px)]">{f.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
