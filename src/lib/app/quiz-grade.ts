import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Grading a lesson quiz, on the server only.
 *
 * Every graded attempt goes through the grade_quiz_check() database function
 * (latest version: supabase/migrations/20261215190000_quiz_hide_count.sql). It
 * grades against lessons.quiz, logs the attempt in quiz_checks, and refuses a
 * new check while the wait after a miss is still running. The wait grows with
 * each miss in a row on the lesson: 10 seconds, 20 seconds, 2 minutes, 5
 * minutes, then 15 minutes. A pass, or 24 hours without a miss, resets it. It
 * takes a lock per person per lesson, so firing every answer combination at
 * once still grades only one of them. Guests also share a wait per network (a
 * salted hash of the address, see networkKey): five misses in a row on one
 * lesson from one network within 10 minutes start a short one (10 then 20
 * seconds), so minting new visitor ids doesn't skip the wait, while a classroom
 * of real guests rarely notices it.
 *
 * A miss reports how many answers were right, never which ones, and only for
 * the first two misses in a row. From the third on `correct` is null (for
 * guests, also after three misses in a row from one network within an hour).
 */

export { missMessage, waitMessage } from "@/lib/app/quiz-copy";

/** Where a check came from, stored on the log row. */
export type QuizCheckSource =
  | "web"
  | "web-guest"
  | "app"
  | "app-guest"
  | "complete"
  | "guest-progress";

export type QuizGrade =
  | { status: "passed"; correct: number; total: number; explanations: string[] }
  | {
      status: "missed";
      /** Null once the count is hidden (the third miss in a row on, see above). */
      correct: number | null;
      total: number;
      retryAfter: number;
    }
  | { status: "wait"; total: number; retryAfter: number }
  | { status: "no_quiz" }
  | { status: "invalid"; total: number }
  | { status: "not_found" }
  | { status: "error" };

/** The longest quiz the catalog allows is 4 questions; anything far past it is junk. */
const MAX_ANSWERS = 16;

/** Answer indexes as whole numbers, or null when the input isn't a usable list. */
export function readAnswers(raw: unknown): number[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_ANSWERS) return null;
  const out: number[] = [];
  for (const v of raw) {
    if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 31) return null;
    out.push(v);
  }
  return out;
}

/**
 * Grade one attempt and log it. `userId` for a signed-in learner, otherwise
 * `visitor` (the anonymous lf_vid id). Never throws.
 */
export async function gradeQuizCheck(
  admin: SupabaseClient,
  input: {
    lessonId: string;
    answers: unknown;
    userId?: string | null;
    visitor?: string | null;
    /** Guests only: networkKey() of the caller's address, for the per-network wait. */
    net?: string | null;
    source: QuizCheckSource;
  }
): Promise<QuizGrade> {
  const userId = input.userId || null;
  const visitor = userId ? null : input.visitor || null;
  if (!userId && !visitor) return { status: "error" };

  const answers = readAnswers(input.answers);
  // Junk answers still need the lesson's real length checked, so they go to
  // the database as an empty list, which it reports as invalid (or no_quiz /
  // not_found) without logging anything.
  try {
    const { data, error } = await admin.rpc("grade_quiz_check", {
      p_lesson: input.lessonId,
      p_user: userId,
      p_visitor: visitor,
      p_answers: answers ?? [],
      p_source: input.source,
      p_net: userId ? null : input.net || null,
    });
    if (error) {
      console.error("gradeQuizCheck:", error.message);
      return { status: "error" };
    }
    const row = (Array.isArray(data) ? data[0] : data) as
      | {
          status: string;
          correct: number | null;
          total: number;
          retry_after: number;
          explanations: unknown;
        }
      | undefined;
    if (!row) return { status: "error" };
    switch (row.status) {
      case "passed":
        return {
          status: "passed",
          correct: row.total,
          total: row.total,
          explanations: Array.isArray(row.explanations)
            ? row.explanations.map((e) => (typeof e === "string" ? e : ""))
            : [],
        };
      case "missed":
        return {
          status: "missed",
          correct: typeof row.correct === "number" ? row.correct : null,
          total: row.total,
          retryAfter: row.retry_after,
        };
      case "wait":
        return { status: "wait", total: row.total, retryAfter: row.retry_after };
      case "no_quiz":
        return { status: "no_quiz" };
      case "invalid":
        return { status: "invalid", total: row.total };
      case "not_found":
        return { status: "not_found" };
      default:
        return { status: "error" };
    }
  } catch (e) {
    console.error("gradeQuizCheck:", (e as Error)?.message ?? e);
    return { status: "error" };
  }
}

/**
 * A salted hash of the caller's network address, for the guest wait. The address
 * itself is never stored. Null when the address isn't known.
 */
export async function networkKey(): Promise<string | null> {
  try {
    return await hashNetwork();
  } catch {
    // No request in scope (a script, a cached scope): no network wait.
    return null;
  }
}

/** networkKey's work; may throw outside a request. */
async function hashNetwork(): Promise<string | null> {
  const { headers } = await import("next/headers");
  const h = await headers();
  const ip = (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || "";
  if (!ip) return null;
  // Its own secret, used for nothing else. Without it the network wait is off
  // rather than falling back to a guessable or shared salt.
  const salt = process.env.QUIZ_NET_SALT;
  if (!salt) return null;
  const { createHmac } = await import("node:crypto");
  return createHmac("sha256", salt).update(ip).digest("hex").slice(0, 32);
}
