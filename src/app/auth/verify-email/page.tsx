import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { Led } from "@/components/ui/led";
import { Arrow } from "@/components/ui/icons";
import { ResendConfirmation } from "./_resend-form";

export const metadata: Metadata = {
  title: "Verify your email",
  robots: { index: false },
};

/**
 * Three checks, in the order they occur to somebody staring at an empty inbox.
 * Written as instructions rather than reassurance, because a person on this
 * page is stuck and a soothing paragraph does not unstick them.
 */
const CHECKS = [
  {
    title: "Wait a minute",
    text: "Mail is queued, not instant. A minute or two is normal, and refreshing the inbox doesn't make it faster.",
  },
  {
    title: "Search for it",
    text: "Search your mail for LearnFRC instead of scrolling. New mail doesn't always sort to the top, especially on a school account.",
  },
  {
    title: "Check spam",
    text: "Then check spam and any Promotions tab. A first message from an address you've never written to is exactly what those filters catch.",
  },
] as const;

/**
 * VERIFY YOUR EMAIL. Nothing happens here: the account is made, the link is
 * sent, and every action that matters is in another app. So the page shows
 * WHICH address the link went to, large enough to check at arm's length,
 * because a mistyped address is the failure this page exists to catch. Under
 * it, what to do when the mail doesn't arrive.
 *
 * Same `email` search param, same metadata, same links out. Resending works
 * without the param too (it asks for the address), with the site's own rate
 * limits on top of Supabase's.
 */
export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;

  return (
    <>
      <AuthShell
        title="Check your inbox"
        lead={
          <p>
            Open the link we just sent. One click confirms the address is yours
            and signs you in, with no code to copy.
          </p>
        }
      >
        <div className="card">
          <p className="label flex items-center gap-2.5">
            <Led on size="sm" />
            Sent to
          </p>
          {/* The address is the page. If it is wrong, nothing else here can
              help, so it is the largest thing in the form column. */}
          <p className="mt-3 font-display text-[clamp(22px,2.2vw,30px)] font-medium leading-tight tracking-[-0.01em] [overflow-wrap:anywhere]">
            {email ?? "the address you signed up with"}
          </p>
          <p className="small mt-3">Works on any device, phone included.</p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
          <Link href="/guides" className="btn btn--line">
            Keep learning while you wait
          </Link>
        </div>
        <p className="hint mt-3 max-w-[46ch]">
          Lessons you finish now still count. They move into your account once
          you&rsquo;re signed in on this browser.
        </p>
      </AuthShell>

      <section className="wrap pb-[clamp(64px,8vw,120px)]" aria-labelledby="checks-h">
        {/* The same centred column as the card above, so the page reads
            straight down: the checks, then what to do if they all fail. */}
        <div className="mx-auto w-full max-w-[460px]">
          <div>
            <h2 id="checks-h" className="h3">
              Nothing there yet?
            </h2>
            <p className="small mt-2">Work down these in order. Most of the time it&rsquo;s the third one.</p>
            <dl className="mt-6">
              {CHECKS.map((check) => (
                <div key={check.title} className="border-t border-line py-4">
                  <dt className="font-medium">{check.title}</dt>
                  <dd className="small mt-1">{check.text}</dd>
                </div>
              ))}
            </dl>
          </div>

          <aside className="mt-10" aria-labelledby="resend-h">
            <h2 id="resend-h" className="h4">
              If all three fail
            </h2>
            <div className="mt-4 flex flex-col items-start gap-3">
              <ResendConfirmation email={email} />
              <Link href="/login" className="tlink">
                <span>Already confirmed? Sign in</span>
                <Arrow />
              </Link>
            </div>

            <p className="small mt-6 border-t border-line pt-5">
              Typed the address wrong?{" "}
              <Link href="/signup" className="link">
                Sign up again
              </Link>{" "}
              with the right one. Nothing is lost, the half-made account just
              never gets used.
            </p>

            <p className="small mt-3">
              Confirming is only about the account. The lessons and articles
              never needed a login, so{" "}
              <Link href="/" className="link">
                the rest of the site
              </Link>{" "}
              is open while you wait. School mail filters hard, so a personal
              address often gets through faster.
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}
