import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { DangerZone, SettingsForm } from "@/components/settings/settings-form";
import { PerfModeCard } from "@/components/perf-mode";
import { EmailPrefsCard } from "@/components/settings/email-prefs-card";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasStoredPhotoLink } from "@/lib/app/profile";
import { listBlocks } from "@/lib/app/blocks";
import { BlockedAccountsCard } from "@/components/settings/blocked-accounts-card";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow } from "@/components/ui/icons";
import { IdentityCard } from "./_identity-card";

export const metadata = {
  title: "Settings",
  description:
    "Update your profile, username, team, and how you appear across LearnFRC.",
  robots: { index: false, follow: false },
};

const ROLE_LABELS: Record<string, string> = {
  student: "Student",
  mentor: "Mentor",
  alum: "Alum",
  coach: "Coach",
  other: "Team member",
};

/** The sections, in page order, for the rail at 1024 and up. */
const SECTIONS = [
  { id: "profile", label: "Profile" },
  { id: "performance", label: "Motion" },
  { id: "email", label: "Reminder emails" },
  { id: "blocked", label: "Blocked accounts" },
  { id: "account", label: "Session" },
  { id: "delete", label: "Delete account" },
] as const;

/**
 * Settings. Somebody arrived with a job to do, so the page gets out of the
 * way: a short heading, then a rail on the left (whose account this is, and
 * the sections as in-page links) and the sections on the right, one card
 * each, in the order people need them. Deleting the account is last and the
 * only red on the page.
 *
 * Under 1024 the rail's card sits above the sections and the section links
 * drop out: it is one short scroll on a phone.
 *
 * Server Component. The form, the switches and the delete step are the
 * client leaves, because they hold state; nothing else here does.
 */
export default async function SettingsPage() {
  const { user, profile, isAdmin } = await getSession();
  if (!user) redirect("/login?next=/settings");
  // No username step here, even for a generated username: Settings is where
  // someone deletes their account or changes their email choice, and they
  // shouldn't have to accept a handle first. Renaming here clears the step
  // (updateProfileFields); saving the same name leaves it for later.

  // The reminder switch's starting state. Read on its own, service-role and
  // scoped to the caller's id, rather than widening getProfile's column list,
  // which every page that calls getSession() pays for.
  // Whether an old photo link is still stored, so the form can offer to delete
  // it (profile pictures are initials only: src/lib/app/avatar.ts).
  const admin = createAdminClient();
  const [{ data: emailRow }, storedPhotoLink] = await Promise.all([
    admin.from("profiles").select("email_opt_in").eq("id", user.id).maybeSingle(),
    hasStoredPhotoLink(admin, user.id),
  ]);
  const emailOptIn = emailRow?.email_opt_in === true;

  // Everyone this member has blocked (src/lib/app/blocks.ts). A read error
  // shows an empty list rather than taking Settings down with it.
  const blockList = await listBlocks(user);
  const blocks = blockList.ok ? blockList.blocks : [];

  const displayName =
    profile?.full_name || profile?.username || user.email || "Your account";
  const roleLabel = ROLE_LABELS[profile?.role ?? "student"] ?? "Team member";
  const joined = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      })
    : null;

  return (
    <div className="wrap page">
      <header className="enter max-w-[46rem]">
        <EnterTitle className="h2">Settings</EnterTitle>
        <p className="lead mt-4" data-enter-item="1">
          Everything here is yours to change. Saving updates your public
          profile, the leaderboard and your team&rsquo;s roster at the same time.
        </p>
      </header>

      <div className="g12 mt-10 items-start lg:mt-14">
        <aside className="col-span-12 lg:col-span-4 xl:sticky xl:top-[calc(var(--nav)+24px)] xl:col-span-3">
          <IdentityCard
            displayName={displayName}
            handle={profile?.username ? `@${profile.username}` : user.email ?? ""}
            seed={profile?.username || user.email || undefined}
            roleLabel={roleLabel}
            isAdmin={isAdmin}
            xp={profile?.xp ?? 0}
            teamNumber={profile?.team_number ?? null}
            joined={joined}
          />

          <div className="mt-4 grid gap-1">
            <Link href="/profile" className="tlink">
              <span>Your profile</span>
              <Arrow />
            </Link>
            {profile?.username && (
              <Link href={`/u/${profile.username}`} className="tlink">
                <span>Your public page, as others see it</span>
                <Arrow />
              </Link>
            )}
          </div>

          <nav aria-label="Settings sections" className="mt-6 hidden border-t border-line pt-4 lg:block">
            <ul className="grid">
              {SECTIONS.map((sec) => (
                <li key={sec.id}>
                  <a href={`#${sec.id}`} className="tlink tlink--muted w-full">
                    <span>{sec.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <div className="col-span-12 mt-6 grid gap-6 lg:col-span-8 lg:col-start-5 lg:mt-0 xl:col-span-8 xl:col-start-5">
          {/* ---- the form ---- */}
          <section
            id="profile"
            aria-labelledby="profile-h"
            className="card scroll-mt-[calc(var(--nav)+24px)]"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2 id="profile-h" className="h3">
                Profile
              </h2>
              <p className="small">Your full name is never shown publicly.</p>
            </div>
            <div className="mt-5">
              <SettingsForm
                profile={profile}
                email={user.email}
                storedPhotoLink={storedPhotoLink}
              />
            </div>
          </section>

          {/* ---- motion ----
              PerfModeCard draws its own card and heading, so this adds
              neither. */}
          <div id="performance" className="scroll-mt-[calc(var(--nav)+24px)]">
            <PerfModeCard />
          </div>

          {/* ---- email ---- Its own card and heading, like the motion card. */}
          <div id="email" className="scroll-mt-[calc(var(--nav)+24px)]">
            <EmailPrefsCard initialOn={emailOptIn} />
          </div>

          {/* ---- blocked ---- Undo for every block lives here. */}
          <div id="blocked" className="scroll-mt-[calc(var(--nav)+24px)]">
            <BlockedAccountsCard blocks={blocks} />
          </div>

          {/* ---- session ---- */}
          <section
            id="account"
            aria-labelledby="account-h"
            className="card scroll-mt-[calc(var(--nav)+24px)]"
          >
            <h2 id="account-h" className="h3">
              Session
            </h2>
            <div className="mt-3 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
              <p className="max-w-[52ch] text-muted">
                Signed in as{" "}
                <span className="font-medium text-ink [overflow-wrap:anywhere]">{user.email}</span>.
                Signing out clears this device only. Your progress, XP and
                certificates stay exactly where they are.
              </p>
              <SignOutButton className="shrink-0" />
            </div>
          </section>

          {/* ---- delete ---- Last, and the only red on the page. */}
          <div id="delete" className="scroll-mt-[calc(var(--nav)+24px)]">
            <DangerZone />
          </div>
        </div>
      </div>
    </div>
  );
}
