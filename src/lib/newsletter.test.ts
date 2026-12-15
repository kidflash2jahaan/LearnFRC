import { test } from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  KICKOFF_PROMISE_ENDS,
  addSubscriber,
  cleanEmail,
  confirmEmailKey,
  isIssueKey,
  isListToken,
  kickoffAhead,
  leaveUrl,
  oneClickUrl,
  removeSubscriber,
} from "./newsletter.ts";

const TOKEN = "3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b";

// a stand-in client that records the upsert and answers with `reply`
function fakeDb(reply: { data: unknown; error: unknown }) {
  const calls: { table: string; row: unknown; opts: unknown; select: string }[] = [];
  const db = {
    from(table: string) {
      return {
        upsert(row: unknown, opts: unknown) {
          return {
            select(select: string) {
              calls.push({ table, row, opts, select });
              return Promise.resolve(reply);
            },
          };
        },
      };
    },
  } as unknown as SupabaseClient;
  return { db, calls };
}

test("cleanEmail trims, lowercases and rejects non-addresses", () => {
  assert.equal(cleanEmail("  Sam@Team.ORG "), "sam@team.org");
  for (const bad of ["", "sam", "sam@team", "a b@team.org", null, undefined, `${"a".repeat(250)}@x.org`]) {
    assert.equal(cleanEmail(bad), null, JSON.stringify(bad));
  }
});

test("a new address is added once with its leave token, a repeat is existing", async () => {
  const fresh = fakeDb({ data: [{ unsubscribe_token: TOKEN }], error: null });
  assert.deepEqual(await addSubscriber(fresh.db, "sam@team.org"), { status: "new", token: TOKEN });
  assert.deepEqual(fresh.calls, [
    {
      table: "subscribers",
      row: { email: "sam@team.org" },
      opts: { onConflict: "email", ignoreDuplicates: true },
      select: "unsubscribe_token",
    },
  ]);

  // a skipped duplicate comes back with no row, so nothing is sent to it
  const repeat = fakeDb({ data: [], error: null });
  assert.deepEqual(await addSubscriber(repeat.db, "sam@team.org"), { status: "existing" });
});

test("a database error is an error, never a silent success", async () => {
  const broken = fakeDb({ data: null, error: { code: "42501", message: "permission denied" } });
  const quiet = console.error;
  console.error = () => {};
  try {
    assert.deepEqual(await addSubscriber(broken.db, "sam@team.org"), { status: "error" });
  } finally {
    console.error = quiet;
  }
});

test("the kickoff promise ends after Jan 9, 2027 Pacific", () => {
  assert.equal(kickoffAhead(Date.UTC(2026, 11, 14)), true);
  assert.equal(kickoffAhead(Date.UTC(2027, 0, 10, 7, 59)), true);
  assert.equal(kickoffAhead(KICKOFF_PROMISE_ENDS), false);
  assert.equal(kickoffAhead(Date.UTC(2027, 1, 1)), false);
});

test("one confirmation key per address per day", () => {
  const a = confirmEmailKey("sam@team.org", new Date("2026-12-14T03:00:00Z"));
  const b = confirmEmailKey("sam@team.org", new Date("2026-12-14T22:00:00Z"));
  const c = confirmEmailKey("sam@team.org", new Date("2026-12-15T01:00:00Z"));
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test("leave tokens: only a well-formed uuid counts", () => {
  assert.equal(isListToken(TOKEN), true);
  for (const bad of ["", "abc", `${TOKEN}x`, `${TOKEN}' or 1=1`, null, 42]) {
    assert.equal(isListToken(bad), false, JSON.stringify(bad));
  }
  assert.equal(leaveUrl("https://learnfrc.com", TOKEN), `https://learnfrc.com/unsubscribe/list?token=${TOKEN}`);
  assert.equal(
    oneClickUrl("https://learnfrc.com", TOKEN),
    `https://learnfrc.com/api/newsletter/unsubscribe?token=${TOKEN}`
  );
});

// a stand-in client that records the delete
function fakeDeleteDb(error: unknown) {
  const calls: { table: string; col: string; val: unknown }[] = [];
  const db = {
    from(table: string) {
      return {
        delete() {
          return {
            eq(col: string, val: unknown) {
              calls.push({ table, col, val });
              return Promise.resolve({ error });
            },
          };
        },
      };
    },
  } as unknown as SupabaseClient;
  return { db, calls };
}

test("leaving deletes the row by token, and a bad token touches nothing", async () => {
  const ok = fakeDeleteDb(null);
  assert.equal(await removeSubscriber(ok.db, TOKEN), "removed");
  assert.deepEqual(ok.calls, [{ table: "subscribers", col: "unsubscribe_token", val: TOKEN }]);

  const none = fakeDeleteDb(null);
  assert.equal(await removeSubscriber(none.db, "not-a-token"), "bad-token");
  assert.equal(none.calls.length, 0);

  const broken = fakeDeleteDb({ code: "500", message: "down" });
  const quiet = console.error;
  console.error = () => {};
  try {
    assert.equal(await removeSubscriber(broken.db, TOKEN), "error");
  } finally {
    console.error = quiet;
  }
});

test("issue keys can't smuggle anything into the list filter", () => {
  assert.equal(isIssueKey("biocore-lessons"), true);
  assert.equal(isIssueKey("2027-kickoff"), true);
  for (const bad of ["", "-x", "Biocore", "a,last_issue.is.null", "a b", "x".repeat(41), null]) {
    assert.equal(isIssueKey(bad), false, JSON.stringify(bad));
  }
});
