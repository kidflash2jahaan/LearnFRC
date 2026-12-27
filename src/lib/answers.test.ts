import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { ANSWERS, EARLIER } from "./answers-data.ts";

test("every video on /answers has a question, a lesson link and a cover", () => {
  for (const a of ANSWERS) {
    assert.match(a.question, /\?$/, a.id);
    assert.ok(a.question.length <= 62, `${a.id}: the question is too long for the video's end card`);
    assert.match(a.href, /^(\/guides\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+|\/kickoff)(#[a-z0-9-]+)?$/, a.id);
    assert.ok(!Number.isNaN(Date.parse(a.postsAt)), a.id);
    assert.ok(existsSync(`public/answers/${a.id}.webp`), `${a.id}: no cover in public/answers`);
  }
  for (const v of EARLIER) assert.match(v.href, /^\/guides\//, v.id);
});

test("no video is listed twice, and no two post at once", () => {
  const ids = [...ANSWERS, ...EARLIER].map((v) => v.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(ANSWERS.map((a) => a.postsAt)).size, ANSWERS.length);
});
