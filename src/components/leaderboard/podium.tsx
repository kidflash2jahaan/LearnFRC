import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Led } from "@/components/ui/led";

export type PodiumEntry = {
  id: string;
  rank: number;
  name: string;
  username: string | null;
  teamNumber: number | null;
  role: string;
  xp: number;
  level: number;
  lessons: number;
  isYou: boolean;
};

/** "Team 5835, student" or "Student": who someone is, in sentence case. */
export function memberLine(e: Pick<PodiumEntry, "teamNumber" | "role">): string {
  const role = e.role.toLowerCase();
  if (e.teamNumber != null) return `Team ${e.teamNumber}, ${role}`;
  return role.charAt(0).toUpperCase() + role.slice(1);
}

/** The "You" chip: a lit LED and the word, on pale green. */
export function YouChip({ label = "You" }: { label?: string }) {
  return (
    <Badge variant="go">
      <Led on size="sm" />
      {label}
    </Badge>
  );
}

/**
 * The top three, and everyone else.
 *
 * Two shapes on purpose. The top three are one frame split in three, in rank
 * order left to right, so the shape of the race reads before a number does.
 * Ranks four and down are a table, because past third place nobody is looking
 * at a picture, they are looking for a name in a column and their own row.
 *
 * Nobody is gold, silver or bronze: rank is a number, and the only colour on
 * the board is the green light on your own row.
 *
 * Server Components, no client JavaScript of their own.
 */
export function Podium({ entries }: { entries: PodiumEntry[] }) {
  const ordered = [...entries].sort((a, b) => a.rank - b.rank);
  return (
    <ol className="frame grid grid-cols-1 sm:grid-cols-3">
      {ordered.map((e, i) => (
        <li
          key={e.id}
          className={`flex min-w-0 flex-col p-[var(--card-pad)] ${
            i > 0 ? "border-line max-sm:border-t sm:border-l" : ""
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <span className="num num--l text-muted">{e.rank}</span>
            {e.isYou && <YouChip />}
          </div>

          <div className="mt-5 flex min-w-0 items-center gap-3">
            <Avatar name={e.name} seed={e.username ?? e.id} className="h-12 w-12 text-[14px]" />
            <div className="min-w-0">
              {e.username ? (
                // A name in a board, not a link in running text: its
                // underline draws on hover (.uline) rather than sitting under
                // every name at rest.
                <Link
                  href={`/u/${e.username}`}
                  className="-my-3 block w-fit max-w-full truncate py-3 text-[17px] font-medium"
                >
                  <span className="uline">{e.name}</span>
                </Link>
              ) : (
                <span className="block truncate text-[17px] font-medium">{e.name}</span>
              )}
              <span className="small block truncate">{memberLine(e)}</span>
            </div>
          </div>

          <p className="num num--l mt-6">
            {e.xp.toLocaleString()}
            <span className="text-[15px] text-muted"> XP</span>
          </p>
          <p className="label mt-2">
            Level {e.level}, {e.lessons} {e.lessons === 1 ? "lesson" : "lessons"}
          </p>
        </li>
      ))}
    </ol>
  );
}

/**
 * Ranks four and down, as a real <table>, so the header and the rows cannot
 * drift out of alignment. Level and lesson count drop out on narrow screens
 * rather than forcing a sideways scroll; name and XP, the two columns that
 * identify a person and rank them, never go.
 */
export function LeaderTable({
  entries,
  caption,
}: {
  entries: PodiumEntry[];
  /** Announced to screen readers, and printed above the table as its title. */
  caption: string;
}) {
  return (
    <div className="card card--flush">
      <div className="scroll-x">
        <table className="table table--boxed">
          <caption className="label px-5 pb-3 pt-4 text-left">{caption}</caption>
          <thead>
            <tr>
              <th scope="col" className="w-14 sm:w-[4.5rem]">
                Rank
              </th>
              <th scope="col">Learner</th>
              <th scope="col" className="num-col hidden sm:table-cell">
                Level
              </th>
              <th scope="col" className="num-col hidden md:table-cell">
                Lessons
              </th>
              <th scope="col" className="num-col">
                XP
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className={e.isYou ? "bg-sunk/60" : undefined}>
                {/* The figure sits flush under its "Rank" head. Your row's
                    light is the You chip beside your name. */}
                <td>
                  <span className="num text-[16px]">{e.rank}</span>
                </td>
                <td>
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar name={e.name} seed={e.username ?? e.id} className="h-9 w-9 text-[12px]" />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        {e.username ? (
                          // The cancelled vertical padding lifts a short handle
                          // to a 44px tap target without changing the row height.
                          <Link
                            href={`/u/${e.username}`}
                            className="-my-3 min-w-0 truncate py-3 font-medium"
                          >
                            <span className="uline">{e.name}</span>
                          </Link>
                        ) : (
                          <span className="min-w-0 truncate font-medium">{e.name}</span>
                        )}
                        {e.isYou && <YouChip />}
                      </span>
                      <span className="small block truncate">{memberLine(e)}</span>
                    </span>
                  </span>
                </td>
                <td className="num-col hidden sm:table-cell">{e.level}</td>
                <td className="num-col hidden md:table-cell">{e.lessons}</td>
                <td className="num-col font-medium">{e.xp.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
