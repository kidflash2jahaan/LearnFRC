import { test } from "node:test";
import assert from "node:assert/strict";
import {
  REMINDER_RULES,
  dueReminderKind,
  pacificTimeWritten,
  reminderClosedState,
  reminderIdempotencyKey,
  remindersDue,
  resendAlreadySent,
  type ReminderRecipient,
  type ReminderRecord,
} from "./reminder-rules.ts";

// Sat Dec 12 2026, 11:00 AM PT.
const S = Date.parse("2026-12-12T19:00:00Z");
const h = (hours: number) => S + hours * 3600_000;
const m = (min: number) => S + min * 60_000;
const sched = { status: "scheduled", startsAt: S };

const LONG_AGO = h(-24 * 7);
const people: ReminderRecipient[] = [
  { userId: "s1", role: "student", signedUpAt: LONG_AGO },
  { userId: "t1", role: "teacher", signedUpAt: LONG_AGO },
  { userId: "s2", role: "student", signedUpAt: null },
];

const kinds = (now: number, recs: ReminderRecord[] = [], who = people) =>
  remindersDue(sched, who, recs, now).map((d) => `${d.userId}:${d.kind}:${d.claim}`);

test("due windows: 24h from a day out until the last hour, then 1h until the start", () => {
  assert.equal(dueReminderKind(sched, h(-25)), null);
  assert.equal(dueReminderKind(sched, h(-24) - 1), null);
  assert.equal(dueReminderKind(sched, h(-24)), "24h");
  assert.equal(dueReminderKind(sched, h(-2)), "24h");
  assert.equal(dueReminderKind(sched, m(-61)), "24h");
  assert.equal(dueReminderKind(sched, m(-60)), "1h");
  assert.equal(dueReminderKind(sched, m(-1)), "1h");
  assert.equal(dueReminderKind(sched, S), null, "the start is too late");
  // The teacher comes first, and everyone gets the kind that's due.
  assert.deepEqual(kinds(h(-24)), ["t1:24h:new", "s1:24h:new", "s2:24h:new"]);
  assert.deepEqual(kinds(m(-58)), ["t1:1h:new", "s1:1h:new", "s2:1h:new"]);
  assert.deepEqual(kinds(h(-30)), []);
});

test("a late sweep still sends, but never the 24h one in the last hour", () => {
  // The sweep was down from 25 hours out until 5 hours out: the 24h one goes now.
  assert.deepEqual(kinds(h(-5)), ["t1:24h:new", "s1:24h:new", "s2:24h:new"]);
  // Down until 40 minutes out: the 24h one never went, and now only the 1h one goes.
  assert.deepEqual(kinds(m(-40)), ["t1:1h:new", "s1:1h:new", "s2:1h:new"]);
  // A failed 24h send isn't retried once the last hour starts.
  const failed24: ReminderRecord[] = [{ userId: "s1", kind: "24h", startsAt: S, status: "failed", attempts: 1, claimedAt: h(-3) }];
  assert.deepEqual(kinds(m(-30), failed24), ["t1:1h:new", "s1:1h:new", "s2:1h:new"]);
  // Two minutes before the start still counts.
  assert.deepEqual(kinds(m(-2)), ["t1:1h:new", "s1:1h:new", "s2:1h:new"]);
});

test("nothing for a class that started, went live, ended or was canceled", () => {
  assert.deepEqual(kinds(S), []);
  assert.deepEqual(kinds(m(5)), []);
  for (const status of ["live", "ended", "in_review", "approved", "rejected", "canceled"]) {
    assert.deepEqual(remindersDue({ status, startsAt: S }, people, [], m(-30)), [], status);
    assert.deepEqual(remindersDue({ status, startsAt: S }, people, [], h(-5)), [], status);
  }
});

test("a moved class gets fresh reminders for its new time, and none outside the window", () => {
  // The 24h one went for the old start (Dec 12, 11 AM).
  const sentOld: ReminderRecord[] = people.map((p) => ({
    userId: p.userId,
    kind: "24h" as const,
    startsAt: S,
    status: "sent" as const,
    attempts: 1,
    claimedAt: h(-24),
  }));
  // Moved 3 hours later: the old rows don't count, so the new time is announced.
  const later = { status: "scheduled", startsAt: h(3) };
  assert.deepEqual(
    remindersDue(later, people, sentOld, h(-20)).map((d) => `${d.userId}:${d.kind}`),
    ["t1:24h", "s1:24h", "s2:24h"]
  );
  // Moved a week out: nothing until it's a day away again.
  const nextWeek = { status: "scheduled", startsAt: h(24 * 7) };
  assert.deepEqual(remindersDue(nextWeek, people, sentOld, h(-20)), []);
  assert.deepEqual(remindersDue(nextWeek, people, sentOld, h(24 * 6)).map((d) => d.kind), ["24h", "24h", "24h"]);
  // Not moved: the sent rows hold.
  assert.deepEqual(kinds(h(-20), sentOld), []);
});

