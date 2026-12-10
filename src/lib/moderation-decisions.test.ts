import { test } from "node:test";
import assert from "node:assert/strict";
import { checkExtras, parseDecision, readDecisions, readQuery, type Decision } from "./moderation-decisions.ts";

const quiz = [
  {
    question: "In a PID controller, what does the proportional term respond to?",
    options: [
      "How much error has built up over time",
      "How fast the error is changing right now",
      "The current gap between setpoint and sensor",
      "The voltage needed to hold the arm in place",
    ],
    answer: 2,
    explanation: "The P term multiplies the present error, so it pushes harder the farther it is from the setpoint.",
  },
  {
    question: "What problem is the integral term mainly meant to fix?",
    options: [
      "A small steady error P can't remove",
      "Overshoot from a P gain set too high",
      "Noise in the encoder velocity reading",
      "Slow response right after a setpoint move",
    ],
    answer: 0,
    explanation: "The I term sums error over time, so it keeps growing until a small leftover steady error is gone.",
  },
  {
    question: "What does the derivative term react to?",
    options: [
      "The total error since the robot enabled",
      "The distance left to reach the setpoint",
      "The motor current drawn on this loop",
      "How fast the error is changing now",
    ],
    answer: 3,
    explanation: "The D term uses the rate of change of the error, which damps overshoot and oscillation.",
  },
];

const takeaways = [
  "The P term pushes harder the farther the mechanism is from its setpoint.",
  "The I term builds up over time to remove a small steady error that P leaves.",
  "The D term reacts to how fast the error changes, which damps overshoot.",
];

function dryRunOf(query: string) {
  return readQuery(new URLSearchParams(query));
}

function decisionOf(raw: unknown): Decision {
  const r = parseDecision(raw);
  assert.ok("d" in r, "error" in r ? r.error.errors.join("\n") : "");
  return r.d;
}

function errorsOf(raw: unknown): string[] {
  const r = parseDecision(raw);
  assert.ok("error" in r, "expected the decision to fail");
  return r.error.errors;
}

test("dry_run fails closed: every spelling and value but 0/false/no/off is a dry run", () => {
  for (const q of ["dry_run=1", "dry_run=true", "dry_run=True", "dry_run=TRUE", "dry_run=yes", "dry_run", "dry_run=", "dryrun=1", "dry-run=1", "DRY_RUN=1", "Dry_Run=x", "secret=s&dry_run=1", "dry_run=0&dryrun=1"]) {
    assert.deepEqual(dryRunOf(q), { dryRun: true }, q);
  }
  for (const q of ["", "secret=s", "dry_run=0", "dry_run=false", "dry_run=FALSE", "dry_run=no", "dry_run=off", "dry_run= 0 "]) {
    assert.deepEqual(dryRunOf(q), { dryRun: false }, q);
  }
});

test("an unknown query parameter is an error, so a misspelled dry run can't write", () => {
  for (const q of ["dry_rn=1", "dryrun1=1", "dry_run_=1", "foo=bar", "secret=s&dryRun2=1"]) {
    const r = dryRunOf(q);
    assert.ok("error" in r, q);
    assert.match(r.error, /^Unknown query parameter ".+"; the only options are secret and dry_run=1\. Nothing was checked or applied\.$/);
  }
});

test("the body must be an object with a decisions array", () => {
  assert.deepEqual(readDecisions({ decisions: [] }), { decisions: [] });
  assert.deepEqual(readDecisions({ decisions: [1, 2] }), { decisions: [1, 2] });
  const cases: [unknown, RegExp][] = [
    [[{ kind: "edit" }], /^The body must be a JSON object like \{"decisions": \[\.\.\.\]\}; got an array/],
    [null, /^The body must be a JSON object .*got null/],
    [5, /^The body must be a JSON object .*got 5/],
    [{}, /^"decisions" must be an array of decision objects; got nothing/],
    [{ decision: [] }, /^"decisions" must be an array of decision objects; got nothing/],
    [{ decisions: { a: 1 } }, /^"decisions" must be an array of decision objects; got an object/],
  ];
  for (const [body, pattern] of cases) {
    const r = readDecisions(body);
    assert.ok("error" in r, JSON.stringify(body));
    assert.deepEqual([r.error.kind, r.error.id, r.error.errors.length], ["request", "", 1]);
    assert.match(r.error.errors[0], pattern);
  }
});

test("a well-formed decision parses and keeps only string sources", () => {
  const d = decisionOf({ kind: "edit", id: " abc ", decision: "approved", reason: "ok", sources: ["https://docs.wpilib.org", 5, null] });
  assert.equal(d.id, "abc");
  assert.deepEqual(d.sources, ["https://docs.wpilib.org"]);
  assert.equal(d.corrected_content, undefined);
});

