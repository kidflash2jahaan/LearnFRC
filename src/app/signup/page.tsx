import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { getSession } from "@/lib/auth";
import { safeNextPath } from "@/lib/safe-next";
import { signedInLanding } from "@/lib/signed-in-routes";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = {
  title: "Sign up",
  description:
    "Create your free LearnFRC account and start mastering FIRST Robotics.",
  robots: { index: false, follow: true },
};

/**
 * SIGN UP. A heading that says what the account is for, one hard fact, the
 * form, and the lit 5835 robot beside it at desktop width. A referral link
 * names the person who sent it, so the invite isn't a cold form.
 *
 * Same `next` sanitising, same `ref` normalising and the same admin lookup
 * that turns a referral code into a real username. Someone already signed in
 * goes where the link was taking them (a stale "/signup?next=<lesson>" tab
 * puts them back on the lesson), or to the dashboard when there's no `next`
 * (signedInLanding, src/lib/signed-in-routes.ts).
 */
export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; ref?: string; via?: string }>;
}) {
  const params = await searchParams;
  // a repeated ?key= arrives as an array
  const next = params.next;
  const ref = typeof params.ref === "string" ? params.ref : undefined;
  const via = typeof params.via === "string" ? params.via : undefined;
  const safeNext = safeNextPath(next);
  const { user } = await getSession();
  if (user) redirect(signedInLanding(safeNext));

  const refValue =
    (ref || "").toLowerCase().replace(/[^a-z0-9_]/g, "") || undefined;

  // If they arrived via a referral link, resolve the referrer so we can show
  // real social proof ("@jane invited you") instead of a cold form.
  // refValue is the referrer's username: referral links are /signup?ref=<username>.
  let referrer: { username: string; team_number: string | null } | null = null;
  if (refValue) {
    const admin = createAdminClient();
    const { data: r } = await admin
      .from("profiles")
      .select("username, team_number")
      .eq("username", refValue)
      .maybeSingle();
    if (r?.username)
      referrer = {
        username: r.username as string,
        team_number: (r.team_number as string) ?? null,
      };
  }

  return (
    <AuthShell
      title={referrer ? `@${referrer.username} invited you to LearnFRC` : "Create your free account"}
      lead={
        referrer ? (
          <p>
            Sign up and you both get 25 XP the moment you confirm your email.
            {referrer.team_number ? ` They’re on team ${referrer.team_number}.` : ""}{" "}
            It stays free either way.
          </p>
        ) : (
          <p>
            394 lessons in 11 departments, free. An account keeps count of what
            you&rsquo;ve passed and gives you a certificate when a department is
            done.
          </p>
        )
      }
      still="robotOnField"
    >
      <AuthForm mode="signup" next={safeNext} referrer={refValue} via={via} />

      <p className="small mt-6">
        Want to look first?{" "}
        <Link href="/guides" className="link">
          Open the lessons without an account
        </Link>
        . The team number is optional, so add it later if you don&rsquo;t know
        it.
      </p>
    </AuthShell>
  );
}
