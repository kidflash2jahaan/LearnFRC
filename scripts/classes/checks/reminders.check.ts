// The class reminder emails' checks against production, with throwaway
// lftest accounts (classes-design.md 6.9 and 15.2). sendDueReminders
// (src/lib/classes/reminders.ts) runs scoped to this check's own dev-app
// classes, with a fake sender, or the real one into the dev outbox, so no
// email leaves:
//
//   - who gets one: the teacher and a ready student, never a student whose
//     parent said no, an 18 year old, a student the teacher blocked, or a
//     student who signed up after the reminder's mark;
//   - the claim: overlapping runs send each reminder once, a second run sends
//     nothing;
//   - retries: a failed send is tried again with the same idempotency key and
//     raises one alert per failure, 5 attempts at most; a stale `sending` row
//     is claimed again after 10 minutes, a fresh one isn't; a 409 for a
//     reused key with a new payload counts as sent, with no alert;
//   - a moved class gets fresh reminders for its new time;
//   - the 24 hour reminder, the run's send cap and time budget;
//   - the flag off, and classes hidden: nothing read or recorded;
//   - the real templates: a title with <, & and quotes is escaped.
//
// Everything it makes is deleted at the end (test-data.mjs cleanup). Run it
// with:
//
//   node --import ./scripts/classes/register.mjs --test scripts/classes/checks/reminders.check.ts
//
// Its test data is package "reminders". LFTEST_PACKAGE=<package> runs it
// under another package's name, so two worktrees can run it at once.

import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { devDir, loadEnv } from "../env.mjs";
import { check, cleanup, create, readCredentials } from "../test-data.mjs";

const PKG = process.env.LFTEST_PACKAGE?.trim() || "reminders";
if (!/^[a-z0-9-]+$/.test(PKG)) throw new Error("LFTEST_PACKAGE must be a-z, 0-9 and -");
process.env.EMAIL_DEV_OUTBOX = join(devDir(), "outbox", PKG);
loadEnv();
process.env.CLASSES_DEV_SWITCHES = "1";
process.env.CLASSES_ENROLL_EMAILS = "1";
delete process.env.VERCEL_ENV;

const MIN = 60_000;

// Untyped on purpose: a test reads rows it just wrote, and asserts on them.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const admin: any = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { autoRefreshToken: false, persistSession: false },
});

type Mail = { to: string | string[]; subject: string; html: string; idempotencyKey?: string };
type SendResult = { ok: boolean; error?: string };

/** A fake sender: records every message and answers with `answer`. */
function fakeSender(answer: (m: Mail) => SendResult = () => ({ ok: true })) {
  const sent: Mail[] = [];
  const send = async (m: Mail) => {
    sent.push(m);
    return answer(m);
  };
  return { sent, send };
}

const outbox = process.env.EMAIL_DEV_OUTBOX!;
function readOutbox(): { to: string[]; subject: string; html: string }[] {
  try {
    return readdirSync(outbox)
      .filter((f) => f.endsWith(".json"))
      .sort()
      .map((f) => JSON.parse(readFileSync(join(outbox, f), "utf8")));
  } catch {
    return [];
  }
}
function clearOutbox() {
  rmSync(outbox, { recursive: true, force: true });
  mkdirSync(outbox, { recursive: true });
}

/* ── Accounts and classes ──────────────────────────────────────────── */

type Account = { id: string; email: string };
let acc: Record<string, Account> = {};

const mod = {} as {
  reminders: typeof import("../../../src/lib/classes/reminders.ts");
  rules: typeof import("../../../src/lib/classes/reminder-rules.ts");
};

/** A scheduled dev-app class taught by t1, `startsMin` minutes from now. */
async function newClass(name: string, startsMin: number, title?: string) {
  const startsMs = Date.now() + startsMin * MIN;
  const { data, error } = await admin
    .from("classes")
    .insert({
      teacher_id: acc.t1.id,
      title: title ?? `lftest ${PKG} ${name}`,
      starts_at: new Date(startsMs).toISOString(),
      duration_minutes: 60,
      hard_end_at: new Date(startsMs + 75 * MIN).toISOString(),
      capacity: 15,
      status: "scheduled",
      rtk_app: "dev",
      rtk_meeting_id: `lftest-rm-${name}-${randomUUID().slice(0, 8)}`,
      // Scheduled a week ago, so the teacher was signed up before both marks.
      created_at: new Date(Date.now() - 7 * 1440 * MIN).toISOString(),
    })
    .select("id, starts_at")
    .single();
  if (error) throw new Error(`class ${name}: ${error.message}`);
  return { id: data.id as string, startsAt: data.starts_at as string };
}

