import { test } from "node:test";
import assert from "node:assert/strict";
import {
  QUIZ_LIMITS,
  QUIZ_RULE_TEXT,
  TAKEAWAY_RULE_TEXT,
  allowedSpread,
  hasBadCharacters,
  hasDashStandIn,
  hasForbiddenDash,
  previewValue,
  validateQuiz,
  validateTakeaways,
} from "./quiz-rules.ts";

// An option of exactly `len` characters, unique per tag.
function opt(len: number, tag: string): string {
  return `${tag} `.padEnd(len, "a");
}

// A question whose options have these lengths.
function q(n: number, lengths: number[], answer: number, extra: Record<string, unknown> = {}) {
  return {
    question: `Which statement about topic ${n} is right?`,
    options: lengths.map((l, i) => opt(l, `Q${n}${"ABCDEFG"[i]}`)),
    answer,
    explanation: `Because the lesson says so about topic ${n}.`,
    ...extra,
  };
}

// Passes: correct is strictly shortest in Q1, middle in Q2, strictly longest in Q3.
function base() {
  return [q(1, [40, 44, 46, 42], 0), q(2, [44, 40, 42, 46], 2), q(3, [42, 44, 40, 48], 3)];
}

function errorsOf(input: unknown): string[] {
  const r = validateQuiz(input);
  assert.equal(r.ok, false, "expected the quiz to fail");
  return r.ok ? [] : r.errors;
}

function assertOneError(input: unknown, pattern: RegExp) {
  const errors = errorsOf(input);
  assert.equal(errors.length, 1, errors.join("\n"));
  assert.match(errors[0], pattern);
}

