"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { setLessonComplete } from "@/app/actions/progress";
import { Confetti } from "@/components/lesson/confetti";
import { scrollToElement, useStaticMotion } from "@/components/perf-mode";
import { Arrow, Caret, OptMark } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { ProgressRing } from "@/components/ui/progress-ring";
import {
  LessonMilestoneShare,
  rememberMilestone,
  useLessonMilestone,
  type LessonMilestone,
} from "@/components/lesson/lesson-milestone-share";
import { LessonNewsletter } from "@/components/lesson/lesson-newsletter";
import { LessonStickyCta } from "@/components/lesson/lesson-sticky-cta";
import {
  readGuestLessons,
  saveGuestLesson,
  subscribeGuestProgress,
} from "@/lib/guest-progress";
import { sendFunnelEvent } from "@/lib/funnel-client";
import { cn } from "@/lib/utils";
import { undash } from "@/components/guides/undash";
import type { QuizQuestion } from "@/lib/types";

/**
 * The lesson's quiz, and the "done" panel it turns into once it is cleared.
 *
 * HOW IT IS DRAWN. One card, one question at a time: the question, its four
 * options (`.opt`), Back and Next. "Check my answers" grades the whole set at
 * once, exactly as before, then the card shows each of your answers being
 * checked in turn (the tick or cross draws, the score ring fills) and offers
 * the retry. Only your own pick is ever marked; the right option is never
 * revealed, so a retry is still a real answer. Every state is carried by a
 * mark AND a word, never by the green or red alone.
 *
 * Guest (no-account) progress lives in src/lib/guest-progress.ts: localStorage
 * for the instant local copy, plus a server row keyed to the anonymous visitor
 * id (lf_vid), which is the copy that migrates into a real account at signup.
 * Writes that do not reach the server are queued and retried there, so "sign up
 * and keep your progress" stays true.
 */

/**
 * The measured activation threshold.
 *
 * Retention against "lessons completed in the first 7 days" is a step function,
 * not a slope: 0 lessons -> 6% still active at d21, 1 -> 4%, 2 -> 8%, 3-4 -> 5%,
 * then 5-9 -> 35%. Completing one to four lessons is worth nothing over
 * completing none; everything happens at five. Five is also already a real
 * reward in this product (the `five-lessons` / "Warmed Up" achievement), so the
 * sign-off counts toward it out loud instead of celebrating a first lesson that
 * on its own predicts nothing.
 */
const MOMENTUM_TARGET = 5;

/**
 * A learner who has missed the SAME question twice is stuck, not being tested.
 * From the second miss onward that question's explanation is shown so the retry
 * can teach instead of punish. Every one of the 1,225 questions in the catalogue
 * ships with an `explanation` and, before this, not one was ever rendered
 * anywhere in the product.
 *
 * Note what this still does NOT do: it never marks which OPTION is correct. The
 * first retry is unaided and every retry is still a real answer, so the quality
 * bar the gate exists to enforce is intact.
 */
const EXPLAIN_AFTER_MISSES = 2;

