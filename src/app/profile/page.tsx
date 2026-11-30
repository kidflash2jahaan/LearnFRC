import Link from "next/link";
import { redirect } from "next/navigation";
import { needsUsernameStep, usernameStepHref } from "@/lib/usernames";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getCompletedLessonIds, getReferralCount } from "@/lib/queries";
import type { Achievement } from "@/lib/types";
import { EmptyState } from "@/components/ui/empty-state";
import { Led } from "@/components/ui/led";
import { Arrow } from "@/components/ui/icons";
import { IdentityCard } from "./_identity-card";

/**
 * Your own profile: the page you look yourself up on.
 *
 * Three quiet sections: who you are (the header, with your level, XP and
 * lessons beside it), everything on file (one table, every figure once, with
 * where each one comes from), and your badges as a list you read down, an LED
 * lit on each one you've earned.
 *
 * Behaviour is unchanged: same auth gate, same handle gate, same three queries,
 * same referral count, same metadata.
 */

export const metadata = {
  title: "Your profile",
  description: "Your XP, level, completed lessons, and achievements on LearnFRC.",
  robots: { index: false, follow: false },
};

const ROLE_LABEL: Record<string, string> = {
  student: "Student",
  mentor: "Mentor",
  alum: "Alum",
  coach: "Coach",
  other: "Member",
};

