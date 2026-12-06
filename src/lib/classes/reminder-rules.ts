/**
 * Class reminder emails (classes-design.md 6.9, step 4b of the sweep), as pure
 * decisions. src/lib/classes/reminders.ts reads the rows, asks remindersDue,
 * then claims, sends and records each reminder in class_reminders. Imports
 * only ./class-time.ts (itself import-free) and a type from ./types.ts, so
 * `node --test` runs it (reminder-rules.test.ts).
 *
 *   24h  due once a class is 24 hours or less from its start, while it's
 *        still more than an hour away. A late sweep still sends it, but never
 *        in the last hour: then only the 1h one goes.
 *   1h   due once a class is an hour or less from its start, until it starts.
 *
 * Both go to every enrolled student and to the teacher, each their own copy.
 * Nothing goes out for a class that isn't `scheduled` (live, ended, in review,
 * canceled...) or whose start time has passed.
 *
 * Who gets one: someone already signed up when the reminder's mark passed
 * (24 hours or 1 hour before the start). A student's mark is their enrollment
 * (re-enrolling counts from the re-enroll), the teacher's is when the class
 * was scheduled. Someone who signs up after the mark just got the enrollment
 * confirmation, so a reminder minutes later would only repeat it.
 *
 * Keyed on the start. A class_reminders row is for one scheduled start, so a
 * class moved to a new time gets fresh reminders for the new time, and rows
 * for the old time can't hold them back.
 *
 * Retries. A row is `sending` from the claim until Resend answers, then `sent`
 * or `failed`. A failed one is tried again on a later sweep while it's still
 * due, up to 5 attempts in all. A `sending` row older than 10 minutes (the
 * run died mid-send) is claimed again too; every send carries a Resend
 * idempotency key (reminderIdempotencyKey), so one that did go out isn't
 * delivered twice. A `sent` row is final.
 *
 * Shut out for good. A person the room would refuse whatever they do before
 * the start gets nothing (reminderClosedState; classReminderAllowed in
 * src/lib/app/classes.ts also checks a block either way with the teacher):
 * no "your class is coming up" after a parent's no. A step they can still
 * finish (a handle, the age answer, the parent step) doesn't stop it: the
 * 24 hour email tells them to finish it today.
 */

import { formatClassTime } from "./class-time.ts";
import type { Eligibility } from "./types.ts";

export const REMINDER_RULES = {
  dayBeforeMs: 24 * 3600_000,
  hourBeforeMs: 3600_000,
  maxAttempts: 5,
  staleSendingMs: 10 * 60_000,
} as const;

export type ReminderKind = "24h" | "1h";
export type ReminderRole = "student" | "teacher";
export type ReminderStatus = "sending" | "sent" | "failed";

type Time = string | number | Date;
const t = (v: Time): number => (v instanceof Date ? v.getTime() : typeof v === "number" ? v : Date.parse(v));

/** Which reminder is due for a class now, if any. */
export function dueReminderKind(c: { status: string; startsAt: Time }, now: Time): ReminderKind | null {
  if (c.status !== "scheduled") return null;
  const left = t(c.startsAt) - t(now);
  if (!(left > 0)) return null;
  if (left <= REMINDER_RULES.hourBeforeMs) return "1h";
  if (left <= REMINDER_RULES.dayBeforeMs) return "24h";
  return null;
}

/** The moment a reminder becomes due: 24 hours or 1 hour before the start. */
export function reminderMark(kind: ReminderKind, startsAt: Time): number {
  return t(startsAt) - (kind === "24h" ? REMINDER_RULES.dayBeforeMs : REMINDER_RULES.hourBeforeMs);
}

export type ReminderRecipient = {
  userId: string;
  role: ReminderRole;
  /** When they signed up: the enrollment, or the class row for the teacher. Null counts as long ago. */
  signedUpAt: Time | null;
};

