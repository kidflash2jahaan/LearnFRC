import { ANSWERS, EARLIER, type Answer, type EarlierVideo } from "./answers-data";

/**
 * /answers: every LearnFRC Short and Reel ends on a question, and this page is
 * where the answer is. Videos post on a schedule, so a video shows up here at
 * the minute it posts and never before.
 */

/** Videos already posted at `now`, newest first. */
export function postedAnswers(now: number, list: Answer[] = ANSWERS): Answer[] {
  return list
    .filter((a) => Date.parse(a.postsAt) <= now)
    .sort((a, b) => Date.parse(b.postsAt) - Date.parse(a.postsAt));
}

/** The day a video posted, in Pacific time like the schedule: "Dec 24". */
export function postedOn(postsAt: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    month: "short",
    day: "numeric",
  }).format(new Date(postsAt));
}

export { EARLIER };
export type { Answer, EarlierVideo };
