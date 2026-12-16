import type { NextRequest } from "next/server";
import { bearerToken, createTokenClient, getAppUser } from "@/lib/app/auth";
import { checkQuiz, readVisitorId, type QuizCheckOutcome } from "@/lib/app/quiz";
import { hiddenMissWaitNote } from "@/lib/app/quiz-copy";
import { loadStateAfterWrite } from "@/lib/app/me";
import { clientsFor } from "@/lib/app/result";
import {
  apiError,
  badJson,
  fromFailure,
  guarded,
  isUuid,
  ok,
  readJsonObject,
  unauthorized,
} from "@/lib/app/http";

export const dynamic = "force-dynamic";

/**
 * POST /api/app/quiz/check { lessonId, answers, visitorId? }
 *
 * "Check my answers" for the app, through checkQuiz (src/lib/app/quiz.ts), the
 * same function the website's quiz card calls. The server grades the answers
 * (the app never needs the right answers), logs the check, and on a miss says
 * how many were right, not which, plus how long to wait before the next check.
 * From the third miss in a row the count is hidden, and that miss comes back
 * as a 429 (see missReply). A pass completes the lesson in the same call.
 *
 * Bearer optional. Signed in, a pass records the completion and answers with
 * the same fields as POST /api/app/progress/complete. Signed out, `visitorId`
 * is required and a pass writes the verified guest row that migrates at
 * sign-up. A token that's sent but invalid gets 401.
 */
export async function POST(req: NextRequest) {
  return guarded(async () => {
    const hasToken = !!bearerToken(req);
    const session = hasToken ? await getAppUser(req) : null;
    if (hasToken && !session) return unauthorized();

    const body = await readJsonObject(req);
    if (!body) return badJson();
    if (!isUuid(body.lessonId)) return apiError("validation", "That lesson id isn't valid.");
    const lessonId = body.lessonId;

    if (session) {
      const clients = clientsFor(session.supabase);
      const r = await checkQuiz(
        { kind: "user", user: session.user, clients },
        { lessonId, answers: body.answers, source: "app" }
      );
      if (!r.ok) return fromFailure(r);
      if (r.result === "missed") return missReply(r);
      const state = await loadStateAfterWrite(session.user, clients, lessonId);
      const inserted = r.completion?.inserted ?? false;
      return ok({
        result: "passed",
        correct: r.correct,
        total: r.total,
        explanations: r.explanations,
        ok: true,
        alreadyCompleted: !inserted,
        xpAwarded: inserted ? (state.lessonXp ?? 0) : 0,
        xp: state.xp,
        level: state.level,
        newAchievements: r.completion?.newAchievements ?? [],
        completedCount: state.completedCount,
        rhythm: state.rhythm,
        rhythmCopy: state.rhythmCopy,
        rhythmMicrocopy: state.rhythmMicrocopy,
      });
    }

    const visitor = readVisitorId(body.visitorId);
    if (!visitor) return apiError("validation", "Something went wrong. Try again.");
    const r = await checkQuiz(
      { kind: "guest", visitor, clients: clientsFor(createTokenClient()) },
      { lessonId, answers: body.answers, source: "app-guest" }
    );
    if (!r.ok) return fromFailure(r);
    if (r.result === "missed") return missReply(r);
    return ok({
      result: "passed",
      correct: r.correct,
      total: r.total,
      explanations: r.explanations,
      saved: true,
    });
  });
}

/**
 * A miss as the app reads it. While the count is shown: 200 with `result:
 * "missed"` and `correct`. Once it's hidden (the third miss in a row on): 429
 * `rate_limited` with the miss sentence as `error` and the wait as
 * `retryAfter`, because app 1.2 draws every 200 miss as an "N of M right" ring
 * and would show 0, while it shows a 429 as the sentence and a countdown. The
 * `error` sentence is written for 1.2 (hiddenMissWaitNote). The body also
 * carries `result: "missed"`, `countHidden: true`, `total` and the plain miss
 * `message`, so later builds can show it as a miss without a count.
 */
function missReply(r: Extract<QuizCheckOutcome, { result: "missed" }>) {
  if (r.correct === null) {
    return apiError("rate_limited", hiddenMissWaitNote(r.retryAfter), {
      retryAfter: r.retryAfter,
      extra: { result: "missed", countHidden: true, total: r.total, message: r.message },
    });
  }
  return ok({
    result: "missed",
    correct: r.correct,
    total: r.total,
    countHidden: false,
    retryAfter: r.retryAfter,
    message: r.message,
  });
}
