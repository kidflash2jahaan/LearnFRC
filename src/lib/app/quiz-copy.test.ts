import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { hiddenMissWaitNote, missMessage, spokenWait, waitMessage } from "./quiz-copy.ts";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

test("a miss says how many were right while the count is shown", () => {
  assert.equal(missMessage(2, 3), "2 of 3 right. Look back over the lesson and try again.");
  assert.equal(missMessage(0, 4), "0 of 4 right. Look back over the lesson and try again.");
});

test("a hidden count leaves the number out entirely", () => {
  const m = missMessage(null, 4);
  assert.equal(m, "Not quite yet. Look back over the lesson and try again.");
  assert.doesNotMatch(m, /\d/);
});

test("app 1.2's hidden-miss sentence flags the old ring and says the wait", () => {
  const m = hiddenMissWaitNote(120);
  assert.match(m, /earlier check/);
  assert.match(m, /check again in 2 minutes\.$/);
});

test("waits under a minute are seconds, longer ones round up to minutes", () => {
  assert.equal(spokenWait(1), "1 second");
  assert.equal(spokenWait(20), "20 seconds");
  assert.equal(spokenWait(59.2), "1 minute");
  assert.equal(spokenWait(120), "2 minutes");
  assert.equal(spokenWait(121), "3 minutes");
  assert.equal(spokenWait(900), "15 minutes");
  assert.equal(waitMessage(300), "Take 5 minutes to look back over the lesson, then check again.");
  assert.equal(waitMessage(10), "Take 10 seconds to look back over the lesson, then check again.");
});

// The schedule lives in SQL; these pin the latest migration to what the copy
// and the docs promise.
const MIGRATION = "supabase/migrations/20261215190000_quiz_hide_count.sql";

test("the wait schedule is 10 s, 20 s, 2 min, 5 min, then 15 min", () => {
  const sql = read(MIGRATION);
  for (const [n, s] of [["1", "10"], ["2", "20"], ["3", "120"], ["4", "300"]]) {
    assert.match(sql, new RegExp(`when p_misses = ${n} then ${s}\\b`));
  }
  assert.match(sql, /else 900\b/);
});

test("the count is hidden from the third miss in a row, and misses reset after a day", () => {
  const sql = read(MIGRATION);
  assert.match(sql, /v_hide := v_misses \+ 1 >= 3/);
  assert.match(sql, /case when v_hide then null::int else v_correct end/);
  assert.match(sql, /interval '24 hours'/);
});

test("the app route sends a hidden-count miss as a 429 that app 1.2 can show", () => {
  const route = read("src/app/api/app/quiz/check/route.ts");
  assert.match(route, /if \(r\.correct === null\)/);
  assert.match(route, /apiError\("rate_limited", hiddenMissWaitNote\(r\.retryAfter\)/);
  assert.match(route, /countHidden: true/);
});

test("signing in moves a guest's quiz checks to the account instead of deleting them", () => {
  const guest = read("src/lib/app/guest.ts");
  assert.doesNotMatch(guest, /from\("quiz_checks"\)\s*\.delete\(\)/);
  assert.match(guest, /\.update\(\{ user_id: userId, visitor: null \}\)/);
  const sql = read(MIGRATION);
  assert.doesNotMatch(sql, /and q\.user_id is null\s+and q\.net = p_net/);
});
