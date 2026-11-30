import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { loadHold, type HoldDetail } from "@/lib/classes/holds";
import { HOLD_RECORDING_LABELS } from "@/lib/classes/hold-rules";
import { ClassReviewLocked } from "../_locked";
import { clock, megabytes, utcDay, utcStamp } from "../_format";
import {
  ExtendHoldForm,
  HeldRecordingPlayer,
  HoldNoteForm,
  ReleaseHoldForm,
  RetryCopyForm,
} from "../_hold-controls";
import { DeskError, DeskHead, DeskSection } from "@/components/admin/desk";
import { EmptyState } from "@/components/ui/empty-state";
import { Caret } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";

export const metadata: Metadata = {
  // The root template appends " · LearnFRC".
  title: "Evidence hold",
  robots: { index: false, follow: false },
};

/** "Try the copy again" streams a recording into R2 after the response. */
export const maxDuration = 300;

const SESSION_WORD: Record<string, string> = {
  stored: "kept",
  copying: "copying",
  failed: "copy failed",
  gone: "not kept, the link expired",
  pending: "waiting to copy",
  none: "no recording",
};

const CHAT_KIND_WORD: Record<string, string> = {
  link: "link",
  handle: "@handle",
  email: "email",
  phone: "phone number",
  contact_app: "other app",
  contact_phrase: "contact phrase",
  profanity: "profanity",
};

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="label">{label}</dt>
      <dd className="mt-1 break-words text-[15px] leading-snug">{children}</dd>
    </div>
  );
}

