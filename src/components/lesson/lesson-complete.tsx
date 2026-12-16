"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  checkLessonQuiz,
  setLessonComplete,
  type QuizCheckResponse,
} from "@/app/actions/progress";
import { Confetti } from "@/components/lesson/confetti";
import { scrollToElement, useStaticMotion } from "@/components/perf-mode";
import { Arrow, Caret, OptMark } from "@/components/ui/icons";
import { ProgressRing } from "@/components/ui/progress-ring";
import {
  LessonMilestoneShare,
  rememberMilestone,
  useLessonMilestone,
  type LessonMilestone,
} from "@/components/lesson/lesson-milestone-share";
import { LessonNewsletter } from "@/components/lesson/lesson-newsletter";
import { LessonStickyCta } from "@/components/lesson/lesson-sticky-cta";
import { SaveProgressSheet } from "@/components/lesson/save-progress-sheet";
import {
  getVisitorId,
  guestLessonCount,
  readGuestLessons,
  readSaveSheetMemory,
  rememberSaveSheet,
  saveGuestLesson,
  saveSheetDue,
  subscribeGuestProgress,
} from "@/lib/guest-progress";
import { sendFunnelEvent } from "@/lib/funnel-client";
import { cn } from "@/lib/utils";
import { undash } from "@/components/guides/undash";
import { waitMessage } from "@/lib/app/quiz-copy";
import type { QuizPrompt } from "@/lib/types";

/**
 * The lesson's quiz, and the "done" panel it turns into once it is cleared.
 *
 * HOW IT IS DRAWN. One card, one question at a time: the question, its options
 * (`.opt`), Back and Next. "Check my answers" sends every pick at once to the
 * server (checkLessonQuiz in src/app/actions/progress.ts), which grades them
 * against the lesson's real answers and logs the check. The browser never has
 * the right answers or the explanations: the lesson page only passes the
 * questions and their options.
 *
 * A MISS says how many were right ("2 of 3 right") and never which, and only
 * for the first two misses in a row; after that it just says "Not quite yet".
 * So nothing on this card marks a question or an option right or wrong; that
 * would hand the answer over. The reader's picks stay, the options are
 * shuffled into a new order, and "Check my answers" counts down the wait the
 * server sets after a miss (10 s, 20 s, 2 min, 5 min, then 15 min for each
 * miss in a row). The server enforces the wait; the countdown only shows it,
 * and it's kept in sessionStorage so a reload doesn't hide it.
 *
 * A PASS completes the lesson on the server in the same call, signed in or
 * not, and brings back the explanations for the recap. The card then follows
 * what the server did (account or guest row), not the progress store's idea of
 * who is signed in, which is only asked once per page load.
 *
 * SHUFFLE. Each question's options appear in a random order, drawn again after
 * every miss. Picks are stored by the option's ORIGINAL index, so a reshuffle
 * moves a pick without losing it, and the server always gets original indexes.
 * The server render and hydration use the written order and the shuffle swaps
 * in right after, so the two never disagree.
 *
 * Guest (no-account) progress lives in src/lib/guest-progress.ts: localStorage
 * for the instant local copy, plus a server row keyed to the anonymous visitor
 * id (lf_vid), which is the copy that migrates into a real account at signup.
 * A guest's pass writes that verified row during the check itself.
 *
 * A guest's third lesson also opens <SaveProgressSheet/> over the done panel,
 * once, then not again for 14 days (saveSheetDue in guest-progress.ts). Never
 * for a signed-in reader, and never for one who just got signed out.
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

/** How long the done panel shows on its own before the save sheet rises over
 *  it: long enough to see the lesson land, short enough to come before the
 *  reader moves on. */
const SAVE_SHEET_DELAY_MS = 1200;

/** The in-lesson conversion-hook token (src/lib/signup-source.ts). The done
 *  panel used to send `ref=lesson-complete`, which isn't one, so every signup
 *  from it was filed as a "Referral" from a username nobody owns. */
const HOOK_REF = "lesson-hook";

