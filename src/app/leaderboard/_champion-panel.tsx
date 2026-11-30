import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Led } from "@/components/ui/led";
import { Progress } from "@/components/ui/progress";
import { clampPct } from "@/lib/utils";
import { memberLine, type PodiumEntry } from "@/components/leaderboard/podium";

/**
 * The all-time top three, beside the hero heading: the one thing somebody
 * wants from this page before they scroll.
 *
 * A frame of real board data, three rows. Every bar is measured against first
 * place and prints its own figure, because 12,400 against 11,900 is a photo
 * finish and 12,400 against 900 is not, and neither reads from the figures
 * alone at a glance.
 *
 * Server Component: no state, no client bundle.
 */
export function ChampionPanel({ top3 }: { top3: PodiumEntry[] }) {
  const champ = top3[0];
  if (!champ) return null;

  // Every bar is measured against the leader, so the leader is always full and
  // the gap below is real distance rather than a rescaled ranking.
  const max = Math.max(1, champ.xp);

  return (
    <div className="frame">
      <div className="frame__bar">
        <b>All time</b>
        <span>Top three</span>
      </div>

      <ol className="frame__body grid gap-6">
        {top3.slice(0, 3).map((e) => {
          const pct = clampPct((e.xp / max) * 100);
          return (
            <li key={e.id}>
              <div className="flex items-center gap-3.5">
                <span className="num w-6 shrink-0 text-[20px] text-muted">{e.rank}</span>
                <Avatar name={e.name} seed={e.username ?? e.id} className="h-11 w-11" />
                <div className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-2">
                    {e.username ? (
                      <Link
                        href={`/u/${e.username}`}
                        className="-my-3 truncate py-3 text-[17px] font-medium"
                      >
                        <span className="uline">{e.name}</span>
                      </Link>
                    ) : (
                      <span className="truncate text-[17px] font-medium">{e.name}</span>
                    )}
                    {e.isYou && <Led on size="sm" />}
                  </span>
                  <span className="small block">{memberLine(e)}</span>
                </div>
                <span className="num shrink-0 text-[20px]">
                  {e.xp.toLocaleString()}
                  <span className="text-[14px] text-muted"> XP</span>
                </span>
              </div>
              <Progress
                value={pct}
                className="mt-3"
                label={`${e.name}: ${e.xp.toLocaleString()} XP, ${pct}% of first place`}
              />
            </li>
          );
        })}
      </ol>

      <div className="frame__foot">
        <p className="small">Bars are measured against first place.</p>
      </div>
    </div>
  );
}
