import "server-only";
import { leaveUrl, oneClickUrl } from "@/lib/newsletter";

const FROM = process.env.EMAIL_FROM || "LearnFRC <onboarding@resend.dev>";

/**
 * Where a reply to any LearnFRC email lands. learnfrc.com can't receive mail,
 * so without a reply-to, hitting Reply on a welcome email or an application
 * decision went to the sending address and vanished. EMAIL_REPLY_TO overrides
 * it without a code change.
 */
export const DEFAULT_REPLY_TO = "kidflash2jahaan@gmail.com";

/**
 * The public contact address, printed on the site, the privacy policy and the
 * terms. Not the reply-to above: this is the one people are told to write to.
 */
export const PUBLIC_CONTACT_EMAIL = "29pardhananij@sagehillschool.org";

/** The reply-to for this send: the caller's own, or the site default. */
function replyToFor(callerReplyTo?: string): string {
  return (
    callerReplyTo?.trim() ||
    process.env.EMAIL_REPLY_TO?.trim() ||
    DEFAULT_REPLY_TO
  );
}

/**
 * The dev outbox. On a dev server with EMAIL_DEV_OUTBOX set to a folder,
 * sendEmail writes each message there as a JSON file (OutboxMessage) instead
 * of calling Resend, so tests can read what was sent (a parent's link, say)
 * and nobody is ever mailed. Production builds ignore it.
 */
function devOutbox(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.EMAIL_DEV_OUTBOX?.trim() || null;
}

export type OutboxMessage = {
  to: string[];
  subject: string;
  html: string;
  replyTo: string;
  from: string;
  sentAt: string;
};

async function writeToOutbox(
  folder: string,
  msg: { to: string | string[]; subject: string; html: string; replyTo: string }
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { mkdir, writeFile } = await import("node:fs/promises");
    const { join } = await import("node:path");
    await mkdir(folder, { recursive: true });
    const sentAt = new Date().toISOString();
    const slug = msg.subject
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60);
    const name = `${sentAt.replace(/[:.]/g, "-")}-${Math.random().toString(36).slice(2, 8)}-${slug || "email"}.json`;
    const body: OutboxMessage = {
      to: Array.isArray(msg.to) ? msg.to : [msg.to],
      subject: msg.subject,
      html: msg.html,
      replyTo: msg.replyTo,
      from: FROM,
      sentAt,
    };
    await writeFile(join(folder, name), JSON.stringify(body, null, 2));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: `outbox: ${(e as Error).message}` };
  }
}

/** How long a Resend call may take before sendEmail gives up on it. */
const SEND_TIMEOUT_MS = 15_000;

/**
 * Every outgoing email goes through here, so every one carries a reply-to.
 * A caller that passes `replyTo` (the contact form forwarding a reader's
 * message, say) keeps its own; everything else gets the default.
 *
 * `idempotencyKey` (optional) goes to Resend as the Idempotency-Key header:
 * Resend delivers one message per key for 24 hours, so a caller that retries
 * a send it isn't sure about (the class reminders) can't mail it twice. The
 * dev outbox ignores it.
 *
 * A Resend call that hasn't answered in SEND_TIMEOUT_MS comes back as
 * `{ ok: false }`, so a stalled request can't hold a caller (the 5-minute
 * class sweep, say) until its function is killed.
 *
 * `headers` (optional) are extra headers on the message itself, like the
 * newsletter's List-Unsubscribe pair (listUnsubscribeHeaders).
 */
