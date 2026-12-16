/**
 * The quiz check's sentences, shared by the website's quiz card and the app's
 * routes (through quiz-grade.ts and quiz.ts). No server-only imports, so the
 * tests can load it.
 */

/** "8 seconds", "2 minutes": a wait written out, rounded up. */
export function spokenWait(seconds: number): string {
  const s = Math.max(1, Math.ceil(seconds));
  if (s < 60) return `${s} second${s === 1 ? "" : "s"}`;
  const m = Math.ceil(s / 60);
  return `${m} minute${m === 1 ? "" : "s"}`;
}

/** The sentence shown while the wait after a miss is still running. */
export function waitMessage(seconds: number): string {
  return `Take ${spokenWait(seconds)} to look back over the lesson, then check again.`;
}

/**
 * The sentence for a miss. The first two misses in a row say how many were
 * right, never which. From the third on, grade_quiz_check sends `correct` as
 * null and the count is left out, so a quiz can't be solved by changing one
 * answer at a time and watching the number move.
 */
export function missMessage(correct: number | null, total: number): string {
  if (correct === null) return "Not quite yet. Look back over the lesson and try again.";
  return `${correct} of ${total} right. Look back over the lesson and try again.`;
}

/**
 * A hidden-count miss as app 1.2 shows it: the app route sends it as a 429,
 * which 1.2 shows as this sentence under the check button, next to the
 * previous miss's ring (1.2 doesn't clear it) and without saying how long the
 * wait is out loud. So the sentence says both. Later builds read `message`.
 */
export function hiddenMissWaitNote(seconds: number): string {
  return `Not quite yet. Any count shown is from an earlier check. Look back over the lesson and check again in ${spokenWait(seconds)}.`;
}
