"use client";

import * as React from "react";
import { LessonActions } from "@/components/lesson/lesson-actions";
import { LessonComplete } from "@/components/lesson/lesson-complete";
import { SuggestEdit } from "@/components/lesson/suggest-edit";
import { useMyProgress } from "@/components/progress/my-progress";
import { sendFunnelEvent } from "@/lib/funnel-client";
import type { QuizPrompt } from "@/lib/types";
import { Led } from "@/components/ui/led";
import { ReadingRail, type RailLesson } from "./_reading-rail";

/**
 * Client islands for the (static/ISR) lesson page.
 *
 * The article body and all the page chrome are server-rendered for crawlers;
 * everything in here reads the signed-in reader's progress from the shared
 * store (hydrated after mount via /api/me/progress) and renders the per-user UI
 * the server used to render from the session. Before hydration, and for a
 * logged-out reader, the store is empty, so the output matches the logged-out
 * server render exactly and there is no mismatch to reconcile. Completion
 * toggles push back into the store, so the status chip, the module rail, the
 * contents list and the mobile strip stay in lockstep, which is the end state a
 * router.refresh() used to produce.
 *
 * These wrappers hold no markup they do not have to. Anything with a shape
 * belongs to the component being wrapped.
 */
function useDeptCounts(lessonIds: string[]) {
  // `completed` already merges guest completions for a reader without an
  // account, so every surface below counts real work whether or not it has been
  // claimed yet. `guest` exists only to keep the copy honest about WHERE that
  // progress currently lives: this browser, not an account.
  const { authed, guest, completed } = useMyProgress();
  const total = lessonIds.length;
  let done = 0;
  for (const id of lessonIds) if (completed.has(id)) done++;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return { authed, guest, done, total, pct };
}

/**
 * Records the `lesson_opened` funnel milestone.
 *
 * This is the step nothing in the database has ever been able to answer:
 * pageview data carries no user id, in the retired page_views table or in
 * Vercel, so "did this account ever open a lesson?" was
 * unanswerable and the funnel had to assume everyone who OPENED one also
 * finished it. That assumption is what hid the 45% who never complete anything.
 *
 * Fires immediately on mount, with no dwell threshold on purpose.
 * Non-activators leave a lesson page in a median of 11 seconds; gating the
 * event on, say, 15s of reading would quietly reclassify precisely those
 * readers as never having opened a lesson, and the drop we are hunting would
 * move into a step where it cannot be seen. "Opened" means opened.
 *
 * Renders nothing, so it is layout-neutral and safe anywhere in the tree, and
 * it branches no rendered output on anything client-only.
 */
export function LessonOpenBeacon() {
  React.useEffect(() => {
    sendFunnelEvent("lesson_opened");
  }, []);
  return null;
}

/**
 * Has this reader done this lesson. A chip in the meta row whose LED lights
 * and whose WORD changes with it, so the state is never colour alone.
 */
export function LessonStatusChip({ lessonId }: { lessonId: string }) {
  const { completed } = useMyProgress();
  const done = completed.has(lessonId);
  return (
    <span className={done ? "chip chip--go" : "chip"}>
      <Led on={done} size="sm" />
      {done ? "Done" : "Not done yet"}
    </span>
  );
}

/** Finish-the-lesson + keep-it controls, wired to the client progress store. */
export function LessonActionsIsland({
  lessonId,
  deptSlug,
  lessonPath,
  quizRequired,
}: {
  lessonId: string;
  deptSlug: string;
  lessonPath: string;
  quizRequired: boolean;
}) {
  const { loaded, authed, completed, bookmarked, setCompleted, setBookmarked } =
    useMyProgress();
  return (
    <LessonActions
      lessonId={lessonId}
      deptSlug={deptSlug}
      lessonPath={lessonPath}
      authed={authed}
      initialCompleted={completed.has(lessonId)}
      initialBookmarked={bookmarked.has(lessonId)}
      quizRequired={quizRequired}
      ready={loaded}
      onCompletedChange={(done) => setCompleted(lessonId, done)}
      onBookmarkedChange={(saved) => setBookmarked(lessonId, saved)}
    />
  );
}

