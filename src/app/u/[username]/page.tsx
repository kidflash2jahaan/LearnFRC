import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShareButton } from "@/components/profile/share-button";
import { EnterTitle } from "@/components/motion/primitives";
import { EmptyState } from "@/components/ui/empty-state";
import { Led } from "@/components/ui/led";
import { PhotoBand } from "@/components/ui/photo-band";
import { Arrow } from "@/components/ui/icons";
import { getPublicRecord } from "@/lib/app/public-profile";
import { levelForXp, tierFor } from "@/lib/app/levels";
import { createClient } from "@/lib/supabase/server";
import { hasBlocked } from "@/lib/app/blocks";
import { REPORT_REASONS } from "@/lib/app/reports";
import { ReportControl } from "@/components/safety/report-control";
import { BlockButton, UnblockButton } from "@/components/safety/block-button";
import { RankStamp } from "./_trophy-panel";

/**
 * Somebody's public page, usually opened from a link a member sent their
 * team. A calm header (the handle, role, team, joined, bio, the share link)
 * with the rank frame beside it, then the badges as a list you read down,
 * then, for a stranger, the way in: the lit 5835 robot as the page's one dark
 * photo band, pointing at the lessons all of this came out of.
 *
 * NO RANK COLOURS. The tier is a word, the level a figure.
 *
 * Behaviour is unchanged: same `force-dynamic`, same admin client with the same
 * explicit column allow-lists, same three queries, same `notFound()`, same
 * generated metadata, same report and block controls.
 */

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  return {
    title: `@${username}`,
    description: `@${username}'s FRC learning profile on LearnFRC: XP, level, completed lessons, and achievements across every department.`,
    alternates: { canonical: `/u/${username}` },
    openGraph: {
      title: `@${username} · LearnFRC`,
      description: `@${username}'s FRC learning profile: XP, level, and achievements on LearnFRC.`,
      url: `/u/${username}`,
      type: "profile",
    },
  };
}

/**
 * Who is looking, verified with the auth server, or null. Only the id is
 * needed (to offer report and block, and to honour a block), so this skips
 * getSession's profile and role reads on a page strangers mostly open.
 */
async function viewerOf() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user ?? null;
  } catch {
    return null;
  }
}

