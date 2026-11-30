"use client";

import * as React from "react";
import Link from "next/link";
import { Segmented } from "@/components/ui/segmented";
import { Led } from "@/components/ui/led";
import { Arrow } from "@/components/ui/icons";

/**
 * The leaderboard switch on the dashboard: This week, All time, Teams. Each
 * board shows the one row the dashboard knows for certain, yours, and says
 * plainly when you're not on that board yet. No invented neighbours: the full
 * boards live on /leaderboard, one link away.
 *
 * A row on a board is a solid line with its LED lit; a row that isn't on the
 * board yet is dashed with its LED off, the same language as every empty
 * state on the site.
 */
export function BoardTabs({
  xp,
  weekLessons,
  teamNumber,
  teamMembers,
}: {
  xp: number;
  /** Distinct lessons cleared in the last 7 days (the weekly board's window). */
  weekLessons: number;
  teamNumber: number | null;
  /** Accounts that list this team number, including this one. */
  teamMembers: number;
}) {
  const [tab, setTab] = React.useState("week");

  const panels: Record<string, { on: boolean; who: string; value: string; note: React.ReactNode }> = {
    week: {
      on: weekLessons > 0,
      who: "You",
      value: `${weekLessons} ${weekLessons === 1 ? "lesson" : "lessons"}`,
      note:
        weekLessons > 0
          ? "Counted over the last 7 days, the same window as the weekly board."
          : "Clear a quiz this week to get on the weekly board.",
    },
    all: {
      on: xp > 0,
      who: "You",
      value: `${xp.toLocaleString()} XP`,
      note: "Every quiz you clear adds to your all-time total.",
    },
    teams: {
      on: teamNumber != null,
      who: teamNumber != null ? `Team ${teamNumber}` : "Your team",
      value: teamNumber != null ? `${teamMembers} on LearnFRC` : "No team yet",
      note:
        teamNumber == null ? (
          <>
            <Link href="/settings" className="link">
              Add your team number
            </Link>{" "}
            to see your team on the team board.
          </>
        ) : teamMembers <= 1 ? (
          `You're the only one from team ${teamNumber} here so far.`
        ) : (
          `${teamMembers} accounts on LearnFRC list team ${teamNumber}.`
        ),
    },
  };

  const options = [
    { value: "week", label: "This week", controls: "lb-week" },
    { value: "all", label: "All time", controls: "lb-all" },
    { value: "teams", label: "Teams", controls: "lb-teams" },
  ];

  return (
    <div>
      <Segmented id="dash-lb" label="Leaderboard" options={options} value={tab} onChange={setTab} />

      {options.map((o) => {
        const p = panels[o.value];
        return (
          <div
            key={o.value}
            role="tabpanel"
            id={o.controls}
            aria-labelledby={`dash-lb-${o.value}`}
            hidden={tab !== o.value}
            className="pt-4"
          >
            <div
              className={`grid min-h-[48px] grid-cols-[12px_minmax(0,1fr)_auto] items-center gap-3 rounded-[12px] border px-3.5 ${
                p.on ? "border-line is-on" : "border-dashed border-line-strong"
              }`}
            >
              <Led />
              <span className="truncate font-medium">{p.who}</span>
              <span className="text-[14px] text-muted">{p.value}</span>
            </div>
            <p className="small mt-3">{p.note}</p>
          </div>
        );
      })}

      <Link href="/leaderboard" className="tlink mt-2 text-[15px]">
        <span>Open the leaderboard</span>
        <Arrow />
      </Link>
    </div>
  );
}
