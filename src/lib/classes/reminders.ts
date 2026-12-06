import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailFor } from "@/lib/app/admin-notify";
import { classReminderAllowed } from "@/lib/app/classes";
import { classesVisible, joinsPaused } from "@/lib/classes/config";
import { recordEmailFailure, type ClassMail } from "@/lib/classes/emails";
import {
  reminderEmailsOn,
  studentReminderEmail,
  teacherReminderEmail,
  type ReminderClass,
} from "@/lib/classes/emails-reminders";
import {
  REMINDER_RULES,
  reminderIdempotencyKey,
  remindersDue,
  resendAlreadySent,
  type DueReminder,
  type ReminderKind,
  type ReminderRecipient,
  type ReminderRecord,
  type ReminderRole,
  type ReminderStatus,
} from "@/lib/classes/reminder-rules";
import type { RtkApp } from "@/lib/classes/types";
import { sendEmail } from "@/lib/email";

/**
 * Sends the class reminders that are due: a step of the sweep (runSweep in
 * reconcile.ts, every 5 minutes), right after the ends. The rules are in
 * reminder-rules.ts.
 *
 * Each reminder is claimed in class_reminders before it's sent, and sent only
 * when the claim went in, so two overlapping sweeps never send one twice:
 *   new    insert ... on conflict do nothing, returning the row;
 *   retry  a `failed` row, updated only while its status and attempts are
 *          still what this sweep read (one sweep wins);
 *   stale  a `sending` row whose run died, the same way.
 * Then the row becomes `sent` or `failed`. Every send carries the same Resend
 * idempotency key, so a retry of a send that did go through isn't delivered
 * again.
 *
 * Only this deployment's app's classes (dev and prod share the database), and
 * only with CLASSES_ENROLL_EMAILS=1. With it off nothing is read or recorded,
 * so turning it on later still sends whatever is due then. Held, the same
 * way, while classes are hidden (the class page is a 404 and a teacher can't
 * cancel) or joins are paused (nobody could come in).
 *
 * Nobody the room would refuse for good gets one (classReminderAllowed in
 * src/lib/app/classes.ts): a student whose parent said no or whose OK was
 * withdrawn, an account now 18, a student and teacher who blocked each
 * other. Nothing is recorded for them, so if that changes while it's still
 * due, it goes then.
 *
 * Short runs. The ends come first in the sweep, every Resend call has a
 * timeout (sendEmail), and a run starts no new send after
 * DEFAULT_LIMITS.budgetMs or DEFAULT_LIMITS.maxSends: whatever is left goes
 * on the next run, 5 minutes later.
 */

export type ReminderSweepSummary = {
  /** False when CLASSES_ENROLL_EMAILS isn't 1: nothing was checked. */
  on: boolean;
  /** Why nothing was checked although the flag is on. */
  held: "hidden" | "joins_paused" | null;
  /** Scheduled classes starting within 24 hours. */
  classes: number;
  sent: number;
  failed: number;
  /** Another sweep claimed it first. */
  raced: number;
  /** The account has no email address. */
  noEmail: number;
  /** Shut out of the class for good (classReminderAllowed): not sent. */
  skipped: number;
  /** Due but left for the next run (the run's send cap or time budget). */
  deferred: number;
  errors: string[];
};

type Send = (m: ClassMail) => Promise<{ ok: boolean; error?: string }>;

const DEFAULT_LIMITS = {
  /** Most sends per run. */
  maxSends: 100,
  /** No new send starts after this long into the run. */
  budgetMs: 60_000,
  /** Between sends: Resend's API takes 2 requests a second. */
  gapMs: 600,
};

type ClassRow = {
  id: string;
  title: string;
  starts_at: string;
  duration_minutes: number;
  status: string;
  teacher_id: string | null;
  created_at: string;
};

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The row's key, for .match(). */
const keyOf = (cls: ClassRow, userId: string, kind: ReminderKind) => ({
  class_id: cls.id,
  user_id: userId,
  kind,
  starts_at: cls.starts_at,
});

