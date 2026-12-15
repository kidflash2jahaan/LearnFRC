import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { listUnsubscribeHeaders, newsletterIssueHtml, sendEmail } from "@/lib/email";
import { cleanEmail, isIssueKey, markIssueSent, pendingRecipients } from "@/lib/newsletter";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Sends one issue to the newsletter list (`subscribers`). The owner runs it
 * by hand when there's something to send, like the BIOCORE lessons. It is
 * never scheduled, and nothing else mails the list.
 *
 *   POST /api/newsletter/send
 *   Authorization: Bearer <CRON_SECRET>
 *   { "issue": "biocore-lessons",     a key: lowercase words and digits
 *     "subject": "...",
 *     "html": "<p>...</p>",          the body; the frame adds the leave link
 *     "test": "you@example.com",     optional: one sample there, then stop
 *     "dry": true,                   optional: count who's left, send nothing
 *     "limit": 30 }                  optional: most sends this run
 *
 * BUDGET. Resend's free plan is 100 emails a day, shared with Supabase Auth's
 * sign-up confirmations and password resets, the lifecycle cron and the list
 * confirmations. So one run sends at most `limit` (30 unless asked) and
 * stops at the first quota error. Each address is stamped with the issue
 * once its email goes (last_issue), so the next run, the next day if need
 * be, carries on with whoever's left. `remaining` in the reply says how many.
 *
 * Every message has the leave link in its footer and List-Unsubscribe
 * headers, and an idempotency key per address and issue, so a retried run
 * can't mail anyone twice inside Resend's 24 hours.
 */

const DEFAULT_LIMIT = 30;
const MAX_LIMIT = 90;
/** Gap between sends, under Resend's API rate limit. */
const GAP_MS = 600;
/** Never matches a row: the test send's leave link goes nowhere. */
const SAMPLE_TOKEN = "00000000-0000-4000-8000-000000000000";

// the secret in the header, never in the URL
function authed(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  return !!secret && req.headers.get("authorization") === `Bearer ${secret}`;
}

const maskEmail = (e: string) => e.replace(/(.).*(@.*)/, "$1***$2");

// a JSON error reply
const fail = (status: number, error: string) =>
  NextResponse.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  if (!authed(req)) return fail(401, "unauthorized");

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const issue = body?.issue;
  const subject = typeof body?.subject === "string" ? body.subject.trim() : "";
  const html = typeof body?.html === "string" ? body.html.trim() : "";
  if (!isIssueKey(issue)) return fail(400, "issue: lowercase words and digits, like biocore-lessons");
  if (!subject || subject.length > 150) return fail(400, "subject: 1 to 150 characters");
  if (!html) return fail(400, "html: the email's body");

  // one sample to the owner, nothing recorded
  if (body?.test !== undefined) {
    const to = cleanEmail(body.test);
    if (!to) return fail(400, "test: an email address");
    const res = await sendEmail({
      to,
      subject: `[test] ${subject}`,
      html: newsletterIssueHtml(html, SAMPLE_TOKEN),
      headers: listUnsubscribeHeaders(SAMPLE_TOKEN),
    });
    return NextResponse.json({ ok: res.ok, test: maskEmail(to), error: res.error });
  }

  const dry = body?.dry === true;
  const asked = Number(body?.limit);
  const limit = Number.isInteger(asked) && asked > 0 ? Math.min(asked, MAX_LIMIT) : DEFAULT_LIMIT;

  const db = createAdminClient();
  const pending = await pendingRecipients(db, issue, dry ? 0 : limit);
  if (!pending) return fail(500, "couldn't read the list");
  if (dry) return NextResponse.json({ ok: true, dry: true, issue, remaining: pending.remaining });
  if (!process.env.RESEND_API_KEY && process.env.NODE_ENV === "production")
    return fail(500, "no RESEND_API_KEY");

  let sent = 0;
  const failed: string[] = [];
  let stoppedOn: string | undefined;
  for (const [i, r] of pending.batch.entries()) {
    if (i > 0) await new Promise((done) => setTimeout(done, GAP_MS));
    const res = await sendEmail({
      to: r.email,
      subject,
      html: newsletterIssueHtml(html, r.unsubscribe_token),
      idempotencyKey: `newsletter:${issue}:${r.id}`,
      headers: listUnsubscribeHeaders(r.unsubscribe_token),
    });
    if (res.ok) {
      await markIssueSent(db, r.id, issue);
      sent++;
      continue;
    }
    failed.push(maskEmail(r.email));
    // out of today's sends: the rest would fail too
    if (/quota|rate_limit|429/i.test(res.error ?? "")) {
      stoppedOn = res.error;
      break;
    }
  }

  return NextResponse.json({
    ok: true,
    issue,
    sent,
    failed,
    stoppedOn,
    remaining: pending.remaining - sent,
  });
}
