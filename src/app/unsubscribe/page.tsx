import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { Led } from "@/components/ui/led";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Unsubscribe",
  robots: { index: false, follow: false },
};

/**
 * One-click unsubscribe from lifecycle email (CAN-SPAM). Token-gated, no login.
 * Idempotent: sets email_opt_in=false for the matching profile. `resub=1`
 * re-enables it, so an accidental click is reversible.
 *
 * LAYOUT: a receipt, and nothing else. This page is reached from a link in
 * an email by somebody who wants one fact confirmed and then wants to leave:
 * what just happened, the setting's new state with its LED (on or off), and
 * one way back. A rejected link gets the same card and two ways out.
 */
export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; resub?: string }>;
}) {
  const { token, resub } = await searchParams;
  const optIn = resub === "1";
  let ok = false;

  if (token && /^[0-9a-f-]{36}$/i.test(token)) {
    const admin = createAdminClient();
    const { data } = await admin
      .from("profiles")
      // An unsubscribe (or resub) is the member's own answer, so it also
      // records email_choice_at and the reminder prompt won't ask again.
      .update({ email_opt_in: optIn, email_choice_at: new Date().toISOString() })
      .eq("unsubscribe_token", token)
      .select("id")
      .maybeSingle();
    ok = !!data;
  }

  return (
    <div className="wrap page">
      <div className="max-w-[36rem]">
        {ok ? (
          <div className="card">
            <p className="label">Learning reminders</p>
            <h1 className="h2 mt-3">{optIn ? "You\u2019re back on the list" : "You\u2019re off the list"}</h1>
            <p className="mt-4 leading-relaxed text-muted">
              {optIn
                ? "Learning reminders will start again: your next lesson, picked up from where you left off. You can turn them off again from any of those emails, or in your settings."
                : "No more learning reminders will be sent to this address. Your account, your progress and your certificates are untouched, and you can still read every lesson."}
            </p>

            <div className="mt-6 flex items-center justify-between gap-6 border-t border-line pt-4">
              <p className="font-medium">Learning reminders</p>
              <p className="flex items-center gap-2.5 font-medium">
                <Led on={optIn} />
                {optIn ? "On" : "Off"}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/" className="btn btn--go max-sm:w-full">
                Back to LearnFRC
              </Link>
              {!optIn && token && (
                <Link href={`/unsubscribe?token=${token}&resub=1`} className="btn btn--line max-sm:w-full">
                  Undo, put me back on
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="card">
            <p className="label">Unsubscribe link</p>
            <h1 className="h2 mt-3">{"This link didn\u2019t match anything"}</h1>
            <p className="mt-4 leading-relaxed text-muted">
              It&rsquo;s either expired or was copied incompletely, so nothing was changed. Email
              preferences live in your account settings, and you can switch reminders off there in
              one click.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/settings" className="btn btn--go max-sm:w-full">
                Open settings
              </Link>
              <Link href="/contact" className="btn btn--line max-sm:w-full">
                Ask for help instead
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
