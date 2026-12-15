import type { ReactNode } from "react";
import Link from "next/link";
import { Led } from "@/components/ui/led";
import { isListToken } from "@/lib/newsletter";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Leave the list",
  robots: { index: false, follow: false },
};

/**
 * Leaving the newsletter list, from the link in every list email.
 *
 * Opening the link changes nothing: it shows one button, and the button
 * POSTs to /api/newsletter/unsubscribe, which deletes the address and comes
 * back here with `done`. Mail scanners open every link in a message, so a
 * page that removed on open would take people off without asking.
 *
 * Separate from /unsubscribe, which is the account's learning reminders
 * (profiles.email_opt_in). Leaving this list doesn't touch an account.
 */
export default async function LeaveListPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; done?: string }>;
}) {
  const { token, done } = await searchParams;

  if (done === "removed") {
    return (
      <Receipt title={"You’re off the list"}>
        <p className="mt-4 leading-relaxed text-muted">
          This address won&rsquo;t get any more LearnFRC list emails, and we didn&rsquo;t keep
          it. If you have a LearnFRC account, its email settings didn&rsquo;t change.
        </p>
        <div className="mt-6 flex items-center justify-between gap-6 border-t border-line pt-4">
          <p className="font-medium">LearnFRC list</p>
          <p className="flex items-center gap-2.5 font-medium">
            <Led on={false} />
            Off
          </p>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/" className="btn btn--go max-sm:w-full">
            Back to LearnFRC
          </Link>
        </div>
      </Receipt>
    );
  }

  if (isListToken(token)) {
    const failed = done === "error";
    return (
      <Receipt title="Leave the LearnFRC list?">
        <p className="mt-4 leading-relaxed text-muted">
          {failed
            ? "That didn’t go through on our end. Try the button again in a minute."
            : "You’ll stop getting the list emails about new lessons. If you have a LearnFRC account, its email settings stay the same."}
        </p>
        <form
          method="post"
          action="/api/newsletter/unsubscribe"
          className="mt-6 flex flex-wrap gap-3"
        >
          <input type="hidden" name="token" value={token} />
          <button type="submit" className="btn btn--go max-sm:w-full">
            Take me off the list
          </button>
          <Link href="/" className="btn btn--line max-sm:w-full">
            Keep me on
          </Link>
        </form>
      </Receipt>
    );
  }

  return (
    <Receipt title={"This link didn’t match anything"}>
      <p className="mt-4 leading-relaxed text-muted">
        It was probably copied without its end, so nothing changed. Open the link straight
        from the email, or ask us to take your address off.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/contact" className="btn btn--go max-sm:w-full">
          Ask us instead
        </Link>
        <Link href="/" className="btn btn--line max-sm:w-full">
          Back to LearnFRC
        </Link>
      </div>
    </Receipt>
  );
}

// the one card every state of this page sits in
function Receipt({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="wrap page">
      <div className="mx-auto max-w-[36rem]">
        <div className="card">
          <h1 className="h2">{title}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}