const ROLE_LABEL: Record<string, string> = {
  student: "Student",
  mentor: "Mentor",
  alum: "Alum",
  coach: "Coach",
  other: "Member",
};

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  // Server-side, service-role reads with explicit column allow-lists (never
  // `full_name`), shared with the app's GET /api/app/u/{username}. A logged-out
  // visitor's client IS the anon role, which can't read `profiles`, so this
  // page has to read server-side to stay public and indexable. See
  // src/lib/app/public-profile.ts.
  const [record, viewer] = await Promise.all([getPublicRecord(username), viewerOf()]);
  if (!record) notFound();

  const p = record.profile;
  // Public profile: identify by username only; real names are never public.
  const displayName = p.username || username;

  // Report and block (src/lib/app/reports.ts, blocks.ts). Signed in and not
  // your own page: the two controls at the foot. Blocked: the record is not
  // drawn at all, only the way to undo it.
  const isOwn = !!viewer && viewer.id === p.id;
  const blocked = !!viewer && !isOwn && (await hasBlocked(viewer.id, p.id));
  if (blocked) return <BlockedRecord handle={displayName} />;
  const level = levelForXp(p.xp);
  const xpIntoLevel = p.xp % 100;
  const xpToNext = 100 - xpIntoLevel;
  const levelFraction = xpIntoLevel / 100;
  const tierName = tierFor(level);

  const lessons = record.lessonCount;
  const achievements = record.achievements;

  const joined = new Date(p.created_at).toLocaleDateString(undefined, {
    month: "short",
    year: "numeric",
  });

  // Level is the big figure in the rank frame, so the totals under it are
  // the other three.
  const figures = [
    { value: p.xp.toLocaleString(), label: "XP" },
    { value: lessons.toLocaleString(), label: lessons === 1 ? "Lesson" : "Lessons" },
    {
      value: achievements.length.toLocaleString(),
      label: achievements.length === 1 ? "Badge" : "Badges",
    },
  ];

  return (
    <>
      {/* ===================== WHO ===================== */}
      <section className="wrap page enter pb-0" aria-labelledby="who-h">
        <div className="g12 items-start">
          <div className="col-span-12 lg:col-span-7">
            {/* The longest handles step down a size on a phone so they stay
                on one line instead of breaking mid-word. */}
            <EnterTitle
              id="who-h"
              className={`h1 [overflow-wrap:anywhere] ${
                displayName.length > 17 ? "max-sm:text-[clamp(28px,8vw,34px)]" : ""
              }`}
            >
              {`@${displayName}`}
            </EnterTitle>

            <div className="mt-6 flex flex-wrap gap-2" data-enter-item="1">
              <span className="chip">{ROLE_LABEL[p.role] ?? "Member"}</span>
              {p.team_number && <span className="chip">Team {p.team_number}</span>}
              <span className="chip">Joined {joined}</span>
            </div>

            {p.bio && (
              <p className="lead mt-6" data-enter-item="2">
                {p.bio}
              </p>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2" data-enter-item="3">
              <ShareButton username={username} name={displayName} />
              <p className="small [overflow-wrap:anywhere]">learnfrc.com/u/{displayName}</p>
            </div>
          </div>

          <div className="col-span-12 mt-10 lg:col-span-5 lg:col-start-8 lg:mt-0" data-enter-media>
            <RankStamp
              level={level}
              levelFraction={levelFraction}
              xpToNext={xpToNext}
              tierName={tierName}
              avatarName={displayName}
              avatarSeed={p.id}
              figures={figures}
            />
          </div>
        </div>
      </section>

      {/* ===================== BADGES ===================== */}
      <section className="wrap mt-[clamp(64px,8vw,112px)]" aria-labelledby="badges-h">
        <div className="sechead">
          <div>
            <h2 id="badges-h" className="h3">
              Badges earned
            </h2>
            <p className="small mt-2">
              Each one is signed off by a quiz, not by time spent on the page.
            </p>
          </div>
          {achievements.length > 0 && (
            <p className="lg:text-right">
              <span className="num num--l">{achievements.length}</span>
              <span className="text-[18px] text-muted">
                {achievements.length === 1 ? " badge" : " badges"}
              </span>
            </p>
          )}
        </div>

        {achievements.length === 0 ? (
          <EmptyState
            title="No badges yet"
            className="[&>div]:max-w-[62ch]"
            action={
              <Link href="/guides" className="tlink">
                <span>Browse the same lessons</span>
                <Arrow />
              </Link>
            }
          >
            The first badges land after a handful of lessons. The lessons are
            open to you too, with no account needed to read them.
          </EmptyState>
        ) : (
          <ul className="border-t border-line">
            {achievements.map((a) => (
              <li
                key={a.slug}
                className="grid grid-cols-[12px_minmax(0,1fr)] items-start gap-x-4 gap-y-1 border-b border-line py-4 md:grid-cols-[12px_minmax(0,18rem)_minmax(0,1fr)] md:items-baseline md:gap-x-6"
              >
                <Led on className="mt-1.5 md:mt-0 md:translate-y-px" />
                <h3 className="font-sans text-[16px] font-medium leading-snug tracking-normal">{a.name}</h3>
                <p className="small col-start-2 md:col-start-auto">{a.description}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ===================== REPORT OR BLOCK =====================
          Quiet on purpose: it is for the rare visit that needs it, and a
          stranger reading somebody's record should not have to read past it
          first. */}
      {!isOwn && (
        <section aria-labelledby="safety-h" className="wrap mt-[clamp(56px,7vw,88px)]">
          {/* Its own rule only after the empty state: under the badge list
              the list's last rule is already right above it. */}
          <div className={achievements.length > 0 ? undefined : "border-t border-line pt-6"}>
            <h2 id="safety-h" className="h4">
              Something wrong with this profile?
            </h2>
            {viewer ? (
              <div className="mt-3 flex flex-wrap items-start gap-3">
                <ReportControl
                  reasons={REPORT_REASONS}
                  username={displayName}
                  surface="profile"
                  label={`Report @${displayName}`}
                  what="this profile"
                />
                <BlockButton username={displayName} />
              </div>
            ) : (
              <p className="small mt-2 max-w-[56ch]">
                <Link href={`/login?next=/u/${displayName}`} className="link">
                  Sign in
                </Link>{" "}
                to report it or to block @{displayName}. Every report is read
                within 24 hours.
              </p>
            )}
          </div>
        </section>
      )}

      {/* ===================== THE WAY IN =====================
          The page's one dark band, joined to the footer. Plain ink: no still
          has anything to do with someone's profile. */}
      <PhotoBand
        name={null}
        labelledBy="way-in-h"
        flushFoot
        className="mt-[var(--padb)]"
        aside={
          <>
            <p className="lead">
              Every job on an FRC team, from wiring to the Impact Award, with a
              short quiz at the end of each lesson. No account needed to read them.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/guides" className="btn btn--go">
                Browse the lessons
                <Arrow />
              </Link>
            </div>
          </>
        }
      >
        <h2 id="way-in-h" className="h2">
          All of this came out of 394 free lessons
        </h2>
      </PhotoBand>
    </>
  );
}

/**
 * What someone who blocked this account sees at its address: whose page it
 * is, that it is hidden from them, and the two things they might still want
 * to do. The handle is printed because they typed or followed it; nothing
 * else of the record is.
 */
function BlockedRecord({ handle }: { handle: string }) {
  return (
    <section className="wrap page" aria-labelledby="blocked-h">
      <div className="mx-auto max-w-[40rem]">
        <h1 id="blocked-h" className="h2 [overflow-wrap:anywhere]">
          You blocked @{handle}
        </h1>
        <p className="lead mt-5">
          Their profile, their rows on the leaderboards and their row on your
          team sheet are hidden from you. They aren&rsquo;t told.
        </p>
        <div className="mt-8 flex flex-wrap items-start gap-3">
          <UnblockButton username={handle} className="btn btn--ink btn--sm" />
          <ReportControl
            reasons={REPORT_REASONS}
            username={handle}
            surface="profile"
            label={`Report @${handle}`}
            what="this profile"
          />
        </div>
        <p className="small mt-6 border-t border-line pt-5">
          Everyone you&rsquo;ve blocked is listed in{" "}
          <Link href="/settings#blocked" className="link">
            Settings
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