/** Enrolls `who`, signed up `daysAgo` days ago (0.003 is about 4 minutes). */
async function enroll(classId: string, who: string, daysAgo = 2) {
  const at = new Date(Date.now() - daysAgo * 1440 * MIN).toISOString();
  const { error } = await admin
    .from("class_enrollments")
    .insert({ class_id: classId, user_id: acc[who].id, status: "enrolled", enrolled_at: at, updated_at: at });
  if (error) throw new Error(`enroll ${who}: ${error.message}`);
  const { data } = await admin
    .from("class_enrollments")
    .select("updated_at")
    .eq("class_id", classId)
    .eq("user_id", acc[who].id)
    .single();
  assert.equal(Date.parse(data.updated_at), Date.parse(at), `${who}'s sign-up time stuck`);
}

async function rowsOf(classId: string) {
  const { data, error } = await admin
    .from("class_reminders")
    .select("user_id, kind, starts_at, role, status, attempts, claimed_at, sent_at, last_error")
    .eq("class_id", classId)
    .order("claimed_at", { ascending: true });
  if (error) throw new Error(`class_reminders: ${error.message}`);
  return data as {
    user_id: string;
    kind: string;
    starts_at: string;
    role: string;
    status: string;
    attempts: number;
    claimed_at: string;
    last_error: string | null;
  }[];
}

async function failureAlerts(classId: string): Promise<number> {
  const { count } = await admin
    .from("class_events")
    .select("id", { count: "exact", head: true })
    .eq("class_id", classId)
    .eq("kind", "email_failed");
  return count ?? 0;
}

/** One reminders run, scoped to one class, no gap between sends. */
function run(classId: string, o: { send?: (m: Mail) => Promise<SendResult>; limits?: object } = {}) {
  return mod.reminders.sendDueReminders({
    app: "dev",
    now: new Date(),
    classId,
    send: o.send,
    limits: { gapMs: 0, ...o.limits },
  });
}

const toOf = (m: Mail) => (Array.isArray(m.to) ? m.to[0] : m.to);
const whoGot = (mails: Mail[]) => mails.map(toOf).map((e) => Object.keys(acc).find((k) => acc[k].email === e)).sort();

before(async () => {
  await cleanup(PKG);
  await create(PKG, [
    "t1:age=16:parent=agreed:teacher",
    "s1:age=14:parent=agreed",
    "s2:age=16:parent=agreed",
    "s3:age=15:parent=revoked",
    "s4:age=18",
    "s5:age=15:parent=agreed",
  ]);
  const creds = readCredentials(PKG).accounts as Record<string, Account>;
  acc = Object.fromEntries(Object.entries(creds).map(([k, v]) => [k, { id: v.id, email: v.email }]));
  // The teacher blocked s2.
  const { error } = await admin.from("user_blocks").insert({ blocker_id: acc.t1.id, blocked_id: acc.s2.id });
  if (error) throw new Error(`user_blocks: ${error.message}`);
  mod.reminders = await import("../../../src/lib/classes/reminders.ts");
  mod.rules = await import("../../../src/lib/classes/reminder-rules.ts");
  clearOutbox();
});

after(async () => {
  try {
    if (acc.t1) await admin.from("user_blocks").delete().eq("blocker_id", acc.t1.id);
  } finally {
    await cleanup(PKG);
    await check(PKG);
  }
});

/* ── Who gets one ──────────────────────────────────────────────────── */

