import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The newsletter list: the one table write behind every "email me" form on
 * the site (footer, blog, after a lesson).
 *
 * Kept free of Next and of `server-only` so a plain `node --test` can load it
 * and a script can run the real write against the database.
 *
 * WHY THE SERVICE ROLE
 * `subscribers` is service-role only (no grants to anon or authenticated, no
 * policies). Until Dec 2026 the form wrote with the visitor's anon client,
 * and `upsert(..., { ignoreDuplicates: true })` becomes
 * `INSERT ... ON CONFLICT (email) DO NOTHING`. Postgres needs SELECT rights
 * under RLS to check that conflict, and the table never had a SELECT policy,
 * so every signup since June failed with 42501 and the table stayed empty.
 * The server action validates and rate-limits first, then writes here.
 */

/**
 * Until this moment (end of Jan 9, 2027, Pacific) the after-lesson form and
 * the confirmation email ask for the BIOCORE lessons. They don't promise a
 * date: the email goes out when the lessons are up (POST
 * /api/newsletter/send), which won't be the afternoon the game is revealed.
 * After it they go back to the plain "new lessons by email" wording.
 */
export const KICKOFF_PROMISE_ENDS = Date.UTC(2027, 0, 10, 8);

// still before the kickoff send?
export function kickoffAhead(now: number = Date.now()): boolean {
  return now < KICKOFF_PROMISE_ENDS;
}

/** Longest address the list takes (the SMTP limit). */
const MAX_EMAIL = 254;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// trim, lowercase, validate
export function cleanEmail(raw: unknown): string | null {
  const email = String(raw ?? "").trim().toLowerCase();
  if (email.length > MAX_EMAIL || !EMAIL_RE.test(email)) return null;
  return email;
}

/**
 * "new": a row was added, with the token for its leave link.
 * "existing": already on the list. Nothing is sent to an existing address,
 * so typing someone's email again can't mail them again.
 */
export type AddResult =
  | { status: "new"; token: string }
  | { status: "existing" }
  | { status: "error" };

// add one address to the list
export async function addSubscriber(
  db: SupabaseClient,
  email: string
): Promise<AddResult> {
  const { data, error } = await db
    .from("subscribers")
    .upsert({ email }, { onConflict: "email", ignoreDuplicates: true })
    .select("unsubscribe_token");
  if (error) {
    console.error("newsletter: subscribe failed:", error.code, error.message);
    return { status: "error" };
  }
  // a skipped duplicate returns no row
  const token = (data as { unsubscribe_token?: string }[] | null)?.[0]?.unsubscribe_token;
  return token ? { status: "new", token } : { status: "existing" };
}

// one confirmation per address per UTC day
export function confirmEmailKey(email: string, now: Date = new Date()): string {
  return `newsletter-confirm:${email}:${now.toISOString().slice(0, 10)}`;
}

/**
 * Confirmations sent per rolling day, across every visitor. Resend's free
 * plan is 100 emails a day, and Supabase Auth's sign-up confirmations and
 * password resets come out of the same 100, so a flood of throwaway
 * addresses must never use it up. Past the cap, addresses still join the
 * list, they just don't get the confirmation.
 */
export const CONFIRMS_PER_DAY = 25;

const TOKEN_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// a well-formed leave token?
export function isListToken(token: unknown): token is string {
  return typeof token === "string" && TOKEN_RE.test(token);
}

// the page a list email's leave link opens
export function leaveUrl(site: string, token: string): string {
  return `${site}/unsubscribe/list?token=${token}`;
}

// where a mail client's one-click unsubscribe posts (RFC 8058)
export function oneClickUrl(site: string, token: string): string {
  return `${site}/api/newsletter/unsubscribe?token=${token}`;
}

// take one address off the list (deletes its row)
export async function removeSubscriber(
  db: SupabaseClient,
  token: unknown
): Promise<"removed" | "bad-token" | "error"> {
  if (!isListToken(token)) return "bad-token";
  // Deleting an address that already left is still "removed": either way
  // it's off the list, so a second click or a mail client retry is fine.
  const { error } = await db.from("subscribers").delete().eq("unsubscribe_token", token);
  if (error) {
    console.error("newsletter: remove failed:", error.code, error.message);
    return "error";
  }
  return "removed";
}

/** An issue key: lowercase words and digits, like "biocore-kickoff". */
const ISSUE_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;

// a usable issue key?
export function isIssueKey(issue: unknown): issue is string {
  return typeof issue === "string" && ISSUE_RE.test(issue);
}

export type Recipient = { id: string; email: string; unsubscribe_token: string };

// the next addresses that haven't had this issue, oldest first
export async function pendingRecipients(
  db: SupabaseClient,
  issue: string,
  limit: number
): Promise<{ batch: Recipient[]; remaining: number } | null> {
  if (!isIssueKey(issue)) return null;
  // issue is checked against ISSUE_RE, so it's safe inside the filter
  const notYet = `last_issue.is.null,last_issue.neq.${issue}`;
  const [rows, count] = await Promise.all([
    db
      .from("subscribers")
      .select("id, email, unsubscribe_token")
      .or(notYet)
      .order("created_at", { ascending: true })
      .limit(limit),
    db.from("subscribers").select("id", { count: "exact", head: true }).or(notYet),
  ]);
  if (rows.error || count.error) return null;
  return { batch: (rows.data ?? []) as Recipient[], remaining: count.count ?? 0 };
}

// record that this address got the issue
export async function markIssueSent(
  db: SupabaseClient,
  id: string,
  issue: string
): Promise<void> {
  await db.from("subscribers").update({ last_issue: issue }).eq("id", id);
}