test("unknown kinds and decisions are errors, and odd values never throw", () => {
  assert.deepEqual(errorsOf("not an object"), ["Each decision must be an object."]);
  assert.match(errorsOf({ kind: "lesson", id: "x", decision: "approved" })[0], /^Unknown kind "lesson"; use "edit" or "submission"/);
  assert.match(errorsOf({ id: "x", decision: "approved" })[0], /^Unknown kind \(missing\)/);
  assert.match(errorsOf({ kind: "edit", decision: "approved" })[0], /^Missing "id"/);
  assert.match(errorsOf({ kind: "edit", id: "x", decision: "maybe" })[0], /^Unknown decision "maybe"/);

  let deep: unknown = 1;
  for (let i = 0; i < 20000; i++) deep = [deep];
  const errors = errorsOf({ kind: deep, id: "x", decision: deep });
  assert.match(errors[0], /^Unknown kind an array;/);
  assert.match(errors[1], /^Unknown decision an array;/);

  const r = parseDecision({ kind: "k".repeat(5000), id: "i".repeat(5000), decision: "approved" });
  assert.ok("error" in r);
  assert.ok(r.error.kind.length <= 40 && r.error.id.length <= 100);
  assert.ok(r.error.errors[0].length < 200);
});

test("edited_and_approved needs non-blank corrected_content; approved can't carry one", () => {
  for (const cc of [undefined, null, "", "   \n", 5, ["x"]]) {
    const errors = errorsOf({ kind: "submission", id: "s", decision: "edited_and_approved", corrected_content: cc });
    assert.deepEqual(errors, ['"edited_and_approved" needs "corrected_content" with the full corrected content; use "approved" if nothing needs fixing.']);
  }
  assert.equal(decisionOf({ kind: "submission", id: "s", decision: "edited_and_approved", corrected_content: "# Fixed\n\nBody" }).corrected_content, "# Fixed\n\nBody");

  assert.match(errorsOf({ kind: "edit", id: "e", decision: "approved", corrected_content: "fixed" })[0], /only used with "edited_and_approved"/);
  // Rejections ignore it, and null counts as absent.
  decisionOf({ kind: "edit", id: "e", decision: "rejected", corrected_content: "whatever" });
  decisionOf({ kind: "edit", id: "e", decision: "approved", corrected_content: null });
});

test("NUL and broken Unicode in corrected_content, reason or sources are errors", () => {
  for (const bad of ["\u0000", "\ud800"]) {
    assert.match(errorsOf({ kind: "submission", id: "s", decision: "edited_and_approved", corrected_content: `body${bad}` })[0], /^"corrected_content" contains a control character/);
    assert.match(errorsOf({ kind: "edit", id: "e", decision: "rejected", reason: `spam${bad}` })[0], /^"reason" contains a control character/);
    assert.match(errorsOf({ kind: "edit", id: "e", decision: "rejected", sources: [`https://x${bad}`] })[0], /^"sources" contains a control character/);
  }
});

test("checkExtras: submissions need both, lesson edits may have either, articles neither", () => {
  const sub = (extra: Record<string, unknown>) => decisionOf({ kind: "submission", id: "s", decision: "approved", ...extra });
  const missing = checkExtras(sub({}), "submission").errors;
  assert.equal(missing.length, 2);
  assert.match(missing[0], /^"quiz" is required to approve a submission/);
  assert.match(missing[1], /^"key_takeaways" is required to approve a submission/);
  assert.equal(checkExtras(sub({ quiz: null, key_takeaways: null }), "submission").errors.length, 2);

  const good = checkExtras(sub({ quiz, key_takeaways: takeaways }), "submission");
  assert.deepEqual(good, { errors: [], quiz, takeaways });

  const lesson = (extra: Record<string, unknown>) => decisionOf({ kind: "edit", id: "e", decision: "approved", ...extra });
  assert.deepEqual(checkExtras(lesson({}), "lesson"), { errors: [], quiz: undefined, takeaways: undefined });
  assert.deepEqual(checkExtras(lesson({ key_takeaways: takeaways }), "lesson").takeaways, takeaways);
  assert.match(checkExtras(lesson({ quiz: [] }), "lesson").errors[0], /^Quiz has 0 questions/);

  assert.match(checkExtras(lesson({ quiz }), "article").errors[0], /^Articles have no quiz or key takeaways/);
  assert.deepEqual(checkExtras(lesson({ quiz: null }), "article").errors, []);

  const rejected = decisionOf({ kind: "submission", id: "s", decision: "rejected", quiz: "garbage" });
  assert.deepEqual(checkExtras(rejected, "submission"), { errors: [] });
});