export async function sendEmail({
  to,
  subject,
  html,
  replyTo,
  idempotencyKey,
  headers,
}: {
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
  idempotencyKey?: string;
  headers?: Record<string, string>;
}): Promise<{ ok: boolean; error?: string }> {
  const outbox = devOutbox();
  if (outbox) return writeToOutbox(outbox, { to, subject, html, replyTo: replyToFor(replyTo) });
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, error: "missing RESEND_API_KEY" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey.slice(0, 256) } : {}),
      },
      body: JSON.stringify({
        from: FROM,
        to: Array.isArray(to) ? to : [to],
        subject,
        html,
        reply_to: replyToFor(replyTo),
        ...(headers ? { headers } : {}),
      }),
    });
    if (!res.ok) {
      const t = await res.text();
      return { ok: false, error: t };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/* ── The Pit Lane email frame ─────────────────────────────────────── */

/**
 * The site's Pit Lane tokens (docs/DESIGN.md), for email. Email clients only
 * read inline styles reliably, so every block below writes them out. The
 * faces list Funnel first and then each system's own sans: no web font is
 * loaded (most clients block them, and a font request from every open would
 * be a third party the privacy policy doesn't list).
 */
export const emailTokens = {
  ground: "#F3F6F4",
  surface: "#FFFFFF",
  sunk: "#E8EDEA",
  line: "#D6DED9",
  lineStrong: "#AAB8B0",
  ink: "#14201A",
  muted: "#48544E",
  go: "#34C470",
  goInk: "#137A40",
  goSoft: "#DDF3E5",
  text: "'Funnel Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif",
  display:
    "'Funnel Display','Funnel Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif",
} as const;

const T = emailTokens;

/**
 * The wordmark as live text, so it shows before images load: "learn" in
 * Funnel Display 700, then "FRC" in ink inside the rounded green box. The
 * proportions follow the drawn mark in components/wordmark.tsx at a 28px em:
 * the box is 0.85em tall and centred on the l, its corner 21% of its height,
 * FRC caps about 0.43em and set a little open, 0.17em between the n and the
 * box. "learn" is tracked only slightly tight (the drawn mark found -0.04em
 * made the r touch the n). A table, so Outlook keeps the box's fill.
 */
const emailWordmark = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr>
<td style="padding:0 5px 0 0;vertical-align:middle;font-family:${T.display};font-size:28px;line-height:28px;font-weight:700;letter-spacing:-0.02em;color:${T.ink}">learn</td>
<td style="vertical-align:middle"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr><td bgcolor="${T.go}" style="background:${T.go};border-radius:5px;padding:4px 6px 3px;font-family:${T.display};font-size:17px;line-height:17px;font-weight:700;letter-spacing:0.04em;color:${T.ink}">FRC</td></tr></table></td>
</tr></table>`;

/**
 * The page every email sits on: the ground, the wordmark, one white card
 * (600px at most, 1px line, 22px corners) and a muted line under it. Light
 * only, so Apple Mail doesn't recolour it; clients that force dark mode get
 * colours that still read (ink on green, never white text on light).
 */
function emailFrame(inner: string, footer: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>LearnFRC</title>
<style>
:root{color-scheme:light only;supported-color-schemes:light only}
body{margin:0;padding:0;width:100%;background:${T.ground}}
a{color:${T.goInk}}
@media only screen and (max-width:520px){
.lf-side{padding-left:16px!important;padding-right:16px!important}
.lf-top{padding-top:24px!important;padding-bottom:16px!important}
.lf-card{padding:28px 20px!important;border-radius:18px!important}
.lf-h1{font-size:22px!important}
}
</style>
</head>
<body style="margin:0;padding:0;width:100%;background:${T.ground};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${T.ground}" style="background:${T.ground}">
<tr><td align="center" class="lf-side" style="padding:0 24px">
<!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;border-collapse:separate">
<tr><td class="lf-top" style="padding:40px 2px 20px;text-align:left">${emailWordmark}</td></tr>
<tr><td class="lf-card" bgcolor="${T.surface}" style="background:${T.surface};border:1px solid ${T.line};border-radius:22px;padding:40px;text-align:left;font-family:${T.text};font-size:16px;line-height:1.6;color:${T.ink}">${inner}</td></tr>
<tr><td style="padding:22px 2px 48px;text-align:left;font-family:${T.text};font-size:13px;line-height:1.6;color:${T.muted}">${footer}</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
}

/** The one shared email frame. Every LearnFRC email renders inside this. */
export const emailShell = (inner: string) =>
  emailFrame(inner, `LearnFRC · Built by Jahaan Pardhanani`);

/* ── Blocks every email body is built from ─────────────────────────── */
/* Each takes HTML its caller has already escaped, so every caller keeps
   escaping exactly the way it always has. */

/** The card's title. */
export function emailHeadingHtml(html: string): string {
  return `<h1 class="lf-h1" style="margin:0 0 16px;font-family:${T.display};font-size:24px;line-height:1.25;font-weight:500;letter-spacing:-0.02em;color:${T.ink}">${html}</h1>`;
}

/** A small heading inside the card, over a list or a group of lines. */
export function emailSubheadingHtml(html: string, top = 24): string {
  return `<p style="margin:${top}px 0 6px;font-family:${T.display};font-size:17px;line-height:1.35;font-weight:500;color:${T.ink}">${html}</p>`;
}

/** Label and value pairs as a ruled table: muted label, ink value. */
export function emailRowsHtml(rows: { label: string; value: string }[]): string {
  if (rows.length === 0) return "";
  const last = rows.length - 1;
  return `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 16px;border-collapse:collapse;width:100%">${rows
    .map((r, i) => {
      const rule = `border-top:1px solid ${T.line};${i === last ? `border-bottom:1px solid ${T.line};` : ""}`;
      return `<tr><th scope="row" align="left" valign="top" style="${rule}width:38%;padding:11px 14px 11px 0;text-align:left;vertical-align:top;font-family:${T.text};font-size:14px;line-height:1.45;font-weight:400;color:${T.muted}">${r.label}</th><td valign="top" style="${rule}padding:11px 0;vertical-align:top;font-family:${T.text};font-size:15px;line-height:1.45;font-weight:500;color:${T.ink};word-break:break-word;overflow-wrap:anywhere">${r.value}</td></tr>`;
    })
    .join("")}</table>`;
}

/**
 * A bulletproof button: the fill is on the table cell, so it holds in
 * Outlook. "go" is the green main action with ink text; "line" is the white
 * secondary one. 52px tall, like .btn. Several sit side by side and wrap.
 */
export function emailButtonHtml(html: string, href: string, tone: "go" | "line" = "go"): string {
  const fill = tone === "go" ? T.go : T.surface;
  const edge = tone === "go" ? T.go : T.lineStrong;
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="display:inline-table;border-collapse:separate;margin:0 8px 8px 0;vertical-align:top"><tr><td align="center" bgcolor="${fill}" style="background:${fill};border:1px solid ${edge};border-radius:14px;mso-padding-alt:15px 24px"><a href="${href}" style="display:inline-block;padding:15px 24px;border-radius:14px;font-family:${T.text};font-size:16px;line-height:20px;font-weight:600;color:${T.ink};text-decoration:none">${html}</a></td></tr></table>`;
}

