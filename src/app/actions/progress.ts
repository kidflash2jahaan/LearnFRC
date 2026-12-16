"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { completeLesson, uncompleteLesson } from "@/lib/app/progress";
import { checkQuiz, readVisitorId } from "@/lib/app/quiz";
import type { AwardedAchievement } from "@/lib/app/achievements";
import { clientsFor } from "@/lib/app/result";
import { isUuid } from "@/lib/app/http";

/**
 * The website's door onto lesson completion. The rules themselves (quiz gate,
 * rate limits, the service-role insert, achievements, funnel events,
 * revalidation) live in src/lib/app/progress.ts, shared with the app's
 * /api/app/progress/complete route, so the two can't drift.
 */
export async function setLessonComplete(
  lessonId: string,
  deptSlug: string,
  completed: boolean,
  answers?: number[]
): Promise<{ ok?: boolean; error?: string; completed?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You must be signed in." };

  const clients = clientsFor(supabase);
  const result = completed
    ? await completeLesson(user, clients, { lessonId, answers, deptSlug })
    : await uncompleteLesson(user, clients, { lessonId, deptSlug });
  if (!result.ok) return { error: result.error };
  return { ok: true, completed };
}

export type QuizCheckResponse =
  | {
      result: "passed";
      correct: number;
      total: number;
      /** One per question, in order. */
      explanations: string[];
      /** Signed in only. */
      completedCount?: number;
      newAchievements?: AwardedAchievement[];
      /** Guest only: the verified row is on the server. */
      guestSaved?: boolean;
    }
  | {
      result: "missed";
      /** Null from the third miss in a row on (`countHidden`). */
      correct: number | null;
      total: number;
      countHidden: boolean;
      retryAfter: number;
      message: string;
    }
  | { error: string; code: string; retryAfter?: number };

/**
 * "Check my answers" on the website's quiz card. The answers are graded on
 * the server (checkQuiz in src/lib/app/quiz.ts, shared with the app's
 * /api/app/quiz/check), and a pass completes the lesson in the same call.
 * Signed out, `visitorId` (lf_vid) is who the check and the guest completion
 * belong to.
 */
export async function checkLessonQuiz(
  lessonId: string,
  deptSlug: string,
  answers: number[],
  visitorId?: string
): Promise<QuizCheckResponse> {
  if (!isUuid(lessonId)) return { error: "We couldn't find that lesson.", code: "not_found" };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const clients = clientsFor(supabase);

  let r;
  if (user) {
    r = await checkQuiz(
      { kind: "user", user, clients },
      { lessonId, answers, deptSlug, source: "web" }
    );
  } else {
    const visitor = readVisitorId(visitorId);
    if (!visitor) return { error: "Something went wrong. Try again.", code: "validation" };
    r = await checkQuiz(
      { kind: "guest", visitor, clients },
      { lessonId, answers, deptSlug, source: "web-guest" }
    );
  }

  if (!r.ok) {
    return r.retryAfter
      ? { error: r.error, code: r.code, retryAfter: r.retryAfter }
      : { error: r.error, code: r.code };
  }
  if (r.result === "missed") {
    return {
      result: "missed",
      correct: r.correct,
      total: r.total,
      countHidden: r.countHidden,
      retryAfter: r.retryAfter,
      message: r.message,
    };
  }
  return {
    result: "passed",
    correct: r.correct,
    total: r.total,
    explanations: r.explanations,
    ...(r.completion
      ? {
          completedCount: r.completion.completedCount,
          newAchievements: r.completion.newAchievements,
        }
      : {}),
    ...(r.guestSaved ? { guestSaved: true } : {}),
  };
}

export async function toggleBookmark(
  lessonId: string,
  bookmarked: boolean
): Promise<{ ok?: boolean; error?: string; bookmarked?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You must be signed in." };

  if (bookmarked) {
    const { error } = await supabase
      .from("bookmarks")
      .upsert(
        { user_id: user.id, lesson_id: lessonId },
        { onConflict: "user_id,lesson_id", ignoreDuplicates: true }
      );
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase
      .from("bookmarks")
      .delete()
      .eq("user_id", user.id)
      .eq("lesson_id", lessonId);
    if (error) return { error: error.message };
  }
  revalidatePath("/bookmarks");
  return { ok: true, bookmarked };
}
