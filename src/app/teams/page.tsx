import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { loadTeamSheet } from "@/lib/app/team";
import { ShareButton } from "@/components/share-button";
import { pluralize } from "@/lib/utils";
import {
  SubteamBoard,
  SubteamMeter,
  type SubteamRow,
} from "@/components/team/subteam-board";
// From its own plain module, NOT from the "use client" board: a Server
// Component cannot call a function exported by a client module.
import { subteamLabel } from "@/components/team/subteam-label";
import { SubteamGapCard } from "@/components/team/subteam-gap-card";
import { TeamInvite } from "@/components/team/team-invite";
import { EnterTitle } from "@/components/motion/primitives";
import { EmptyState } from "@/components/ui/empty-state";
import { Still } from "@/components/ui/still";
import { Arrow, CheckCircle } from "@/components/ui/icons";
import { Roster, type RosterMember } from "./_roster";
import { CrewPanel, type CrewMember } from "./_crew-panel";
import { MemberProgress, type ProgressMember } from "./_member-progress";

export const metadata: Metadata = {
  title: "My Team",
  description:
    "See your whole FRC team's progress. Everyone who signs up with your team number is grouped automatically.",
  robots: { index: false, follow: false },
};

/**
 * /teams: the team sheet.
 *
 * A member comes here to answer three questions in order: who else from my
 * team is here, which subteams has nobody picked up, and how do I get more
 * people in. The page is laid out in exactly that order, one section each,
 * and the middle question gets the most room because it's the only one that
 * ends in somebody doing something.
 */
export default async function TeamsPage() {
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/teams");

  if (!profile?.team_number) return <NoTeamNumber />;

  return renderTeam(profile.team_number, user.id, profile.username);
}

/* ------------------------------------------------------------------ */
/*  No team number on the profile yet                                  */
/* ------------------------------------------------------------------ */

/**
 * There is no team to draw, so the page is one ask and one button, beside
 * the lit 5835 robot. Nothing is faked: an empty roster and four zeroed
 * figures would be a report on a team that doesn't exist yet.
 */