/** One or more buttons, with room above them. */
export function emailButtonRowHtml(buttons: string): string {
  return buttons ? `<div style="margin:28px 0 8px">${buttons}</div>` : "";
}

/** A quiet line under the main content. */
export function emailNoteHtml(html: string, top = 20): string {
  return `<p style="margin:${top}px 0 0;font-family:${T.text};font-size:14px;line-height:1.55;color:${T.muted}">${html}</p>`;
}

/**
 * The well: a recessed note on the sunk fill (a reviewer's note, a quoted
 * message, a reason). An optional small label sits on top.
 */
export function emailWellHtml(html: string, label?: string, opts: { preWrap?: boolean } = {}): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0;border-collapse:separate;width:100%"><tr><td bgcolor="${T.sunk}" style="background:${T.sunk};border-radius:14px;padding:16px 18px;font-family:${T.text};font-size:15px;line-height:1.6;color:${T.ink}">${
    label
      ? `<p style="margin:0 0 6px;font-size:13px;line-height:1.4;font-weight:500;color:${T.muted}">${label}</p>`
      : ""
  }<div style="margin:0;${opts.preWrap ? "white-space:pre-wrap;" : ""}word-break:break-word">${html}</div></td></tr></table>`;
}

/** The LED: the small green light that marks "start here". */
const emailLed = `<span style="display:inline-block;width:8px;height:8px;border-radius:4px;background:${T.go};margin:0 8px 1px 0;vertical-align:middle"></span>`;

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Lifecycle frame, same look as emailShell, for RELATIONSHIP emails to a
 * registered user about their OWN account activity (their unfinished lessons /
 * progress). Kept strictly non-promotional so its primary purpose is
 * relationship/transactional, which under CAN-SPAM does not require a physical
 * postal address. We still include a one-click unsubscribe as courtesy + a
 * settings link. Do NOT add promotional content here or it changes category.
 */
const marketingShell = (
  inner: string,
  unsubscribeUrl: string,
  /** Why this person is receiving THIS email. Must be true for the segment it
   * is used with. A learner who has never opened a lesson does not have
   * "lessons in progress", and telling them they do is the kind of small lie
   * that earns a spam complaint. Defaults to the original wording. */
  reason: string = "You're getting this because you have a LearnFRC account with lessons in progress."
) => {
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";
  const address = process.env.MAILING_ADDRESS; // optional; shown only if set
  return emailFrame(
    inner,
    `${reason} Manage emails in your
      <a href="${site}/settings" style="color:${T.goInk};text-decoration:underline">settings</a> or
      <a href="${unsubscribeUrl}" style="color:${T.goInk};text-decoration:underline">turn these off</a>.${address ? `<br/>LearnFRC · ${esc(address)}` : ""}`
  );
};

/**
 * Which win-back conversation this learner is actually in. The three are
 * genuinely different situations and get genuinely different emails:
 *   never_started: has an account, has never completed a lesson. Sent ONCE,
 *                   ever. They need a starting point, not a reminder.
 *   stalled_early: 1-4 lessons then stopped. They have context but never got
 *                   deep enough for the product to be worth anything to them.
 *   deep_churn:    5+ lessons then stopped. Demonstrated affinity; the email
 *                   can safely assume they know what LearnFRC is.
 */
export type LifecycleSegment =
  | "never_started"
  | "stalled_early"
  | "deep_churn";

export type LifecycleEmailProps = {
  segment: LifecycleSegment;
  name?: string | null;
  unsubscribeUrl: string;
  /** The learner's real next lesson, named, summarised and deep-linked. */
  nextLessonTitle?: string | null;
  nextLessonHref?: string | null;
  nextLessonSummary?: string | null;
  /** The department that lesson lives in + their true position inside it. */
  departmentName?: string | null;
  departmentDone?: number;
  departmentTotal?: number;
  /** Measured lifetime facts. Never estimates, never projections. */
  completed?: number;
  activeDays?: number;
  daysSinceLastLesson?: number | null;
  lastLessonTitle?: string | null;
  /** never_started only: the honest shape of the starter lesson. */
  readMinutes?: number | null;
  quizQuestions?: number | null;
  /** Referral link. Only passed once the product's own 5-lesson gate is met. */
  inviteUrl?: string | null;
};

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/** "3 days ago" / "yesterday", reads as a fact, never as a reprimand. */
const agoPhrase = (days: number | null | undefined) =>
  days === null || days === undefined
    ? null
    : days <= 0
      ? "today"
      : days === 1
        ? "yesterday"
        : `${days} days ago`;

/**
 * Subject line for a lifecycle email. Always names the actual next lesson, so
 * the subject is useful on its own and is never a generic "we miss you".
 */
export function lifecycleEmailSubject(p: LifecycleEmailProps): string {
  const title = p.nextLessonTitle;
  const dept = p.departmentName;
  if (!title) return "Your next FRC lesson";
  if (p.segment === "never_started") return `Start here: ${title}`;
  if (p.segment === "deep_churn" && p.completed && dept)
    return `${plural(p.completed, "lesson")} in. Next up: ${title}`;
  return dept ? `Next in ${dept}: ${title}` : `Your next lesson: ${title}`;
}

/**
 * Lifecycle win-back email, RELATIONSHIP content only, strictly about this
 * learner's own account and their own next lesson. Deliberately contains no
 * deadline, no expiring offer, no streak-at-risk framing and no "you're falling
 * behind": every eligible learner is by definition dormant, so manufactured
 * urgency would be both false and the fastest route to a spam complaint. The
 * only claims made are ones read straight out of the database.
 */
export function lifecycleEmailHtml(p: LifecycleEmailProps): string {
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";
  const greeting = p.name ? `Hey ${esc(p.name)},` : "Hey,";
  const dept = p.departmentName ? esc(p.departmentName) : null;

  // Deep-link straight at the lesson page. Landing on a lesson rather than the
  // dashboard is the single strongest predictor of depth in the funnel data, so
  // the dashboard is only ever a fallback.
  const ctaHref =
    p.nextLessonHref && p.nextLessonHref.startsWith("/")
      ? `${site}${p.nextLessonHref}`
      : `${site}/dashboard`;

  const eyebrow =
    p.segment === "never_started"
      ? "Your first lesson"
      : dept
        ? `Next in ${dept}`
        : "Your next lesson";

  // The lesson in a well, its label lit by the LED ("start here").
  const nextBlock = p.nextLessonTitle
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 4px;border-collapse:separate;width:100%"><tr><td bgcolor="${T.sunk}" style="background:${T.sunk};border-radius:14px;padding:20px 22px;font-family:${T.text}">
         <p style="margin:0 0 8px;color:${T.muted};font-size:13px;line-height:1.4;font-weight:500">${emailLed}${eyebrow}</p>
         <p style="margin:0;font-family:${T.display};font-size:20px;font-weight:500;letter-spacing:-0.01em;color:${T.ink};line-height:1.3">${esc(p.nextLessonTitle)}</p>
         ${
           p.nextLessonSummary
             ? `<p style="margin:8px 0 0;color:${T.muted};font-size:15px;line-height:1.55">${esc(p.nextLessonSummary)}</p>`
             : ""
         }
       </td></tr></table>`
    : "";

  const ctaLabel =
    p.segment === "never_started"
      ? "Read this lesson →"
      : dept
        ? `Continue in ${dept} →`
        : "Continue this lesson →";

  // Position-in-department, stated as a fact. Only rendered when both numbers
  // are known, so it can never read "lesson 1 of 0".
  const positionLine =
    dept && p.departmentTotal
      ? `<p style="margin:22px 0 0;color:${T.muted};font-size:14px;line-height:1.55">You've done ${p.departmentDone ?? 0} of ${p.departmentTotal} lessons in ${dept}.</p>`
      : "";

  let intro: string;
  let closing: string;
  let reason: string;

  if (p.segment === "never_started") {
    const shape =
      p.readMinutes && p.quizQuestions
        ? `It's about ${plural(p.readMinutes, "minute")} of reading, then ${plural(p.quizQuestions, "multiple-choice question")} at the end. You need all ${p.quizQuestions} right for it to count, and you can retry as many times as you like.`
        : p.readMinutes
          ? `It's about ${plural(p.readMinutes, "minute")} of reading, then a short quiz at the end. You can retry the quiz as many times as you like.`
          : `It's a short read with a quick quiz at the end. You can retry the quiz as many times as you like.`;
    // Says "finished", never "opened". This segment is defined purely by having
    // zero rows in lesson_progress, and that table only records COMPLETIONS, so
    // a reader who opened ten lessons and finished none lands in this segment.
    // Telling them they never opened one is simply false to their face, and
    // being caught in a small lie is exactly the failure mode this project can
    // least afford right now.
    intro = `<p style="margin:0 0 16px">You created a LearnFRC account but haven't finished a lesson yet. Nothing's wrong. Picking where to start out of the whole catalogue is the hard part, so here's the one we'd start you on.</p>`;
    closing = `<p style="margin:22px 0 0;color:${T.muted};font-size:14px;line-height:1.55">${shape}</p>
      <p style="margin:10px 0 0;color:${T.muted};font-size:14px;line-height:1.55">Everything on LearnFRC is free and there's nothing else to set up. If it turns out not to be what you wanted, you can turn these off below. No hard feelings.</p>`;
    reason = `You're getting this once because you created a LearnFRC account and haven't finished a lesson yet. It's the only reminder we'll send about it.`;
  } else if (p.segment === "stalled_early") {
    const last = p.lastLessonTitle
      ? ` Your last one was <strong>${esc(p.lastLessonTitle)}</strong>${
          agoPhrase(p.daysSinceLastLesson)
            ? `, ${agoPhrase(p.daysSinceLastLesson)}`
            : ""
        }.`
      : "";
    intro = `<p style="margin:0 0 16px">You've finished <strong>${plural(p.completed ?? 0, "lesson")}</strong> on LearnFRC.${last} Here's what comes next.</p>`;
    // "There's no streak to keep" used to sit here, and it was simply false.
    // `handle_lesson_completed` awards `10 + least(10, streak - 1)` XP per
    // lesson, where the streak is the run of consecutive days with a
    // completion, so a streak exists, it lapses, and it is worth up to double
    // XP. Telling a learner otherwise is a claim they can disprove from their
    // own dashboard, which shows the multiplier. The replacement says only
    // what is true: nothing already earned goes away, consecutive days pay
    // more, and a new run costs exactly one lesson. No deadline, no
    // streak-at-risk framing: this segment's streak has already lapsed by
    // definition, so urgency here would be manufactured as well as unkind.
    closing = `${positionLine}
      <p style="margin:10px 0 0;color:${T.muted};font-size:14px;line-height:1.55">Nothing you've finished expires. Your lessons and XP stay exactly as you left them. Lessons on back-to-back days earn bonus XP, and a new run starts with your next one, so pick it up whenever the shop's quiet.</p>`;
    reason = `You're getting this because you have a LearnFRC account with lessons in progress.`;
  } else {
    const daysLine =
      p.activeDays && p.activeDays > 1
        ? ` across ${plural(p.activeDays, "day")}`
        : "";
    const last = p.lastLessonTitle
      ? ` Your last one was <strong>${esc(p.lastLessonTitle)}</strong>${
          agoPhrase(p.daysSinceLastLesson)
            ? `, ${agoPhrase(p.daysSinceLastLesson)}`
            : ""
        }.`
      : "";
    intro = `<p style="margin:0 0 16px">You're <strong>${plural(p.completed ?? 0, "lesson")}</strong> into LearnFRC${daysLine}, and that's real work.${last} Whenever you want to pick it back up, this is where you left off.</p>`;
    closing = `${positionLine}
      <p style="margin:10px 0 0;color:${T.muted};font-size:14px;line-height:1.55">Nothing expires and your progress is saved exactly as you left it.</p>`;
    reason = `You're getting this because you have a LearnFRC account with lessons in progress.`;
  }

  // The referral ask is gated on the same 5-lesson milestone the dashboard
  // uses, so it only ever reaches people who have actually earned the invite.
  const inviteBlock =
    p.inviteUrl && p.segment === "deep_churn"
      ? `<p style="margin:28px 0 0;padding-top:20px;border-top:1px solid ${T.line};color:${T.muted};font-size:14px;line-height:1.55">
           Learning with a team? Bring a teammate and you <strong>both get +25 XP</strong>,
           <a href="${p.inviteUrl}" style="color:${T.goInk};font-weight:600;text-decoration:underline">share your invite link</a>.
         </p>`
      : "";

  return marketingShell(
    `
    <p style="margin:0 0 16px">${greeting}</p>
    ${intro}
    ${nextBlock}
    ${emailButtonRowHtml(emailButtonHtml(ctaLabel, ctaHref))}
    ${closing}
    ${inviteBlock}
    <p style="margin:24px 0 0;color:${T.muted}">Gracious professionalism, always. 🤖</p>
  `,
    p.unsubscribeUrl,
    reason
  );
}