function formatJoined(iso: string | null): string {
  if (!iso) return "Not recorded";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

export default async function ProfilePage() {
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/profile");
  // A generated username: choose or keep it first (src/lib/usernames.ts).
  if (needsUsernameStep(profile)) redirect(usernameStepHref("/profile"));

  const supabase = await createClient();

  // Own data: real completed-lesson count + earned achievements joined to catalog.
  const [completedIds, earnedRes, catalogRes] = await Promise.all([
    getCompletedLessonIds(user.id),
    supabase
      .from("user_achievements")
      .select("achievement_id, earned_at")
      .eq("user_id", user.id),
    supabase.from("achievements").select("*").order("sort_order"),
  ]);

  const lessonsCompleted = completedIds.size;
  const xp = profile?.xp ?? 0;
  const level = Math.floor(xp / 100) + 1;
  const intoLevel = xp % 100; // 0..99 XP toward next level
  const toNext = 100 - intoLevel;

  const catalog = (catalogRes.data as Achievement[] | null) ?? [];
  const earnedAtById = new Map<string, string>(
    (earnedRes.data ?? []).map((r) => [r.achievement_id as string, r.earned_at as string])
  );
  const achievements = catalog.map((a) => ({
    ...a,
    earned: earnedAtById.has(a.id),
    earnedAt: earnedAtById.get(a.id) ?? null,
  }));
  const earnedCount = achievements.filter((a) => a.earned).length;

  const displayName =
    profile?.full_name || profile?.username || user.email?.split("@")[0] || "You";
  const roleLabel = ROLE_LABEL[profile?.role ?? "student"] ?? "Member";
  const handle = profile?.username || "you";

  // How many teammates this member has recruited (shown only when > 0).
  const referralCount = await getReferralCount(user.id);

  // Every figure on this page, printed once. A table, because that is what a
  // spec sheet is, and because it lets the third column say what a bare number
  // never can: how the figure was arrived at.
  const sheet: { label: string; value: string; note: React.ReactNode }[] = [
    {
      label: "Total XP",
      value: xp.toLocaleString(),
      note: "10 XP a lesson, more on a streak",
    },
    {
      label: "Level",
      value: level.toLocaleString(),
      note: `${toNext} XP to level ${level + 1}`,
    },
    {
      label: "Lessons cleared",
      value: lessonsCompleted.toLocaleString(),
      note: (
        <Link href="/guides" className="link">
          Browse the lessons
        </Link>
      ),
    },
    {
      label: "Badges earned",
      value: `${earnedCount} of ${achievements.length}`,
      note: "The list below",
    },
    { label: "Role", value: roleLabel, note: "Set in Settings" },
    {
      label: "Team",
      value: profile?.team_number != null ? `${profile.team_number}` : "Not set",
      note:
        profile?.team_number != null ? (
          "Shown beside your name on the leaderboard"
        ) : (
          <Link href="/settings" className="link">
            Add it in Settings
          </Link>
        ),
    },
    {
      label: "Member since",
      value: formatJoined(profile?.created_at ?? null),
      note: "The day the account was made",
    },
    {
      label: "Username",
      value: `@${handle}`,
      note: profile?.username ? (
        <Link href={`/u/${profile.username}`} className="link">
          learnfrc.com/u/{profile.username}
        </Link>
      ) : (
        "Not set"
      ),
    },
  ];

  return (
    <>
      {/* ===================== WHO ===================== */}
      <section className="wrap page enter pb-0" aria-label="Your profile">
        <IdentityCard
          displayName={displayName}
          handle={handle}
          avatarSeed={profile?.username || user.email || undefined}
          roleLabel={roleLabel}
          teamNumber={profile?.team_number ?? null}
          joinedLabel={formatJoined(profile?.created_at ?? null)}
          bio={profile?.bio ?? null}
          level={level}
          xp={xp}
          lessonsCompleted={lessonsCompleted}
          actions={
            <nav aria-label="What you can change" className="flex flex-wrap items-center gap-3">
              <Link href="/settings" className="btn btn--go">
                Edit your profile
              </Link>
              {profile?.username && (
                <Link href={`/u/${profile.username}`} className="btn btn--line">
                  See your public page
                </Link>
              )}
              {referralCount > 0 && (
                <p className="small sm:ml-3">
                  <span className="num text-[17px] text-ink">{referralCount}</span>{" "}
                  {referralCount === 1
                    ? "teammate you brought in"
                    : "teammates you brought in"}
                </p>
              )}
            </nav>
          }
        />
        <p className="small mt-4 max-w-[52ch]">
          Your public page never shows your real name. Edit your name, team
          number, role and bio in Settings.
        </p>
      </section>

      {/* ===================== ON FILE ===================== */}
      <section className="wrap mt-[clamp(64px,8vw,112px)]" aria-labelledby="file-h">
        <div className="sechead">
          <h2 id="file-h" className="h3">
            Everything on file
          </h2>
          <p className="small">
            Every figure this account holds, once. Nothing here is shared with
            anyone unless you send them your username.
          </p>
        </div>

        <div className="card card--flush">
          {/* Wrapped, because a table is the one thing on this site that can be
              wider than the page it is on. */}
          <div className="scroll-x">
            {/* Under 640 the third column folds into the second (the note
                prints under its value), so the sheet fits a phone without
                sideways scrolling and nothing is cut off at the card edge. */}
            <table className="table table--boxed sm:min-w-[34rem]">
              <thead>
                <tr>
                  <th scope="col">Figure</th>
                  <th scope="col">Value</th>
                  <th scope="col" className="max-sm:hidden">
                    Where it comes from
                  </th>
                </tr>
              </thead>
              <tbody>
                {sheet.map((r) => (
                  <tr key={r.label}>
                    <th
                      scope="row"
                      className="border-b border-line py-3 text-[15px] font-normal text-muted max-sm:align-top"
                    >
                      {r.label}
                    </th>
                    <td className="font-medium [overflow-wrap:anywhere] max-sm:pr-5 max-sm:align-top">
                      {r.value}
                      <span className="mt-1 block text-[14px] font-normal text-muted sm:hidden">
                        {r.note}
                      </span>
                    </td>
                    <td className="text-[14px] text-muted max-sm:hidden">{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ===================== BADGES =====================
          A list you read down, not a wall you scan. State is marked twice on
          every line: the LED is lit or off AND the line says which. */}
      <section className="wrap mt-[clamp(64px,8vw,112px)] pb-[clamp(64px,8vw,120px)]" aria-labelledby="badges-h">
        <div className="sechead">
          <div>
            <h2 id="badges-h" className="h3">
              Badges
            </h2>
            <p className="small mt-2">
              {earnedCount > 0
                ? `${earnedCount} of ${achievements.length} earned.`
                : "None earned yet. Every one of them comes out of lessons you were going to read anyway."}
            </p>
          </div>
          <p className="lg:text-right">
            <span className="num num--l">{earnedCount}</span>
            <span className="text-[18px] text-muted"> of {achievements.length}</span>
          </p>
        </div>

        {achievements.length === 0 ? (
          <EmptyState
            title="The badge list is empty right now"
            action={
              <Link href="/guides" className="tlink">
                <span>Browse the lessons</span>
                <Arrow />
              </Link>
            }
          >
            It fills back in when the next season&rsquo;s set is published.
          </EmptyState>
        ) : (
          <ul className="border-t border-line">
            {achievements.map((a) => (
              <li
                key={a.id}
                className={`grid grid-cols-[12px_minmax(0,1fr)] items-start gap-x-4 gap-y-1 border-b border-line py-4 md:grid-cols-[12px_minmax(0,16rem)_minmax(0,1fr)_auto] md:items-baseline md:gap-x-6 ${a.earned ? "is-on" : ""}`}
              >
                <Led className="mt-1.5 md:mt-0 md:translate-y-px" />
                <h3 className={`font-sans text-[16px] font-medium leading-snug tracking-normal ${a.earned ? "" : "text-muted"}`}>
                  {a.name}
                </h3>
                <p className="small col-start-2 md:col-start-auto">{a.description}</p>
                <p className="label col-start-2 md:col-start-auto md:text-right">
                  {a.earned
                    ? a.earnedAt
                      ? `Earned ${new Date(a.earnedAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}`
                      : "Earned"
                    : "Not yet"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
