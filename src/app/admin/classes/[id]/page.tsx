import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { HANDLING_LINE, loadClassReview } from "@/lib/app/admin-classes";
import { pacificTime } from "@/lib/classes/emails";
import { clock } from "@/lib/classes/code-flags";
import { CATEGORY_WORDS } from "@/lib/classes/review-prompt";
import { CODE_KIND_WORDS, VIDEO_LINE } from "@/lib/classes/safety-routing";
import { HoldForm, ToolButton } from "../_controls";
import { DecisionForm } from "./_decision";
import { ClassRecord } from "./_record";
import { AdminLocked, DeskError, DeskHead, DeskSection, Meta } from "@/components/admin/desk";
import { EmptyState } from "@/components/ui/empty-state";
import { Arrow } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";

export const metadata: Metadata = {
  title: "Class review",
  robots: { index: false, follow: false },
};

// "Rerun notes" runs the review after the response, and "Pull from
// Cloudflare" reconciles while you wait: both need the room.
export const maxDuration = 300;

/**
 * /admin/classes/[id]: one class's review (classes-design.md 7.6). The header,
 * attendance and minutes, the notes (code flags and the model's flags, each
 * jumping to its transcript line), the transcript and chat, the recording,
 * reports, and the decision. Restricted reviews show only the header and
 * "Dhiren is handling this one" to anyone but the safety lead.
 *
 * ?decide=approve|reject (the email's buttons) only picks the choice.
 */

const VERDICT_WORD: Record<string, string> = { looks_fine: "Looks fine", needs_review: "Needs a look", urgent: "Urgent" };
const MATCH_WORD: Record<string, string> = {
  matches: "covered the topic",
  partly: "partly covered the topic",
  off_topic: "off topic",
  unclear: "unclear whether it covered the topic",
};
const REVIEW_STATUS_WORD: Record<string, string> = {
  pending: "Notes are coming: transcripts arrive after the class, and notes about half an hour after it ends.",
  failed: "The notes failed. The sweep retries up to 3 times; Rerun notes tries now.",
  refused: "Claude declined to write notes for this class. Follow the playbook before reading the transcript.",
  no_transcript: "No transcript came in, so these notes are from code checks only. Watch the recording if it matters.",
  ready: "",
};
const END_WORD: Record<string, string> = {
  teacher: "the teacher ended it",
  admin: "staff ended it",
  time: "time ran out",
  empty: "the room emptied",
  teacher_gone: "no teacher for 10 minutes",
  reports: "ended after two reports",
  paused: "classes were paused",
  sweep: "never started",
};
const REASON_WORD: Record<string, string> = {
  private_contact: "asked to talk privately or meet up",
  sexual: "sexual or inappropriate",
  unsafe: "feels unsafe",
  harassment: "harassment",
  offensive: "offensive",
  personal_info: "personal info",
  impersonation: "impersonation",
  spam: "spam",
  other: "other",
};

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="label">{label}</dt>
      <dd className="mt-1 break-words text-[15px] leading-snug">{value}</dd>
    </div>
  );
}

function Locked() {
  return (
    <AdminLocked title="Class reviewers only">
      Class reviews are open to LearnFRC&rsquo;s super admins and the safety lead only.
    </AdminLocked>
  );
}

/** "in_review" to "In review". */
function word(s: string): string {
  const w = s.replace(/_/g, " ");
  return w.charAt(0).toUpperCase() + w.slice(1);
}

/** A flag's severity as a chip: urgent reads as a stop, the rest as a word. */
function Severity({ level }: { level: string }) {
  const stop = level === "urgent";
  return <span className={stop ? "chip chip--stop" : "chip"}>{word(level)}</span>;
}

