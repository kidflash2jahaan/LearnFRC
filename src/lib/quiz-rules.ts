/**
 * Lesson quiz and key-takeaway rules.
 *
 * The moderation endpoint (src/app/api/moderation/route.ts) runs these on
 * every quiz and takeaway list the scheduled routine sends with an approval,
 * and serves QUIZ_RULE_TEXT / TAKEAWAY_RULE_TEXT in its GET response, so the
 * routine always sees the same rules the code enforces.
 *
 * The shape matches `lessons.quiz` as the website and the iOS app read it:
 * `{ question, options: [4 strings], answer: 0-based index, explanation }`.
 *
 * Import-free, so the node test runner can load it.
 */

export const QUIZ_LIMITS = {
  minQuestions: 3,
  maxQuestions: 4,
  optionCount: 4,
  questionMin: 10,
  questionMax: 220,
  optionMin: 1,
  optionMax: 160,
  explanationMin: 20,
  explanationMax: 300,
  // Option balance: longest minus shortest <= max(spreadMinChars, spreadPercent% of longest).
  spreadMinChars: 12,
  spreadPercent: 15,
  // Questions where the correct option may be the strictly longest.
  maxCorrectLongest: 1,
  // With 3+ questions: questions where the correct option must be a shortest one (ties count).
  minCorrectShortest: 1,
  minTakeaways: 3,
  maxTakeaways: 5,
  takeawayMin: 20,
  takeawayMax: 220,
} as const;

export interface QuizItem {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export type QuizResult = { ok: true; quiz: QuizItem[] } | { ok: false; errors: string[] };
export type TakeawayResult = { ok: true; takeaways: string[] } | { ok: false; errors: string[] };

const L = QUIZ_LIMITS;

// Figure dash, en dash, em dash, horizontal bar.
const DASH_RE = /[\u2012\u2013\u2014\u2015]/;

// ASCII stand-ins for a dash: a spaced hyphen or "--" (spaced or between words).
// Hyphenated words, negative numbers and CLI flags like --offline still pass.
const ASCII_DASH_RE = /(?:^|\s)--?(?:\s|$)|\w--\w/;

const NO_DASH_FIX = "use a comma, a colon, \"like\", or two sentences instead";

export function hasForbiddenDash(s: string): boolean {
  return DASH_RE.test(s);
}

export function hasDashStandIn(s: string): boolean {
  return ASCII_DASH_RE.test(s);
}

/**
 * Control characters (other than tab and newlines) or a lone UTF-16 surrogate.
 * Postgres refuses NUL and lone surrogates, so these fail after a module or
 * lesson row may already exist; catch them before any write.
 */
export function hasBadCharacters(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if ((c < 32 && c !== 9 && c !== 10 && c !== 13) || c === 127) return true;
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = s.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        i++;
        continue;
      }
      return true;
    }
    if (c >= 0xdc00 && c <= 0xdfff) return true;
  }
  return false;
}

/** Length in characters (code points), so an emoji or accent counts once. */
export function charLength(s: string): number {
  return [...s].length;
}

/** Most characters the longest option may exceed the shortest by. */
export function allowedSpread(longest: number): number {
  return Math.max(L.spreadMinChars, Math.floor((longest * L.spreadPercent) / 100));
}

function describe(v: unknown): string {
  if (v === null) return "null";
  if (v === undefined) return "nothing";
  if (Array.isArray(v)) return "an array";
  return typeof v === "object" ? "an object" : `a ${typeof v}`;
}

