"use client";

import * as React from "react";
import { Segmented } from "@/components/ui/segmented";
import { EmptyState } from "@/components/ui/empty-state";
import { Led } from "@/components/ui/led";
import { Podium, LeaderTable, YouChip, type PodiumEntry } from "./podium";

export type TeamRow = {
  rank: number;
  team_number: number;
  totalXp: number;
  members: number;
  avgXp: number;
};

const TABS = [
  { key: "week", label: "This week" },
  { key: "all", label: "All time" },
  { key: "team", label: "Teams" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const BOARD_TITLE: Record<TabKey, string> = {
  week: "Ranks 4 and down, this week",
  all: "Ranks 4 and down, all time",
  team: "Every team on the board",
};

/** What the open individual board is ranked by, printed under the switch. */
const BOARD_NOTE: Record<Exclude<TabKey, "team">, string> = {
  week: "Ranked by XP earned in the last 7 days, so a week of work beats a year of it.",
  all: "Ranked by every point of XP earned since the account was made.",
};

const TEAM_VIEWS = [
  { key: "total", label: "Total XP" },
  { key: "avg", label: "XP per member" },
] as const;
type TeamViewKey = (typeof TEAM_VIEWS)[number]["key"];

/**
 * The board, with three ways to read it.
 *
 * The only client boundary on this page, and it exists for one reason: which
 * of the three standings you are looking at. Everything the tabs reveal is
 * server-rendered data handed down as props, so switching a tab changes what
 * is mounted, not what is fetched.
 *
 * The switch is the Pit Lane segmented control: a white pill that springs to
 * the view you pick, with arrow keys, Home and End. Tab and panel ids are the
 * same as before (`lb-tab-week`, `lb-panel-week`...).
 *
 * The Teams board has a second choice, what to rank teams by. It sits in the
 * rail under the switch as two filter chips, not as a second segmented
 * control beside the first, so there is one switch on the screen and the
 * choice reads as a setting of the board it changes.
 */
export function LeaderboardTabs({
  head,
  weekly,
  allTime,
  teams,
  teamsPerMember,
  minTeamMembers,
  userTeam = null,
}: {
  /** The section's heading and lead, set in the rail above the switch. */
  head?: React.ReactNode;
  weekly: PodiumEntry[];
  allTime: PodiumEntry[];
  /** Teams by combined XP. Both boards arrive already ranked from the server. */
  teams: TeamRow[];
  /** The same teams by XP per member, minus the ones under the minimum. */
  teamsPerMember: TeamRow[];
  /** Stated in the UI, not just applied. Comes from TEAM_MIN_MEMBERS. */
  minTeamMembers: number;
  userTeam?: number | null;
}) {
  const [tab, setTab] = React.useState<TabKey>("week");
  const [teamView, setTeamView] = React.useState<TeamViewKey>("total");
  const perMember = teamView === "avg";

  // At 1280+ the heading and the switch are a rail on columns 1 to 4 that
  // stays in view down a 50-row board, and the board fills 5 to 12, so the
  // section meets both edges of the wrap. Below that they stack.
  return (
    <div className="g12 items-start gap-y-10">
      <div className="col-span-4 max-xl:col-span-12 xl:sticky xl:top-[calc(var(--nav)+24px)]">
        {head}
        <Segmented
          id="lb-tab"
          label="Leaderboard views"
          className={head ? "mt-8 max-w-[440px]" : "max-w-[440px]"}
          value={tab}
          onChange={(v) => setTab(v as TabKey)}
          options={TABS.map((t) => ({ value: t.key, label: t.label, controls: `lb-panel-${t.key}` }))}
        />
        {tab !== "team" && <p className="small mt-4 max-w-[46ch]">{BOARD_NOTE[tab]}</p>}
        {tab === "team" && teams.length > 0 && (
          <div className="mt-6">
            <p className="label" id="lb-team-by">
              Rank teams by
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2" role="group" aria-labelledby="lb-team-by">
              {TEAM_VIEWS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  id={`lb-team-tab-${t.key}`}
                  className="chip"
                  aria-pressed={teamView === t.key}
                  aria-controls="lb-team-panel"
                  onClick={() => setTeamView(t.key)}
                >
                  <Led size="sm" />
                  {t.label}
                </button>
              ))}
            </div>
            <p className="small mt-4 max-w-[46ch]">
              {perMember
                ? `Ranked by XP per member, so a team of 10 can beat a team of 100. Teams under ${minTeamMembers} members are left off: below that, one person's score is the whole ranking.`
                : "Ranked by the combined XP of everyone signed up with that team number."}
            </p>
          </div>
        )}
      </div>

      <div className="col-span-8 col-start-5 min-w-0 max-xl:col-span-12 max-xl:col-start-1">
        {tab === "team" ? (
          <div
            role="tabpanel"
            id="lb-panel-team"
            aria-labelledby="lb-tab-team"
            tabIndex={0}
            className="rounded-m"
          >
            <TeamBoard
              teams={teams}
              teamsPerMember={teamsPerMember}
              minTeamMembers={minTeamMembers}
              userTeam={userTeam}
              perMember={perMember}
            />
          </div>
        ) : (
          <div
            role="tabpanel"
            id={`lb-panel-${tab}`}
            aria-labelledby={`lb-tab-${tab}`}
            tabIndex={0}
            className="rounded-m"
          >
            <IndividualBoard
              key={tab}
              title={BOARD_TITLE[tab]}
              entries={tab === "week" ? weekly : allTime}
              empty={
                tab === "week"
                  ? {
                      title: "Nobody has earned XP this week yet",
                      body: "Finish one lesson and the top of this board is yours.",
                    }
                  : { title: "No learners on the board yet", body: "Finish a lesson to be the first." }
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}

function IndividualBoard({
  entries,
  empty,
  title,
}: {
  entries: PodiumEntry[];
  empty: { title: string; body: string };
  title: string;
}) {
  if (!entries.length) return <EmptyState title={empty.title}>{empty.body}</EmptyState>;
  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);

  return (
    <>
      <Podium entries={podium} />
      {rest.length > 0 && (
        <div className="mt-6">
          <LeaderTable entries={rest} caption={title} />
        </div>
      )}
    </>
  );
}

function TeamBoard({
  teams,
  teamsPerMember,
  minTeamMembers,
  userTeam,
  perMember,
}: {
  teams: TeamRow[];
  teamsPerMember: TeamRow[];
  minTeamMembers: number;
  userTeam: number | null;
  /** Which ranking the rail's chips picked: XP per member, or total XP. */
  perMember: boolean;
}) {
  // Same aggregated rows either way, ranked server-side across the full set of
  // teams, so rank 1 always means "first on the board you are looking at".
  const rows = perMember ? teamsPerMember : teams;

  if (!teams.length)
    return (
      <EmptyState title="No teams on the board yet">
        Put your team number in settings and yours is the first.
      </EmptyState>
    );

  return (
    <>
      <div id="lb-team-panel">
        {rows.length === 0 ? (
          <EmptyState title="Nothing to rank yet">
            {`No team has ${minTeamMembers} or more members signed up yet. Get your teammates to add your team number in settings and yours shows up here.`}
          </EmptyState>
        ) : (
          <div className="card card--flush">
            <div className="scroll-x">
              <table className="table table--boxed">
                <caption className="label px-5 pb-3 pt-4 text-left">
                  {perMember ? "Teams by XP per member" : "Teams by total XP"}
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="w-14 sm:w-[4.5rem]">
                      Rank
                    </th>
                    <th scope="col">Team</th>
                    <th scope="col" className="num-col hidden sm:table-cell">
                      Members
                    </th>
                    <th scope="col" className="num-col">
                      {perMember ? "XP per member" : "Total XP"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => {
                    const mine = t.team_number === userTeam;
                    return (
                      <tr key={t.team_number} className={mine ? "bg-sunk/60" : undefined}>
                        {/* Flush under "Rank"; your team's light is the
                            Yours chip beside its number. */}
                        <td>
                          <span className="num text-[16px]">{t.rank}</span>
                        </td>
                        <td>
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">Team {t.team_number}</span>
                            {mine && <YouChip label="Yours" />}
                          </span>
                          {/* The figure this view is NOT ranking by. Both show in
                              both views, so switching re-orders the board without
                              ever looking like different data. */}
                          <span className="small block">
                            {perMember
                              ? `${t.totalXp.toLocaleString()} XP in total`
                              : `${t.avgXp.toLocaleString()} XP per member`}
                          </span>
                        </td>
                        <td className="num-col hidden sm:table-cell">{t.members}</td>
                        <td className="num-col font-medium">
                          {(perMember ? t.avgXp : t.totalXp).toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