export function LessonComplete({
  lessonId,
  deptSlug,
  lessonPath,
  authed,
  initialCompleted,
  quiz,
  nextHref,
  referrerUsername,
  alreadySubscribed = false,
  completedCount = 0,
  ready = true,
  onCompletedChange,
}: {
  lessonId: string;
  deptSlug: string;
  lessonPath: string;
  authed: boolean;
  initialCompleted: boolean;
  quiz: QuizQuestion[];
  nextHref?: string | null;
  referrerUsername?: string | null;
  alreadySubscribed?: boolean;
  /** Lifetime lessons this signed-in reader has completed, including this one
      once it lands. Drives the "get to five" meter; ignored for guests. */
  completedCount?: number;
  // False until the client progress store has loaded (/api/me/progress). While
  // false the true auth state is unknown, so completion is disabled and persist
  // no-ops, critical, so a signed-in user's completion is never written to the
  // guest bucket (localStorage / /api/guest-progress) during the fetch window.
  ready?: boolean;
  // Keeps the static lesson page's client progress store in sync with an authed
  // completion made here (chip, rail, contents list, mobile strip).
  onCompletedChange?: (completed: boolean) => void;
}) {
  const [completed, setCompleted] = React.useState(initialCompleted);
  const [pending, startTransition] = React.useTransition();
  const [burst, setBurst] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<number, number>>({});
  const [graded, setGraded] = React.useState(false);
  // Questions already answered correctly in an earlier graded attempt. They are
  // banked: a retry never asks them again and never clears them.
  const [locked, setLocked] = React.useState<Record<number, boolean>>({});
  // How many times each question has been answered wrongly, so a reader who is
  // genuinely stuck gets the explanation instead of another blind guess.
  const [misses, setMisses] = React.useState<Record<number, number>>({});
  const [attempts, setAttempts] = React.useState(0);
  // True only for a pass that happened in THIS session, which gates the recap so
  // revisiting an already-finished lesson never shows it.
  const [justPassed, setJustPassed] = React.useState(false);
  // The block itself. Doubles as the scroll target and as the element
  // <LessonStickyCta/> watches to know when it would be redundant.
  const panelRef = React.useRef<HTMLDivElement>(null);
  // Presentation only: which question is on screen, and how many graded
  // answers the "checking" moment has revealed so far. Neither touches the
  // answers, the grading or what gets saved.
  const [cur, setCur] = React.useState(0);
  const [checked, setChecked] = React.useState(0);
  const staticMotion = useStaticMotion();
  const prevCompleted = React.useRef(initialCompleted);

  // Referral ask, spent only on a one-time milestone (first lesson ever, or
  // reaching 10 lifetime lessons), see lesson-milestone-share.tsx for why it is
  // NOT shown on every completion. Null except in the render immediately
  // following a completion the reader just made in this session, so revisiting
  // an already-complete lesson never shows it.
  const resolveMilestone = useLessonMilestone(lessonId);
  const [milestone, setMilestone] = React.useState<LessonMilestone | null>(null);

  React.useEffect(() => setCompleted(initialCompleted), [initialCompleted]);

  // When a quiz is passed the tall answer sheet collapses into a short panel,
  // which makes the browser clamp the scroll position and jump. Instead, gently
  // bring the result into view so completion lands somewhere predictable.
  React.useEffect(() => {
    if (completed && !prevCompleted.current && quiz && quiz.length > 0) {
      scrollToElement(panelRef.current, { block: "nearest" });
    }
    prevCompleted.current = completed;
  }, [completed, quiz]);

  const hasQuiz = quiz && quiz.length > 0;
  const allAnswered = hasQuiz && quiz.every((_, i) => answers[i] !== undefined);
  const correctCount = hasQuiz
    ? quiz.filter((q, i) => answers[i] === q.answer).length
    : 0;
  const passed = hasQuiz && correctCount === quiz.length;
  const answeredCount = hasQuiz
    ? quiz.filter((_, i) => answers[i] !== undefined).length
    : 0;
  const lockedCount = hasQuiz ? quiz.filter((_, i) => locked[i]).length : 0;
  const remaining = hasQuiz ? quiz.length - lockedCount : 0;

  // Guests: reflect what this browser has already finished, and keep the running
  // total live so the sign-off can say what is at stake. Read in an effect, never
  // during render, localStorage during render would break hydration.
  // `guestDone` stays 0 for signed-in readers.
  const [guestDone, setGuestDone] = React.useState(0);
  React.useEffect(() => {
    if (!ready || authed) return;
    const read = () => {
      const set = readGuestLessons();
      setGuestDone(set.size);
      if (set.has(lessonId)) setCompleted(true);
    };
    read();
    return subscribeGuestProgress(read);
  }, [ready, authed, lessonId]);

  const persist = (value: boolean) => {
    // Auth state not yet known (store still loading), no-op, so a signed-in
    // user's completion is never misrouted into the guest bucket below.
    if (!ready) return;
    // Guests learn without an account: saved in this browser and recorded
    // against the anonymous visitor id server-side, which is the copy that
    // migrates into a real account at signup. No sign-up required to earn it.
    if (!authed) {
      setCompleted(value);
      if (value) setBurst((b) => b + 1);
      // The quiz answers travel with the write: /api/guest-progress re-grades
      // them server-side, exactly as setLessonComplete does for signed-in
      // readers. Guests clear the same bar, so their migrated progress is real.
      const answerArr = value && hasQuiz ? quiz.map((_, i) => answers[i]) : undefined;
      void saveGuestLesson(lessonId, value, answerArr).then((saved) => {
        if (!value) return;
        if (saved) {
          // Funnel: the guest half of activation. A logged-out reader has no
          // profiles row and no lesson_progress row, so funnel_summary() cannot
          // derive ANY of their steps, without these two calls the anonymous
          // column shows lesson opens and quiz attempts that never once become a
          // completion, which is not what happens. Gated on `saved` so the
          // milestone follows the server-verified write (the same quiz gate
          // setLessonComplete enforces), never an optimistic local one.
          sendFunnelEvent("lesson_completed");
          // Read AFTER the save: saveGuestLesson writes localStorage
          // synchronously before it posts, so this set already contains the
          // lesson that just landed.
          if (readGuestLessons().size >= 2)
            sendFunnelEvent("second_lesson_completed");
        }
        toast.success(
          saved
            ? "Lesson complete, saved in this browser."
            : "Lesson complete, saved in this browser. We'll finish syncing it next time you're online."
        );
      });
      return;
    }

    // Resolved BEFORE the store is told about this completion (the resolver
    // counts accordingly) and set in the same batch as `completed`, so the
    // milestone card is present in the very first render of the sign-off rather
    // than popping in and pushing the buttons down.
    const earned = value ? resolveMilestone() : null;
    setMilestone(earned);
    setCompleted(value);
    onCompletedChange?.(value);
    if (value) setBurst((b) => b + 1);
    // Send the quiz answers so the server can verify the pass (the gate is
    // enforced server-side, not just here).
    const answerArr =
      value && hasQuiz ? quiz.map((_, i) => answers[i]) : undefined;
    startTransition(async () => {
      const r = await setLessonComplete(lessonId, deptSlug, value, answerArr);
      if (r?.error) {
        setCompleted(!value);
        onCompletedChange?.(!value);
        // The completion did not stick, so do not spend the milestone on it.
        setMilestone(null);
        toast.error(r.error);
      } else {
        if (value) {
          // Shown once, ever: spend the rung as soon as the completion is real,
          // whether or not they act on it. It cannot return on reload.
          if (earned) rememberMilestone(earned.key);
          toast.success("Lesson complete. +10 XP");
        }
      }
    });
  };

  const onSubmitQuiz = () => {
    // Auth state not yet known, ignore the submit until the store loads.
    if (!ready) return;

    // Funnel: `quiz_attempted`. Recorded on the ATTEMPT, before grading, because
    // the question the funnel has to answer is how many readers reach the gate
    // at all, not how many clear it. Quiz grading is pure client state, so this
    // call site is the only place in the product where the step is observable;
    // without it the panel infers quiz attempts from completions and therefore
    // reports that 100% of the people who try a quiz pass it. Fire-and-forget:
    // it cannot throw, and nothing below waits on it.
    sendFunnelEvent("quiz_attempted");

    // Bank every question that is right and count a miss against the rest, so
    // the retry can be narrowed to what the reader actually got wrong.
    const nextLocked = { ...locked };
    const nextMisses = { ...misses };
    quiz.forEach((q, i) => {
      if (answers[i] === q.answer) nextLocked[i] = true;
      else nextMisses[i] = (nextMisses[i] ?? 0) + 1;
    });
    setLocked(nextLocked);
    setMisses(nextMisses);
    setAttempts((n) => n + 1);
    setGraded(true);
    // The checking moment starts from nothing revealed (or everything, when
    // motion is off), and the effect below steps it forward.
    setChecked(staticMotion ? quiz.length : 0);
    if (correctCount === quiz.length) {
      setJustPassed(true);
      persist(true);
    }
  };

  /**
   * Retry WITHOUT losing ground. This used to be `setAnswers({})`, which wiped
   * every answer including the ones already correct: a reader who scored 2/3 had
   * to re-answer all three, blind, and a second slip cost them the two they had
   * right. Now only the outstanding questions are cleared, so failing costs
   * exactly the questions you failed and nothing else.
   */
  const retry = () => {
    setGraded(false);
    // Land on the first question that still needs an answer.
    const firstOpen = quiz.findIndex((_, i) => !locked[i]);
    setCur(firstOpen === -1 ? 0 : firstOpen);
    setAnswers((prev) => {
      const kept: Record<number, number> = {};
      for (const [key, value] of Object.entries(prev)) {
        if (locked[Number(key)]) kept[Number(key)] = value;
      }
      return kept;
    });
  };

  /**
   * Marking a lesson incomplete has to hand back a usable quiz. It previously
   * left `graded` true with every answer correct, a state in which neither the
   * submit button (needs !graded) nor the retry button (needs a failed grade)
   * renders, stranding the reader with no way to complete the lesson again.
   */
  const markIncomplete = () => {
    setGraded(false);
    setCur(0);
    setChecked(0);
    setAnswers({});
    setLocked({});
    setMisses({});
    setAttempts(0);
    setJustPassed(false);
    persist(false);
  };

  // The checking moment: after a graded attempt, reveal one answer's mark
  // every 280ms. It is triggered by the click on "Check my answers", never by
  // scrolling, and under reduced motion it has already jumped to the end.
  React.useEffect(() => {
    if (!graded || !hasQuiz || checked >= quiz.length) return;
    const t = window.setTimeout(() => setChecked((n) => n + 1), checked === 0 ? 160 : 280);
    return () => window.clearTimeout(t);
  }, [graded, hasQuiz, checked, quiz]);

  // Stepping through the questions. A retry steps only through the ones that
  // still need an answer; banked ones are skipped.
  const stepFrom = (from: number, dir: 1 | -1) => {
    for (let i = from + dir; i >= 0 && i < (quiz?.length ?? 0); i += dir) {
      if (!locked[i]) return i;
    }
    return -1;
  };
  const go = (to: number) => {
    if (to < 0) return;
    setCur(to);
    // Move focus to the new question so a keyboard or screen reader user
    // lands on it, rather than on a button that has just changed meaning.
    requestAnimationFrame(() => document.getElementById(`quiz-q-${to}`)?.focus());
  };

  // Fixed-position, so where the lesson page mounts this component in the DOM
  // cannot bury the only control that records a completion.
  const stickyCta = (
    <LessonStickyCta
      mode={completed ? "next" : "quiz"}
      quizCount={hasQuiz ? quiz.length : 0}
      nextHref={nextHref}
      anchorRef={panelRef}
    />
  );

  // ---- Done ----
  if (completed) {
    // The momentum meter is honest or absent: it needs a real signed-in count,
    // and it retires the moment the reader is past the threshold it tracks.
    const showMomentum =
      authed && ready && completedCount >= 1 && completedCount <= MOMENTUM_TARGET;
    const toGo = MOMENTUM_TARGET - completedCount;

    return (
      <>
        {/* `id="lesson-quiz"` is the stable anchor for this lesson's completion
            block in BOTH states, this panel and the quiz below. Exactly one of
            the two is ever mounted, so the id is never duplicated, and every
            link that points a reader at "the finish" keeps working. */}
        <section
          id="lesson-quiz"
          ref={panelRef}
          aria-labelledby="lesson-done-h"
          className="card relative mt-12 scroll-mt-[calc(var(--nav)+24px)]"
        >
          <Confetti trigger={burst} />

          <div className="flex items-center gap-5">
            {/* Fills from empty when the quiz was just passed in this visit,
                and sits full when the lesson was already done. */}
            <DoneRing animate={justPassed && !staticMotion} />
            <div className="min-w-0">
              <h2 id="lesson-done-h" className="h3 text-[24px]">
                That one is done
              </h2>
              <p className="small mt-1 text-[15px]">
                {authed
                  ? "Your progress is saved to your account."
                  : guestDone > 1
                    ? `That's ${guestDone} lessons finished in this browser.`
                    : "Saved in this browser. No account needed."}
              </p>
            </div>
          </div>

          {/* Momentum toward the number that actually predicts retention. The
              cliff is between four lessons and five, so this names the target,
              shows how close it is, and points at a badge that really exists. */}
          {showMomentum && (
            <div className="mt-6 border-t border-line pt-5">
              <div
                className="pips max-w-[16rem]"
                style={{ "--pips": MOMENTUM_TARGET } as React.CSSProperties}
                aria-hidden="true"
              >
                {Array.from({ length: MOMENTUM_TARGET }, (_, i) => (
                  <i key={i} className={i < completedCount ? "is-on" : undefined} />
                ))}
              </div>
              <p className="mt-3 text-[15px] leading-snug">
                <strong className="num font-medium">
                  {completedCount} of {MOMENTUM_TARGET}
                </strong>{" "}
                <span className="text-muted">
                  {toGo > 0
                    ? `lessons. ${toGo} more and the Warmed Up badge is yours.`
                    : "lessons. Warmed Up unlocked."}
                </span>
              </p>
            </div>
          )}

          {/* The ask is sized to what they have actually built. One lesson gets
              a single quiet line; from the second onward it names the number
              and the XP. It is framed around what an account GAINS; the sibling
              ask in lesson-signup-hook.tsx is written the same way, so keep the
              two in step. */}
          {!authed &&
            (guestDone > 1 ? (
              <div className="well mt-6">
                <p>
                  <strong>{guestDone} lessons done, saved in this browser.</strong>{" "}
                  A free account gives them a permanent home, worth at least +
                  {guestDone * 10} XP with the dates you actually earned them, and
                  your progress follows you onto any device from then on.
                </p>
                <Link
                  href={`/signup?next=${encodeURIComponent(lessonPath)}&ref=lesson-complete`}
                  className="btn btn--ink btn--sm mt-3.5"
                >
                  Claim my {guestDone} lessons
                </Link>
              </div>
            ) : (
              <p className="small mt-5 text-[15px]">
                Keep going, there&rsquo;s nothing to sign up for.{" "}
                <Link
                  href={`/signup?next=${encodeURIComponent(lessonPath)}&ref=lesson-complete`}
                  className="link"
                >
                  Or make it permanent
                </Link>
                .
              </p>
            ))}

          {/* ONE clear next action. Undo is a quiet line underneath it. */}
          {nextHref && (
            <Link href={nextHref} className="btn btn--go btn--lg btn--full mt-6">
              Next lesson
              <Arrow />
            </Link>
          )}
          <div className="mt-2">
            <button
              type="button"
              onClick={markIncomplete}
              disabled={pending || !ready}
              aria-busy={pending}
              className="tlink tlink--muted text-[15px] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>{pending ? "Saving…" : "Mark it not done again"}</span>
            </button>
          </div>

          {/* The referral ask: only on a one-time milestone, below the primary
              actions so it never blocks the next lesson, and dismissible.
              `referrerUsername` is re-checked because a referral link is
              meaningless without one. */}
          {milestone && referrerUsername && (
            <div className="mt-6 border-t border-line pt-6">
              <LessonMilestoneShare
                username={referrerUsername}
                milestone={milestone}
                onDismiss={() => setMilestone(null)}
              />
            </div>
          )}

          {/* The reward for passing: the reasoning behind every question.
              Folded away, below the primary action, so it informs without
              standing between the reader and the next lesson. */}
          {justPassed && hasQuiz && (
            <details className="group mt-6 border-t border-line pt-3">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-medium [&::-webkit-details-marker]:hidden">
                <span>Why those answers were right</span>
                <Caret className="transition-[rotate] duration-[260ms] ease-spring group-open:rotate-180" />
              </summary>
              <ul className="m-0 mt-3 grid list-none gap-4 p-0">
                {quiz.map((q, qi) =>
                  q.explanation ? (
                    <li key={qi} className="text-[15px] leading-relaxed">
                      <p className="font-medium">{undash(q.question)}</p>
                      <p className="mt-1 text-muted">{undash(q.explanation)}</p>
                    </li>
                  ) : null
                )}
              </ul>
            </details>
          )}

          {/* Quietest ask, below everything that matters more. */}
          <LessonNewsletter alreadySubscribed={alreadySubscribed} />
        </section>
        {stickyCta}
      </>
    );
  }

  // ---- The quiz: every question right, or the lesson is not marked ----
  if (hasQuiz) {
    const n = quiz.length;
    const showCheck = graded && !passed;
    const nextIdx = stepFrom(cur, 1);
    const prevIdx = stepFrom(cur, -1);
    const curAnswered = answers[cur] !== undefined;
    const progressNow = attempts > 0 ? lockedCount : answeredCount;
    const progressText =
      attempts > 0 ? `${lockedCount} of ${n} banked` : `${answeredCount} of ${n} answered`;
    // How many of the revealed answers were right: the ring counts up as the
    // checking moment steps through them.
    const revealedRight = quiz.filter((_, i) => i < checked && locked[i]).length;

    return (
      <>
        <section
          id="lesson-quiz"
          ref={panelRef}
          aria-labelledby="lesson-quiz-h"
          className="card relative mt-12 scroll-mt-[calc(var(--nav)+24px)]"
        >
          <Confetti trigger={burst} />

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h2 id="lesson-quiz-h" className="h3 text-[24px]">
              Quiz
            </h2>
            <p className="small flex-1 max-sm:order-3 max-sm:basis-full">
              {n} {n === 1 ? "question" : "questions"}. No account needed.
            </p>
            <div
              className="qpips"
              role="progressbar"
              aria-label="Quiz progress"
              aria-valuemin={0}
              aria-valuemax={n}
              aria-valuenow={progressNow}
              aria-valuetext={progressText}
            >
              {quiz.map((_, i) => {
                const revealed = !showCheck || i < checked;
                const cls = locked[i] && revealed
                  ? "is-right"
                  : showCheck && revealed
                    ? "is-wrong"
                    : !graded && i === cur
                      ? "is-now"
                      : undefined;
                return <i key={i} className={cls} />;
              })}
            </div>
          </div>
          <p className="small mt-2 max-w-[58ch]">
            Get all {n} right to finish the lesson. Miss one and only that question
            comes back: anything you already got right stays banked.
          </p>

          {showCheck ? (
            /* ---- the check: each of your answers, marked in turn ---- */
            <div className="mt-7">
              <ol className="m-0 grid list-none gap-5 p-0">
                {quiz.map((q, qi) => {
                  const pick = answers[qi];
                  const right = !!locked[qi];
                  const revealed = qi < checked;
                  const showExplain =
                    !right && (misses[qi] ?? 0) >= EXPLAIN_AFTER_MISSES && !!q.explanation;
                  return (
                    <li key={qi} className="q is-done">
                      <p className="label">Question {qi + 1}</p>
                      <p className="mt-1 font-medium leading-snug">{undash(q.question)}</p>
                      <div
                        className={cn(
                          "opt mt-3",
                          revealed && (right ? "is-right" : "is-wrong")
                        )}
                      >
                        <span className="opt__key" aria-hidden="true">
                          {String.fromCharCode(65 + (pick ?? 0))}
                        </span>
                        <span>
                          <span className="sr-only">Your answer: </span>
                          {pick !== undefined ? undash(q.options[pick]) : ""}
                          <span className="sr-only">
                            {revealed ? (right ? ", correct" : ", not right") : ", checking"}
                          </span>
                        </span>
                        <OptMark />
                      </div>
                      {revealed && showExplain && (
                        <p className="q__why is-in">
                          <strong>Here&rsquo;s the idea. </strong>
                          {undash(q.explanation)}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>

              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-4 border-t border-line pt-6">
                <ProgressRing
                  value={revealedRight}
                  max={n}
                  size={56}
                  label={`${lockedCount} of ${n} right`}
                />
                <p
                  className="min-w-0 flex-1 basis-[16rem] text-[15px] leading-snug text-muted"
                  role="status"
                  aria-live="polite"
                >
                  {lockedCount > 0 ? (
                    <>
                      <strong className="font-medium text-ink">
                        {lockedCount} of {n} banked.
                      </strong>{" "}
                      Just {remaining} to go, the rest stay saved.
                    </>
                  ) : (
                    <>
                      Not this time. Nothing is lost, take another run at{" "}
                      {n === 1 ? "it" : "them"}.
                    </>
                  )}
                </p>
                <button type="button" onClick={retry} className="btn btn--go">
                  {remaining === n
                    ? "Try again"
                    : remaining === 1
                      ? "Retry that one"
                      : `Retry those ${remaining}`}
                </button>
              </div>
            </div>
          ) : (
            /* ---- one question at a time ---- */
            (() => {
              const q = quiz[cur];
              const qi = cur;
              const selected = answers[qi];
              const isLocked = !!locked[qi];
              // Stuck, not tested: hand over the reasoning. It stays visible
              // through the retry so it can actually be used, and it never says
              // which option is the right one.
              const showExplain =
                !isLocked && (misses[qi] ?? 0) >= EXPLAIN_AFTER_MISSES && !!q.explanation;
              return (
                <div key={qi} className={cn("q mt-7", isLocked && "is-done")}>
                  <p className="label flex flex-wrap items-center gap-2.5">
                    Question {qi + 1} of {n}
                    {isLocked && (
                      <span className="chip chip--go">
                        <Led on size="sm" />
                        Banked
                      </span>
                    )}
                  </p>
                  <p
                    id={`quiz-q-${qi}`}
                    tabIndex={-1}
                    className="q__text mt-2 outline-none"
                  >
                    {undash(q.question)}
                  </p>

                  <div className="q__opts" role="radiogroup" aria-labelledby={`quiz-q-${qi}`}>
                    {q.options.map((opt, oi) => {
                      const isSelected = selected === oi;
                      return (
                        <button
                          key={oi}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          aria-label={
                            isSelected && isLocked
                              ? `${undash(opt)}, your answer, correct`
                              : undash(opt)
                          }
                          disabled={graded || isLocked}
                          onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                          className={cn(
                            "opt",
                            isLocked && isSelected && "is-right",
                            // Picked but not checked yet: the ink edge, and
                            // the key turns ink so the choice reads at a glance.
                            !isLocked &&
                              isSelected &&
                              "is-picked [&>span:first-child]:bg-ink [&>span:first-child]:text-surface"
                          )}
                        >
                          <span className="opt__key" aria-hidden="true">
                            {String.fromCharCode(65 + oi)}
                          </span>
                          <span>{undash(opt)}</span>
                          <OptMark />
                        </button>
                      );
                    })}
                  </div>

                  {showExplain && (
                    <p className="q__why is-in">
                      <strong>Here&rsquo;s the idea. </strong>
                      {undash(q.explanation)}
                    </p>
                  )}

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    {prevIdx >= 0 && (
                      <button
                        type="button"
                        onClick={() => go(prevIdx)}
                        className="btn btn--ghost btn--sm"
                      >
                        Back
                      </button>
                    )}
                    {allAnswered || nextIdx < 0 ? (
                      <button
                        type="button"
                        disabled={!allAnswered || pending || !ready}
                        aria-busy={pending}
                        onClick={onSubmitQuiz}
                        className="btn btn--go"
                      >
                        {pending ? "Saving…" : "Check my answers"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!curAnswered && !isLocked}
                        onClick={() => go(nextIdx)}
                        className="btn btn--ink"
                      >
                        Next question
                        <Arrow />
                      </button>
                    )}
                    <span className="label ml-auto max-sm:ml-0 max-sm:basis-full">
                      {!allAnswered && nextIdx < 0
                        ? "Answer every question to check them."
                        : progressText}
                    </span>
                  </div>
                </div>
              );
            })()
          )}
        </section>
        {stickyCta}
      </>
    );
  }

  // ---- No quiz written for this lesson yet: allow direct completion ----
  return (
    <>
      <section
        id="lesson-quiz"
        ref={panelRef}
        aria-labelledby="lesson-nq-h"
        className="card relative mt-12 scroll-mt-[calc(var(--nav)+24px)]"
      >
        <Confetti trigger={burst} />
        <h2 id="lesson-nq-h" className="h3 text-[24px]">
          Read it all?
        </h2>
        <p className="small mt-2 max-w-[52ch] text-[15px]">
          There&rsquo;s no quiz on this one. Mark it done and it counts toward the
          department, signed in or not.
        </p>
        <button
          type="button"
          className="btn btn--go mt-5"
          onClick={() => persist(true)}
          disabled={pending || !ready}
          aria-busy={pending}
        >
          {pending ? "Saving…" : "Mark complete"}
        </button>
      </section>
      {stickyCta}
    </>
  );
}

/**
 * The score ring in the done panel. When the quiz was just passed it starts
 * empty and fills on the next frame (900ms on --ease-enter, then the check
 * draws); otherwise it renders full and still.
 */
function DoneRing({ animate }: { animate: boolean }) {
  const [full, setFull] = React.useState(!animate);
  React.useEffect(() => {
    if (!animate) return;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setFull(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [animate]);
  return (
    <ProgressRing
      value={full ? 1 : 0}
      max={1}
      size={64}
      label="Lesson complete"
    />
  );
}
