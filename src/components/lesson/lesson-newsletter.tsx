"use client";

import * as React from "react";
import { NewsletterForm } from "@/components/newsletter-form";

/**
 * The mailing-list slip at the bottom of a finished lesson.
 *
 * It sits inside the done panel, so it draws no box of its own: a 1px rule
 * and a plain heading are enough to say "different thing, same panel".
 *
 * Don't-nag rules, unchanged:
 *  - `alreadySubscribed` (server-checked from the subscribers table) hides it
 *    outright, stable prop, so it's the same on server and client.
 *  - After a successful subscribe we set `lf_nl_done`; a manual dismiss sets
 *    `lf_nl_hidden`. Either keeps it from reappearing on later lessons.
 *
 * Hydration-safety: localStorage never touches SSR. Renders `null` on the
 * server and on the first client render (mounted starts false); an effect then
 * reads the flags and reveals. Nothing here animates, so there is no motion
 * branch to keep in step either.
 */
const DONE_KEY = "lf_nl_done";
const HIDDEN_KEY = "lf_nl_hidden";

export function LessonNewsletter({
  alreadySubscribed,
}: {
  alreadySubscribed: boolean;
}) {
  const [mounted, setMounted] = React.useState(false);
  const [hidden, setHidden] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    try {
      if (localStorage.getItem(DONE_KEY) || localStorage.getItem(HIDDEN_KEY)) {
        setHidden(true);
      }
    } catch {
      /* localStorage unavailable, show the prompt */
    }
  }, []);

  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(HIDDEN_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  const onSubscribed = React.useCallback(() => {
    try {
      localStorage.setItem(DONE_KEY, "1");
    } catch {
      /* ignore */
    }
  }, []);

  if (alreadySubscribed) return null;
  if (!mounted || hidden) return null;

  return (
    <div className="mt-8 border-t border-line pt-5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <p className="font-medium">New lessons, by email</p>
        <button type="button" onClick={dismiss} className="tlink tlink--muted text-[15px]">
          <span>Not now</span>
        </button>
      </div>
      <p className="small mt-1 max-w-[46ch] text-[15px]">
        A short note when new guides ship. Nothing else, and you can leave any
        time.
      </p>
      <NewsletterForm compact onSuccess={onSubscribed} className="mt-3.5" />
    </div>
  );
}