test("already sent: never again; failed: retried up to 5 attempts; stuck sending: reclaimed after 10 minutes", () => {
  const now = m(-50);
  const row = (userId: string, status: ReminderRecord["status"], attempts: number, claimedAt: number): ReminderRecord => ({
    userId,
    kind: "1h",
    startsAt: S,
    status,
    attempts,
    claimedAt,
  });
  assert.deepEqual(kinds(now, [row("t1", "sent", 1, m(-59)), row("s1", "sent", 2, m(-55)), row("s2", "sent", 1, m(-59))]), []);
  // The 24h one being sent doesn't stand in for the 1h one.
  assert.deepEqual(
    kinds(now, people.map((p) => ({ ...row(p.userId, "sent", 1, h(-24)), kind: "24h" as const }))),
    ["t1:1h:new", "s1:1h:new", "s2:1h:new"]
  );
  const due = remindersDue(sched, people, [row("t1", "failed", 1, m(-55)), row("s1", "failed", REMINDER_RULES.maxAttempts, m(-55))], now);
  assert.deepEqual(
    due.map((d) => [d.userId, d.claim, d.attempts]),
    [
      ["t1", "retry", 1],
      ["s2", "new", 0],
    ],
    "the attempts read come back, so the claim can check them; 5 failures is the end"
  );
  // Another sweep is mid-send: leave it. Ten minutes on, its run is dead.
  assert.deepEqual(kinds(m(-50), [row("s1", "sending", 1, m(-55))], [people[0]]), []);
  assert.deepEqual(kinds(m(-45), [row("s1", "sending", 1, m(-55))], [people[0]]), ["s1:1h:stale"]);
  assert.deepEqual(kinds(m(-45), [row("s1", "sending", REMINDER_RULES.maxAttempts, m(-55))], [people[0]]), []);
});

test("someone who signed up after the mark doesn't get that reminder", () => {
  const who: ReminderRecipient[] = [
    // Scheduled 3 hours ahead: no 24h one, but the 1h one.
    { userId: "t1", role: "teacher", signedUpAt: h(-3) },
    // Enrolled 20 hours ahead: the 1h one only.
    { userId: "s1", role: "student", signedUpAt: h(-20) },
    // Enrolled 30 minutes ahead: neither (the confirmation just went).
    { userId: "s2", role: "student", signedUpAt: m(-30) },
    { userId: "s3", role: "student", signedUpAt: h(-30) },
  ];
  assert.deepEqual(kinds(h(-2), [], who), ["s3:24h:new"]);
  assert.deepEqual(kinds(m(-20), [], who), ["t1:1h:new", "s1:1h:new", "s3:1h:new"]);
  // Right on the mark still counts.
  assert.deepEqual(kinds(m(-59), [], [{ userId: "s4", role: "student", signedUpAt: m(-60) }]), ["s4:1h:new"]);
});

test("one copy per person, the teacher's if they're on both lists", () => {
  const who: ReminderRecipient[] = [
    { userId: "x", role: "student", signedUpAt: LONG_AGO },
    { userId: "x", role: "teacher", signedUpAt: LONG_AGO },
    { userId: "s1", role: "student", signedUpAt: LONG_AGO },
    { userId: "s1", role: "student", signedUpAt: LONG_AGO },
  ];
  assert.deepEqual(
    remindersDue(sched, who, [], m(-30)).map((d) => `${d.userId}:${d.role}`),
    ["x:teacher", "s1:student"]
  );
});

test("idempotency key and the written-out Pacific time", () => {
  assert.equal(
    reminderIdempotencyKey("c1", "u1", "1h", "2026-12-12T19:00:00+00:00"),
    `class-reminder/c1/u1/1h/${S}`
  );
  assert.equal(
    reminderIdempotencyKey("c1", "u1", "1h", "2026-12-12 19:00:00+00"),
    reminderIdempotencyKey("c1", "u1", "1h", new Date(S)),
    "the same start however it's written"
  );
  assert.equal(pacificTimeWritten("2026-12-12T19:00:00Z"), "Saturday, December 12, 11:00 AM Pacific time");
  assert.equal(pacificTimeWritten("2026-07-20T00:30:00Z"), "Sunday, July 19, 5:30 PM Pacific time");
  assert.equal(pacificTimeWritten("nope"), "");
});

test("shut out for good gets no reminder; a step they can still finish does", () => {
  for (const s of ["parent_declined", "adult", "device_blocked", "hidden", "signed_out"] as const) {
    assert.equal(reminderClosedState(s), true, s);
  }
  for (const s of ["ready", "needs_handle", "needs_age", "needs_parent", "waiting_parent"] as const) {
    assert.equal(reminderClosedState(s), false, s);
  }
});

test("a 409 for a reused key with a new payload means it already went out", () => {
  const body = (name: string, statusCode = 409) => JSON.stringify({ statusCode, name, message: "lftest" });
  assert.equal(resendAlreadySent(body("invalid_idempotent_request")), true);
  assert.equal(resendAlreadySent(body("concurrent_idempotent_requests")), false, "in flight, not sent");
  assert.equal(resendAlreadySent(body("rate_limit_exceeded", 429)), false);
  assert.equal(resendAlreadySent("The operation was aborted due to timeout"), false);
  assert.equal(resendAlreadySent(undefined), false);
});
