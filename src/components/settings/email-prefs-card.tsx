"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { setEmailOptIn } from "@/app/actions/profile";
import { EMAIL_CHOICE_EVENT } from "@/components/settings/email-choice-prompt";

/**
 * The learning-reminder switch, drawn like the motion switch above it so the
 * two read as one kind of control: the knob slides and the track turns green,
 * AND the word beside it reads On or Off, so the state never depends on
 * seeing the colour.
 *
 * Reminders are opt-in (owner, 2026-10-12): new accounts start off, and this
 * switch or the box at signup is the only way to turn them on. It saves the
 * moment it's flipped, with the knob moving first and snapping back if the save
 * fails, because a switch that waits on a round trip feels broken.
 */
export function EmailPrefsCard({ initialOn }: { initialOn: boolean }) {
  const [on, setOn] = React.useState(initialOn);
  const [isPending, startTransition] = React.useTransition();

  const flip = () => {
    const next = !on;
    setOn(next);
    startTransition(async () => {
      // A thrown server action (offline, a deploy mid-session) is caught here
      // so it snaps the switch back instead of reaching an error boundary.
      let res: { error?: string };
      try {
        res = await setEmailOptIn(next);
      } catch {
        res = { error: "Couldn't save that. Check your connection and try again." };
      }
      if (res.error) {
        setOn(!next);
        toast.error(res.error);
      } else {
        // Close the one-time reminder question if it's open in this tab.
        window.dispatchEvent(new Event(EMAIL_CHOICE_EVENT));
        toast.success(next ? "Reminder emails are on." : "Reminder emails are off.");
      }
    });
  };

  return (
    <section className="card" aria-labelledby="email-h">
      <h2 id="email-h" className="h3">
        Reminder emails
      </h2>
      <p className="mt-2 max-w-[56ch] text-muted">
        Now and then we can email you a reminder about your next lesson, picked
        up from where you left off. They&rsquo;re off unless you turn them on,
        and every one has a one-click unsubscribe. Account emails like
        verification and password resets still come either way.{" "}
        <Link href="/privacy" className="link">
          Privacy policy
        </Link>
        .
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
        <span className="min-w-0">
          <span className="block font-medium">Send me reminder emails</span>
          <span className="hint mt-0.5 block">
            {on ? "On. You can turn it off any time." : "Off. Nothing but account emails."}
          </span>
        </span>

        <span className="switch-row">
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label="Send me reminder emails"
            aria-busy={isPending}
            disabled={isPending}
            onClick={flip}
            className="switch disabled:cursor-wait"
          />
          <span className="w-[3ch] font-medium" aria-hidden="true">
            {on ? "On" : "Off"}
          </span>
        </span>
      </div>
    </section>
  );
}
