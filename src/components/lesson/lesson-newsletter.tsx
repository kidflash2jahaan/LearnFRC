"use client";

import * as React from "react";
import { NewsletterForm } from "@/components/newsletter-form";
import { useMyProgress } from "@/components/progress/my-progress";
import { kickoffAhead } from "@/lib/newsletter";

/**
 * The mailing-list slip at the bottom of a finished lesson.
 *
 * It sits inside the done panel, so it draws no box of its own: a 1px rule
 * and a plain heading are enough to say "different thing, same panel".
 *
 * SIGNED-OUT READERS ONLY. A member's email answer lives on the account
 * (profiles.email_opt_in, asked by the dashboard Kickoff card, the corner
 * prompt and Settings), and a "No thanks" there is final. Asking again here
 * would ignore that no, and a yes here would put the same person on a
 * second list. So it waits for /api/me/progress (useMyProgress) and shows
 * only once that says there's no account.
 *
 * Don't-nag rules:
 *  - `alreadySubscribed` (server-checked from the subscribers table) hides it
 *    outright.
 *  - After a successful subscribe we set `lf_nl_done`; a manual dismiss sets
 *    `lf_nl_hidden`. Either keeps it from reappearing on later lessons.
 *
 * Until Kickoff (kickoffAhead, src/lib/newsletter.ts) the slip asks for the
 * BIOCORE lessons, with no date: they go out when they're up. After that it
 * goes back to plain "new lessons by email".
 *
 * Hydration-safety: localStorage and the clock never touch SSR. Both are read
 * through useSyncExternalStore, whose server snapshot says "hidden", so the
 * server render and the hydration pass both render `null`, and the browser's
 * answer comes in the render right after. Nothing here animates, so there is
 * no motion branch to keep in step either.
 */
const DONE_KEY = "lf_nl_done";
const HIDDEN_KEY = "lf_nl_hidden";

// nothing to subscribe to: both values are read once per render
const noopSubscribe = () => () => {};

// did this browser already subscribe or dismiss?
function readStoredHidden(): boolean {
  try {
    return !!(localStorage.getItem(DONE_KEY) || localStorage.getItem(HIDDEN_KEY));
  } catch {
    return false; // localStorage unavailable, show the prompt
  }
}

// hidden until the browser answers
const hiddenOnServer = () => true;
const noKickoffOnServer = () => false;

export function LessonNewsletter({
  alreadySubscribed,
}: {
  alreadySubscribed: boolean;
}) {
  const { loaded, authed } = useMyProgress();
  const storedHidden = React.useSyncExternalStore(
    noopSubscribe,
    readStoredHidden,
    hiddenOnServer
  );
  const kickoff = React.useSyncExternalStore(
    noopSubscribe,
    kickoffAhead,
    noKickoffOnServer
  );
  const [dismissed, setDismissed] = React.useState(false);
  // keeps the "Subscribed" note up after lf_nl_done is written
  const [justSubscribed, setJustSubscribed] = React.useState(false);

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(HIDDEN_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  const onSubscribed = React.useCallback(() => {
    setJustSubscribed(true);
    try {
      localStorage.setItem(DONE_KEY, "1");
    } catch {
      /* ignore */
    }
  }, []);

  // members answer on their account, and nobody sees it before that's known
  if (!loaded || authed) return null;
  if (alreadySubscribed || dismissed) return null;
  if (storedHidden && !justSubscribed) return null;

  return (
    <div className="mt-8 border-t border-line pt-5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <p className="font-medium">
          {kickoff ? "Get the BIOCORE lessons by email" : "New lessons, by email"}
        </p>
        <button type="button" onClick={dismiss} className="tlink tlink--muted text-[15px]">
          <span>Not now</span>
        </button>
      </div>
      <p className="small mt-1 max-w-[46ch] text-[15px]">
        {kickoff
          ? "One email when the lessons for the 2027 game are up, then a short note when new lessons go up. Nothing else."
          : "A short note when new guides ship. Nothing else, and you can leave any time."}
      </p>
      <NewsletterForm
        compact
        onSuccess={onSubscribed}
        className="mt-3.5"
        submitLabel={kickoff ? "Email me" : "Join"}
        successNote={
          kickoff ? "We'll email you when the BIOCORE lessons are up." : undefined
        }
      />
    </div>
  );
}
