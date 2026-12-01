import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { CATALOG, headersFor, isLocalUrl, readEnvFile } from "./seed-catalog.mjs";

// the seed may only ever write to this machine
test("isLocalUrl accepts only this machine", () => {
  assert.equal(isLocalUrl("http://127.0.0.1:54321"), true);
  assert.equal(isLocalUrl("http://localhost:54321"), true);
  assert.equal(isLocalUrl("http://[::1]:54321"), true);
  assert.equal(isLocalUrl("https://pkhksadvllasuhonurcv.supabase.co"), false);
  assert.equal(isLocalUrl("http://localhost.evil.com"), false);
  assert.equal(isLocalUrl("http://127.0.0.1.nip.io"), false);
  assert.equal(isLocalUrl("ftp://127.0.0.1"), false);
  assert.equal(isLocalUrl("not a url"), false);
  assert.equal(isLocalUrl(""), false);
});

// JWT keys need the Authorization header, sb_ keys don't
test("headersFor", () => {
  assert.deepEqual(headersFor("sb_publishable_x"), { apikey: "sb_publishable_x" });
  assert.deepEqual(headersFor("eyJabc"), { apikey: "eyJabc", Authorization: "Bearer eyJabc" });
});

// only catalog tables, never people
test("CATALOG holds catalog tables only", () => {
  const tables = CATALOG.map((c) => c.table);
  assert.deepEqual(tables, ["departments", "modules", "lessons", "articles", "achievements"]);
  for (const c of CATALOG) {
    for (const col of c.columns) {
      assert.doesNotMatch(col, /user|email|profile|verified_by|ip$/i, `${c.table}.${col}`);
    }
  }
});

// .env parsing
test("readEnvFile", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "seed-env-"));
  const file = path.join(dir, ".env.local");
  fs.writeFileSync(file, '# comment\nA=1\nB="two"\n  C = three  \nnot a line\n');
  assert.deepEqual(readEnvFile(file), { A: "1", B: "two", C: "three" });
  assert.deepEqual(readEnvFile(path.join(dir, "missing")), {});
  fs.rmSync(dir, { recursive: true, force: true });
});
