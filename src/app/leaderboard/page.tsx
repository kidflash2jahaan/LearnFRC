import type { Metadata } from "next";
import Link from "next/link";
import { type PodiumEntry } from "@/components/leaderboard/podium";
import { LeaderboardTabs } from "@/components/leaderboard/leaderboard-tabs";
import { InviteCard } from "@/components/leaderboard/invite-card";
import { EnterTitle } from "@/components/motion/primitives";
import { EmptyState } from "@/components/ui/empty-state";
import { PhotoBand } from "@/components/ui/photo-band";
import { Arrow } from "@/components/ui/icons";
import {
  getLeaderboard,
  getWeeklyLeaderboard,
  getTeamLeaderboard,
  getReferralCount,
  getXpTotals,
  TEAM_MIN_MEMBERS,
  type WeeklyEntry,
} from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { blockedSetFor, withoutBlockedIds } from "@/lib/app/blocks";
import type { Profile } from "@/lib/types";
import { ChampionPanel } from "./_champion-panel";

export const metadata: Metadata = {
  // The root template appends " · LearnFRC", so don't repeat it here.
  title: "Leaderboard",
  description:
    "See the top FRC learners climbing the ranks. Earn XP, level up, and represent your team on the global LearnFRC leaderboard.",
  alternates: { canonical: "/leaderboard" },
  // This page lists usernames and team numbers of learners, many of whom are
  // minors. It's user-generated personal data with no search value, so keep it
  // out of the index entirely while leaving links crawlable.
  robots: {
    index: false,
    follow: true,
    googleBot: { index: false, follow: true },
  },
};

// Public surfaces never show real names: learners are identified by username
// only. Real names live in private views (dashboard, settings, certificate).
// Every account has a username (the database fills one in), so there is no
// stand-in name to print.
function displayName(p: Profile): string {
  return p.username ?? "";
}

function toEntry(
  p: Profile & { lessons: number },
  rank: number,
  currentUserId: string | null
): PodiumEntry {
  const xp = p.xp ?? 0;
  return {
    id: p.id,
    rank,
    name: displayName(p),
    username: p.username,
    teamNumber: p.team_number,
    role: p.role || "student",
    xp,
    level: Math.floor(xp / 100) + 1,
    lessons: p.lessons,
    isYou: currentUserId != null && p.id === currentUserId,
  };
}

function toWeeklyEntry(
  p: WeeklyEntry,
  rank: number,
  currentUserId: string | null
): PodiumEntry {
  return {
    id: p.id,
    rank,
    name: displayName(p),
    username: p.username,
    teamNumber: p.team_number,
    role: p.role || "student",
    xp: p.weeklyXp,
    level: Math.floor((p.xp ?? 0) / 100) + 1,
    lessons: p.weeklyLessons,
    isYou: currentUserId != null && p.id === currentUserId,
  };
}

/**
 * /leaderboard: who is winning, and where am I.
 *
 * Three screens, one idea each. The hero answers "who is on top" with the
 * all-time top three beside the heading. The board is the full standing
 * with its three springy views (this week, all time, teams), where your own
 * row carries the green light. The close is the one dark photo band: how a
 * name gets onto the board, with the site-wide totals.
 */