/**
 * Claims one reminder for this run. Returns the row's attempts after the
 * claim, or null when another sweep got it first.
 */
async function claim(cls: ClassRow, d: DueReminder, now: Date): Promise<number | null> {
  const admin = createAdminClient();
  const nowIso = now.toISOString();
  if (d.claim === "new") {
    const { data, error } = await admin
      .from("class_reminders")
      .upsert(
        {
          class_id: cls.id,
          user_id: d.userId,
          kind: d.kind,
          starts_at: cls.starts_at,
          role: d.role,
          status: "sending",
          attempts: 1,
          claimed_at: nowIso,
        },
        { onConflict: "class_id,user_id,kind,starts_at", ignoreDuplicates: true }
      )
      .select("attempts");
    if (error) throw new Error(`class_reminders claim: ${error.message}`);
    return data?.length ? 1 : null;
  }
  const next = d.attempts + 1;
  let q = admin
    .from("class_reminders")
    .update({ status: "sending", attempts: next, claimed_at: nowIso, last_error: null })
    .match(keyOf(cls, d.userId, d.kind))
    .eq("status", d.claim === "retry" ? "failed" : "sending")
    .eq("attempts", d.attempts);
  if (d.claim === "stale") q = q.lt("claimed_at", new Date(now.getTime() - REMINDER_RULES.staleSendingMs).toISOString());
  const { data, error } = await q.select("attempts");
  if (error) throw new Error(`class_reminders reclaim: ${error.message}`);
  return data?.length ? next : null;
}

/** Records how the send went, on the row this run claimed. */
async function finish(cls: ClassRow, d: DueReminder, attempts: number, res: { ok: boolean; error?: string }): Promise<void> {
  const set = res.ok
    ? { status: "sent" as ReminderStatus, sent_at: new Date().toISOString(), last_error: null }
    : { status: "failed" as ReminderStatus, last_error: (res.error ?? "unknown error").slice(0, 300) };
  const { error } = await createAdminClient()
    .from("class_reminders")
    .update(set)
    .match(keyOf(cls, d.userId, d.kind))
    .eq("attempts", attempts)
    .eq("status", "sending");
  if (error) throw new Error(`class_reminders record: ${error.message}`);
}

function messageFor(cls: ClassRow, role: ReminderRole, kind: ReminderKind, to: string): ClassMail {
  const input: ReminderClass = {
    classId: cls.id,
    title: cls.title,
    startsAt: cls.starts_at,
    durationMinutes: cls.duration_minutes,
  };
  return role === "teacher" ? teacherReminderEmail(input, kind, to) : studentReminderEmail(input, kind, to);
}

/**
 * Sends every reminder due now (one class with `classId`: dev servers and
 * tests). `send` and `limits` are for the checks
 * (scripts/classes/checks/reminders.check.ts); the sweep passes neither.
 */
