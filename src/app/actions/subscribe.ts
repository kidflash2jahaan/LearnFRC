"use server";

import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { listUnsubscribeHeaders, sendEmail, subscribeEmailHtml } from "@/lib/email";
import {
  CONFIRMS_PER_DAY,
  addSubscriber,
  cleanEmail,
  confirmEmailKey,
  kickoffAhead,
} from "@/lib/newsletter";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";

export type SubscribeState = { error?: string; success?: boolean } | undefined;

/**
 * The newsletter form's action (footer, blog, after a lesson).
 *
 * Typing an address and pressing the button is the opt-in; nothing else adds
 * anyone to the list. Validation and the rate limits run before the write,
 * which uses the service role because `subscribers` is closed to the public
 * roles (see src/lib/newsletter.ts for why the old anon write never saved).
 *
 * WHO GETS MAIL
 * Only a NEW address gets the confirmation, and only while today's
 * site-wide budget (CONFIRMS_PER_DAY) lasts, so resubmits and throwaway
 * floods can't use up the Resend allowance that sign-up confirmations and
 * password resets need. Every confirmation carries a one-click way off.
 *
 * The reply is the same "you're on the list" whether the address was new,
 * already on it, or over the budget, so it never shows whether someone's
 * address is on the list, and the form never promises a confirmation.
 */
export async function subscribe(
  _prev: SubscribeState,
  formData: FormData
): Promise<SubscribeState> {
  const email = cleanEmail(formData.get("email"));
  if (!email) return { error: "Enter a valid email address." };

  // Throttle by IP and by target email to prevent sign-up email bombing.
  if (
    !(await rateLimit("subscribe", 5, 3600)) ||
    !(await rateLimit("subscribe-email", 2, 86400, email))
  )
    return { error: "Too many tries. Try again later." };

  const result = await addSubscriber(createAdminClient(), email);
  if (result.status === "error")
    return { error: "That didn't save on our end. Try again in a minute." };

  if (result.status === "new") {
    const { token } = result;
    // after(): a bare promise can be cut off when the response is sent
    after(async () => {
      // site-wide daily budget, shared by every visitor
      if (!(await rateLimitKey("newsletter-confirm", CONFIRMS_PER_DAY, 86400, "all"))) {
        console.warn("newsletter: daily confirmation budget used, skipped one");
        return;
      }
      const res = await sendEmail({
        to: email,
        subject: "You're on the LearnFRC list",
        html: subscribeEmailHtml(kickoffAhead(), token),
        idempotencyKey: confirmEmailKey(email),
        headers: listUnsubscribeHeaders(token),
      });
      if (!res.ok) console.error("newsletter confirmation failed:", res.error);
    });
  }

  return { success: true };
}
