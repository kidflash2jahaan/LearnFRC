"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { answerKickoffEmail } from "./_kickoff-actions";
import { EMAIL_CHOICE_EVENT } from "@/components/settings/email-choice-prompt";
import { Led } from "@/components/ui/led";

/** The card's own spacing above the greeting, so it takes none when it's
 *  not drawn. */
const WRAP = "wrap pt-[clamp(20px,3vw,32px)]";

/**
 * The Kickoff email ask at the top of the dashboard. It asks only when `ask`
 * is true: an account that has never answered the email question
 * (profiles.email_choice_at is null). The page decides that, and stops
 * rendering this after Kickoff day.
 *
 * The page renders it for every account until then, asking or not, and that
 * is on purpose. Answering revalidates, so the page refreshes in the same
 * round trip and comes back with `ask` false. Kept mounted, the card keeps its
 * own state through that and can show "You're on the list" and take focus.
 * Gated on the server value, it would just vanish. Not asking and not
 * answered here, it draws nothing.
 *
 * Both buttons go through answerKickoffEmail (./_kickoff-actions.ts), which
 * records the choice with setEmailChoice in src/lib/app/profile.ts, the same
 * rule as the Settings switch and the corner prompt. So "No thanks" is a real
 * no: email_choice_at is stamped, so neither this card nor the corner prompt
 * asks again, on any device. A yes also joins the newsletter list, which is
 * what the BIOCORE lessons email goes to.
 *
 * While it asks it closes the corner prompt (EMAIL_CHOICE_EVENT), so the page
 * never asks the same question twice at once.
 *
 * Its title is a paragraph, not a heading: it sits above the page's h1.
 */
export function KickoffEmailCard({
  ask,
  kickoffToday,
}: {
  ask: boolean;
  kickoffToday: boolean;
}) {
  const [state, setState] = React.useState<"asking" | "yes" | "no">("asking");
  const [pending, startTransition] = React.useTransition();
  const doneRef = React.useRef<HTMLParagraphElement>(null);

  // One email question on screen at a time.
  React.useEffect(() => {
    if (ask) window.dispatchEvent(new Event(EMAIL_CHOICE_EVENT));
  }, [ask]);

  // After a yes, the confirmation takes the focus the button had.
  React.useEffect(() => {
    if (state === "yes") doneRef.current?.focus();
  }, [state]);

  const answer = (optIn: boolean) =>
    startTransition(async () => {
      // A thrown server action (offline, a deploy mid-visit) stays a toast.
      let res: { error?: string };
      try {
        res = await answerKickoffEmail(optIn);
      } catch {
        res = {
          error: "Couldn't save that. Check your connection and try again.",
        };
      }
      if (res.error) {
        toast.error(res.error);
        return;
      }
      window.dispatchEvent(new Event(EMAIL_CHOICE_EVENT));
      if (optIn) {
        setState("yes");
        return;
      }
      // The card is about to go with focus inside it: hand focus to the page.
      const main = document.getElementById("main-content");
      if (main) {
        main.setAttribute("tabindex", "-1");
        main.focus({ preventScroll: true });
      }
      setState("no");
      toast.success("No emails. You can turn them on in Settings any time.");
    });

  if (state === "no" || (state === "asking" && !ask)) return null;

  if (state === "yes") {
    return (
      <div className={WRAP}>
        <section
          aria-label="Kickoff emails"
          className="card flex items-center gap-4"
        >
          <Led on className="shrink-0" />
          <p
            ref={doneRef}
            tabIndex={-1}
            role="status"
            className="min-w-0 text-[15px] leading-normal outline-none"
          >
            <b className="font-medium">You&rsquo;re on the list.</b>{" "}
            <span className="text-muted">
              We&rsquo;ll email you when the BIOCORE lessons are up. Every email
              has a one-click unsubscribe, and reminders can be turned off in{" "}
              <Link href="/settings#email" className="link">
                Settings
              </Link>
              .
            </span>
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className={WRAP}>
      <section
        aria-labelledby="kickoff-email-title"
        className="card flex flex-wrap items-center justify-between gap-x-8 gap-y-4"
      >
        <div className="flex min-w-0 max-w-[62ch] items-start gap-4">
          <Led on className="mt-2 shrink-0" />
          <div className="min-w-0">
            <p id="kickoff-email-title" className="h4">
              {kickoffToday ? "Kickoff is today." : "Kickoff is Jan 9."} Get the
              BIOCORE lessons by email.
            </p>
            <p className="small mt-1.5">
              Say yes and we&rsquo;ll email you when they&rsquo;re up, plus the
              occasional reminder about your next lesson. Every email has a
              one-click unsubscribe.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn btn--go btn--sm"
            disabled={pending}
            aria-busy={pending}
            onClick={() => answer(true)}
          >
            Yes, email me
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={pending}
            onClick={() => answer(false)}
          >
            No thanks
          </button>
        </div>
      </section>
    </div>
  );
}