test("1h: the teacher and a ready student get one; a parent's no, an adult, a block and a late sign-up don't", async () => {
  const c = await newClass("who", 50);
  for (const s of ["s1", "s2", "s3", "s4"]) await enroll(c.id, s);
  await enroll(c.id, "s5", 0.003); // after the 1h mark (10 minutes ago)
  const f = fakeSender();
  const r = await run(c.id, { send: f.send });
  assert.deepEqual(r.errors, []);
  assert.equal(r.held, null);
  assert.deepEqual(whoGot(f.sent), ["s1", "t1"]);
  assert.equal(r.sent, 2);
  assert.equal(r.skipped, 3, "s2 (blocked), s3 (parent said no), s4 (18)");
  const rows = await rowsOf(c.id);
  assert.deepEqual(rows.map((x) => `${x.role}:${x.kind}:${x.status}:${x.attempts}`).sort(), [
    "student:1h:sent:1",
    "teacher:1h:sent:1",
  ]);
  const teacherMail = f.sent.find((m) => toOf(m) === acc.t1.email)!;
  assert.match(teacherMail.subject, /^Be in the room early: /);
  assert.equal(teacherMail.idempotencyKey, mod.rules.reminderIdempotencyKey(c.id, acc.t1.id, "1h", c.startsAt));
  const studentMail = f.sent.find((m) => toOf(m) === acc.s1.email)!;
  assert.match(studentMail.subject, /^Starting soon: /);
  // Nothing about anyone else in either email.
  for (const m of f.sent) {
    for (const k of Object.keys(acc)) if (acc[k].email !== toOf(m)) assert.ok(!m.html.includes(acc[k].email));
  }
});

/* ── The claim ─────────────────────────────────────────────────────── */

let moved: { id: string; startsAt: string };

test("overlapping runs send each reminder once, and a later run sends nothing", async () => {
  moved = await newClass("race", 45);
  await enroll(moved.id, "s1");
  const a = fakeSender();
  const b = fakeSender();
  const [ra, rb] = await Promise.all([run(moved.id, { send: a.send }), run(moved.id, { send: b.send })]);
  assert.deepEqual([...ra.errors, ...rb.errors], []);
  assert.equal(a.sent.length + b.sent.length, 2, "one each for t1 and s1");
  assert.equal(ra.raced + rb.raced, 2);
  const c = fakeSender();
  const again = await run(moved.id, { send: c.send });
  assert.equal(c.sent.length, 0);
  assert.equal(again.sent + again.raced + again.failed, 0);
});

test("a moved class gets fresh reminders for its new time", async () => {
  const startsMs = Date.now() + 40 * MIN;
  await admin
    .from("classes")
    .update({ starts_at: new Date(startsMs).toISOString(), hard_end_at: new Date(startsMs + 75 * MIN).toISOString() })
    .eq("id", moved.id);
  const f = fakeSender();
  const r = await run(moved.id, { send: f.send });
  assert.deepEqual(whoGot(f.sent), ["s1", "t1"]);
  assert.equal(r.sent, 2);
  const rows = await rowsOf(moved.id);
  assert.equal(rows.length, 4, "two for each start");
  assert.equal(new Set(rows.map((x) => Date.parse(x.starts_at))).size, 2);
});

/* ── Retries ───────────────────────────────────────────────────────── */

test("a failed send is retried with the same key, one alert per failure, 5 attempts at most", async () => {
  const c = await newClass("retry", 30);
  const down = fakeSender(() => ({ ok: false, error: '{"statusCode":500,"name":"application_error"}' }));
  const r1 = await run(c.id, { send: down.send });
  assert.equal(r1.failed, 1);
  let [row] = await rowsOf(c.id);
  assert.equal(row.status, "failed");
  assert.equal(row.attempts, 1);
  assert.match(row.last_error ?? "", /application_error/);
  assert.equal(await failureAlerts(c.id), 1);

  const up = fakeSender();
  const r2 = await run(c.id, { send: up.send });
  assert.equal(r2.sent, 1);
  [row] = await rowsOf(c.id);
  assert.equal(row.status, "sent");
  assert.equal(row.attempts, 2);
  assert.equal(up.sent[0].idempotencyKey, down.sent[0].idempotencyKey, "the same key every attempt");
  assert.equal(await failureAlerts(c.id), 1);

  // Out of attempts: a failed row at 5 is left alone.
  await admin.from("class_reminders").update({ status: "failed", attempts: 5 }).eq("class_id", c.id);
  const none = fakeSender();
  await run(c.id, { send: none.send });
  assert.equal(none.sent.length, 0);
});

test("a 409 for a reused key with a new payload counts as sent, with no alert", async () => {
  const c = await newClass("replayed", 35);
  const f = fakeSender(() => ({
    ok: false,
    error: '{"statusCode":409,"name":"invalid_idempotent_request","message":"lftest"}',
  }));
  const r = await run(c.id, { send: f.send });
  assert.equal(r.sent, 1);
  assert.equal(r.failed, 0);
  const [row] = await rowsOf(c.id);
  assert.equal(row.status, "sent");
  assert.equal(await failureAlerts(c.id), 0);
});

