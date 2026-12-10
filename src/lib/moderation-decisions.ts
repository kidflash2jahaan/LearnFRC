/**
 * Request checks for POST /api/moderation (src/app/api/moderation/route.ts).
 *
 * Everything here runs before the route reads or writes the database, never
 * throws on odd input, and imports nothing from Next.js or Supabase, so the
 * node test runner can load it.
 */
import {
  QUIZ_LIMITS,
  hasBadCharacters,
  previewValue,
  validateQuiz,
  validateTakeaways,
  type QuizItem,
} from "./quiz-rules.ts";

export const KINDS = ["edit", "submission"] as const;
export const VERDICTS = ["approved", "rejected", "edited_and_approved"] as const;

export type Decision = {
  kind: (typeof KINDS)[number];
  id: string;
  decision: (typeof VERDICTS)[number];
  corrected_content?: string;
  reason?: string;
  sources: string[];
  quiz?: unknown;
  key_takeaways?: unknown;
};

export type ItemError = { kind: string; id: string; title?: string; errors: string[] };

// null counts as absent, so `"quiz": null` on a lesson edit keeps the live quiz.
export function present(v: unknown): boolean {
  return v !== undefined && v !== null;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const DRY_RUN_KEY = /^dry[-_]?run$/i;
const REAL_RUN_VALUES = ["0", "false", "no", "off"];

/**
 * Reads the POST query. Fails closed: dry_run in any spelling or case, with
 * any value but 0/false/no/off, is a dry run, and any other unknown key is an
 * error, so a typo can't turn a dry run into a real one.
 */
export function readQuery(params: URLSearchParams): { dryRun: boolean } | { error: string } {
  let dryRun = false;
  for (const [key, value] of params) {
    if (key === "secret") continue;
    if (!DRY_RUN_KEY.test(key))
      return {
        error: `Unknown query parameter ${previewValue(key)}; the only options are secret and dry_run=1. Nothing was checked or applied.`,
      };
    if (!REAL_RUN_VALUES.includes(value.trim().toLowerCase())) dryRun = true;
  }
  return { dryRun };
}

/** The body must be {"decisions": [...]}; anything else is reported, not treated as empty. */
export function readDecisions(body: unknown): { decisions: unknown[] } | { error: ItemError } {
  const fail = (msg: string) => ({ error: { kind: "request", id: "", errors: [msg] } });
  if (!isRecord(body))
    return fail(`The body must be a JSON object like {"decisions": [...]}; got ${previewValue(body)}. Nothing was applied.`);
  if (!Array.isArray(body.decisions))
    return fail(`"decisions" must be an array of decision objects; got ${previewValue(body.decisions)}. Nothing was applied.`);
  return { decisions: body.decisions };
}

const BAD_TEXT = "contains a control character or a broken Unicode character; remove it.";

/** Checks a decision's shape; unknown kinds and decisions are errors, not skips. */
export function parseDecision(raw: unknown): { d: Decision } | { error: ItemError } {
  if (!isRecord(raw)) {
    return { error: { kind: "unknown", id: "", errors: ["Each decision must be an object."] } };
  }
  const r = raw;
  // Echoed back in errors, so keep them short.
  const kind = typeof r.kind === "string" ? r.kind.slice(0, 40) : "unknown";
  const id = typeof r.id === "string" ? r.id.trim() : "";
  const errors: string[] = [];
  if (!(KINDS as readonly unknown[]).includes(r.kind))
    errors.push(`Unknown kind ${present(r.kind) ? previewValue(r.kind) : "(missing)"}; use "edit" or "submission".`);
  if (!id) errors.push('Missing "id".');
  if (!(VERDICTS as readonly unknown[]).includes(r.decision))
    errors.push(
      `Unknown decision ${present(r.decision) ? previewValue(r.decision) : "(missing)"}; use "approved", "edited_and_approved" or "rejected".`,
    );

  // edited_and_approved must carry the corrected text, or the uncorrected original would go live.
  const cc = r.corrected_content;
  if (r.decision === "edited_and_approved") {
    if (typeof cc !== "string" || !cc.trim())
      errors.push(
        '"edited_and_approved" needs "corrected_content" with the full corrected content; use "approved" if nothing needs fixing.',
      );
    else if (hasBadCharacters(cc)) errors.push(`"corrected_content" ${BAD_TEXT}`);
  } else if (r.decision === "approved" && present(cc)) {
    errors.push(
      '"corrected_content" is only used with "edited_and_approved"; switch the decision to "edited_and_approved" or drop "corrected_content".',
    );
  }

  const reason = typeof r.reason === "string" ? r.reason : undefined;
  if (reason !== undefined && hasBadCharacters(reason)) errors.push(`"reason" ${BAD_TEXT}`);
  const sources = Array.isArray(r.sources) ? r.sources.filter((s): s is string => typeof s === "string") : [];
  if (sources.some(hasBadCharacters)) errors.push(`"sources" ${BAD_TEXT}`);

  if (errors.length) return { error: { kind, id: id.slice(0, 100), errors } };
  return {
    d: {
      kind: r.kind as Decision["kind"],
      id,
      decision: r.decision as Decision["decision"],
      corrected_content: typeof cc === "string" ? cc : undefined,
      reason,
      sources,
      quiz: r.quiz,
      key_takeaways: r.key_takeaways,
    },
  };
}

/**
 * Validates the quiz and takeaways a decision carries. Submissions must have
 * both to be approved, lesson edits may have either, article edits neither.
 * Rejections ignore them.
 */
export function checkExtras(
  d: Decision,
  target: "submission" | "lesson" | "article",
): { errors: string[]; quiz?: QuizItem[]; takeaways?: string[] } {
  const errors: string[] = [];
  if (d.decision === "rejected") return { errors };
  const hasQuiz = present(d.quiz);
  const hasTakeaways = present(d.key_takeaways);
  if (target === "article") {
    if (hasQuiz || hasTakeaways)
      errors.push('Articles have no quiz or key takeaways; leave "quiz" and "key_takeaways" out of article edits.');
    return { errors };
  }
  if (target === "submission") {
    if (!hasQuiz)
      errors.push(
        `"quiz" is required to approve a submission: ${QUIZ_LIMITS.minQuestions} to ${QUIZ_LIMITS.maxQuestions} questions that follow rules.quiz.`,
      );
    if (!hasTakeaways)
      errors.push(
        `"key_takeaways" is required to approve a submission: ${QUIZ_LIMITS.minTakeaways} to ${QUIZ_LIMITS.maxTakeaways} strings that follow rules.key_takeaways.`,
      );
  }
  let quiz: QuizItem[] | undefined;
  let takeaways: string[] | undefined;
  if (hasQuiz) {
    const r = validateQuiz(d.quiz);
    if (r.ok) quiz = r.quiz;
    else errors.push(...r.errors);
  }
  if (hasTakeaways) {
    const r = validateTakeaways(d.key_takeaways);
    if (r.ok) takeaways = r.takeaways;
    else errors.push(...r.errors);
  }
  return { errors, quiz, takeaways };
}