/** 0 to n-1 in a random order. */
function shuffled(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A fresh option order for every question, different from `prev` where the
    question has room for that, so a reshuffle is something the reader sees. */
function shuffleAll(quiz: QuizPrompt[] | null | undefined, prev?: number[][]): number[][] {
  return (quiz ?? []).map((q, qi) => {
    const n = q.options.length;
    const before = prev?.[qi];
    let next = shuffled(n);
    for (let tries = 0; n > 1 && before && tries < 6; tries++) {
      if (next.some((v, i) => v !== before[i])) break;
      next = shuffled(n);
    }
    return next;
  });
}

const noopSubscribe = () => () => {};

/** False for the server render and hydration, true from then on. */
function useHydrated(): boolean {
  return React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
}

/** "8s" under a minute, "2 min" past it. For the button. */
function shortWait(s: number): string {
  return s < 60 ? `${s}s` : `${Math.ceil(s / 60)} min`;
}

/** "8 seconds", "1 minute". For screen readers. */
function longWait(s: number): string {
  if (s < 60) return `${s} second${s === 1 ? "" : "s"}`;
  const m = Math.ceil(s / 60);
  return `${m} minute${m === 1 ? "" : "s"}`;
}

/** Where a running wait is kept for this tab, so a reload still shows it. */
const waitKey = (lessonId: string) => `lf_quiz_wait:${lessonId}`;

/** Remember (or forget, with null) when this lesson's wait ends. */
function rememberWait(lessonId: string, until: number | null) {
  try {
    if (until === null) sessionStorage.removeItem(waitKey(lessonId));
    else sessionStorage.setItem(waitKey(lessonId), String(until));
  } catch {
    // No storage (private mode, blocked): the server still enforces the wait.
  }
}

/** When this lesson's remembered wait ends, if it's still running. */
function rememberedWait(lessonId: string): number | null {
  try {
    const until = Number(sessionStorage.getItem(waitKey(lessonId)));
    return Number.isFinite(until) && until > Date.now() ? until : null;
  } catch {
    return null;
  }
}

/** What the card says after a check that didn't pass. `missed` for a graded
    miss; `score` only while the count is still shown (the first two misses in
    a row). */
type Notice = { text: string; missed?: boolean; score?: { correct: number; total: number } };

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
  quiz: QuizPrompt[];
  nextHref?: string | null;
  referrerUsername?: string | null;
  alreadySubscribed?: boolean;
  /** Lifetime lessons this signed-in reader has completed, including this one
      once it lands. Drives the "get to five" meter; ignored for guests. */
  completedCount?: number;
  // False until the client progress store has loaded (/api/me/progress). While
  // false the true auth state is unknown, so completion and checking are
  // disabled and persist no-ops, critical, so a signed-in user's completion is
  // never written to the guest bucket (localStorage / /api/guest-progress)
  // during the fetch window.
  ready?: boolean;
  // Keeps the static lesson page's client progress store in sync with an authed
  // completion made here (chip, rail, contents list, mobile strip).
  onCompletedChange?: (completed: boolean) => void;
}) {
  const [completed, setCompleted] = React.useState(initialCompleted);
  // The last `initialCompleted` this card followed (see the sync below).
  const [syncedInitial, setSyncedInitial] = React.useState(initialCompleted);
  const [pending, startTransition] = React.useTransition();
  const [burst, setBurst] = React.useState(0);
  // The reader's pick for each question, as the ORIGINAL option index, so the
  // shuffle below never changes what a pick means.
  const [answers, setAnswers] = React.useState<Record<number, number>>({});
  // For each question, the original option indexes in the order shown. Drawn
  // once here, shown only after hydration (see `hydrated`), drawn again after
  // every miss.
  const [order, setOrder] = React.useState<number[][]>(() => shuffleAll(quiz));
  const hydrated = useHydrated();
  // The last check that didn't pass, and the wait the server set after it.
  const [notice, setNotice] = React.useState<Notice | null>(null);
  const [waitUntil, setWaitUntil] = React.useState<number | null>(null);
  const [now, setNow] = React.useState(0);
  // Screen reader announcements, set only at the start and end of a wait so a
  // ticking countdown never floods the live region.
  const [announce, setAnnounce] = React.useState("");
  // Why each answer was right, sent back by the server with a pass.
  const [explanations, setExplanations] = React.useState<string[]>([]);
  // True only for a pass that happened in THIS session, which gates the recap so
  // revisiting an already-finished lesson never shows it.
  const [justPassed, setJustPassed] = React.useState(false);
  // The block itself. Doubles as the scroll target and as the element
  // <LessonStickyCta/> watches to know when it would be redundant.
  const panelRef = React.useRef<HTMLDivElement>(null);
  // Presentation only: which question is on screen.
  const [cur, setCur] = React.useState(0);
  // A question whose text should take focus once it is on screen.
  const focusQuestion = React.useRef<number | null>(null);
  // A guest id for this page only, when storage is blocked and there is no lf_vid.
  const fallbackVisitor = React.useRef("");
  const staticMotion = useStaticMotion();
  const prevCompleted = React.useRef(initialCompleted);
  // The save sheet: the guest count it opened with (0 while closed), and the
  // short wait before it opens.
  const [saveSheetCount, setSaveSheetCount] = React.useState(0);
  const saveSheetTimer = React.useRef<number | null>(null);
  // An offer is checked again after the guest save's round trip and after the
  // wait, because by then the reader may have left the page (mountedRef) or
  // undone the lesson (sheetEpoch moves on, which makes the offer stale).
  const mountedRef = React.useRef(false);
  const sheetEpoch = React.useRef(0);
  // Where focus goes when the sheet closes.
  const nextLinkRef = React.useRef<HTMLAnchorElement>(null);
  const doneHeadingRef = React.useRef<HTMLHeadingElement>(null);

  // Referral ask, spent only on a one-time milestone (first lesson ever, or
  // reaching 10 lifetime lessons), see lesson-milestone-share.tsx for why it is
  // NOT shown on every completion. Null except in the render immediately
  // following a completion the reader just made in this session, so revisiting
  // an already-complete lesson never shows it.
  const resolveMilestone = useLessonMilestone(lessonId);
  const [milestone, setMilestone] = React.useState<LessonMilestone | null>(null);

  // Whether the server saw a session on the last pass in this visit (it
  // completes the lesson on the account if so, as a guest if not). `authed` is
  // what the progress store learned once, on mount, so a sign-in or sign-out in
  // another tab since then leaves it stale. After a pass the server's answer
  // wins, and it stays the best answer this card has until the next one.
  const [serverAuthed, setServerAuthed] = React.useState<boolean | null>(null);
  const onAccount = serverAuthed ?? authed;

  /** A fresh, usable quiz: no picks, a new shuffle, no leftover score,
      countdown or recap. */
  const resetQuiz = () => {
    setCur(0);
    setAnswers({});
    setOrder((prev) => shuffleAll(quiz, prev));
    setNotice(null);
    setWaitUntil(null);
    rememberWait(lessonId, null);
    setAnnounce("");
    setExplanations([]);
    setJustPassed(false);
  };

  // Follow the store when it changes underneath us: it loads after mount, and
  // the header's "Completed" button can mark the lesson not done. Adjusted
  // during render rather than in an effect, so there is no extra pass. A lesson
  // that goes back to not done gets a fresh quiz, the same as markIncomplete.
  if (syncedInitial !== initialCompleted) {
    setSyncedInitial(initialCompleted);
    setCompleted(initialCompleted);
    if (!initialCompleted) {
      resetQuiz();
      // An open save sheet goes with the done panel, and a re-pass starts over.
      setSaveSheetCount(0);
    }
  }

  // When a quiz is passed the tall answer sheet collapses into a short panel,
  // which makes the browser clamp the scroll position and jump. Instead, gently
  // bring the result into view so completion lands somewhere predictable.
  React.useEffect(() => {
    if (completed && !prevCompleted.current && quiz && quiz.length > 0) {
      scrollToElement(panelRef.current, { block: "nearest" });
    }
    prevCompleted.current = completed;
  }, [completed, quiz]);

  // Move focus to a question once it has rendered, so a keyboard or screen
  // reader user lands on it rather than on a button that just changed meaning.
  React.useEffect(() => {
    if (focusQuestion.current === null) return;
    document.getElementById(`quiz-q-${focusQuestion.current}`)?.focus();
    focusQuestion.current = null;
  });

  // A wait that was running when the page was reloaded: show it again, so the
  // reader isn't asked to answer everything before hearing about it.
  // sessionStorage is read in an effect, never during render (hydration).
  React.useEffect(() => {
    const restore = () => {
      const until = rememberedWait(lessonId);
      if (until === null) return;
      const t = Date.now();
      setNow(t);
      setWaitUntil(until);
      setNotice({ text: waitMessage((until - t) / 1000) });
    };
    restore();
  }, [lessonId]);

  // The countdown. Worked out from the deadline, not by counting ticks, so a
  // throttled background tab still shows the right number when it comes back.
  React.useEffect(() => {
    if (waitUntil === null) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      if (t >= waitUntil) {
        setWaitUntil(null);
        setAnnounce("You can check your answers again.");
      } else {
        setNow(t);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [waitUntil]);

  const hasQuiz = !!quiz && quiz.length > 0;
  const allAnswered = hasQuiz && quiz.every((_, i) => answers[i] !== undefined);
  const answeredCount = hasQuiz
    ? quiz.filter((_, i) => answers[i] !== undefined).length
    : 0;
  const secondsLeft =
    waitUntil === null ? 0 : Math.max(0, Math.ceil((waitUntil - now) / 1000));
  const waiting = secondsLeft > 0;

  // Guests: reflect what this browser has already finished, and keep the running
  // total live so the sign-off can say what is at stake. Read in an effect, never
  // during render, localStorage during render would break hydration.
  // `guestDone` stays 0 for signed-in readers.
  const [guestDone, setGuestDone] = React.useState(0);
  React.useEffect(() => {
    if (!ready || onAccount) return;
    const read = () => {
      const set = readGuestLessons();
      setGuestDone(set.size);
      if (set.has(lessonId)) setCompleted(true);
    };
    read();
    return subscribeGuestProgress(read);
  }, [ready, onAccount, lessonId]);

  // A sheet still waiting to open doesn't outlive the page.
  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (saveSheetTimer.current !== null) window.clearTimeout(saveSheetTimer.current);
      saveSheetTimer.current = null;
    };
  }, []);

  // Nor a lesson that went back to not done, from the undo line or the
  // header's Completed button: any offer made before that is stale now.
  React.useEffect(() => {
    if (completed) return;
    sheetEpoch.current += 1;
    if (saveSheetTimer.current !== null) window.clearTimeout(saveSheetTimer.current);
    saveSheetTimer.current = null;
  }, [completed]);

  /** Open the save sheet if this guest has just reached it: their third lesson
      or later, and not shown or dismissed in the last 14 days. Counted after
      the save, which writes localStorage before it posts. `epoch` is
      sheetEpoch when the lesson was finished. Checked here and again when the
      wait ends, and stamped as shown only when it actually opens, so leaving
      or undoing during the save or the wait doesn't spend it. */
  const offerSaveSheet = (epoch: number) => {
    const stale = () => !mountedRef.current || sheetEpoch.current !== epoch;
    if (stale()) return;
    const count = guestLessonCount();
    if (!saveSheetDue(count, readSaveSheetMemory(), Date.now())) return;
    if (saveSheetTimer.current !== null) window.clearTimeout(saveSheetTimer.current);
    saveSheetTimer.current = window.setTimeout(
      () => {
        saveSheetTimer.current = null;
        if (stale()) return;
        rememberSaveSheet("shownAt");
        setSaveSheetCount(count);
      },
      staticMotion ? 0 : SAVE_SHEET_DELAY_MS
    );
  };

  const cancelSaveSheet = () => {
    sheetEpoch.current += 1;
    if (saveSheetTimer.current !== null) {
      window.clearTimeout(saveSheetTimer.current);
      saveSheetTimer.current = null;
    }
    setSaveSheetCount(0);
  };

  /** Speak `text` through the live region, even when it repeats the last one. */
  const say = (text: string) =>
    setAnnounce((prev) => (prev === text ? `${text} ` : text));

  /** Start the server's wait after a miss: `seconds` from now. */
  const startWait = (seconds: number) => {
    const s = Math.max(0, Math.ceil(seconds));
    if (s === 0) {
      setWaitUntil(null);
      rememberWait(lessonId, null);
      return;
    }
    const t = Date.now();
    setNow(t);
    setWaitUntil(t + s * 1000);
    rememberWait(lessonId, t + s * 1000);
  };

  /** Who a guest's check belongs to: lf_vid, or a page-only id without storage. */
  const guestVisitorId = () => {
    const stored = getVisitorId();
    if (stored) return stored;
    if (!fallbackVisitor.current) {
      fallbackVisitor.current = `p-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 12)}`;
    }
    return fallbackVisitor.current;
  };

  /**
   * A guest completion: this browser's copy, the server post, the funnel and
   * the toast. `onServer` is true after a passed check, which has already
   * written the verified row; the post then only confirms it. `signedOut` is
   * for a reader this page still thought was signed in.
   */
  const finishGuest = (onServer: boolean, signedOut = false) => {
    // Which finish this is, so the save sheet below can tell if it went stale.
    const epoch = sheetEpoch.current;
    void saveGuestLesson(lessonId, true).then((saved) => {
      const synced = saved || onServer;
      if (synced) {
        // Funnel: the guest half of activation. A logged-out reader has no
        // profiles row and no lesson_progress row, so funnel_summary() cannot
        // derive ANY of their steps, without these two calls the anonymous
        // column shows lesson opens and quiz attempts that never once become a
        // completion, which is not what happens. Gated on the server holding
        // the row, never on an optimistic local write.
        sendFunnelEvent("lesson_completed");
        // Read AFTER the save: saveGuestLesson writes localStorage
        // synchronously before it posts, so this set already contains the
        // lesson that just landed.
        if (readGuestLessons().size >= 2) sendFunnelEvent("second_lesson_completed");
      }
      // Someone who was signed in a moment ago already has an account; the
      // toast below tells them to sign back in instead.
      if (!signedOut) offerSaveSheet(epoch);
      toast.success(
        signedOut
          ? "Lesson complete, saved in this browser. You're signed out, so sign in again to add it to your account."
          : synced
            ? "Lesson complete, saved in this browser."
            : "Lesson complete, saved in this browser. We'll finish syncing it next time you're online."
      );
    });
  };

  /** Tell the page's progress store about an account completion, but only a
      store that knows about the session. One that still thinks this is a
      guest holds the guest set, and its next re-read would drop the lesson and
      flip this card back to the quiz. */
  const syncStore = (done: boolean) => {
    if (authed) onCompletedChange?.(done);
  };

  /**
   * Completion without a quiz check: "Mark complete" on a lesson with no quiz,
   * and "Mark it not done again" (value false) on any lesson. A quiz pass
   * doesn't come through here, the server completes it during the check.
   */
  const persist = (value: boolean) => {
    // Auth state not yet known (store still loading), no-op, so a signed-in
    // user's completion is never misrouted into the guest bucket below.
    if (!ready) return;
    // Guests learn without an account: saved in this browser and recorded
    // against the anonymous visitor id server-side, which is the copy that
    // migrates into a real account at signup. No sign-up required to earn it.
    // `onAccount`, not `authed`, so undoing a pass goes back through the same
    // door the server recorded it through.
    if (!onAccount) {
      setCompleted(value);
      if (value) {
        setBurst((b) => b + 1);
        finishGuest(false);
      } else {
        void saveGuestLesson(lessonId, false);
      }
      return;
    }

    // Resolved BEFORE the store is told about this completion (the resolver
    // counts accordingly) and set in the same batch as `completed`, so the
    // milestone card is present in the very first render of the sign-off rather
    // than popping in and pushing the buttons down.
    const earned = value ? resolveMilestone() : null;
    setMilestone(earned);
    setCompleted(value);
    syncStore(value);
    if (value) setBurst((b) => b + 1);
    startTransition(async () => {
      // Caught here: a server action that can't reach the server rejects, and
      // a rejection inside a transition would replace the whole lesson page
      // with the error screen instead of rolling this back with a toast.
      let r: Awaited<ReturnType<typeof setLessonComplete>>;
      try {
        r = await setLessonComplete(lessonId, deptSlug, value);
      } catch {
        r = { error: "Couldn't save that. Check your connection and try again." };
      }
      if (r?.error) {
        setCompleted(!value);
        syncStore(!value);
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
    if (!ready || pending || waiting || !allAnswered) return;

    // Funnel: `quiz_attempted`. Recorded on the ATTEMPT, before grading, because
    // the question the funnel has to answer is how many readers reach the gate
    // at all, not how many clear it. The server logs every check in
    // quiz_checks too, but the funnel panel reads funnel events, so this call
    // stays. Fire-and-forget: it cannot throw, and nothing below waits on it.
    sendFunnelEvent("quiz_attempted");

    // Original option indexes, one per question, in question order.
    const picks = quiz.map((_, i) => answers[i]);
    // Sent signed in too. The server ignores it when there's a session, and
    // without one (signed out in another tab, or an expired session the store
    // hasn't noticed) it's who a guest check belongs to, instead of a check
    // that can never succeed.
    const visitorId = guestVisitorId();

    startTransition(async () => {
      let r: QuizCheckResponse;
      try {
        r = await checkLessonQuiz(lessonId, deptSlug, picks, visitorId);
      } catch {
        toast.error("Couldn't check your answers. Check your connection and try again.");
        return;
      }

      if ("error" in r) {
        // Still inside the wait (a reload during it, or a check that raced the
        // countdown), or past the cap on checks across lessons: same countdown.
        if (r.code === "rate_limited" && r.retryAfter) {
          setNotice({ text: r.error });
          startWait(r.retryAfter);
          say(r.error);
        } else {
          toast.error(r.error);
        }
        return;
      }

      if (r.result === "missed") {
        // How many, never which. Picks stay; the options move; the reader goes
        // back to the first question to look again.
        const s = Math.max(0, Math.ceil(r.retryAfter));
        setNotice({
          text: r.message,
          missed: true,
          score: r.correct === null ? undefined : { correct: r.correct, total: r.total },
        });
        startWait(s);
        setOrder((prev) => shuffleAll(quiz, prev));
        say(s > 0 ? `${r.message} You can check again in ${longWait(s)}.` : r.message);
        focusQuestion.current = 0;
        setCur(0);
        return;
      }

      // Passed. The server has already completed the lesson, so this only
      // brings the page up to date and celebrates. It follows where the server
      // put it (guestSaved means a guest row, anything else the account), not
      // `authed`: a completion sent down the wrong path would land a signed-in
      // reader's lesson in this browser's guest bucket.
      setNotice(null);
      setWaitUntil(null);
      rememberWait(lessonId, null);
      setExplanations(r.explanations);
      setJustPassed(true);
      setBurst((b) => b + 1);
      if (r.guestSaved !== true) {
        // Resolved before the store hears about the completion, as in persist.
        const earned = resolveMilestone();
        setMilestone(earned);
        setServerAuthed(true);
        setCompleted(true);
        syncStore(true);
        if (earned) rememberMilestone(earned.key);
        toast.success("Lesson complete. +10 XP");
      } else {
        setServerAuthed(false);
        setCompleted(true);
        finishGuest(true, authed);
      }
    });
  };

  /**
   * Marking a lesson incomplete has to hand back a fresh, usable quiz: no
   * picks, a new shuffle, no leftover score or countdown.
   */
  const markIncomplete = () => {
    cancelSaveSheet();
    resetQuiz();
    persist(false);
  };

  const go = (to: number) => {
    if (to < 0) return;
    focusQuestion.current = to;
    setCur(to);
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
    // The momentum meter is honest or absent: it needs a real signed-in count
    // (so the store and the server both have to agree there's an account), and
    // it retires the moment the reader is past the threshold it tracks.
    const showMomentum =
      authed &&
      onAccount &&
      ready &&
      completedCount >= 1 &&
      completedCount <= MOMENTUM_TARGET;
    const toGo = MOMENTUM_TARGET - completedCount;
    const showRecap = justPassed && hasQuiz && explanations.some((e) => !!e);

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
              <h2
                id="lesson-done-h"
                ref={doneHeadingRef}
                tabIndex={-1}
                className="h3 text-[24px] outline-none"
              >
                That one is done
              </h2>
              <p className="small mt-1 text-[15px]">
                {onAccount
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
          {!onAccount &&
            (guestDone > 1 ? (
              <div className="well mt-6">
                <p>
                  <strong>{guestDone} lessons done, saved in this browser.</strong>{" "}
                  A free account gives them a permanent home, worth at least +
                  {guestDone * 10} XP with the dates you actually earned them, and
                  your progress follows you onto any device from then on.
                </p>
                <Link
                  href={`/signup?next=${encodeURIComponent(lessonPath)}&ref=${HOOK_REF}`}
                  className="btn btn--ink btn--sm mt-3.5"
                >
                  Claim my {guestDone} lessons
                </Link>
              </div>
            ) : (
              <p className="small mt-5 text-[15px]">
                Keep going, there&rsquo;s nothing to sign up for.{" "}
                <Link
                  href={`/signup?next=${encodeURIComponent(lessonPath)}&ref=${HOOK_REF}`}
                  className="link"
                >
                  Or make it permanent
                </Link>
                .
              </p>
            ))}

          {/* ONE clear next action. Undo is a quiet line underneath it. */}
          {nextHref && (
            <Link
              ref={nextLinkRef}
              href={nextHref}
              className="btn btn--go btn--lg btn--full mt-6"
            >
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

          {/* The reward for passing: the reasoning behind every question, sent
              by the server with the pass. Folded away, below the primary
              action, so it informs without standing between the reader and the
              next lesson. */}
          {showRecap && (
            <details className="group mt-6 border-t border-line pt-3">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-medium [&::-webkit-details-marker]:hidden">
                <span>Why those answers were right</span>
                <Caret className="transition-[rotate] duration-[260ms] ease-spring group-open:rotate-180" />
              </summary>
              <ul className="m-0 mt-3 grid list-none gap-4 p-0">
                {quiz.map((q, qi) =>
                  explanations[qi] ? (
                    <li key={qi} className="text-[15px] leading-relaxed">
                      <p className="font-medium">{undash(q.question)}</p>
                      <p className="mt-1 text-muted">{undash(explanations[qi])}</p>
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
        {!onAccount && (
          <SaveProgressSheet
            open={saveSheetCount > 0}
            count={saveSheetCount}
            lessonPath={lessonPath}
            onDismiss={() => {
              rememberSaveSheet("dismissedAt");
              setSaveSheetCount(0);
            }}
            onClosed={() => (nextLinkRef.current ?? doneHeadingRef.current)?.focus()}
          />
        )}
      </>
    );
  }

  // ---- The quiz: every question right, or the lesson is not marked ----
  if (hasQuiz) {
    const n = quiz.length;
    const nextIdx = cur + 1 < n ? cur + 1 : -1;
    const prevIdx = cur - 1;
    const curAnswered = answers[cur] !== undefined;
    const showCheck = allAnswered || nextIdx < 0;
    const progressText = `${answeredCount} of ${n} answered`;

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
            {/* Where you are in the set, nothing more: a pip never says
                whether an answer was right. */}
            <div
              className="qpips"
              role="progressbar"
              aria-label="Quiz progress"
              aria-valuemin={0}
              aria-valuemax={n}
              aria-valuenow={answeredCount}
              aria-valuetext={progressText}
            >
              {quiz.map((_, i) => (
                <i key={i} className={i === cur ? "is-now" : undefined} />
              ))}
            </div>
          </div>
          <p className="small mt-2 max-w-[58ch]">
            {n === 1
              ? "Get it right to finish the lesson. Miss it and you can try again after a wait, which gets longer with each miss in a row."
              : `Get all ${n} right to finish the lesson. Miss any and you can try again after a wait, which gets longer with each miss in a row.`}
          </p>

          {/* The last check that didn't pass: how many were right, never
              which, for the first two misses in a row, then no count. It
              stays up until the next check so it's there while the reader
              looks back over the lesson. */}
          {notice && (
            <div className="well mt-6 flex items-center gap-4">
              {notice.score && (
                <ProgressRing
                  value={notice.score.correct}
                  max={notice.score.total}
                  size={48}
                  label={`${notice.score.correct} of ${notice.score.total} right`}
                  className="shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="text-[16px] font-medium leading-snug text-ink">
                  {notice.text}
                </p>
                {notice.missed && (
                  <p className="small mt-1">
                    Your picks are still selected. The options are in a new order.
                  </p>
                )}
              </div>
            </div>
          )}
          <p className="sr-only" role="status" aria-live="polite">
            {announce}
          </p>

          {/* ---- one question at a time ---- */}
          {(() => {
            const q = quiz[cur];
            const qi = cur;
            const selected = answers[qi];
            const saved = order[qi];
            // The written order until hydration is over (so the server render
            // matches), the shuffled one after.
            const shown =
              hydrated && saved && saved.length === q.options.length
                ? saved
                : q.options.map((_, i) => i);
            return (
              <div key={qi} className="q mt-7">
                <p className="label">
                  Question {qi + 1} of {n}
                </p>
                <p
                  id={`quiz-q-${qi}`}
                  tabIndex={-1}
                  className="q__text mt-2 outline-none"
                >
                  {undash(q.question)}
                </p>

                <div className="q__opts" role="radiogroup" aria-labelledby={`quiz-q-${qi}`}>
                  {shown.map((oi, pos) => {
                    const isSelected = selected === oi;
                    return (
                      <button
                        // Keyed by the original index, so a reshuffle moves
                        // the button (and the pick, and any focus) with it.
                        key={oi}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        disabled={pending}
                        onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                        className={cn(
                          "opt",
                          // Picked: the ink edge, and the key turns ink so the
                          // choice reads at a glance.
                          isSelected &&
                            "is-picked [&>span:first-child]:bg-ink [&>span:first-child]:text-surface"
                        )}
                      >
                        <span className="opt__key" aria-hidden="true">
                          {String.fromCharCode(65 + pos)}
                        </span>
                        <span>{undash(q.options[oi])}</span>
                        <OptMark />
                      </button>
                    );
                  })}
                </div>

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
                  {nextIdx >= 0 && (
                    <button
                      type="button"
                      disabled={!curAnswered}
                      onClick={() => go(nextIdx)}
                      // Secondary once every question has a pick, when
                      // checking is the main thing left to do.
                      className={cn("btn", showCheck ? "btn--ghost btn--sm" : "btn--ink")}
                    >
                      Next question
                      <Arrow />
                    </button>
                  )}
                  {showCheck && (
                    <button
                      type="button"
                      disabled={!allAnswered || pending || !ready || waiting}
                      aria-busy={pending}
                      onClick={onSubmitQuiz}
                      className="btn btn--go"
                    >
                      {pending
                        ? "Checking…"
                        : waiting
                          ? `Check again in ${shortWait(secondsLeft)}`
                          : "Check my answers"}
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
          })()}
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
