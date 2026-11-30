import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { APPLE_SIGN_IN_ENABLED } from "@/lib/auth-providers";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotForm } from "./_forgot-form";

export const metadata: Metadata = {
  title: "Reset your password",
  description: "Forgot your LearnFRC password? Get a reset link by email.",
  robots: { index: false, follow: true },
};

/**
 * The three ways this goes wrong, in the order they actually happen.
 *
 * The third one is the reason this list exists at all. An account created with
 * Continue with Google has no password, so no amount of resending produces a
 * link that works.
 */
const SNAGS = [
  {
    title: "It hasn't turned up",
    body: "Mail is queued, not instant. Give it a couple of minutes, then search your inbox for LearnFRC instead of scrolling, because a new message doesn't always land at the top.",
  },
  {
    title: "The link says expired",
    body: "Links last an hour and open once. If you asked twice, only the newest one works. Come back here and send another.",
  },
  {
    title: APPLE_SIGN_IN_ENABLED ? "You signed up with Google or Apple" : "You signed up with Google",
    body: APPLE_SIGN_IN_ENABLED
      ? "Then the account has no password to reset and no email is coming. Use the Google or Apple button on the sign-in page and you're in."
      : "Then the account has no password to reset and no email is coming. Use Continue with Google on the sign-in page and you're in.",
  },
] as const;

/**
 * RESET YOUR PASSWORD. One field and a button, with the robot's mechanism
 * beside it at desktop width; under it, the three reasons a link doesn't
 * arrive, as a plain ruled list.
 *
 * BEHAVIOUR IS UNCHANGED: same session redirect, same `email` search param
 * handed to the form as its default value, same metadata, same server action
 * behind the form.
 */
export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;
  const { user } = await getSession();
  if (user) redirect("/dashboard");

  return (
    <>
      <AuthShell
        title="Reset your password"
        lead={
          <p>
            We&rsquo;ll email you a link that lets you pick a new one. Your
            progress, certificates and team stay exactly where they are.
          </p>
        }
        still="robotMechanism"
      >
        <ForgotForm defaultEmail={email} />
      </AuthShell>

      <section className="wrap pb-[clamp(64px,8vw,120px)]" aria-labelledby="snags-h">
        <h2 id="snags-h" className="h3">
          Nothing in your inbox?
        </h2>
        <dl className="mt-6 grid gap-x-[var(--col-gap)] lg:grid-cols-3">
          {SNAGS.map((snag) => (
            <div key={snag.title} className="border-t border-line py-5">
              <dt className="font-medium">{snag.title}</dt>
              <dd className="small mt-1.5 max-w-[46ch]">{snag.body}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