const realistic = [
  {
    question: "In a PID controller, what does the proportional term respond to?",
    options: [
      "How much error has built up over time",
      "How fast the error is changing right now",
      "The current gap between setpoint and sensor",
      "The voltage needed to hold the arm in place",
    ],
    answer: 2,
    explanation: "The P term multiplies the present error, so it pushes harder the farther the mechanism is from its setpoint.",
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

test("the mechanical base quiz and a realistic quiz both pass", () => {
  assert.deepEqual(validateQuiz(base()), { ok: true, quiz: base() });
  const r = validateQuiz(realistic);
  assert.ok(r.ok, r.ok ? "" : r.errors.join("\n"));
});

test("a 4-question quiz passes", () => {
  const quiz = [...base(), q(4, [44, 42, 44, 40], 1)];
  assert.ok(validateQuiz(quiz).ok);
});

test("output is trimmed and keeps only the 4 keys", () => {
  const quiz = base().map((item, i) => ({
    ...item,
    question: `  ${item.question}\n`,
    options: item.options.map((o) => ` ${o} `),
    explanation: `\t${item.explanation} `,
    id: `x${i}`,
    hint: "drop me",
    difficulty: 3,
  }));
  const r = validateQuiz(quiz);
  assert.ok(r.ok, r.ok ? "" : r.errors.join("\n"));
  for (const item of r.quiz) {
    assert.deepEqual(Object.keys(item).sort(), ["answer", "explanation", "options", "question"]);
  }
  assert.deepEqual(r.quiz, base());
});

test("question count must be 3 to 4", () => {
  assertOneError(base().slice(0, 2), /Quiz has 2 questions; use 3 to 4/);
  assertOneError([], /Quiz has 0 questions/);
  const five = [...base(), q(4, [44, 42, 44, 40], 1), q(5, [42, 40, 44, 44], 2)];
  assertOneError(five, /Quiz has 5 questions; use 3 to 4/);
});

test("malformed input returns errors and never throws", () => {
  for (const bad of [null, undefined, "quiz", 3, true, {}, { quiz: base() }, JSON.stringify(base())]) {
    const errors = errorsOf(bad);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /^Quiz must be an array of 3 to 4 questions; got /);
  }
  assert.match(errorsOf(null)[0], /got null/);
  assert.match(errorsOf("x")[0], /got a string/);

  for (const item of [null, "question?", 7, [1, 2, 3, 4]]) {
    const quiz: unknown[] = base();
    quiz[1] = item;
    assertOneError(quiz, /^Question 2: must be an object with "question", "options", "answer" and "explanation"/);
  }
});

test("missing keys are reported by question number", () => {
  for (const key of ["question", "options", "answer", "explanation"]) {
    const quiz = base() as Record<string, unknown>[];
    delete quiz[2][key];
    const errors = errorsOf(quiz);
    assert.equal(errors.length, 1, errors.join("\n"));
    assert.match(errors[0], /^Question 3: /);
    assert.ok(errors[0].includes(key), errors[0]);
  }
});

test("question text length and duplicates", () => {
  const short = base();
  short[0].question = "  Why?   ";
  assertOneError(short, /^Question 1: "question" is 4 characters; keep it between 10 and 220/);

  const long = base();
  long[1].question = "W".repeat(221);
  assertOneError(long, /^Question 2: "question" is 221 characters/);

  const edge = base();
  edge[1].question = "W".repeat(220);
  assert.ok(validateQuiz(edge).ok);

  const empty = base();
  empty[0].question = "   ";
  assertOneError(empty, /^Question 1: "question" is empty/);

  const dup = base();
  dup[2].question = `  ${dup[0].question.toUpperCase()} `;
  assertOneError(dup, /^Question 3: same question text as question 1/);
});

test("options must be exactly 4 strings", () => {
  const three = base();
  three[0].options = three[0].options.slice(0, 3);
  assertOneError(three, /^Question 1: has 3 options; it needs exactly 4/);

  const five = base();
  five[1].options = [...five[1].options, opt(42, "Q2E")];
  assertOneError(five, /^Question 2: has 5 options; it needs exactly 4/);

  const notArray = base() as Record<string, unknown>[];
  notArray[2].options = "a, b, c, d";
  assertOneError(notArray, /^Question 3: "options" must be an array of exactly 4 strings; got a string/);

  const notString = base() as { options: unknown[] }[];
  notString[0].options[3] = 42;
  assertOneError(notString, /^Question 1: option 4 \(index 3\) must be a string; got a number/);
});

test("options must be non-empty, at most 160 characters and distinct", () => {
  const empty = base();
  empty[0].options[1] = "   ";
  const errors = errorsOf(empty);
  assert.ok(errors.some((e) => /^Question 1: option 2 \(index 1\) is empty/.test(e)), errors.join("\n"));

  const long = base().map((item, i) => ({ ...item, options: item.options.map((_, j) => opt(i === 0 && j === 0 ? 161 : 155 + j, `L${i}${j}`)) }));
  const longErrors = errorsOf(long);
  assert.ok(longErrors.some((e) => /^Question 1: option 1 \(index 0\) is 161 characters; keep options at 160 or fewer/.test(e)), longErrors.join("\n"));

  const dup = base();
  dup[1].options[3] = ` ${dup[1].options[0].toUpperCase()}  `.padEnd(44, " ");
  assertOneError(dup, /^Question 2: options 1 and 4 are the same/);
});

test("answer must be an integer index 0 to 3", () => {
  for (const bad of [1.5, "1", -1, 4, null, true, Number.NaN]) {
    const quiz = base() as Record<string, unknown>[];
    quiz[1].answer = bad;
    assertOneError(quiz, /^Question 2: "answer" must be a whole number from 0 to 3/);
  }
});

test("explanation length", () => {
  const short = base();
  short[2].explanation = "Because.";
  assertOneError(short, /^Question 3: "explanation" is 8 characters; keep it between 20 and 300/);

  const long = base();
  long[0].explanation = "E".repeat(301);
  assertOneError(long, /^Question 1: "explanation" is 301 characters/);

  const notString = base() as Record<string, unknown>[];
  notString[0].explanation = ["one", "two"];
  assertOneError(notString, /^Question 1: "explanation" must be a string; got an array/);
});

test("option lengths stay within max(12, 15% of longest)", () => {
  assert.equal(allowedSpread(40), 12);
  assert.equal(allowedSpread(80), 12);
  assert.equal(allowedSpread(86), 12);
  assert.equal(allowedSpread(87), 13);
  assert.equal(allowedSpread(100), 15);
  assert.equal(allowedSpread(160), 24);

  const atLimit = base();
  atLimit[0] = q(1, [40, 44, 46, 52], 0);
  assert.ok(validateQuiz(atLimit).ok);

  const over = base();
  over[0] = q(1, [40, 44, 46, 53], 0);
  assertOneError(over, /^Question 1: options differ by 13 characters \(longest 53, shortest 40\); keep them within 12/);

  // The 15% branch takes over for long options.
  const longOk = [q(1, [85, 100, 90, 95], 0), q(2, [95, 90, 92, 99], 2), q(3, [92, 95, 90, 100], 3)];
  assert.ok(validateQuiz(longOk).ok);
  const longOver = [q(1, [84, 100, 90, 95], 0), q(2, [95, 90, 92, 99], 2), q(3, [92, 95, 90, 100], 3)];
  assertOneError(longOver, /^Question 1: options differ by 16 characters \(longest 100, shortest 84\); keep them within 15/);
});

test("correct answer may be the strictly longest in at most 1 question", () => {
  const twice = base();
  twice[1].answer = 3; // 46 is strictly longest in Q2, Q3 already is
  assertOneError(twice, /^The correct answer is the longest option in questions 2 and 3; it may be the longest in at most 1 question/);

  // A tie for longest doesn't count as strictly longest.
  const tie = base();
  tie[1] = q(2, [44, 40, 46, 46], 3);
  assert.ok(validateQuiz(tie).ok);

  const all = [q(1, [40, 42, 44, 46], 3), q(2, [46, 40, 42, 44], 0), q(3, [42, 46, 40, 44], 1)];
  const errors = errorsOf(all);
  assert.ok(errors.some((e) => /longest option in questions 1, 2 and 3/.test(e)), errors.join("\n"));
});

test("correct answer must be a shortest option (ties count) at least once", () => {
  const never = base();
  never[0].answer = 1; // 44 in Q1 is neither shortest nor strictly longest
  assertOneError(never, /^The correct answer is never the shortest option; make it the shortest \(a tie counts\) in at least 1 question/);

  // Q1's correct option ties for shortest, which counts.
  const tie = base();
  tie[0] = q(1, [40, 44, 46, 40], 0);
  assert.ok(validateQuiz(tie).ok);
});

test("correct answer can't be the strictly shortest every time (opposite tell)", () => {
  const always = [q(1, [40, 44, 46, 42], 0), q(2, [44, 40, 42, 46], 1), q(3, [42, 44, 40, 48], 2)];
  assertOneError(always, /^The correct answer is the strictly shortest option in every question/);

  const oneTie = [q(1, [40, 44, 46, 42], 0), q(2, [44, 40, 42, 46], 1), q(3, [40, 44, 40, 48], 2)];
  assert.ok(validateQuiz(oneTie).ok);

  const oneMiddle = [q(1, [40, 44, 46, 42], 0), q(2, [44, 40, 42, 46], 1), q(3, [42, 44, 43, 48], 2)];
  assert.ok(validateQuiz(oneMiddle).ok);
});

test("the answer slot must vary", () => {
  const same = [q(1, [40, 44, 46, 42], 0), q(2, [42, 40, 44, 46], 0), q(3, [44, 42, 40, 48], 0)];
  assertOneError(same, /^The correct answer is at index 0 in every question; vary which slot holds it/);

  const varied = [q(1, [40, 44, 46, 42], 0), q(2, [42, 40, 44, 46], 0), q(3, [42, 44, 40, 48], 2)];
  // Q3 answer 2 is 40, strictly shortest; Q1 is strictly shortest; Q2 is middle.
  assert.ok(validateQuiz(varied).ok);
});

test("cross-question rules wait until every question has a valid shape", () => {
  // Every answer at index 0 would trip the slot rule, but Q2's shape is broken.
  const quiz = [q(1, [40, 44, 46, 42], 0), q(2, [42, 40, 44], 0), q(3, [44, 42, 40, 48], 0)];
  assertOneError(quiz, /^Question 2: has 3 options/);
});

test("em, en, figure dashes and horizontal bars are rejected; hyphens are fine", () => {
  for (const dash of ["\u2014", "\u2013", "\u2012", "\u2015"]) {
    assert.ok(hasForbiddenDash(`a ${dash} b`));

    const inQuestion = base();
    inQuestion[0].question = `Which one ${dash} if any ${dash} is right?`;
    assertOneError(inQuestion, /^Question 1: "question" contains an em or en dash/);

    const inOption = base();
    inOption[2].options[1] = `Q3B ${dash}`.padEnd(44, "a");
    assertOneError(inOption, /^Question 3: option 2 \(index 1\) contains an em or en dash/);

    const inExplanation = base();
    inExplanation[1].explanation = `It is right ${dash} the lesson says so.`;
    assertOneError(inExplanation, /^Question 2: "explanation" contains an em or en dash/);
  }
  assert.equal(hasForbiddenDash("A 4-bar linkage on a 6-wheel tank drive"), false);
  const hyphens = base();
  hyphens[0].question = "Which is a well-known 4-bar linkage fact?";
  assert.ok(validateQuiz(hyphens).ok);
});

test("a spaced hyphen or a double hyphen used as a dash is rejected", () => {
  for (const s of ["A win is worth 3 RP - bonus RPs come on top.", "Sums error over time -- it fixes drift.", "Log it at the time--no robot needed.", "- a leading bullet", "ends with a dash -", "error = setpoint - measurement"]) {
    assert.ok(hasDashStandIn(s), s);
  }
  for (const s of ["A well-known 4-bar linkage", "Set kP to -1 for now", "Run ./gradlew build --offline", "x-- then y++", "Pick 2-3 cameras", "Use a 6-wheel drop-center"]) {
    assert.equal(hasDashStandIn(s), false, s);
  }

  const inExplanation = base();
  inExplanation[1].explanation = "A win is worth 3 RP - bonus RPs come on top of it.";
  assertOneError(inExplanation, /^Question 2: "explanation" has a spaced hyphen or a double hyphen that reads as a dash; .*write "minus" for subtraction/);

  const inQuestion = base();
  inQuestion[0].question = "Which one -- if any -- is right?";
  assertOneError(inQuestion, /^Question 1: "question" has a spaced hyphen or a double hyphen/);

  const inOption = base();
  inOption[2].options[1] = "Q3B time--no robot".padEnd(44, "a");
  assertOneError(inOption, /^Question 3: option 2 \(index 1\) has a spaced hyphen or a double hyphen/);

  const tk = validateTakeaways(["Tune P first - then add D to calm the overshoot.", ...takeaways.slice(1)]);
  assert.equal(tk.ok, false);
  assert.match(tk.ok ? "" : tk.errors.join("\n"), /^Takeaway 1: has a spaced hyphen or a double hyphen/);

  const hyphens = base();
  hyphens[0].question = "Which flag, like --offline, skips the network?";
  assert.ok(validateQuiz(hyphens).ok);
});

test("control characters and broken Unicode are rejected before they reach Postgres", () => {
  for (const bad of ["\u0000", "\u0007", "\u001b", "\u007f", "\ud800", "\udc00", "x\ud800y"]) {
    assert.ok(hasBadCharacters(`text ${bad} here`), JSON.stringify(bad));

    const inExplanation = base();
    inExplanation[0].explanation = `Because the lesson says so ${bad} about it.`;
    assertOneError(inExplanation, /^Question 1: "explanation" contains a control character or a broken Unicode character/);

    const inOption = base();
    inOption[1].options[2] = `Q2C ${bad}`.padEnd(42, "a");
    assertOneError(inOption, /^Question 2: option 3 \(index 2\) contains a control character/);

    const tk = validateTakeaways([...takeaways.slice(0, 2), `Takeaway with a bad ${bad} character.`]);
    assert.equal(tk.ok, false);
    assert.match(tk.ok ? "" : tk.errors[0], /^Takeaway 3: contains a control character/);
  }
  // Tabs, newlines and real emoji (surrogate pairs) are fine.
  for (const ok of ["a\tb", "a\nb", "a\r\nb", "Robots \u{1F916} rule", "caf\u00e9"]) {
    assert.equal(hasBadCharacters(ok), false, JSON.stringify(ok));
  }
});

test("odd values in error messages are previewed safely, even when nested very deep", () => {
  let deep: unknown = "x";
  for (let i = 0; i < 20000; i++) deep = [deep];
  const quiz = base() as Record<string, unknown>[];
  quiz[0].answer = deep;
  assertOneError(quiz, /^Question 1: "answer" must be a whole number from 0 to 3 .*got an array\.$/);

  const long = base() as Record<string, unknown>[];
  long[0].answer = "x".repeat(5000);
  const msg = errorsOf(long)[0];
  assert.ok(msg.length < 200, msg);

  assert.equal(previewValue("abc"), '"abc"');
  assert.equal(previewValue(Number.NaN), "NaN");
  assert.equal(previewValue(undefined), "nothing");
  assert.equal(previewValue({ a: 1 }), "an object");
  assert.equal(previewValue("y".repeat(50)), `"${"y".repeat(40)}..."`);
});

test("all problems are reported at once", () => {
  const quiz = base() as Record<string, unknown>[];
  quiz[0].question = "Short";
  quiz[1].answer = 9;
  quiz[2].explanation = "Too short";
  const errors = errorsOf(quiz);
  assert.equal(errors.length, 3, errors.join("\n"));
  assert.match(errors[0], /^Question 1:/);
  assert.match(errors[1], /^Question 2:/);
  assert.match(errors[2], /^Question 3:/);
});

const takeaways = [
  "The P term pushes harder the farther the mechanism is from its setpoint.",
  "The I term builds up over time to remove a small steady error that P leaves.",
  "The D term reacts to how fast the error changes, which damps overshoot.",
];

test("valid takeaways pass and are trimmed", () => {
  assert.deepEqual(validateTakeaways(takeaways), { ok: true, takeaways });
  const padded = takeaways.map((t) => `  ${t}\n`);
  assert.deepEqual(validateTakeaways(padded), { ok: true, takeaways });
  const five = [...takeaways, "Most FRC tuning starts with P and adds D to calm oscillation.", "Tune one gain at a time and watch the plotted response."];
  assert.ok(validateTakeaways(five).ok);
});

test("takeaway count must be 3 to 5", () => {
  const two = validateTakeaways(takeaways.slice(0, 2));
  assert.equal(two.ok, false);
  assert.match(two.ok ? "" : two.errors[0], /There are 2 key takeaways; use 3 to 5/);
  const six = validateTakeaways([...takeaways, "Fourth takeaway with enough length.", "Fifth takeaway with enough length.", "Sixth takeaway with enough length."]);
  assert.equal(six.ok, false);
  assert.match(six.ok ? "" : six.errors[0], /There are 6 key takeaways/);
});

test("takeaway length, duplicates, types and dashes", () => {
  const cases: [unknown[], RegExp][] = [
    [[...takeaways.slice(0, 2), "Too short."], /^Takeaway 3: is 10 characters; keep it between 20 and 220/],
    [[...takeaways.slice(0, 2), "T".repeat(221)], /^Takeaway 3: is 221 characters/],
    [[takeaways[0], takeaways[1], `  ${takeaways[0].toLowerCase()} `], /^Takeaway 3: same as takeaway 1/],
    [[takeaways[0], 42, takeaways[2]], /^Takeaway 2: must be a string; got a number/],
    [[takeaways[0], null, takeaways[2]], /^Takeaway 2: must be a string; got null/],
    [[takeaways[0], takeaways[1], "Tune P first \u2014 then add D to calm it."], /^Takeaway 3: contains an em or en dash/],
    [[takeaways[0], "Tune P first \u2013 then add D to calm it.", takeaways[2]], /^Takeaway 2: contains an em or en dash/],
  ];
  for (const [input, pattern] of cases) {
    const r = validateTakeaways(input);
    assert.equal(r.ok, false, String(pattern));
    assert.equal(r.ok ? 0 : r.errors.length, 1, r.ok ? "" : r.errors.join("\n"));
    assert.match(r.ok ? "" : r.errors[0], pattern);
  }
  assert.ok(validateTakeaways([...takeaways.slice(0, 2), "T".repeat(220)]).ok);
});

test("malformed takeaways return errors and never throw", () => {
  for (const bad of [null, undefined, "one takeaway", 5, {}, { key_takeaways: takeaways }]) {
    const r = validateTakeaways(bad);
    assert.equal(r.ok, false);
    assert.match(r.ok ? "" : r.errors[0], /^Key takeaways must be an array of 3 to 5 strings; got /);
  }
});

test("rule text is generated from the limits and has no dashes", () => {
  const all = [...QUIZ_RULE_TEXT, ...TAKEAWAY_RULE_TEXT];
  for (const line of all) {
    assert.equal(hasForbiddenDash(line), false, line);
    assert.equal(hasDashStandIn(line), false, line);
  }
  const quizText = QUIZ_RULE_TEXT.join(" ");
  for (const n of [QUIZ_LIMITS.minQuestions, QUIZ_LIMITS.maxQuestions, QUIZ_LIMITS.questionMax, QUIZ_LIMITS.optionMax, QUIZ_LIMITS.explanationMax, QUIZ_LIMITS.spreadMinChars]) {
    assert.ok(quizText.includes(String(n)), `missing ${n}`);
  }
  assert.ok(quizText.includes(`${QUIZ_LIMITS.spreadPercent}%`));
  assert.ok(quizText.includes("at least 85"));
  for (const phrase of ["Web-verify", "each distractor is actually wrong", "this lesson's content", "plausible misconceptions", "parallel in grammar, specificity and complexity", "always strictly shortest", "filler", "Vary which slot", "one sentence", "real people", "spaced hyphen or a double hyphen"]) {
    assert.ok(quizText.includes(phrase), `missing "${phrase}"`);
  }
  const tkText = TAKEAWAY_RULE_TEXT.join(" ");
  assert.ok(tkText.includes("spaced hyphen or a double hyphen"));
  for (const n of [QUIZ_LIMITS.minTakeaways, QUIZ_LIMITS.maxTakeaways, QUIZ_LIMITS.takeawayMin, QUIZ_LIMITS.takeawayMax]) {
    assert.ok(tkText.includes(String(n)), `missing ${n}`);
  }
});
