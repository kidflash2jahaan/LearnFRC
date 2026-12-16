import "server-only";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import { recordCompletion, type CompleteOutcome } from "@/lib/app/progress";
import {
  gradeQuizCheck,
  missMessage,
  networkKey,
  waitMessage,
  type QuizCheckSource,
} from "@/lib/app/quiz-grade";
import { fail, type AppClients, type AppUser, type Result } from "@/lib/app/result";

/**
 * "Check my answers", shared by both doors:
 *   - checkLessonQuiz (src/app/actions/progress.ts), the website's quiz card,
 *     signed in or as a guest;
 *   - POST /api/app/quiz/check, the native app.
 *
 * The answers are graded on the server (gradeQuizCheck), never on the device,
 * and the website never sends the right answers to the browser. (They are still
 * readable in lessons.quiz through the public API, because app builds before
 * 1.2 grade on the phone; they come out once those builds are retired, see
 * apple/docs/API.md.) The first two misses in a row say how many were right,
 * not which; from the third on the count is hidden (`countHidden`). Every miss
 * starts a wait before the next check that grows with each miss in a row
 * (quiz-grade.ts has the numbers). A pass
 * completes the lesson in the same call: recordCompletion for a signed-in
 * learner, a verified guest_progress row for a guest (the row that migrates
 * into an account at sign-up).
 */

export type QuizCheckOutcome =
  | {
      result: "passed";
      correct: number;
      total: number;
      /** One per question, in order: why the right answer is right. */
      explanations: string[];
      /** Signed in: the completion that was recorded. */
      completion?: CompleteOutcome;
      /** Guest: the verified guest_progress row was written. */
      guestSaved?: boolean;
    }
  | {
      result: "missed";
      /** How many were right, or null once the count is hidden. */
      correct: number | null;
      total: number;
      /** True when `correct` is null: the third miss in a row or later. */
      countHidden: boolean;
      /** Seconds until the next check is allowed. */
      retryAfter: number;
      /** "2 of 3 right. Look back over the lesson and try again.", or
          "Not quite yet. ..." when the count is hidden. */
      message: string;
    };

/** Who is checking: a verified account, or an anonymous visitor id. */
export type QuizChecker =
  | { kind: "user"; user: AppUser; clients: AppClients }
  | { kind: "guest"; visitor: string; clients: AppClients };

const TOO_FAST = "You're checking answers unusually fast. Take a breather and try again in a minute.";
const TOO_MANY_THIS_HOUR = "You've checked a lot of answers this hour. Take a break and try again later.";

/** A visitor id as the guest-progress routes accept it. */
export function readVisitorId(raw: unknown): string | null {
  return typeof raw === "string" && raw.length > 0 && raw.length <= 64 ? raw : null;
}

export async function checkQuiz(
  who: QuizChecker,
  input: { lessonId: string; answers: unknown; deptSlug?: string; source: QuizCheckSource }
): Promise<Result<QuizCheckOutcome>> {
  const { admin } = who.clients;
  const idKey = who.kind === "user" ? `u:${who.user.id}` : `v:${who.visitor}`;

  // Across every lesson at once: the per-lesson wait stops guessing one quiz,
  // these stop working through many quizzes in parallel. A real learner checks
  // a few times a minute at most.
  if (!(await rateLimitKey("quiz-check", 20, 60, idKey))) return fail("rate_limited", TOO_FAST, 60);
  if (!(await rateLimitKey("quiz-check-hourly", 200, 3600, idKey)))
    return fail("rate_limited", TOO_MANY_THIS_HOUR, 3600);
  // Guests can mint new visitor ids, so they also share a cap per network. It's
  // generous because a whole classroom can sit behind one address.
  if (who.kind === "guest" && !(await rateLimit("quiz-check-net", 600, 3600)))
    return fail("rate_limited", TOO_MANY_THIS_HOUR, 3600);

  const grade = await gradeQuizCheck(admin, {
    lessonId: input.lessonId,
    answers: input.answers,
    userId: who.kind === "user" ? who.user.id : null,
    visitor: who.kind === "guest" ? who.visitor : null,
    net: who.kind === "guest" ? await networkKey() : null,
    source: input.source,
  });

  switch (grade.status) {
    case "not_found":
      return fail("not_found", "We couldn't find that lesson.");
    case "no_quiz":
      return fail("validation", "This lesson doesn't have a quiz.");
    case "invalid":
      return fail("validation", "Answer every question before you check.");
    case "wait":
      return fail("rate_limited", waitMessage(grade.retryAfter), grade.retryAfter);
    case "error":
      return fail("server", "Couldn't check your answers. Try again.");
    case "missed":
      return {
        ok: true,
        result: "missed",
        correct: grade.correct,
        total: grade.total,
        countHidden: grade.correct === null,
        retryAfter: grade.retryAfter,
        message: missMessage(grade.correct, grade.total),
      };
    case "passed":
      break;
  }

  if (who.kind === "user") {
    const done = await recordCompletion(who.user, who.clients, {
      lessonId: input.lessonId,
      deptSlug: input.deptSlug,
    });
    if (!done.ok) return done;
    return {
      ok: true,
      result: "passed",
      correct: grade.correct,
      total: grade.total,
      explanations: grade.explanations,
      completion: {
        inserted: done.inserted,
        completedCount: done.completedCount,
        newAchievements: done.newAchievements,
      },
    };
  }

  const { error } = await admin
    .from("guest_progress")
    .upsert(
      { visitor: who.visitor, lesson_id: input.lessonId, quiz_passed: true },
      { onConflict: "visitor,lesson_id" }
    );
  if (error) {
    console.error("checkQuiz guest save:", error.message);
    return fail("server", "Couldn't save that. Try again.");
  }
  return {
    ok: true,
    result: "passed",
    correct: grade.correct,
    total: grade.total,
    explanations: grade.explanations,
    guestSaved: true,
  };
}