/** The module rail: this module's lessons, the department meter, the week. */
export function ReadingRailIsland({
  deptName,
  deptSlug,
  moduleTitle,
  moduleHref,
  moduleLessons,
  currentId,
  lessonIds,
  lessonPath,
  toc,
}: {
  deptName: string;
  deptSlug: string;
  moduleTitle: string;
  moduleHref: string;
  moduleLessons: RailLesson[];
  currentId: string;
  lessonIds: string[];
  lessonPath: string;
  /** "On this page" for the 1024 to 1279 rail, rendered by the page. */
  toc?: React.ReactNode;
}) {
  const { authed, guest, done, total, pct } = useDeptCounts(lessonIds);
  // Server-computed (see /api/me/progress): the rail never derives a day
  // boundary itself, it just draws the object it was handed.
  const { rhythm, completed } = useMyProgress();
  return (
    <ReadingRail
      deptName={deptName}
      deptSlug={deptSlug}
      moduleTitle={moduleTitle}
      moduleHref={moduleHref}
      lessons={moduleLessons}
      currentId={currentId}
      completed={completed}
      authed={authed}
      guest={guest}
      pct={pct}
      doneInDept={done}
      totalInDept={total}
      lessonPath={lessonPath}
      rhythm={rhythm}
      toc={toc}
    />
  );
}

/** The answer sheet: quiz gate, and the sign-off once it is cleared. */
export function LessonCompleteIsland({
  lessonId,
  deptSlug,
  lessonPath,
  quiz,
  nextHref,
}: {
  lessonId: string;
  deptSlug: string;
  lessonPath: string;
  quiz: QuizPrompt[];
  nextHref?: string | null;
}) {
  const { loaded, authed, completed, username, subscribed, setCompleted } =
    useMyProgress();
  return (
    <LessonComplete
      lessonId={lessonId}
      deptSlug={deptSlug}
      lessonPath={lessonPath}
      authed={authed}
      initialCompleted={completed.has(lessonId)}
      quiz={quiz}
      nextHref={nextHref}
      referrerUsername={username}
      alreadySubscribed={subscribed}
      // Lifetime completions, so the sign-off can count toward the five-lesson
      // threshold that actually predicts retention. It already includes this
      // lesson by the time the completed panel renders: a passed check (or
      // persist() for a lesson with no quiz) pushes the completion into this
      // store in the same batch that flips `completed`.
      completedCount={completed.size}
      ready={loaded}
      onCompletedChange={(done) => setCompleted(lessonId, done)}
    />
  );
}

/**
 * What the rail's department block carries, for a screen under 1024 where
 * that block is hidden: the percentage, the meter, the count.
 *
 * Shown to signed-in readers, and to guests who have finished something: a
 * reader who has done four lessons without an account should be able to SEE
 * the four, otherwise the ask to sign up is asking them to protect a number
 * they have never been shown.
 */
export function MobileProgressCard({
  deptName,
  lessonIds,
}: {
  deptName: string;
  lessonIds: string[];
}) {
  const { authed, guest, done, total, pct } = useDeptCounts(lessonIds);
  if (!authed && !(guest && done > 0)) return null;
  return (
    <section
      aria-label={`Your progress through ${deptName}`}
      className="card mt-12 lg:hidden"
    >
      <p className="label">
        {authed ? "Your progress" : "Your progress, saved in this browser"}
      </p>
      <div className="mt-3 flex items-baseline gap-2.5">
        <span className="num num--l">{pct}%</span>
        <span className="min-w-0 text-[15px] leading-tight">through {deptName}</span>
      </div>
      <span className="meter mt-4 block" aria-hidden="true">
        <span className="meter__bar" style={{ width: `${pct}%` }} />
      </span>
      <p className="small mt-2">
        {done} of {total} lessons done
      </p>
    </section>
  );
}

/**
 * The LED beside a lesson in the folded-away contents list: lit when it is
 * done. The sr-only word carries it for a screen reader, so the state is never
 * the light alone.
 */
export function LessonStatusDot({ lessonId }: { lessonId: string }) {
  const { completed } = useMyProgress();
  const done = completed.has(lessonId);
  return (
    <>
      <Led on={done} size="sm" className="shrink-0" />
      <span className="sr-only">{done ? "Done:" : "Not done yet:"}</span>
    </>
  );
}

/** "Suggest an edit", gates on the client-fetched auth state. */
export function SuggestEditIsland(
  props: Omit<React.ComponentProps<typeof SuggestEdit>, "isLoggedIn">
) {
  const { authed } = useMyProgress();
  return <SuggestEdit {...props} isLoggedIn={authed} />;
}
