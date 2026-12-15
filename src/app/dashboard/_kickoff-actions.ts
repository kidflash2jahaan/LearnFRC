"use server";

import { createClient } from "@/lib/supabase/server";
import { setEmailChoice } from "@/lib/app/profile";
import { clientsFor } from "@/lib/app/result";
import { addSubscriber, cleanEmail } from "@/lib/newsletter";
import { rateLimit } from "@/lib/rate-limit";

/**
 * The dashboard Kickoff card's answer (_kickoff-email.tsx).
 *
 * The account half is the same rule as Settings and the corner prompt:
 * setEmailChoice in src/lib/app/profile.ts stamps email_opt_in and
 * email_choice_at, so "No thanks" is a real no everywhere.
 *
 * A yes also puts the account's address on the newsletter list. The card
 * promises an email when the BIOCORE lessons are up, and that email goes to
 * the `subscribers` table (src/lib/newsletter.ts), not to email_opt_in
 * accounts. email_opt_in alone only reaches the win-back mail for lapsed
 * learners. The list write is idempotent and sends nothing: no confirmation,
 * since the card itself says "You're on the list", and every list email
 * carries its own one-click leave link.
 *
 * The list goes first: if it fails, nothing is stamped and the card stays up
 * to try again. A failed account write after it leaves the address on a list
 * the person just asked to join.
 */
export async function answerKickoffEmail(optIn: boolean): Promise<{ error?: string }> {
  if (typeof optIn !== "boolean") return { error: "Something went wrong. Try again." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You must be signed in." };

  const clients = clientsFor(supabase);

  if (optIn) {
    if (!(await rateLimit("kickoff-email", 10, 3600, user.id)))
      return { error: "Too many tries. Try again in a bit." };
    const email = cleanEmail(user.email);
    if (email) {
      const added = await addSubscriber(clients.admin, email);
      if (added.status === "error") return { error: "Couldn't save that. Try again." };
    }
  }

  const result = await setEmailChoice(user, clients, optIn);
  if (!result.ok) return { error: result.error };
  return {};
}
