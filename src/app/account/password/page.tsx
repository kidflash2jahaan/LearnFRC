import type { Metadata } from "next";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { Led } from "@/components/ui/led";
import { PasswordForm } from "./_password-form";

export const metadata: Metadata = {
  title: "Set a new password",
  robots: { index: false, follow: false },
};

/** The three steps of a password reset, with a state word beside each LED. */
const STEPS = ["Reset asked for", "Link opened", "New password"] as const;

/**
 * SET A NEW PASSWORD, the last page of the recovery.
 *
 * Nobody arrives here on purpose. They clicked a link in an inbox, so the page
 * is one field pair and a button, with a small three-step lane under it that
 * says where they are in a sequence they didn't choose to be in.
 *
 * TWO STATES, ONE LAYOUT. The recovery link mints a session before it lands
 * here, so a session means the link worked. No session means it was already
 * used or it timed out, and the lane says so in the same three rows.
 *
 * BEHAVIOUR IS UNCHANGED: same `getSession` check, same metadata, same
 * /forgot-password escape hatch.
 */
export default async function UpdatePasswordPage() {
  // The recovery link (via /auth/confirm) mints a session before landing here.
  // No session ⇒ the user opened this page directly or the link expired.
  const { user } = await getSession();

  const states = user
    ? ["Done", "Done", "You are here"]
    : ["Done", "Expired", "Not reached"];

  const lane = (
    <ol
      className="lane mt-10 border-t border-line pt-6"
      aria-label="Where you are in the reset"
    >
      {STEPS.map((step, i) => {
        // With a live session the third row is the one you are standing on.
        // Without one the sequence stopped at the second.
        const isHere = !!user && i === 2;
        // Expired: the first step is done (green), the second failed (red),
        // the third was never reached (off).
        const lit = user ? true : i <= 1;
        return (
          <li key={step} aria-current={isHere ? "step" : undefined}>
            <Led on={lit} tone={!user && i === 1 ? "stop" : "go"} />
            <span>
              <b>{step}</b>
              <small>{states[i]}</small>
            </span>
          </li>
        );
      })}
    </ol>
  );

  if (!user) {
    return (
      <AuthShell
        title="That reset link has expired"
        lead={
          <p>
            It opened, but there&rsquo;s nothing behind it any more, so
            there&rsquo;s no account here to change the password on.
          </p>
        }
        still="robotMechanism"
      >
        <div className="well">
          <p className="font-medium">Why it stopped working</p>
          <p className="mt-1 text-muted">
            A reset link lasts an hour and works exactly once. If you asked
            twice, only the newest one opens, and clicking an older one lands
            you here. Nothing is wrong with the account. Open the newest one in
            your inbox, not the first one you find.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/forgot-password" className="btn btn--go">
            Send a fresh link
          </Link>
          <Link href="/login" className="btn btn--line">
            Back to sign in
          </Link>
        </div>

        {lane}
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Set a new password"
      lead={
        <p>
          The link checked out, so you&rsquo;re signed in. Pick the new password
          and it takes you straight to your dashboard.
        </p>
      }
      still="robotMechanism"
    >
      <PasswordForm />
      <p className="small mt-6">
        Using a password manager? Save it there before you press the button.
      </p>
      {lane}
    </AuthShell>
  );
}