export default async function ClassReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/admin/classes/${encodeURIComponent(id)}`);

  const res = await loadClassReview(user, id);
  if (!res.ok) {
    if (res.code === "forbidden") return <Locked />;
    if (res.code === "not_found") notFound();
    return <DeskError message={res.error} back={{ href: "/admin/classes", label: "Back to classes" }} />;
  }
  const p = res.page;
  const decide = sp.decide === "approve" || sp.decide === "reject" ? sp.decide : null;
  const decided = p.status === "approved" || p.status === "rejected";
  const rev = p.review;

  return (
    <div className="wrap page">
      <DeskHead crumbs={[{ href: "/admin/classes", label: "Classes" }]} current="Review" title={p.title}>
        <p className="flex flex-wrap gap-2">
          <span className={p.status === "live" || p.status === "approved" ? "chip chip--go" : p.status === "rejected" ? "chip chip--stop" : "chip"}>
            {p.status === "live" || p.status === "approved" ? <Led on pulse={p.status === "live"} size="sm" /> : null}
            {word(p.status)}
          </span>
          {p.firstClass ? <span className="chip chip--line">Teacher&rsquo;s first class</span> : null}
          {rev?.verdict ? (
            <span className={rev.verdict === "urgent" ? "chip chip--stop" : "chip chip--line"}>
              {rev.verdict === "urgent" ? <Led on tone="stop" size="sm" /> : null}
              {VERDICT_WORD[rev.verdict]}
            </span>
          ) : null}
          {p.restricted ? <span className="chip chip--ink">Restricted</span> : null}
          {p.keepEvidence ? <span className="chip chip--line">Evidence kept</span> : null}
          {p.app === "dev" ? <span className="chip">Dev app</span> : null}
        </p>
      </DeskHead>

      <dl className="card mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
        <Row label="Teacher" value={p.teacherUsername ? `@${p.teacherUsername}` : "A deleted account"} />
        <Row
          label="Topic"
          value={
            p.topic ? (
              <a href={p.topic.url} className="link">
                {p.topic.title}
              </a>
            ) : (
              "General class, no lesson or module"
            )
          }
        />
        <Row label="Scheduled" value={`${pacificTime(p.startsAt)}, ${p.durationMinutes} min`} />
        <Row label="Went live" value={p.liveStartedAt ? pacificTime(p.liveStartedAt) : "Never"} />
        <Row label="Ended" value={p.endedAt ? `${pacificTime(p.endedAt)}${p.endReason ? ` (${END_WORD[p.endReason] ?? p.endReason})` : ""}` : "Not yet"} />
        <Row label="Hard end" value={pacificTime(p.hardEndAt)} />
      </dl>
      {p.description ? <p className="mt-5 max-w-[64ch] whitespace-pre-wrap text-muted">{p.description}</p> : null}

      {p.hidden ? (
        <section aria-label="Restricted" className="card mt-10 max-w-[46rem]">
          <p className="flex items-center gap-2.5 label">
            <Led on tone="stop" size="sm" />
            Restricted
          </p>
          <p className="h4 mt-3">{HANDLING_LINE}</p>
          <p className="mt-2 text-muted">
            The notes, transcript, chat and recording are the safety lead&rsquo;s until he releases them.
          </p>
        </section>
      ) : (
        <>
          <DeskSection id="notes-h" title="Notes">
            <div className="card">
              {rev ? (
                <>
                  {REVIEW_STATUS_WORD[rev.status] ? <p className="well max-w-[64ch]">{REVIEW_STATUS_WORD[rev.status]}</p> : null}
                  {rev.error && rev.status === "failed" ? <p className="error mt-3">{rev.error}</p> : null}
                  {rev.lessonMatch && p.topic ? <p className="small mt-4">Claude says it {MATCH_WORD[rev.lessonMatch] ?? rev.lessonMatch}.</p> : null}
                  {rev.summaryMd ? (
                    <div className="mt-3 max-w-[66ch] whitespace-pre-wrap text-[16px] leading-[1.6]">{rev.summaryMd}</div>
                  ) : null}

                  <h3 className="h4 mt-8">Things to check</h3>
                  {rev.flags.length + rev.codeFlags.length === 0 ? (
                    <p className="small mt-2">Nothing flagged.</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-line border-t border-line">
                      {rev.flags.map((f, i) => (
                        <li key={`m-${i}`} className="py-3.5 text-[15px] leading-snug">
                          <span className="flex flex-wrap items-center gap-2">
                            {f.atSeconds != null ? (
                              <a href={`#t-${f.atSeconds}`} className="link tabular-nums">
                                {clock(f.atSeconds)}
                              </a>
                            ) : null}
                            <Severity level={f.severity} />
                            <b className="font-medium">{CATEGORY_WORDS[f.category] ?? f.category}</b>
                          </span>
                          <span className="mt-1.5 block">
                            {f.speakerUsername ? `@${f.speakerUsername}` : f.speaker ? `Speaker ${f.speaker}` : "Unknown speaker"}: {f.why}
                          </span>
                          {f.quote ? <span className="mt-1 block text-muted">&ldquo;{f.quote}&rdquo;</span> : null}
                        </li>
                      ))}
                      {rev.codeFlags.map((f, i) => (
                        <li key={`c-${i}`} className="py-3.5 text-[15px] leading-snug">
                          <span className="flex flex-wrap items-center gap-2">
                            {f.atSeconds != null ? (
                              <a href={`#t-${Math.floor(f.atSeconds)}`} className="link tabular-nums">
                                {clock(f.atSeconds)}
                              </a>
                            ) : null}
                            <Severity level={f.severity} />
                            <b className="font-medium">{CODE_KIND_WORDS[f.kind] ?? f.kind}</b>
                          </span>
                          <span className="mt-1.5 block">{f.detail}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="small mt-5 max-w-[64ch]">{VIDEO_LINE}</p>
                  <Meta className="mt-2">
                    <span>{rev.model ?? "No model"}</span>
                    <span>Prompt {rev.promptVersion ?? "none"}</span>
                    <span>
                      {rev.attempts} {rev.attempts === 1 ? "attempt" : "attempts"}
                    </span>
                    {rev.emailedAt ? <span>Emailed {pacificTime(rev.emailedAt)}</span> : null}
                  </Meta>
                </>
              ) : (
                <EmptyState title="No notes yet">They come about half an hour after the class ends.</EmptyState>
              )}
              <div className="mt-6 flex flex-wrap items-start gap-3 border-t border-line pt-5">
                <ToolButton tool="rerun" classId={p.id} label="Rerun notes" pendingLabel="Starting" />
                <ToolButton tool="pull" classId={p.id} label="Pull from Cloudflare" pendingLabel="Pulling" />
                {p.restricted && p.reviewer.role === "safety_lead" && p.reviewer.canSeeRestricted ? (
                  <ToolButton
                    tool="release"
                    classId={p.id}
                    label="Release to reviewers"
                    pendingLabel="Releasing"
                    armedText="One more click lets super admins read this review, its transcript and its recording."
                  />
                ) : null}
              </div>
            </div>
          </DeskSection>

          <DeskSection id="attendance-h" title="Attendance and minutes">
            <dl className="card grid grid-cols-2 gap-x-6 gap-y-5 sm:gap-x-8 lg:grid-cols-4">
              <Row label="Teacher minutes" value={<span className="num text-[22px]">{p.minutes.computed}</span>} />
              <Row
                label="Without flagged students"
                value={p.minutes.excluded.length ? `${p.minutes.withoutFlagged} (leaves out ${p.minutes.excluded.map((e) => `@${e.username ?? "?"}`).join(", ")})` : "Nobody flagged"}
              />
              <Row label="One-on-one minutes" value={<span className="num text-[22px]">{p.minutes.oneOnOne}</span>} />
              <Row
                label="Camera and screen share"
                value={
                  [...p.minutes.camera.map((c) => `camera @${c.username ?? "?"} ${c.minutes}`), ...p.minutes.screenshare.map((c) => `screen @${c.username ?? "?"} ${c.minutes}`)].join(", ") ||
                  "None"
                }
              />
            </dl>
            {p.attendance.length === 0 ? (
              <EmptyState title="Nobody joined" className="mt-4" />
            ) : (
              <div className="card card--flush mt-4">
                <div className="scroll-x">
                  <table className="table table--boxed">
                    <thead>
                      <tr>
                        <th scope="col">Username</th>
                        <th scope="col">Role</th>
                        <th scope="col">Age</th>
                        <th scope="col">Parent email</th>
                        <th scope="col">Account</th>
                        <th scope="col">Joined</th>
                        <th scope="col">Left</th>
                        <th scope="col" className="num-col">Min</th>
                      </tr>
                    </thead>
                    <tbody>
                      {p.attendance.map((a, i) => (
                        <tr key={`${a.userId}-${i}`}>
                          <td>{a.username ? `@${a.username}` : "a deleted account"}</td>
                          <td>{a.role}</td>
                          <td>{a.ageBand ?? (a.role === "staff" ? "staff" : "unknown")}</td>
                          <td className="break-all">
                            {a.parentEmail ? (
                              <a href={`mailto:${a.parentEmail}`} className="link">
                                {a.parentEmail}
                              </a>
                            ) : a.role === "student" ? (
                              a.parentAttested ? "none on file, confirmed a parent knows" : "none on file"
                            ) : (
                              ""
                            )}
                          </td>
                          <td>{a.accountAgeDays != null ? `${a.accountAgeDays} days` : "?"}</td>
                          <td className="whitespace-nowrap">{pacificTime(a.joinedAt)}</td>
                          <td className="whitespace-nowrap">{a.leftAt ? pacificTime(a.leftAt) : "still in"}</td>
                          <td className="num-col tabular-nums">{a.minutes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </DeskSection>

          <DeskSection id="record-h" title="Transcript and chat">
            <ClassRecord transcript={p.transcript} chat={p.chat} />
          </DeskSection>

          <section id="recording" aria-labelledby="recording-h" className="mt-16 lg:mt-20">
            <h2 id="recording-h" className="h3">
              Recording
            </h2>
            <div className="card mt-6">
              {p.recordings.length === 0 ? (
                <EmptyState title="No session was recorded" />
              ) : (
                <ul className="grid gap-8">
                  {p.recordings.map((s, i) => (
                    <li key={s.sessionId}>
                      <Meta>
                        <span className="font-medium text-[var(--text)]">Session {i + 1}</span>
                        {s.expiresAt ? <span>Link good until {pacificTime(s.expiresAt)}</span> : null}
                      </Meta>
                      {s.url ? (
                        <video controls preload="none" src={s.url} className="mt-3 w-full max-w-[48rem] rounded-m bg-ink" />
                      ) : (
                        <p className="small mt-2">
                          {s.expiresAt ? "Cloudflare deleted this recording after 7 days." : "The recording hasn't uploaded yet."}{" "}
                          {p.holds ? (
                            <>
                              A copy may be held:{" "}
                              <Link href="/admin/classes/holds" className="link">
                                open the holds
                              </Link>
                              .
                            </>
                          ) : null}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-8 border-t border-line pt-6">
                <HoldForm classId={p.id} held={p.holds} />
              </div>
            </div>
          </section>

          {p.events.length ? (
            <DeskSection id="events-h" title="What happened">
              <ul className="card card--flush divide-y divide-line">
                {p.events.map((e, i) => (
                  <li key={`${e.at}-${i}`} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-[var(--card-pad)] py-3 text-[15px]">
                    <span className="shrink-0 text-[14px] tabular-nums text-muted">{pacificTime(e.at)}</span>
                    <span>
                      {word(e.kind)}
                      {e.actorUsername ? ` by @${e.actorUsername}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </DeskSection>
          ) : null}
        </>
      )}

      <DeskSection id="reports-h" title="Reports about this class" count={p.reports.length}>
        {p.reports.length === 0 ? (
          <EmptyState title="No reports" />
        ) : (
          <>
            <ul className="card card--flush divide-y divide-line">
              {p.reports.map((r) => (
                <li key={r.id} className="px-[var(--card-pad)] py-4 text-[15px]">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span className="chip">{word(r.status)}</span>
                    <span>
                      About {r.reportedUsername ? `@${r.reportedUsername}` : "someone"}: {REASON_WORD[r.reason] ?? r.reason}
                    </span>
                    <span className="text-[14px] tabular-nums text-muted">{pacificTime(r.createdAt)}</span>
                  </span>
                  {r.details ? (
                    <span className="mt-1.5 block whitespace-pre-wrap text-[14px] text-muted">They wrote: {r.details}</span>
                  ) : null}
                </li>
              ))}
            </ul>
            <p className="mt-3">
              <Link href="/admin/reports" className="tlink tlink--go">
                <span>Answer them on the reports desk</span>
                <Arrow />
              </Link>
            </p>
          </>
        )}
      </DeskSection>

      <DeskSection id="decision-h" title="Decision">
        <div className="card">
          {decided ? (
            <div className="max-w-xl">
              <p className="flex items-center gap-2.5 font-medium">
                <Led on={p.status === "approved"} tone={p.status === "approved" ? "go" : "stop"} size="sm" />
                <span>
                  {p.status === "approved" ? `Approved, ${p.decision.creditedMinutes ?? 0} minutes credited` : "Rejected"}
                  {p.decision.decidedBy ? ` by @${p.decision.decidedBy}` : ""}
                  {p.decision.decidedAt ? `, ${pacificTime(p.decision.decidedAt)}` : ""}.
                </span>
              </p>
              {p.decision.note ? <p className="mt-2 text-muted">{p.decision.note}</p> : null}
            </div>
          ) : p.canDecide ? (
            <DecisionForm
              classId={p.id}
              initial={decide}
              computed={p.minutes.computed}
              withoutFlagged={p.minutes.withoutFlagged}
              excluded={p.minutes.excluded.map((e) => `@${e.username ?? "?"}`).join(", ")}
              maxMinutes={p.durationMinutes + 45}
            />
          ) : (
            <p className="small">
              {p.hidden ? HANDLING_LINE : p.status === "canceled" ? "This class was canceled." : "A class can be decided once it ends."}
            </p>
          )}
        </div>
      </DeskSection>
    </div>
  );
}