/** Short, safe echo of a value for an error message; never throws. */
export function previewValue(v: unknown): string {
  if (typeof v === "string") return JSON.stringify(v.length > 40 ? `${v.slice(0, 40)}...` : v);
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return describe(v);
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function listNumbers(ns: number[]): string {
  if (ns.length <= 1) return ns.join("");
  return `${ns.slice(0, -1).join(", ")} and ${ns[ns.length - 1]}`;
}

/** Checks one text field; returns the trimmed value, or null after pushing errors. */
function checkText(
  v: unknown,
  label: string,
  min: number,
  max: number,
  errors: string[],
): string | null {
  if (typeof v !== "string") {
    errors.push(`${label} must be a string; got ${describe(v)}.`);
    return null;
  }
  const t = v.trim();
  const len = charLength(t);
  let ok = true;
  if (len < min || len > max) {
    errors.push(
      len === 0
        ? `${label} is empty; write ${min} to ${max} characters.`
        : `${label} is ${len} characters; keep it between ${min} and ${max}.`,
    );
    ok = false;
  }
  for (const msg of textProblems(t)) {
    errors.push(`${label} ${msg}`);
    ok = false;
  }
  return ok ? t : null;
}

/** Dash and character problems in one trimmed string, as message tails. */
function textProblems(t: string): string[] {
  const out: string[] = [];
  if (hasForbiddenDash(t)) out.push(`contains an em or en dash; ${NO_DASH_FIX}.`);
  if (hasDashStandIn(t))
    out.push(
      `has a spaced hyphen or a double hyphen that reads as a dash; ${NO_DASH_FIX} (write "minus" for subtraction).`,
    );
  if (hasBadCharacters(t)) out.push("contains a control character or a broken Unicode character; remove it.");
  return out;
}

function optionLabel(i: number): string {
  return `option ${i + 1} (index ${i})`;
}

// Per-question facts the cross-question rules need.
type Shape = { lengths: number[]; answer: number };

export function validateQuiz(input: unknown): QuizResult {
  if (!Array.isArray(input)) {
    return {
      ok: false,
      errors: [
        `Quiz must be an array of ${L.minQuestions} to ${L.maxQuestions} questions; got ${describe(input)}.`,
      ],
    };
  }

  const errors: string[] = [];
  const n = input.length;
  if (n < L.minQuestions || n > L.maxQuestions) {
    errors.push(
      `Quiz has ${n} question${n === 1 ? "" : "s"}; use ${L.minQuestions} to ${L.maxQuestions} (${L.minQuestions} normally, ${L.maxQuestions} only when the lesson has ${L.maxQuestions} distinct key points).`,
    );
  }

  const quiz: QuizItem[] = [];
  const shapes: (Shape | null)[] = [];
  const seenQuestions = new Map<string, number>();

  input.forEach((raw, qi) => {
    const p = `Question ${qi + 1}:`;
    if (!isRecord(raw)) {
      errors.push(
        `${p} must be an object with "question", "options", "answer" and "explanation"; got ${describe(raw)}.`,
      );
      shapes.push(null);
      return;
    }

    const question = checkText(raw.question, `${p} "question"`, L.questionMin, L.questionMax, errors);
    if (question !== null) {
      const key = question.toLowerCase();
      const first = seenQuestions.get(key);
      if (first !== undefined) errors.push(`${p} same question text as question ${first}.`);
      else seenQuestions.set(key, qi + 1);
    }

    // Options: exactly 4 non-empty, distinct strings.
    let options: string[] | null = null;
    let lengths: number[] | null = null;
    if (!Array.isArray(raw.options)) {
      errors.push(`${p} "options" must be an array of exactly ${L.optionCount} strings; got ${describe(raw.options)}.`);
    } else if (raw.options.length !== L.optionCount) {
      errors.push(`${p} has ${raw.options.length} options; it needs exactly ${L.optionCount}.`);
    } else if (!raw.options.every((o) => typeof o === "string")) {
      raw.options.forEach((o, oi) => {
        if (typeof o !== "string") errors.push(`${p} ${optionLabel(oi)} must be a string; got ${describe(o)}.`);
      });
    } else {
      options = (raw.options as string[]).map((o) => o.trim());
      lengths = options.map(charLength);
      const seen = new Map<string, number>();
      options.forEach((o, oi) => {
        const len = lengths![oi];
        if (len < L.optionMin) errors.push(`${p} ${optionLabel(oi)} is empty.`);
        else if (len > L.optionMax)
          errors.push(`${p} ${optionLabel(oi)} is ${len} characters; keep options at ${L.optionMax} or fewer.`);
        for (const msg of textProblems(o)) errors.push(`${p} ${optionLabel(oi)} ${msg}`);
        if (len >= L.optionMin) {
          const key = o.toLowerCase();
          const first = seen.get(key);
          if (first !== undefined) errors.push(`${p} options ${first + 1} and ${oi + 1} are the same.`);
          else seen.set(key, oi);
        }
      });

      // Length balance: no option stands out as longer or shorter.
      const longest = Math.max(...lengths);
      const shortest = Math.min(...lengths);
      const allowed = allowedSpread(longest);
      if (longest - shortest > allowed) {
        errors.push(
          `${p} options differ by ${longest - shortest} characters (longest ${longest}, shortest ${shortest}); keep them within ${allowed}. Trim the long option or expand the short one with real content, not filler.`,
        );
      }
    }

    const answer = raw.answer;
    const answerOk =
      typeof answer === "number" && Number.isInteger(answer) && answer >= 0 && answer < L.optionCount;
    if (!answerOk) {
      errors.push(
        `${p} "answer" must be a whole number from 0 to ${L.optionCount - 1} (the 0-based index of the correct option); got ${previewValue(answer)}.`,
      );
    }

    const explanation = checkText(
      raw.explanation,
      `${p} "explanation"`,
      L.explanationMin,
      L.explanationMax,
      errors,
    );

    shapes.push(lengths && answerOk ? { lengths, answer: answer as number } : null);
    if (question !== null && options && answerOk && explanation !== null) {
      quiz.push({ question, options, answer: answer as number, explanation });
    }
  });

  // Cross-question rules, once every question has 4 string options and a valid answer.
  if (n > 0 && shapes.every((s) => s !== null)) {
    const all = shapes as Shape[];
    const longestQs: number[] = [];
    let shortestCount = 0;
    let strictlyShortestCount = 0;
    all.forEach(({ lengths, answer }, qi) => {
      const mine = lengths[answer];
      const others = lengths.filter((_, i) => i !== answer);
      if (others.every((l) => mine > l)) longestQs.push(qi + 1);
      if (others.every((l) => mine <= l)) shortestCount++;
      if (others.every((l) => mine < l)) strictlyShortestCount++;
    });

    if (longestQs.length > L.maxCorrectLongest) {
      errors.push(
        `The correct answer is the longest option in questions ${listNumbers(longestQs)}; it may be the longest in at most ${L.maxCorrectLongest} question. Trim the correct option or expand a distractor, without filler.`,
      );
    }
    if (n >= 3) {
      if (shortestCount < L.minCorrectShortest) {
        errors.push(
          `The correct answer is never the shortest option; make it the shortest (a tie counts) in at least ${L.minCorrectShortest} question by trimming it or expanding a distractor.`,
        );
      }
      if (strictlyShortestCount === n) {
        errors.push(
          "The correct answer is the strictly shortest option in every question, which gives it away; in at least one question make it tie with or exceed another option's length.",
        );
      }
      const first = all[0].answer;
      if (all.every((s) => s.answer === first)) {
        errors.push(`The correct answer is at index ${first} in every question; vary which slot holds it.`);
      }
    }
  }

  return errors.length ? { ok: false, errors } : { ok: true, quiz };
}

export function validateTakeaways(input: unknown): TakeawayResult {
  if (!Array.isArray(input)) {
    return {
      ok: false,
      errors: [
        `Key takeaways must be an array of ${L.minTakeaways} to ${L.maxTakeaways} strings; got ${describe(input)}.`,
      ],
    };
  }
  const errors: string[] = [];
  const n = input.length;
  if (n < L.minTakeaways || n > L.maxTakeaways) {
    const have = n === 1 ? "There is 1 key takeaway" : `There are ${n} key takeaways`;
    errors.push(`${have}; use ${L.minTakeaways} to ${L.maxTakeaways}.`);
  }
  const takeaways: string[] = [];
  const seen = new Map<string, number>();
  input.forEach((raw, i) => {
    const t = checkText(raw, `Takeaway ${i + 1}:`, L.takeawayMin, L.takeawayMax, errors);
    if (t === null) return;
    const key = t.toLowerCase();
    const first = seen.get(key);
    if (first !== undefined) {
      errors.push(`Takeaway ${i + 1}: same as takeaway ${first}.`);
      return;
    }
    seen.set(key, i + 1);
    takeaways.push(t);
  });
  return errors.length ? { ok: false, errors } : { ok: true, takeaways };
}

const spreadExample = 100;

/** Plain-English quiz rules, mechanical and judgment, served to the routine. */
export const QUIZ_RULE_TEXT: string[] = [
  `Write ${L.minQuestions} to ${L.maxQuestions} questions: ${L.minQuestions} normally, ${L.maxQuestions} only when the lesson clearly has ${L.maxQuestions} distinct key points. Never more than ${L.maxQuestions}.`,
  "Keep the quiz light. It checks the lesson's main points so readers never find it unneeded, excessive or annoying. No trick questions and no trivia.",
  "Every question, its correct answer and its explanation must come from this lesson's content. Don't test facts the lesson never covers.",
  "Web-verify every correct answer against authoritative FRC sources (docs.wpilib.org, firstinspires.org, the game manual, REV, CTRE, AndyMark, Limelight, PhotonVision), and confirm each distractor is actually wrong for the current season (a second true option makes the question unanswerable). Never invent part numbers, rules, limits or stats.",
  `Each question is a JSON object with exactly these keys: "question" (${L.questionMin} to ${L.questionMax} characters), "options" (exactly ${L.optionCount} strings, each ${L.optionMin} to ${L.optionMax} characters, no two the same), "answer" (the 0-based index, 0 to ${L.optionCount - 1}, of the one correct option) and "explanation" (${L.explanationMin} to ${L.explanationMax} characters). Any other key is dropped.`,
  "No two questions may have the same text.",
  `All ${L.optionCount} options in a question must be nearly the same length: the longest may be at most ${L.spreadMinChars} characters or ${L.spreadPercent}% of its own length (whichever is more) longer than the shortest. For example, if the longest option is ${spreadExample} characters, the shortest must be at least ${spreadExample - allowedSpread(spreadExample)}.`,
  `Length must not give the answer away: the correct option may be the strictly longest option in at most ${L.maxCorrectLongest} question per quiz.`,
  `With ${L.minQuestions} or more questions, the correct option must be a shortest option (a tie counts) in at least ${L.minCorrectShortest} question, but never the strictly shortest option in every question. Don't create the opposite tell (always strictly shortest, or always the middle length).`,
  "Fix length problems by trimming the correct option or expanding a distractor with real content, never with filler words.",
  `Make all ${L.optionCount} options parallel in grammar, specificity and complexity: the correct one must not be the most detailed, most complete, most hedged or most technical-sounding option. Distractors are plausible misconceptions about this lesson's topic, never absurd or joke answers. Exactly one option is correct.`,
  `Vary which slot holds the correct answer across questions; with ${L.minQuestions} or more questions it can't be the same index every time.`,
  "Each explanation is one sentence that says why the correct answer is right, grounded in the lesson.",
  "No em dashes or en dashes anywhere (questions, options, explanations). Use a comma, a colon, \"like\", or two sentences. Don't swap in a spaced hyphen or a double hyphen either; write \"minus\" for subtraction. Plain, direct sentences; contractions are fine.",
  "Don't name FRC teams or real people that the lesson itself doesn't name.",
];

/** Plain-English key-takeaway rules served to the routine. */
export const TAKEAWAY_RULE_TEXT: string[] = [
  `Write ${L.minTakeaways} to ${L.maxTakeaways} key takeaways as a JSON array of plain strings, no two the same.`,
  `Each takeaway is a short, plain statement of ${L.takeawayMin} to ${L.takeawayMax} characters. Plain text, no markdown.`,
  "Each takeaway states a main point the lesson actually teaches. No new facts the lesson doesn't cover, and no filler.",
  "No em dashes or en dashes; use a comma, a colon, \"like\", or two sentences. Don't swap in a spaced hyphen or a double hyphen either. Contractions are fine.",
  "Don't name FRC teams or real people that the lesson itself doesn't name.",
];
