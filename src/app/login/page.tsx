import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { HardRedirect } from "@/components/auth/hard-redirect";
import { getSession } from "@/lib/auth";
import { safeNextPath } from "@/lib/safe-next";

export const metadata = {
  title: "Log in",
  description: "Welcome back. Sign in to pick up where you left off.",
  robots: { index: false, follow: true },
};

/**
 * SIGN IN. The most repeated task on the site, so the page is the form and
 * nothing that competes with it: a heading, one line, the form, and the phone
 * leaning on the robot beside it at desktop width.
 *
 * The same session check, and the same HardRedirect rather than an RSC
 * redirect() when a session already exists, because a soft navigation would
 * leave the navbar showing "Log in". `next` goes through safeNextPath
 * (src/lib/safe-next.ts), so "?next=//host" can't send a signed-in reader to
 * another site.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; notice?: string; email?: string }>;
}) {
  const { next, notice, email } = await searchParams;
  const safeNext = safeNextPath(next);
  const { user } = await getSession();
  // Already signed in (including right after the sign-in action sets cookies
  // and Next refreshes this route): HARD redirect so every layout picks up the
  // session. An RSC redirect() here would only soft-navigate.
  if (user) return <HardRedirect to={safeNext ?? "/dashboard"} />;
  // "banned": /auth/callback after Google or Apple made an account for an
  // email or IP on the ban list (completeOAuthSignIn deleted it again).
  const knownNotice = notice === "exists" || notice === "banned" ? notice : undefined;

  return (
    <AuthShell
      title="Pick up where you left off"
      lead={
        <p>
          Your lessons, XP, certificates and team are saved to your account, so
          they follow you to any computer in the shop.
        </p>
      }
      still="robotWithPhone"
    >
      <AuthForm
        mode="login"
        next={safeNext}
        notice={knownNotice}
        defaultEmail={typeof email === "string" ? email : undefined}
      />

      <p className="small mt-6">
        Just here to read?{" "}
        <Link href="/guides" className="link">
          Every lesson is open without an account
        </Link>
        .
      </p>
    </AuthShell>
  );
}
