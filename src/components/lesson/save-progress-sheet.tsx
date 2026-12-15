"use client";

import * as React from "react";
import Link from "next/link";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AppleSignInButton } from "@/components/auth/apple-button";
import { GoogleSignInButton } from "@/components/auth/google-button";
import { APPLE_SIGN_IN_ENABLED } from "@/lib/auth-providers";

/**
 * The conversion-hook token for every way out of this sheet. hookSourceFor
 * (src/lib/signup-source.ts) turns it into profiles.source = "Lesson hook",
 * for email sign-up and for Google alike, so a signup from here is counted as
 * one and never as a referral from a username.
 */
const HOOK_REF = "lesson-hook";

/** The base XP the on_lesson_completed trigger pays per migrated lesson; a
 *  streak can add more, never less, hence "at least". */
const XP_PER_LESSON = 10;

/**
 * "You've finished 3 lessons. Save them to an account", the one-time bottom
 * sheet on a guest's done panel.
 *
 * <LessonComplete/> decides WHEN (a guest's third lesson, then not again for
 * 14 days: saveSheetDue in src/lib/guest-progress.ts) and opens it a beat
 * after the done panel lands. This file is only the sheet.
 *
 * Every way in comes back to the lesson (`next`), where <GuestMigration/> in
 * the progress store moves the browser's lessons into the new account and
 * says so in a toast. Logging in to an account that already exists moves
 * them too, so that is offered as well.
 *
 * A Radix dialog, like the phone menu: focus moves in and stays in, Esc and a
 * tap on the dimmed page close it, and the page behind is hidden from screen
 * readers while it is up. Closing it any of those ways, or with "Not now",
 * counts as a dismissal. Focus starts on the sheet itself, so a screen reader
 * hears the title and the sentence first, and a stray Enter can't start a
 * Google sign-in. A phone gets a sheet along the bottom edge (40% of
 * visitors), a wider screen a card floating above the bottom.
 */
export function SaveProgressSheet({
  open,
  count,
  lessonPath,
  onDismiss,
  onClosed,
}: {
  open: boolean;
  /** Lessons this browser has finished as a guest. */
  count: number;
  /** Where every sign-in path returns to. */
  lessonPath: string;
  /** Esc, a tap outside, or "Not now". */
  onDismiss: () => void;
  /** Where focus goes once it has closed. Without it, focus would fall back
   *  to the quiz's "Check my answers", which is gone by then. */
  onClosed?: () => void;
}) {
  const contentRef = React.useRef<HTMLDivElement>(null);
  const encoded = encodeURIComponent(lessonPath);
  const lessons = `${count} lesson${count === 1 ? "" : "s"}`;

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onDismiss();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="palette-backdrop print:hidden" />
        <DialogPrimitive.Content
          ref={contentRef}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            contentRef.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            if (!onClosed) return;
            e.preventDefault();
            onClosed();
          }}
          className={[
            "fixed inset-x-0 bottom-0 z-[61] max-h-[92dvh] overflow-y-auto bg-surface shadow-overlay outline-none print:hidden",
            "rounded-t-[var(--r-l)] border-t border-line px-[22px] pt-7 pb-[max(22px,env(safe-area-inset-bottom))]",
            "sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:w-[min(30rem,calc(100%-48px))] sm:-translate-x-1/2 sm:rounded-[var(--r-l)] sm:border sm:px-7 sm:pb-6",
            "data-[state=open]:animate-[rise_260ms_var(--ease-enter)]",
          ].join(" ")}
        >
          <DialogPrimitive.Title className="h3 text-[24px]">
            You&rsquo;ve finished {lessons}. Save them to an account.
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-2 text-[15px] leading-normal text-muted">
            It&rsquo;s free. They move into your account with the dates you
            earned them, worth at least +{count * XP_PER_LESSON} XP, and your
            progress follows you to any device from then on.
          </DialogPrimitive.Description>

          {/* Apple first and the same size when it is on, as on the sign-up
              form. Both buttons leave for the provider and come back here. */}
          <div className="mt-6 grid gap-3">
            {APPLE_SIGN_IN_ENABLED && (
              <AppleSignInButton next={lessonPath} referrer={HOOK_REF} />
            )}
            <GoogleSignInButton next={lessonPath} referrer={HOOK_REF} />
            <Link
              href={`/signup?next=${encoded}&ref=${HOOK_REF}`}
              className="btn btn--line btn--full"
            >
              Sign up with email
            </Link>
          </div>

          <p className="mt-4 text-[15px] text-muted">
            Already have an account?{" "}
            <Link href={`/login?next=${encoded}`} className="link">
              Log in
            </Link>{" "}
            and they move over too.
          </p>

          {/* The sign-up form's terms line, because Google and Apple make the
              account right here, without passing through that form. */}
          <p className="small mt-3">
            By continuing with {APPLE_SIGN_IN_ENABLED ? "Apple or Google" : "Google"},
            you agree to the{" "}
            <Link href="/terms" className="link">
              Terms of Service
            </Link>
            . LearnFRC has zero tolerance for objectionable content and abuse.
          </p>

          <div className="mt-3 flex justify-center border-t border-line pt-2">
            <button type="button" onClick={onDismiss} className="tlink tlink--muted">
              <span>Not now</span>
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