test("a stale `sending` row is claimed again after 10 minutes; a fresh one isn't", async () => {
  const c = await newClass("stale", 40);
  const { error } = await admin.from("class_reminders").insert({
    class_id: c.id,
    user_id: acc.t1.id,
    kind: "1h",
    starts_at: c.startsAt,
    role: "teacher",
    status: "sending",
    attempts: 1,
    claimed_at: new Date(Date.now() - 5 * MIN).toISOString(),
  });
  if (error) throw new Error(error.message);
  const fresh = fakeSender();
  await run(c.id, { send: fresh.send });
  assert.equal(fresh.sent.length, 0, "still in flight");
  await admin
    .from("class_reminders")
    .update({ claimed_at: new Date(Date.now() - 11 * MIN).toISOString() })
    .eq("class_id", c.id);
  const stale = fakeSender();
  const r = await run(c.id, { send: stale.send });
  assert.equal(r.sent, 1);
  const [row] = await rowsOf(c.id);
  assert.equal(row.status, "sent");
  assert.equal(row.attempts, 2);
});

/* ── 24 hours out, the cap and the budget ──────────────────────────── */

test("24h a day out; the send cap and the time budget leave the rest for the next run", async () => {
  const c = await newClass("day", 10 * 60);
  await enroll(c.id, "s1", 3);
  const none = fakeSender();
  const r0 = await run(c.id, { send: none.send, limits: { budgetMs: 0 } });
  assert.equal(none.sent.length, 0);
  assert.equal(r0.deferred, 2);
  const one = fakeSender();
  const r1 = await run(c.id, { send: one.send, limits: { maxSends: 1 } });
  assert.equal(one.sent.length, 1);
  assert.equal(r1.deferred, 1);
  assert.match(one.sent[0].subject, /^You're teaching soon: /, "the teacher first");
  const rest = fakeSender();
  await run(c.id, { send: rest.send });
  assert.deepEqual(whoGot(rest.sent), ["s1"]);
  assert.match(rest.sent[0].subject, /^Class reminder: /);
  assert.deepEqual(
    (await rowsOf(c.id)).map((x) => `${x.kind}:${x.status}`),
    ["24h:sent", "24h:sent"]
  );
});

/* ── Switched off ──────────────────────────────────────────────────── */

test("with the flag off, or classes hidden, nothing is read or recorded", async () => {
  const c = await newClass("off", 20);
  const f = fakeSender();
  process.env.CLASSES_ENROLL_EMAILS = "";
  try {
    const r = await run(c.id, { send: f.send });
    assert.equal(r.on, false);
  } finally {
    process.env.CLASSES_ENROLL_EMAILS = "1";
  }
  const devSwitches = process.env.CLASSES_DEV_SWITCHES;
  const visible = process.env.CLASSES_VISIBLE;
  delete process.env.CLASSES_DEV_SWITCHES;
  delete process.env.CLASSES_VISIBLE;
  try {
    const r = await run(c.id, { send: f.send });
    assert.equal(r.held, "hidden");
  } finally {
    process.env.CLASSES_DEV_SWITCHES = devSwitches;
    if (visible !== undefined) process.env.CLASSES_VISIBLE = visible;
  }
  assert.equal(f.sent.length, 0);
  assert.equal((await rowsOf(c.id)).length, 0);
});

/* ── The real sender and templates ─────────────────────────────────── */

test("the real sender: one email each in the outbox, the title escaped", async () => {
  clearOutbox();
  const c = await newClass("escape", 55, `lftest ${PKG} <b>Tom & "Jerry's"</b>`);
  await enroll(c.id, "s1");
  const r = await run(c.id);
  assert.deepEqual(r.errors, []);
  assert.equal(r.sent, 2);
  const mails = readOutbox();
  assert.equal(mails.length, 2);
  assert.deepEqual(mails.map((m) => m.to.length), [1, 1]);
  for (const m of mails) {
    assert.ok(m.html.includes("&lt;b&gt;Tom &amp; &quot;Jerry&#39;s&quot;&lt;/b&gt;"), "escaped");
    assert.ok(!m.html.includes("<b>Tom"), "never raw");
    assert.ok(!/[\u2013\u2014]/.test(m.html), "no en or em dashes");
  }
});