function Peers({ hold }: { hold: HoldDetail }) {
  if (hold.peers.length === 0)
    return <EmptyState title="No connections were recorded for this person in the class" />;
  return (
    <div className="card card--flush">
      <div className="scroll-x">
        <table className="table table--boxed min-w-[44rem]">
          <thead>
            <tr>
              <th scope="col">Person</th>
              <th scope="col">IP</th>
              <th scope="col">Place</th>
              <th scope="col">Device</th>
              <th scope="col">Fetched</th>
            </tr>
          </thead>
          <tbody>
            {hold.peers.map((p) => (
              <tr key={p.peerId}>
                <td>
                  {p.handle ? `@${p.handle}` : "deleted account"}
                  <span className="block text-[13px] text-muted">{p.role ?? ""}</span>
                </td>
                {p.ok ? (
                  <>
                    <td className="font-code text-[14px]">{p.summary.ip ?? "not given"}</td>
                    <td>{[p.summary.city, p.summary.region, p.summary.country].filter(Boolean).join(", ") || "not given"}</td>
                    <td>{[p.summary.device, p.summary.os, p.summary.browser].filter(Boolean).join(" / ") || "not given"}</td>
                  </>
                ) : (
                  <td colSpan={3} className="text-muted">
                    Not fetched yet ({p.error === "not_configured" ? "no Cloudflare keys" : p.error}). The sweep tries again.
                  </td>
                )}
                <td className="whitespace-nowrap text-[14px] text-muted">{utcStamp(p.fetchedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Transcript({ hold }: { hold: HoldDetail }) {
  if (hold.transcript.length === 0) return <p className="small">No transcript was kept (none had arrived yet).</p>;
  const sessions = [...new Set(hold.transcript.map((l) => l.sessionId ?? ""))];
  return (
    <ol className="grid gap-1.5">
      {hold.transcript.map((l, i) => (
        <li key={i} className="max-w-[72ch] text-[15px] leading-snug">
          <span className="mr-2 text-[13px] tabular-nums text-muted">
            {sessions.length > 1 ? `s${sessions.indexOf(l.sessionId ?? "") + 1} ` : ""}
            {clock(l.t0)}
          </span>
          <b className="font-medium">{l.label || "someone"}</b>
          {l.role ? <span className="text-muted"> ({l.role})</span> : null}: {l.text}
        </li>
      ))}
    </ol>
  );
}

function Chat({ hold }: { hold: HoldDetail }) {
  if (hold.chat.length === 0) return <p className="small">Nobody wrote in the class chat.</p>;
  return (
    <ol className="grid gap-1.5">
      {hold.chat.map((m) => (
        <li key={m.id} className="max-w-[72ch] text-[15px] leading-snug">
          <span className="mr-2 text-[13px] tabular-nums text-muted">{utcStamp(m.sent_at)}</span>
          <b className="font-medium">@{m.sender_username}</b>
          {m.sender_role !== "student" ? <span className="text-muted"> ({m.sender_role})</span> : null}
          {m.status === "blocked" ? (
            <span className="chip chip--stop ml-2">
              Stopped by the filter: {m.blocked_kinds.map((k) => CHAT_KIND_WORD[k] ?? k).join(", ")}
            </span>
          ) : null}
          : <span className="break-words">{m.body}</span>
        </li>
      ))}
    </ol>
  );
}

/** A 56px summary row inside a card, the caret turning over when open. */
const SUMMARY =
  "disclosure min-h-14 px-[var(--card-pad)] text-[16px] focus-visible:outline-offset-[-3px]";

export default async function HoldPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await getSession();
  if (!user) redirect(`/login?next=/admin/classes/holds/${encodeURIComponent(id)}`);

  const res = await loadHold(user, id);
  if (!res.ok) {
    if (res.code === "forbidden") return <ClassReviewLocked what="Evidence holds can include recordings of minors." />;
    return <DeskError message={res.error} back={{ href: "/admin/classes/holds", label: "Back to the holds" }} />;
  }

  const h = res.hold;
  const crumbs = [
    { href: "/admin/classes", label: "Classes" },
    { href: "/admin/classes/holds", label: "Holds" },
  ];

  if (h.hidden) {
    return (
      <div className="wrap page">
        <DeskHead crumbs={crumbs} current={id.slice(0, 8)} title={h.placeholder}>
          <p>
            <span className="chip chip--ink">Restricted</span>
          </p>
          <p className="lead">
            This hold is restricted: its transcript, chat and recording open for the safety lead only,
            until he releases them.
            {h.class ? ` It's about the class "${h.class.title}" on ${utcDay(h.class.startsAt)}.` : ""}{" "}It&rsquo;s
            kept until {utcDay(h.expiresAt)}.
          </p>
        </DeskHead>
      </div>
    );
  }

  const canRetry = !!h.class && res.r2Configured && (h.recordingStatus === "failed" || h.recordingStatus === "none");
  const hasStored = h.recordingStatus === "stored" || h.recordings.some((r) => r.status === "stored");

  return (
    <div className="wrap page">
      <DeskHead crumbs={crumbs} current={id.slice(0, 8)} title={h.reasonLabel}>
        <p>
          <span className={h.restricted ? "chip chip--ink" : "chip chip--line"}>
            {h.restricted ? "Restricted" : "Evidence"}
          </span>
        </p>
        {h.restricted ? (
          <div className="rounded-m border border-stop bg-stop-soft p-4 text-[15px] leading-[1.5]">
            <p className="flex items-center gap-2.5 font-medium">
              <Led on tone="stop" size="sm" />
              Restricted: safety lead only
            </p>
            <p className="mt-1.5">
              Only you can see this until you release it. Don&rsquo;t download, screenshot, copy,
              forward or show anyone the material, not even to report it. Watch or read only as much
              as you need to know what it is. The{" "}
              <Link href="/admin/classes/playbook" className="link link--ink">
                playbook
              </Link>{" "}
              has the steps.
            </p>
          </div>
        ) : null}
      </DeskHead>

      <dl className="card mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
        <Fact label="About">
          {h.subjectHandle ? `@${h.subjectHandle}` : h.subjectUserId ? "a deleted account" : "the whole class"}
          {h.subjectEmail ? <span className="block text-muted">{h.subjectEmail}</span> : null}
          {h.subjectUserId ? (
            <span className="mt-0.5 block text-[13px] text-muted">
              {h.subjectAccountExists ? "Account still exists" : "Account deleted"}, <code className="break-all">{h.subjectUserId}</code>
            </span>
          ) : null}
        </Fact>
        <Fact label="Class">
          {h.class ? (
            <>
              <Link href={`/admin/classes/${h.class.id}`} className="link">
                {h.class.title}
              </Link>
              <span className="block text-muted">
                {utcStamp(h.class.startsAt)}
                {h.class.teacherHandle ? `, taught by @${h.class.teacherHandle}` : ""}
              </span>
            </>
          ) : (
            "No class in the 90 days before the account was held."
          )}
        </Fact>
        <Fact label="Taken">
          {utcStamp(h.createdAt)}
          {h.createdByHandle ? ` by @${h.createdByHandle}` : " by the site"}
        </Fact>
        <Fact label="Kept until">
          {h.expired ? `${utcDay(h.expiresAt)}, expired: deleted at the next daily sweep` : utcDay(h.expiresAt)}
        </Fact>
        <Fact label="CyberTipline report">{h.ncmecReportId ?? "None recorded"}</Fact>
        <Fact label="Released to reviewers">
          {h.releasedAt ? `${utcStamp(h.releasedAt)}${h.releasedByHandle ? ` by @${h.releasedByHandle}` : ""}` : "No"}
        </Fact>
      </dl>

      {h.notes ? (
        <div className="well mt-4 max-w-[68ch]">
          <p className="label">Notes</p>
          <p className="mt-1.5 whitespace-pre-wrap break-words">{h.notes}</p>
        </div>
      ) : null}

      <DeskSection id="write-h" title="Write down what you did">
        <div className="card grid gap-10 lg:grid-cols-2">
          <HoldNoteForm holdId={h.id} ncmecReportId={h.ncmecReportId} />
          <div className="grid content-start gap-8">
            <ExtendHoldForm holdId={h.id} />
            {h.restricted && res.safetyLead ? <ReleaseHoldForm holdId={h.id} /> : null}
          </div>
        </div>
      </DeskSection>

      <section id="recording" aria-labelledby="recording-h" className="mt-16 lg:mt-20">
        <h2 id="recording-h" className="h3">
          Recording
        </h2>
        <p className="small mt-2">{HOLD_RECORDING_LABELS[h.recordingStatus]}</p>
        {h.recordings.length || hasStored || canRetry ? (
          <div className="card mt-6">
            {h.recordings.length ? (
              <ul className="grid gap-1.5 text-[15px]">
                {h.recordings.map((r, i) => (
                  <li key={r.sessionId}>
                    <span className="font-medium">Session {i + 1}:</span> {SESSION_WORD[r.status] ?? r.status}
                    <span className="text-muted">
                      {r.bytes ? `, ${megabytes(r.bytes)}` : ""}
                      {r.error ? ` (${r.error === "r2_not_configured" ? "no R2 keys yet" : r.error})` : ""}
                      {r.status !== "stored" && r.sourceExpiresAt ? `, Cloudflare's link lasts until ${utcStamp(r.sourceExpiresAt)}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            {hasStored || canRetry ? (
              <div className={h.recordings.length ? "mt-6 flex flex-wrap items-start gap-4 border-t border-line pt-6" : "flex flex-wrap items-start gap-4"}>
                {hasStored ? <HeldRecordingPlayer holdId={h.id} /> : null}
                {canRetry ? <RetryCopyForm holdId={h.id} /> : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <DeskSection
        id="peers-h"
        title="Connections"
        lead={
          <>
            From Cloudflare, for {h.subjectUserId ? "this person and " : ""}the teacher. Cloudflare keeps these
            for six months, so they&rsquo;re copied here.
          </>
        }
      >
        <Peers hold={h} />
      </DeskSection>

      {h.class ? (
        <DeskSection id="said-h" title="What was said">
          <div className="grid gap-4">
            <details className="group card card--flush">
              <summary className={SUMMARY}>
                <span>
                  Transcript{" "}
                  <span className="font-normal text-muted">
                    {h.transcript.length} {h.transcript.length === 1 ? "line" : "lines"}
                  </span>
                </span>
                <Caret />
              </summary>
              <div className="border-t border-line px-[var(--card-pad)] py-5">
                <Transcript hold={h} />
              </div>
            </details>
            <details className="group card card--flush">
              <summary className={SUMMARY}>
                <span>
                  Chat{" "}
                  <span className="font-normal text-muted">
                    {h.chat.length} {h.chat.length === 1 ? "message" : "messages"}
                    {h.chat.some((m) => m.status === "blocked")
                      ? `, ${h.chat.filter((m) => m.status === "blocked").length} stopped by the filter`
                      : ""}
                  </span>
                </span>
                <Caret />
              </summary>
              <div className="border-t border-line px-[var(--card-pad)] py-5">
                <Chat hold={h} />
              </div>
            </details>
          </div>
        </DeskSection>
      ) : null}
    </div>
  );
}
