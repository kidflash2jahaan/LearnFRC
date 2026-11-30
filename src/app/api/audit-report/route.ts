import { NextResponse } from "next/server";
import { sendEmail, adminNotifyHtml, emailTokens as T } from "@/lib/email";

export const dynamic = "force-dynamic";

/**
 * Receives the daily accuracy-audit report from the scheduled cloud agent and
 * emails it to the admin. CRON_SECRET-gated so only the audit routine can post
 * here, which keeps the Resend key server-side (the routine never holds it).
 *
 * The report is a page of corrections, set in Pit Lane (docs/DESIGN.md):
 * ruled rows inside the one white card, the wrong line struck through in
 * muted grey, the line that replaced it in bold ink, and the source under it
 * as a quiet muted line. Nothing leans on red and green to say which line is
 * which, so it still reads in a mail client that strips styles.
 */
function authed(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const url = new URL(req.url);
  return (
    req.headers.get("authorization") === `Bearer ${secret}` ||
    url.searchParams.get("secret") === secret ||
    req.headers.get("x-cron-secret") === secret
  );
}

type Applied = { slug: string; itemType?: string; before: string; after: string; source: string };
type Flagged = { slug: string; claim: string; why: string; source?: string };

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The item's small muted label. */
const slug = (text: string) =>
  `<div style="font-size:13px;font-weight:500;color:${T.muted}">${text}</div>`;

/** A section title over its rows. */
const sectionHeading = (text: string, top: number) =>
  `<h2 style="margin:${top}px 0 4px;font-family:${T.display};font-size:18px;line-height:1.3;font-weight:500;letter-spacing:-0.01em;color:${T.ink}">${text}</h2>`;

export async function POST(req: Request) {
  if (!authed(req)) return new NextResponse("Unauthorized", { status: 401 });
  const admin = (process.env.ADMIN_EMAILS || "").split(",")[0]?.trim();
  if (!admin) return NextResponse.json({ ok: false, skipped: "no ADMIN_EMAILS" });

  let body: { scanned?: number; applied?: Applied[]; flagged?: Flagged[] } = {};
  try {
    body = await req.json();
  } catch {
    return new NextResponse("Bad JSON", { status: 400 });
  }
  const scanned = Number(body.scanned ?? 0);
  const applied = Array.isArray(body.applied) ? body.applied.slice(0, 100) : [];
  const flagged = Array.isArray(body.flagged) ? body.flagged.slice(0, 100) : [];

  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

  const appliedHtml = applied.length
    ? applied
        .map(
          (a) => `<div style="margin:0;padding:14px 0;border-top:1px solid ${T.line}">
        ${slug(`article / ${esc(a.slug)}${a.itemType ? ` / ${esc(a.itemType)}` : ""}`)}
        <div style="margin-top:4px;font-weight:600"><a href="${site}/blog/${esc(a.slug)}" style="color:${T.goInk};text-decoration:underline">${esc(a.slug)}</a></div>
        <div style="margin-top:8px;color:${T.muted};font-size:14px;line-height:1.5;text-decoration:line-through">${esc(a.before)}</div>
        <div style="margin-top:4px;color:${T.ink};font-size:14px;line-height:1.5;font-weight:600">${esc(a.after)}</div>
        <div style="margin-top:8px;font-size:13px;line-height:1.5;color:${T.muted};word-break:break-word">source / ${esc(a.source)}</div>
      </div>`
        )
        .join("")
    : `<p style="margin:0;padding:14px 0;border-top:1px solid ${T.line};color:${T.muted}">No fixes applied this run.</p>`;

  const flaggedHtml = flagged.length
    ? flagged
        .map(
          (f) => `<div style="margin:0;padding:14px 0;border-top:1px solid ${T.line}">
        ${slug(`article / ${esc(f.slug)}`)}
        <div style="margin-top:4px;color:${T.ink};font-size:15px;line-height:1.5">${esc(f.claim)}</div>
        <div style="margin-top:6px;color:${T.muted};font-size:13px;line-height:1.5;word-break:break-word">${esc(f.why)}${f.source ? `<br>source / ${esc(f.source)}` : ""}</div>
      </div>`
        )
        .join("")
    : `<p style="margin:0;padding:14px 0;border-top:1px solid ${T.line};color:${T.muted}">Nothing flagged for review.</p>`;

  const html = adminNotifyHtml({
    heading: "Daily accuracy audit",
    rows: [
      { label: "Items scanned", value: String(scanned) },
      { label: "Fixes applied", value: String(applied.length) },
      { label: "Flagged for review", value: String(flagged.length) },
    ],
    bodyHtml: `
      ${sectionHeading("Fixes applied", 24)}
      ${appliedHtml}
      ${sectionHeading("Flagged for your review, not changed", 28)}
      ${flaggedHtml}
    `,
    note: "Auto-applied fixes were each backed by a primary source. Reply-review anything above; edits are reversible in the admin content tools.",
  });

  const res = await sendEmail({
    to: admin,
    subject: `LearnFRC audit: ${applied.length} fixed, ${flagged.length} flagged`,
    html,
  });
  return NextResponse.json({ ok: res.ok, applied: applied.length, flagged: flagged.length });
}