function NoTeamNumber() {
  return (
    <section className="enter page lg:flex lg:min-h-[calc(100svh-var(--nav))] lg:items-center">
      <div className="wrap g12 items-center gap-y-12">
        <div className="col-span-6 max-lg:col-span-12">
          <EnterTitle className="h1 max-w-[13ch]">Put your team number on your profile</EnterTitle>
          <p className="lead mt-6" data-enter-item="1">
            It&rsquo;s the number you already use at every event. Everyone who
            signs up with it lands on the same team sheet: no codes, no invites
            to accept, no admin.
          </p>
          <ul className="mt-8 grid gap-3 text-[16px]" data-enter-item="2">
            {[
              "Who on your team is here, and how far each of them has got",
              "Which of the 11 subteams nobody has picked up yet",
              "One link and one QR code for pulling the rest of them in",
            ].map((t) => (
              <li key={t} className="flex items-start gap-3">
                <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-go-ink" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
          <div className="mt-10" data-enter-item="3">
            <Link href="/settings" className="btn btn--go">
              Add your team number
              <Arrow />
            </Link>
          </div>
        </div>

        <div
          className="col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1"
          data-enter-media
          data-enter-photo
        >
          <Still
            name="robotOnField"
            ratio="4 / 3"
            preload
            sizes="(min-width: 1024px) 40vw, 100vw"
          />
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  The sheet                                                          */
/* ------------------------------------------------------------------ */

async function renderTeam(
  teamNumber: number,
  uid: string,
  username: string | null
) {
  // Shared with the app's GET /api/app/team (src/lib/app/team.ts), so the
  // sheet here and the team screen in the app always show the same numbers.
  const {
    totalLessons,
    members,
    referralCount,
    coverage,
    deptProgress,
    totalCompleted,
    totalNeeded,
    avgPct,
    claimedSubteams: claimedCount,
    lessonsCovered: distinctDone,
    hiddenMembers,
  } = await loadTeamSheet(teamNumber, uid);

  const rosterMembers: RosterMember[] = members.map((m) => ({
    userId: m.userId,
    name: m.name,
    username: m.username,
    xp: m.xp,
    completed: m.completed,
    lastActive: m.lastActive,
    isYou: m.userId === uid,
  }));

  const crewMembers: CrewMember[] = rosterMembers.map((m) => ({
    userId: m.userId,
    name: m.name,
    isYou: m.isYou,
  }));

  // Departments ARE subteams, so this is the one team view a member can act
  // on. Only usernames cross the boundary (avatars are initials drawn from
  // them): the coverage query never opens the profiles table at all.
  const byId = new Map(rosterMembers.map((m) => [m.userId, m]));
  const progressMembers: ProgressMember[] = rosterMembers.map((m) => ({
    userId: m.userId,
    name: m.name,
    isYou: m.isYou,
    completed: m.completed,
    depts: deptProgress[m.userId] ?? [],
  }));
  const subteamRows: SubteamRow[] = coverage.map((c) => ({
    slug: c.slug,
    name: c.name,
    lessonCount: c.lessonCount,
    teamCompleted: c.teamCompleted,
    crew: c.members.flatMap((cm) => {
      const r = byId.get(cm.userId);
      return r
        ? [
            {
              userId: r.userId,
              name: r.name,
              completed: cm.completed,
              isYou: r.isYou,
            },
          ]
        : [];
    }),
  }));

  // `claimedCount` and `distinctDone` (distinct lessons the team has finished
  // between them) come from the shared loader above.
  const gapRows = subteamRows.filter((r) => r.crew.length === 0);
  const solo = members.length <= 1;

  const tally: { figure: string; label: string }[] = [
    {
      figure: String(members.length),
      label: members.length === 1 ? "Member" : "Members",
    },
    {
      figure: `${claimedCount} of ${subteamRows.length}`,
      label: "Subteams claimed",
    },
    {
      figure: totalCompleted.toLocaleString(),
      label: "Lessons finished, counting everyone",
    },
    { figure: `${avgPct}%`, label: "Average through the catalogue" },
  ];

  return (
    <>
      {/* ===================== HERO =====================
          The team and its figures on the left, the crew frame on the right. */}
      <section className="enter page">
        <div className="wrap g12 items-center gap-y-12">
          <div className="col-span-7 max-lg:col-span-12">
            <EnterTitle className="h1">{`Team ${teamNumber}`}</EnterTitle>
            <p className="lead mt-6" data-enter-item="1">
              {solo
                ? `You're the only one from ${teamNumber} here so far. All ${subteamRows.length} subteams are below: what you've covered, and what's still open.`
                : `Everyone who signed up with team ${teamNumber} is on this sheet, with all ${subteamRows.length} subteams below, so you can see who's on what and what nobody has picked up.`}
            </p>
            <div className="mt-10 flex flex-wrap gap-3" data-enter-item="2">
              <Link href="/guides" className="btn btn--go">
                Open the guides
                <Arrow />
              </Link>
              <Link href="#subteams" className="btn btn--line">
                {gapRows.length > 0 ? "See what's open" : "See who's on what"}
              </Link>
            </div>
          </div>

          <div
            className="col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1"
            data-enter-media
          >
            <CrewPanel
              teamNumber={teamNumber}
              avgPct={avgPct}
              totalCompleted={totalCompleted}
              totalNeeded={totalNeeded}
              memberCount={members.length}
              members={crewMembers}
            />
          </div>
        </div>

        {/* THE TALLY: four figures ruled across the page, not four cards. */}
        <div className="wrap mt-16">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-8 border-t border-line pt-8 lg:grid-cols-4">
            {tally.map((t) => (
              <div key={t.label} className="flex flex-col-reverse gap-2.5">
                <dt className="label">{t.label}</dt>
                <dd className="num num--xl">{t.figure}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ================= INVITE, FOR A TEAM OF ONE =================
          Most teams here are exactly one person, and for that person a
          roster is a list of themselves. So on a team of one the invite runs
          right under the hero: an offer, not a report that nobody else
          showed up. On a team with a crew it stays at the bottom. */}
      {solo && username ? (
        <section id="invite" className="section--tight">
          <div className="wrap">
            <TeamInvite
              username={username}
              teamNumber={teamNumber}
              referralCount={referralCount}
              tone="solo"
            />
          </div>
        </section>
      ) : null}

      {/* ===================== COVERAGE =====================
          A named, checkable gap ("nobody is on Electrical") is a specific
          person to go and ask, and it reads the same on a team of one. */}
      <section id="subteams" className="section--tight" aria-labelledby="subteams-h">
        <div className="wrap">
          <div className="sechead">
            <h2 id="subteams-h" className="h2">
              Subteam coverage
            </h2>
            <div>
              <p className="lead">
                {claimedCount} of {subteamRows.length} subteams have somebody from{" "}
                {teamNumber} on them
                {gapRows.length > 0
                  ? ". The ones with the light off are open."
                  : ", which is the whole robot covered."}
              </p>
              {/* Distinct lessons, worded apart from the tally: that one sums
                  every member, this one counts each lesson once however many
                  people finished it. */}
              <p className="small mt-3">
                Covers {distinctDone.toLocaleString()} of {totalLessons.toLocaleString()} lessons
              </p>
            </div>
          </div>

          <SubteamMeter rows={subteamRows} />

          <div className="mt-8">
            <SubteamGapCard
              teamNumber={teamNumber}
              username={username}
              gaps={gapRows.map((r) => subteamLabel(r.name))}
              coveredCount={claimedCount}
              totalSubteams={subteamRows.length}
              soloMember={solo}
              teamCompleted={distinctDone}
              totalLessons={totalLessons}
            />
          </div>

          <div className="mt-10">
            <SubteamBoard rows={subteamRows} />
          </div>
        </div>
      </section>

      {/* ===================== ROSTER ===================== */}
      {/* The heading is a rail on columns 1 to 4 at 1280+ and the sheet
          fills 5 to 12, so the table meets the wrap's right edge without
          stretching its figures a hand's width from the names. */}
      <section className="section--tight" aria-labelledby="roster-h">
        <div className="wrap g12 items-start gap-y-10">
          <div className="col-span-4 max-xl:col-span-12 xl:sticky xl:top-[calc(var(--nav)+24px)]">
            <h2 id="roster-h" className="h2">
              {solo ? "Where you're at" : "Who is furthest along"}
            </h2>
            <div className="mt-5">
              <p className="lead">
                {solo
                  ? `One row, for now. Anyone who signs up with ${teamNumber} lands here on their own, ranked by lessons finished.`
                  : "Ranked by lessons finished. Your own row has the green light."}
              </p>
              <p className="small mt-3">
                {pluralize(members.length, "member")}
                {/* Blocked teammates are left off the whole sheet
                    (src/lib/app/team.ts), so the counts above add up to the
                    rows below. This says so rather than look like a miscount. */}
                {hiddenMembers > 0
                  ? hiddenMembers === 1
                    ? ", plus 1 you blocked, not shown"
                    : `, plus ${hiddenMembers} you blocked, not shown`
                  : ""}
              </p>
            </div>
          </div>

          <div className="col-span-8 col-start-5 min-w-0 max-xl:col-span-12 max-xl:col-start-1">
            {members.length === 0 ? (
              <EmptyState title="You're the first one here">
                Tell your teammates to sign up with team {teamNumber} and they
                appear on this sheet on their own.
              </EmptyState>
            ) : (
              <Roster members={rosterMembers} totalLessons={totalLessons} />
            )}
          </div>
        </div>
      </section>

      {/* ===================== EACH PERSON'S PROGRESS =====================
          The roster says who is furthest along overall; this says where. One
          fold per teammate, your own open. */}
      {members.length > 0 && (
        <section id="progress" className="section--tight" aria-labelledby="progress-h">
          <div className="wrap g12 items-start gap-y-10">
            <div className="col-span-4 max-xl:col-span-12 xl:sticky xl:top-[calc(var(--nav)+24px)]">
              <h2 id="progress-h" className="h2">
                Each person&rsquo;s progress
              </h2>
              <p className="lead mt-5">
                Each little bar is one department. Open a name to see where they
                are and what&rsquo;s next.
              </p>
            </div>
            <div className="col-span-8 col-start-5 min-w-0 max-xl:col-span-12 max-xl:col-start-1">
              <MemberProgress members={progressMembers} />
            </div>
          </div>
        </section>
      )}

      {/* ===================== INVITE =====================
          TeamInvite hands out ONE url across its copy control, its share
          sheet, its QR and the printable handout, so a signup from any of
          them is credited to the same person and stamped `via=team-invite`.
          (The gap card above still emits a bare `?ref=` with no `&via=`:
          attributed, just not surface-tagged.)

          Rendered here only when it isn't already up under the hero, so a
          solo member never gets the same panel twice. */}
      {!solo || !username ? (
        <section className="section--tight">
          <div className="wrap">
            {username ? (
              <TeamInvite
                username={username}
                teamNumber={teamNumber}
                referralCount={referralCount}
              />
            ) : (
              <UnattributedInvite teamNumber={teamNumber} />
            )}
          </div>
        </section>
      ) : null}
    </>
  );
}

/**
 * Fallback for the handful of accounts with no username yet. There is no
 * `?ref=` to build a referral link from, so this can only send a plain signup
 * link, and no QR or handout: both would print a code that credits nobody.
 * Everyone else gets the real TeamInvite above.
 */
function UnattributedInvite({ teamNumber }: { teamNumber: number }) {
  return (
    <div className="card flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between sm:gap-10">
      <div className="min-w-0">
        <h2 className="h3">Grow the crew</h2>
        <p className="mt-3 max-w-[60ch] text-[15px] leading-[1.55] text-muted">
          Anyone who signs up with team {teamNumber} joins this sheet on their
          own: no codes, no setup.{" "}
          <Link href="/settings" className="link">
            Pick a username
          </Link>{" "}
          and the link starts crediting you the +25 XP too.
        </p>
      </div>
      <div className="shrink-0">
        <ShareButton
          variant="brand"
          label="Share invite"
          text={`Join our FRC team on LearnFRC. Sign up with team ${teamNumber} and we can track each other's progress and learn together:`}
          url="https://learnfrc.com/signup"
        />
      </div>
    </div>
  );
}
