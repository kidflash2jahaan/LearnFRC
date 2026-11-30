import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Led } from "@/components/ui/led";
import { Progress } from "@/components/ui/progress";
import { clampPct } from "@/lib/utils";

export type RosterMember = {
  userId: string;
  name: string;
  /** Links a teammate's name to their public page, where it can be reported or blocked. */
  username?: string | null;
  xp: number;
  completed: number;
  lastActive: string | null;
  isYou: boolean;
};

/**
 * The roster: names down one side, figures across, so "who is furthest
 * along" is answerable by running a finger down one column.
 *
 * Nobody gets a crown. Rank one is the top row with a plain "Lead" chip; the
 * only colour is the green light on your own row.
 *
 * Two columns drop out on narrow screens rather than forcing a sideways
 * scroll, and the two that never drop are the ones the sheet exists for: who
 * the person is, and how far through they are.
 *
 * Server Component. Every figure is known at render time.
 */

/** How long ago somebody last finished something: short and specific. */
function relTime(iso: string | null): string {
  if (!iso) return "Not started yet";
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return "Unknown";
  const s = Math.floor((Date.now() - d) / 1000);
  if (s < 3600) return "Just now";
  if (s < 86_400) return `${Math.floor(s / 3600)}h ago`;
  const days = Math.floor(s / 86_400);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

export function Roster({
  members,
  totalLessons,
}: {
  members: RosterMember[];
  totalLessons: number;
}) {
  return (
    <div className="card card--flush">
      <div className="scroll-x">
        <table className="table table--boxed">
          <caption className="label px-5 pb-3 pt-4 text-left">Ranked by lessons finished</caption>
          <thead>
            <tr>
              <th scope="col" className="w-14 sm:w-[4.5rem]">
                Rank
              </th>
              <th scope="col">Member</th>
              {/* Narrower on a phone so the sheet fits 375px without its own
                  sideways scroll, wider once there is room. */}
              <th scope="col" className="w-[9rem] sm:w-[12rem]">
                Lessons
              </th>
              <th scope="col" className="num-col hidden sm:table-cell">
                XP
              </th>
              <th scope="col" className="num-col hidden md:table-cell">
                Last active
              </th>
            </tr>
          </thead>
          <tbody>
            {members.map((m, i) => {
              const pct =
                totalLessons > 0 ? clampPct((m.completed / totalLessons) * 100) : 0;
              const lead = i === 0 && m.completed > 0;

              return (
                <tr key={m.userId} className={m.isYou ? "bg-sunk/60" : undefined}>
                  {/* Flush under its "Rank" head; your row's light is the
                      You chip beside your name. */}
                  <td>
                    <span className="num text-[16px]">{i + 1}</span>
                  </td>

                  <td>
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar name={m.name} seed={m.userId} className="h-9 w-9 text-[12px]" />
                      <span className="min-w-0">
                        {m.username && !m.isYou ? (
                          <Link
                            href={`/u/${m.username}`}
                            className="-my-3 block w-fit max-w-full truncate py-3 font-medium"
                          >
                            <span className="uline">{m.name}</span>
                          </Link>
                        ) : (
                          <span className="block truncate font-medium">{m.name}</span>
                        )}
                        {(m.isYou || lead) && (
                          <span className="mt-1 flex flex-wrap items-center gap-1.5">
                            {m.isYou && (
                              <Badge variant="go">
                                <Led on size="sm" />
                                You
                              </Badge>
                            )}
                            {lead && <Badge>Lead</Badge>}
                          </span>
                        )}
                      </span>
                    </span>
                  </td>

                  <td>
                    {/* "Done" drops to screen readers on a phone so the
                        figure stays on one line in the narrow column. */}
                    <span className="flex items-baseline justify-between gap-2 text-[14px]">
                      <span className="text-muted max-sm:sr-only">Done</span>
                      <b className="whitespace-nowrap font-medium">
                        {m.completed} of {totalLessons}
                      </b>
                    </span>
                    <Progress
                      value={pct}
                      className="mt-2"
                      label={`${m.name}: ${m.completed} of ${totalLessons} lessons finished`}
                    />
                  </td>

                  <td className="num-col hidden font-medium sm:table-cell">
                    {m.xp.toLocaleString()}
                  </td>

                  <td className="num-col hidden text-muted md:table-cell">{relTime(m.lastActive)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