/**
 * Consistent admin-notification body (used by edit/submission notifications and
 * the moderation digest) so every operational email looks identical.
 */
export function adminNotifyHtml({
  heading,
  rows = [],
  bodyHtml,
  ctaText,
  ctaUrl,
  note,
}: {
  heading: string;
  rows?: { label: string; value: string }[];
  bodyHtml?: string;
  ctaText?: string;
  ctaUrl?: string;
  note?: string;
}) {
  const rowsHtml = emailRowsHtml(
    rows.map((r) => ({ label: esc(r.label), value: esc(r.value) }))
  );
  return emailShell(`
    ${emailHeadingHtml(esc(heading))}
    ${rowsHtml}
    ${bodyHtml ?? ""}
    ${
      ctaText && ctaUrl
        ? emailButtonRowHtml(emailButtonHtml(`${esc(ctaText)} →`, ctaUrl))
        : ""
    }
    ${note ? emailNoteHtml(esc(note)) : ""}
  `);
}

export function welcomeEmailHtml(name?: string | null) {
  const greeting = name ? `Hey ${name},` : "Welcome aboard,";
  return emailShell(`
    <p style="margin:0 0 16px">${greeting}</p>
    <p style="margin:0 0 16px">Welcome to <strong>LearnFRC</strong>. It's every job on an FRC team written down, from swerve drivetrains and WPILib to the Impact Award and scouting.</p>
    <p style="margin:0">Pick a department, work through the guides, and track your progress as you go.</p>
    ${emailButtonRowHtml(
      emailButtonHtml(
        "Explore the guides →",
        `${process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com"}/guides`
      )
    )}
    <p style="margin:16px 0 0;color:${T.muted}">Gracious professionalism, always. 🤖</p>
  `);
}

export function feedbackEmailHtml({
  message,
  fromEmail,
  page,
}: {
  message: string;
  fromEmail?: string;
  page?: string;
}) {
  // Every interpolation goes through `esc`. `message` used to be `<`-only and
  // `fromEmail`/`page` were interpolated raw, which was fine while the only caller was a
  // server action, but /api/report-error accepts these fields from anonymous
  // visitors, and an unescaped field is markup injected into the admin's inbox.
  return emailShell(`
    ${emailHeadingHtml("New feedback / topic request")}
    ${emailWellHtml(esc(message), undefined, { preWrap: true })}
    ${emailNoteHtml(
      `From: ${esc(fromEmail || "anonymous")}${page ? ` · Page: ${esc(page)}` : ""}`,
      4
    )}
  `);
}

/**
 * Personal reply the admin sends back to someone who left feedback / a support
 * note. Relationship/transactional (a direct answer to a message they sent us),
 * so no marketing footer or unsubscribe is required.
 */
export function feedbackReplyHtml({
  reply,
  original,
}: {
  reply: string;
  original?: string | null;
}) {
  return emailShell(`
    <p style="margin:0 0 4px">Thanks for reaching out to LearnFRC. Here&rsquo;s a reply to your message:</p>
    ${emailWellHtml(esc(reply), undefined, { preWrap: true })}
    ${
      original
        ? `<p style="margin:20px 0 6px;color:${T.muted};font-size:13px;font-weight:500">In reply to what you sent:</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;width:100%"><tr><td style="border:1px solid ${T.line};border-radius:14px;padding:14px 16px;font-family:${T.text};color:${T.muted};font-size:14px;line-height:1.55"><div style="white-space:pre-wrap;word-break:break-word">${esc(
      original
    ).slice(0, 800)}</div></td></tr></table>`
        : ""
    }
    <p style="margin:24px 0 0">Jahaan · LearnFRC</p>
  `);
}

/* ── The newsletter list ──────────────────────────────────────────── */

const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

/**
 * The frame for every email to the newsletter list: why this address is
 * getting it, and a one-click way off (the privacy policy promises the link
 * in every issue). The link opens /unsubscribe/list, which asks before it
 * removes anything, so a mail scanner that opens links can't take anyone off.
 */
const listShell = (inner: string, token: string) =>
  emailFrame(
    inner,
    `You're getting this because this address was added to the LearnFRC list on learnfrc.com.
      <a href="${leaveUrl(siteUrl(), token)}" style="color:${T.goInk};text-decoration:underline">Take me off the list</a>.`
  );

/**
 * List-Unsubscribe headers (RFC 8058), so mail apps can show their own
 * unsubscribe button. A one-click POST to the URL removes the address.
 */
export function listUnsubscribeHeaders(token: string): Record<string, string> {
  return {
    "List-Unsubscribe": `<${oneClickUrl(siteUrl(), token)}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

