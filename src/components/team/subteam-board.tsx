import type { CSSProperties } from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Led } from "@/components/ui/led";
import { Arrow } from "@/components/ui/icons";
import { subteamLabel } from "@/components/team/subteam-label";
import { clampPct } from "@/lib/utils";

/**
 * One subteam row, already joined against the roster on the server: usernames
 * only, never `full_name`.
 */
export type SubteamRow = {
  slug: string;
  name: string;
  lessonCount: number;
  /** Distinct lessons finished by anyone on the team. */
  teamCompleted: number;
  crew: {
    userId: string;
    name: string;
    completed: number;
    isYou: boolean;
  }[];
};

/** The drawn underline on a row's title, triggered by the whole row's hover. */
const DRAW =
  "bg-[linear-gradient(currentColor,currentColor)] bg-no-repeat bg-size-[0%_1.5px] bg-position-[right_100%] pb-0.5 transition-[background-size] duration-[var(--m-out)] ease-pit group-hover:bg-size-[100%_1.5px] group-hover:bg-position-[left_100%] group-focus-visible:bg-size-[100%_1.5px] group-focus-visible:bg-position-[left_100%]";

/**
 * The subteam sheet: the point of the whole /teams page.
 *
 * Every pit has a board with the subteams down one side and names written
 * against them, and the useful thing about that board is the lines with
 * nothing next to them. The catalog is split into departments and an FRC
 * team into subteams, one for one, so the board is drawn for real: one row
 * per subteam, who from your team is on it, and how far the team has got.
 *
 * Rows, not a grid of cards, so the open ones fall out of the page in one
 * pass. A subteam with somebody on it has its light on; an open one is off.
 *
 * Server Component, no client JavaScript.
 */
export function SubteamBoard({ rows }: { rows: SubteamRow[] }) {
  return (
    <ul className="border-t border-line" aria-label="Subteam coverage across your team">
      {rows.map((row) => {
        const pct =
          row.lessonCount > 0
            ? clampPct((row.teamCompleted / row.lessonCount) * 100)
            : 0;
        const done = row.lessonCount > 0 && row.teamCompleted >= row.lessonCount;
        const gap = row.crew.length === 0;
        const label = subteamLabel(row.name);

        // Crew arrives sorted by lessons done, but a straight top-four cut can
        // hide the viewer in a big subteam, and "where am I on this" is half the
        // reason to look. Float yourself into the last visible slot.
        const meIdx = row.crew.findIndex((m) => m.isYou);
        const ordered =
          meIdx < 4
            ? row.crew
            : [
                ...row.crew.filter((_, k) => k !== meIdx).slice(0, 3),
                row.crew[meIdx],
                ...row.crew.filter((_, k) => k !== meIdx).slice(3),
              ];
        const shown = ordered.slice(0, 4);
        const overflow = Math.max(0, row.crew.length - shown.length);

        return (
          <li key={row.slug}>
            <Link
              href={`/guides/${row.slug}`}
              className="nudge group grid min-h-[76px] grid-cols-[12px_auto_minmax(0,1fr)_18px] items-center gap-x-4 gap-y-3 border-b border-line py-4 text-[var(--text)] no-underline transition-colors duration-[var(--m-out)] hover:bg-sunk/40 sm:grid-cols-[12px_minmax(0,1fr)_minmax(0,9rem)_10rem_18px] sm:gap-x-6"
              aria-label={
                gap
                  ? `${label}, nobody on your team has started it, 0 of ${row.lessonCount} lessons`
                  : `${label}, your team has finished ${row.teamCompleted} of ${row.lessonCount} lessons`
              }
            >
              <Led on={!gap} />

              {/* who the line is for. On a phone the name spans the first
                  line and who's on it sits beside the meter on the second,
                  so eleven rows don't run three lines each. */}
              <h3 className="h4 col-span-2 min-w-0 truncate sm:col-span-1">
                <span className={DRAW}>{label}</span>
              </h3>

              {/* who is on it */}
              <span className="col-start-2 row-start-2 flex min-w-0 items-center sm:col-start-auto sm:row-start-auto">
                {gap ? (
                  <span className="text-[14px] text-muted">Nobody yet</span>
                ) : (
                  <>
                    {shown.map((m, mi) => (
                      <span
                        key={m.userId}
                        className="relative -ml-2 rounded-full first:ml-0"
                        style={{ zIndex: shown.length - mi }}
                        title={`${m.name}, ${m.completed} ${m.completed === 1 ? "lesson" : "lessons"}`}
                      >
                        <Avatar
                          name={m.name}
                          seed={m.userId}
                          // Spotting yourself in a fifteen-person stack matters
                          // more than the stack looking uniform, so your own
                          // mark is the one ringed in green.
                          className={`h-8 w-8 text-[11px] ring-2 ${m.isYou ? "ring-go" : "ring-surface"}`}
                        />
                      </span>
                    ))}
                    {overflow > 0 && (
                      <span className="avatar relative -ml-2 h-8 w-8 text-[11px] ring-2 ring-surface">
                        +{overflow}
                      </span>
                    )}
                  </>
                )}
              </span>

              {/* how far the team has got */}
              <span className="col-span-2 col-start-3 row-start-2 block min-w-0 sm:col-span-1 sm:col-start-auto sm:row-start-auto">
                <span className="flex items-baseline justify-between gap-2 text-[13px]">
                  <span className="text-muted">{done ? "All done" : "Lessons"}</span>
                  <b className="font-medium tabular-nums">
                    {row.teamCompleted} of {row.lessonCount}
                  </b>
                </span>
                <span className="meter mt-1.5 block" aria-hidden="true">
                  <span className="meter__bar" style={{ width: `${pct}%` }} />
                </span>
              </span>

              <Arrow className="col-start-4 row-start-1 text-muted sm:col-start-auto sm:row-start-auto" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The whole team's shape in one line: a pip per subteam, green when somebody
 * is on it and empty when nobody is. It is the sheet below compressed to
 * eleven marks, so the gaps are countable before a word is read.
 *
 * Decorative and `aria-hidden`. The sheet below is the accessible version, and
 * the covered / total figure is always printed next to this.
 */
export function SubteamMeter({ rows }: { rows: SubteamRow[] }) {
  return (
    <span
      className="pips"
      style={{ "--pips": rows.length } as CSSProperties}
      aria-hidden="true"
    >
      {rows.map((r) => (
        <i key={r.slug} className={r.crew.length ? "is-on" : undefined} />
      ))}
    </span>
  );
}