export async function sendDueReminders(opts: {
  app: RtkApp;
  now: Date;
  classId?: string | null;
  send?: Send;
  limits?: Partial<typeof DEFAULT_LIMITS>;
}): Promise<ReminderSweepSummary> {
  const summary: ReminderSweepSummary = {
    on: reminderEmailsOn(),
    held: null,
    classes: 0,
    sent: 0,
    failed: 0,
    raced: 0,
    noEmail: 0,
    skipped: 0,
    deferred: 0,
    errors: [],
  };
  if (!summary.on) return summary;
  if (!(await classesVisible())) {
    summary.held = "hidden";
    return summary;
  }
  if (await joinsPaused()) {
    summary.held = "joins_paused";
    return summary;
  }
  const { app, now } = opts;
  const send = opts.send ?? sendEmail;
  const limits = { ...DEFAULT_LIMITS, ...opts.limits };
  // The real clock, not `now` (a check may pass a moment in the future).
  const runStarted = Date.now();
  const admin = createAdminClient();

  let q = admin
    .from("classes")
    .select("id, title, starts_at, duration_minutes, status, teacher_id, created_at")
    .eq("rtk_app", app)
    .eq("status", "scheduled")
    .gt("starts_at", now.toISOString())
    .lte("starts_at", new Date(now.getTime() + REMINDER_RULES.dayBeforeMs).toISOString())
    .order("starts_at", { ascending: true })
    .limit(50);
  if (opts.classId) q = q.eq("id", opts.classId);
  const { data: classes, error } = await q;
  if (error) {
    summary.errors.push(`classes: ${error.message}`);
    return summary;
  }
  summary.classes = classes?.length ?? 0;

  let attempted = 0;
  for (const cls of (classes ?? []) as ClassRow[]) {
    try {
      const [enr, recs] = await Promise.all([
        admin.from("class_enrollments").select("user_id, enrolled_at, updated_at").eq("class_id", cls.id).eq("status", "enrolled"),
        admin
          .from("class_reminders")
          .select("user_id, kind, starts_at, status, attempts, claimed_at")
          .eq("class_id", cls.id)
          .eq("starts_at", cls.starts_at),
      ]);
      if (enr.error) throw new Error(`class_enrollments: ${enr.error.message}`);
      if (recs.error) throw new Error(`class_reminders: ${recs.error.message}`);

      const recipients: ReminderRecipient[] = [
        ...(cls.teacher_id ? [{ userId: cls.teacher_id, role: "teacher" as const, signedUpAt: cls.created_at }] : []),
        // A re-enrollment sets updated_at, so it counts from then.
        ...(enr.data ?? []).map((e) => ({
          userId: e.user_id as string,
          role: "student" as const,
          signedUpAt: ((e.updated_at as string | null) ?? (e.enrolled_at as string | null)) || null,
        })),
      ];
      const records: ReminderRecord[] = (recs.data ?? []).map((r) => ({
        userId: r.user_id as string,
        kind: r.kind as ReminderKind,
        startsAt: r.starts_at as string,
        status: r.status as ReminderStatus,
        attempts: r.attempts as number,
        claimedAt: r.claimed_at as string,
      }));

      for (const d of remindersDue({ status: cls.status, startsAt: cls.starts_at }, recipients, records, now)) {
        if (attempted >= limits.maxSends || Date.now() - runStarted >= limits.budgetMs) {
          summary.deferred++;
          continue;
        }
        // One reminder's problem never holds up the rest. A row left `sending`
        // (the record failed after the send) is reclaimed after 10 minutes,
        // and the idempotency key keeps Resend from delivering it twice.
        try {
          if (!(await classReminderAllowed({ id: d.userId, role: d.role }, cls.teacher_id, now))) {
            summary.skipped++;
            continue;
          }
          const to = await emailFor(d.userId);
          if (!to) {
            summary.noEmail++;
            continue;
          }
          const attempts = await claim(cls, d, now);
          if (attempts === null) {
            summary.raced++;
            continue;
          }
          if (attempted > 0) await pause(limits.gapMs);
          attempted++;
          const message = messageFor(cls, d.role, d.kind, to);
          message.idempotencyKey = reminderIdempotencyKey(cls.id, d.userId, d.kind, cls.starts_at);
          const what = `class reminder ${d.kind} (${d.role})`;
          const res = await send(message);
          // A 409 for this key with a changed payload (a new address, new
          // copy) means an earlier attempt already went out: that's sent.
          // So not sendClassEmail, which would record it as a failure; the
          // real failures are logged and recorded the same way here.
          const delivered = res.ok || resendAlreadySent(res.error);
          if (delivered) summary.sent++;
          else {
            summary.failed++;
            console.error(`classes email failed (${what}):`, res.error);
            await recordEmailFailure(what, cls.id, res.error ?? "unknown error");
          }
          await finish(cls, d, attempts, delivered ? { ok: true } : res);
        } catch (e) {
          summary.errors.push(`reminder ${cls.id} ${d.kind}: ${(e as Error).message}`);
        }
      }
    } catch (e) {
      summary.errors.push(`reminders ${cls.id}: ${(e as Error).message}`);
    }
  }
  return summary;
}