export default async function LeaderboardPage() {
  const [profiles, weekly, teams, xpTotals, { user, profile }] =
    await Promise.all([
      getLeaderboard(50),
      getWeeklyLeaderboard(50),
      getTeamLeaderboard(50),
      getXpTotals(),
      getSession(),
    ]);

  const uid = user?.id ?? null;
  const [referralCount, blocked] = await Promise.all([
    uid ? getReferralCount(uid) : Promise.resolve(0),
    blockedSetFor(uid),
  ]);
  // Ranked first, then anyone the viewer blocked is taken out
  // (src/lib/app/blocks.ts), so everyone else keeps the rank they earned and a
  // block never moves anybody up the board.
  const allTimeRanked = profiles.map((p, i) => toEntry(p, i + 1, uid));
  const weeklyRanked = weekly.map((p, i) => toWeeklyEntry(p, i + 1, uid));
  const allTimeEntries = withoutBlockedIds(allTimeRanked, blocked, (e) => e.id);
  const weeklyEntries = withoutBlockedIds(weeklyRanked, blocked, (e) => e.id);
  const hiddenCount = Math.max(
    allTimeRanked.length - allTimeEntries.length,
    weeklyRanked.length - weeklyEntries.length
  );
  // Site-wide totals across all learners, so the band matches the admin panel.
  const totalXp = xpTotals.totalXp;

  const hasBoard = allTimeEntries.length > 0;
  const top3 = allTimeEntries.slice(0, 3);

  return (
    <>
      {/* ===================== HERO =====================
          Words on seven columns, the current all-time standing on five.
          Under 1024 both go full width, the standing second. */}
      <section className="enter page pb-[clamp(40px,5vw,64px)]">
        <div className="wrap g12 items-center gap-y-12">
          <div className="col-span-7 max-lg:col-span-12">
            <EnterTitle className="h1">
              Every lesson you finish moves you up this board
            </EnterTitle>
            <p className="lead mt-6" data-enter-item="1">
              Every 100 XP is a level. There&rsquo;s a board for the last 7
              days, one for all time, and one for teams. Reading stays free
              either way.
            </p>
            <div className="mt-10 flex flex-wrap gap-3" data-enter-item="2">
              <Link href="/guides" className="btn btn--go">
                Open the guides
                <Arrow />
              </Link>
              {!user && (
                <Link href="/signup" className="btn btn--line">
                  Create a free account
                </Link>
              )}
            </div>
          </div>

          <div
            className="col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1"
            data-enter-media
          >
            {hasBoard ? (
              <ChampionPanel top3={top3} />
            ) : (
              <EmptyState
                title="Nobody is on the board yet"
                action={
                  <Link href="/guides" className="btn btn--line btn--sm">
                    Read lesson one
                  </Link>
                }
              >
                Finish one lesson and pass its quiz, and your name goes at the
                top.
              </EmptyState>
            )}
          </div>
        </div>
      </section>

      {/* ===================== THE BOARD ===================== */}
      {hasBoard && (
        <section className="section--tight" aria-labelledby="board-h">
          <div className="wrap">
            {user && profile?.username && (
              <div className="mb-16">
                <InviteCard
                  username={profile.username}
                  count={referralCount}
                  via="leaderboard"
                />
              </div>
            )}

            {/* The heading, lead and switch are one rail beside the board
                at 1280+, so the board runs to the wrap's right edge instead
                of stopping short under an empty column. */}
            <LeaderboardTabs
              head={
                <>
                  <h2 id="board-h" className="h2">
                    The full board
                  </h2>
                  <p className="lead mt-5">
                    The week that&rsquo;s running now, everything ever earned,
                    or the team standing. Your own row has the green light.
                  </p>
                  {hiddenCount > 0 && (
                    <p className="small mt-3">
                      {hiddenCount === 1
                        ? "1 account you blocked is left off, so a rank can skip a number."
                        : `${hiddenCount} accounts you blocked are left off, so a rank can skip a number.`}
                    </p>
                  )}
                </>
              }
              weekly={weeklyEntries}
              allTime={allTimeEntries}
              teams={teams.byTotal}
              teamsPerMember={teams.byMember}
              minTeamMembers={TEAM_MIN_MEMBERS}
              userTeam={profile?.team_number ?? null}
            />
          </div>
        </section>
      )}

      {/* ===================== THE CLOSE =====================
          The one dark band on the page: how a name gets onto the board, and
          how many people it's already on. Plain ink: no still has anything
          to do with XP or a ranking. Joins the footer. */}
      <PhotoBand
        name={null}
        labelledBy="xp-h"
        flushFoot
        aside={
          /* "Learners" alone would read as the size of the site. getXpTotals
             counts profiles with xp > 0, so the label says exactly that. */
          <dl className="grid grid-cols-2 gap-6 border-t border-[var(--line)] pt-7 max-lg:mt-5">
            <div className="flex flex-col-reverse gap-2.5">
              <dt className="label">
                {xpTotals.learners === 1 ? "Learner" : "Learners"} who have earned XP
              </dt>
              <dd className="num num--xl">{xpTotals.learners.toLocaleString()}</dd>
            </div>
            <div className="flex flex-col-reverse gap-2.5">
              <dt className="label">XP earned</dt>
              <dd className="num num--xl">{totalXp.toLocaleString()}</dd>
            </div>
          </dl>
        }
      >
        <h2 id="xp-h" className="h2">
          Finish a lesson, pass its quiz, earn the XP
        </h2>
        <p className="lead mt-5">
          That&rsquo;s the only way onto this board, and there&rsquo;s nothing
          to buy. Start with whichever department your team is worst at.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href="/guides" className="btn btn--go">
            Pick a department
            <Arrow />
          </Link>
        </div>
      </PhotoBand>
    </>
  );
}