/**
 * The newsletter confirmation, sent once, to a new address only. Sign-up is
 * one step (typing an address and pressing the button), so anyone can type
 * someone else's: the "not you?" line and the footer link let that person
 * leave in one click. Before Kickoff it names the BIOCORE lessons, with no
 * date, because they go out when they're up.
 */
export function subscribeEmailHtml(kickoffAhead: boolean, token: string) {
  const next = kickoffAhead
    ? "You'll get one email when the BIOCORE lessons for the 2027 game are up, then a short note when new lessons go up. Nothing else."
    : "You'll get a short email when new lessons go up, and nothing else.";
  return listShell(
    `
    <p style="margin:0 0 16px">Thanks for joining the LearnFRC list.</p>
    <p style="margin:0">${next} In the meantime, dive in:</p>
    ${emailButtonRowHtml(emailButtonHtml("Explore the guides", `${siteUrl()}/guides`))}
    ${emailNoteHtml(
      `Didn't sign up? Someone typed in your address. <a href="${leaveUrl(siteUrl(), token)}" style="color:${T.goInk};text-decoration:underline">Take it off the list</a> and you won't hear from us again.`,
      12
    )}
  `,
    token
  );
}

/**
 * One issue to the list (POST /api/newsletter/send). `inner` is the issue's
 * body HTML, written by the owner; the frame adds the leave link.
 */
export function newsletterIssueHtml(inner: string, token: string) {
  return listShell(inner, token);
}

/* ── Old applications ─────────────────────────────────────────────── */

/**
 * To someone whose application from before /apply closed is turned down on
 * /admin/team. Applying there is closed (the marketing role was removed on
 * 2026-11-09), so this is only ever the "no": accepting refuses on the
 * server. Sent with the default reply-to.
 */
export function applicationDecisionHtml({ note, username }: { note?: string | null; username?: string | null }) {
  const greeting = username ? `Hey @${esc(username)},` : "Hey,";
  const noteHtml = note
    ? emailWellHtml(esc(note), "Note from the reviewer", { preWrap: true })
    : "";
  return emailShell(`
    <p style="margin:0 0 16px">${greeting}</p>
    <p style="margin:0 0 16px">Thanks for applying to help with LearnFRC. I'm closing applications for that role, so I'm not taking yours forward. It isn't about you.</p>
    ${noteHtml}
    <p style="margin:0">The lessons are all still yours. Jahaan</p>
  `);
}