/** A class_reminders row, as the sweep read it. */
export type ReminderRecord = {
  userId: string;
  kind: ReminderKind;
  startsAt: Time;
  status: ReminderStatus;
  attempts: number;
  claimedAt: Time;
};

export type DueReminder = {
  userId: string;
  role: ReminderRole;
  kind: ReminderKind;
  /** new: insert a row. retry: a failed row. stale: a `sending` row whose run died. */
  claim: "new" | "retry" | "stale";
  /** The row's attempts as read (0 for new): the claim only wins if it still matches. */
  attempts: number;
};

/**
 * The reminders to send for one class now: one per recipient at most, all of
 * the kind that's due. The teacher comes first and a teacher who is somehow
 * also enrolled gets the teacher's copy only.
 */
export function remindersDue(
  c: { status: string; startsAt: Time },
  recipients: readonly ReminderRecipient[],
  records: readonly ReminderRecord[],
  now: Time
): DueReminder[] {
  const kind = dueReminderKind(c, now);
  if (!kind) return [];
  const mark = reminderMark(kind, c.startsAt);
  const startMs = t(c.startsAt);
  const nowMs = t(now);
  const ordered = [...recipients].sort((a, b) => (a.role === b.role ? 0 : a.role === "teacher" ? -1 : 1));
  const seen = new Set<string>();
  const out: DueReminder[] = [];
  for (const r of ordered) {
    if (seen.has(r.userId)) continue;
    seen.add(r.userId);
    if (r.signedUpAt != null && t(r.signedUpAt) > mark) continue;
    const row = records.find((x) => x.userId === r.userId && x.kind === kind && t(x.startsAt) === startMs);
    if (!row) {
      out.push({ userId: r.userId, role: r.role, kind, claim: "new", attempts: 0 });
      continue;
    }
    if (row.attempts >= REMINDER_RULES.maxAttempts) continue;
    if (row.status === "failed") {
      out.push({ userId: r.userId, role: r.role, kind, claim: "retry", attempts: row.attempts });
    } else if (row.status === "sending" && nowMs - t(row.claimedAt) >= REMINDER_RULES.staleSendingMs) {
      out.push({ userId: r.userId, role: r.role, kind, claim: "stale", attempts: row.attempts });
    }
  }
  return out;
}

/**
 * The Resend idempotency key for one reminder: the same for every attempt, so
 * Resend delivers it once even if a run died after the send went through.
 */
export function reminderIdempotencyKey(classId: string, userId: string, kind: ReminderKind, startsAt: Time): string {
  return `class-reminder/${classId}/${userId}/${kind}/${t(startsAt)}`;
}

/** "Saturday, December 12, 11:00 AM Pacific time": the reminders' start time, zone written out. */
export function pacificTimeWritten(at: Time): string {
  const d = new Date(t(at));
  const date = formatClassTime(d, "date");
  const time = formatClassTime(d, "time");
  if (!date || !time) return "";
  return `${date}, ${time.replace(/ PT$/, " Pacific time")}`;
}

/**
 * Eligibility states (classEligibilityDetail) that close the room to someone
 * for good: a parent's no, a withdrawn OK or a revoked box
 * (`parent_declined`), 18 or older, under 13, or classes hidden. No reminder
 * goes to them. Every other state is a step they can still finish.
 */
export function reminderClosedState(state: Eligibility): boolean {
  return (
    state === "parent_declined" ||
    state === "adult" ||
    state === "device_blocked" ||
    state === "hidden" ||
    state === "signed_out"
  );
}

/**
 * Whether a Resend error says this idempotency key already sent an email in
 * the last 24 hours, with a different payload (409 invalid_idempotent_request:
 * the address or the copy changed between attempts). The reminder went out,
 * so it counts as sent, not as a failure to retry and alert on.
 */
export function resendAlreadySent(error: string | null | undefined): boolean {
  return /\binvalid_idempotent_request\b/.test(error ?? "");
}
