import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CLASS_SENTENCES, classEligibilityDetail } from "@/lib/app/classes";
import { latestParentRequest, type StudentParentRequest } from "@/lib/app/class-consent";
import { teachesOrApplied } from "@/lib/app/class-teachers";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/email";
import { PARENT_LIMITS } from "@/lib/classes/config";
import { birthYearOptions, roughWait, safeClassesNext } from "@/lib/classes/consent-rules";
import { usernameStepHref } from "@/lib/usernames";
import { Arrow } from "@/components/ui/icons";
import { AgeForm } from "./_age-form";
import { AttestForm } from "./_attest-form";
import { ParentForm } from "./_parent-form";

export const metadata: Metadata = {
  title: "Get ready for live classes",
  description: "A quick step before your first live class on LearnFRC.",
  robots: { index: false, follow: false },
};

/**
 * The steps before a first live class (classes-design.md sections 4, 5 and
 * 5.1): the one question, then the parent step, then ready. The class page,
 * /apply/teach and the room send people here with ?next= when
 * classEligibility says a step is missing, and it sends them back.
 *
 * THE PARENT STEP (since Dec 1). Students tick one box saying a parent or
 * guardian knows (AttestForm), which opens classes for them at once.
 * Teachers still need the parent's OK by email before they schedule, so the
 * email form (ParentForm) shows under "Teaching a class?" for anyone who
 * teaches, has applied, or came here from a teaching page, until that OK is
 * in. A pending email never blocks the box.
 *
 * THE AGE STEP SAYS NOTHING ABOUT AGES. Per the FTC's COPPA FAQ the question
 * is neutral: two empty selects, no default, no cutoff and no hint of what
 * any answer does. Everything this page prints while the state is
 * `needs_age` is checked for that (scripts/classes/checks/consent.check.ts).
 * The other states can be plain about it, because the answer is in.
 *
 * Server Component. The two forms are the client leaves.
 */

type Search = { next?: string };

/** One step of the setup: a heading, a few plain lines and its one action. A div, never a section (see the age step). */
function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="card">
      <h2 className="h3">{title}</h2>
      <div className="mt-3 flex max-w-[58ch] flex-col gap-3 text-[16px] leading-[1.6]">{children}</div>
    </div>
  );
}

/** Where the next link points to a teaching page, so the parent email step is the one they came for. */
function teachingNext(next: string | null): boolean {
  return !!next && /^\/(?:apply\/teach|classes\/teaching)(?:[/?#]|$)/.test(next);
}

/**
 * The teacher's parent step: the email, or the wait on it. Only for someone
 * who teaches or wants to, while the parent's OK by email isn't in.
 */
function TeachingParentStep({
  waiting,
  username,
}: {
  waiting: StudentParentRequest | null;
  username: string | null;
}) {
  return (
    <div className="mt-10 border-t border-line pt-8">
      <h2 className="h3">Teaching a class?</h2>
      <div className="mt-3 flex max-w-[58ch] flex-col gap-3 text-[16px] leading-[1.6]">
        {waiting ? (
          <>
            <p>
              We emailed {waiting.parentEmail}. The button in it works for {PARENT_LIMITS.tokenDays} days. You can
              schedule a class once they say OK.
            </p>
            <p className="text-muted">
              {waiting.resendWaitMs > 0
                ? `You can send it to the same address again in ${roughWait(waiting.resendWaitMs)}, or use a different address now.`
                : "If it didn't arrive, ask them to check their spam folder, then send it again."}
            </p>
          </>
        ) : (
          <p className="text-muted">
            Teachers need a parent or guardian&rsquo;s OK by email before they can schedule a class. They get one
            email that explains it, with a button to decide.
            {username ? (
              <>
                {" "}
                The email to them will name you as{" "}
                <span className="font-semibold text-[var(--text)]">@{username}</span>.
              </>
            ) : null}
          </p>
        )}
      </div>
      <ParentForm again={!!waiting} initialEmail={waiting?.parentEmail ?? ""} />
    </div>
  );
}

export default async function ClassesReadyPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { next: rawNext } = await searchParams;
  const next = safeClassesNext(rawNext);
  const here = `/classes/ready${next ? `?next=${encodeURIComponent(next)}` : ""}`;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const detail = await classEligibilityDetail(user);
  if (detail.state === "hidden") notFound();

  // The parent email is the teacher's step now: shown to anyone who teaches,
  // has applied, or came here from a teaching page, until the OK is in.
  const teacherNeedsParent = detail.teacherState === "needs_parent" || detail.teacherState === "waiting_parent";
  const [waiting, teaching] = await Promise.all([
    detail.teacherState === "waiting_parent" && user ? latestParentRequest(user) : Promise.resolve(null),
    teacherNeedsParent && user ? (teachingNext(next) ? Promise.resolve(true) : teachesOrApplied(user.id)) : Promise.resolve(false),
  ]);
  // Came from a teaching page, cleared as a student but still waiting on the
  // parent's OK by email: going back would only ask for that OK again.
  const teachStepLeft = detail.state === "ready" && teacherNeedsParent && teachingNext(next);
  const heading =
    detail.state === "needs_age"
      ? "One quick question"
      : detail.state === "needs_parent" || detail.state === "waiting_parent" || teachStepLeft
        ? "One more step"
        : detail.state === "ready"
          ? "You’re all set"
          : "Live classes";
  const backTo = next && !teachStepLeft ? next : null;

  return (
    <div className="wrap page">
      {/* A split: the heading on the left, the step's card on the right (the
          card keeps its six columns), so the right half is never empty.
          Stacks under 1024, heading first. */}
      <div className="split split--wide">
        <header className="split__text">
          <h1 className="h1">{heading}</h1>
        </header>

        <div className="split__ui">
          {/* The age step's checks read this section up to its own closing
              tag, so nothing inside it may be another <section>. */}
          <section data-consent-step={detail.state}>
            {detail.state === "signed_out" && (
              <Card title="Classes need a LearnFRC account">
                <p>Sign in, and this page picks up where you left off.</p>
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
                  <Link href={`/login?next=${encodeURIComponent(here)}`} className="btn btn--go">
                    Sign in
                    <Arrow />
                  </Link>
                  <span className="hint">
                    No account yet?{" "}
                    <Link href={`/signup?next=${encodeURIComponent(here)}`} className="link">
                      Make one
                    </Link>
                    , it&rsquo;s free.
                  </span>
                </div>
              </Card>
            )}

            {detail.state === "needs_handle" && (
              <Card title="Choose your username">
                <p>{CLASS_SENTENCES.needsHandle}</p>
                {/* The step comes back here, and this page picks up at the next step. */}
                <Link href={usernameStepHref(here)} className="btn btn--go mt-3 self-start">
                  Choose your username
                  <Arrow />
                </Link>
              </Card>
            )}

            {detail.state === "device_blocked" && (
              <Card title="Not on this device">
                <p>{CLASS_SENTENCES.deviceBlocked}</p>
              </Card>
            )}

            {detail.state === "needs_age" && (
              <div className="card">
                <AgeForm years={birthYearOptions()} />
              </div>
            )}

            {detail.state === "adult" && (
              <Card title="Classes aren't open to you">
                <p>{CLASS_SENTENCES.adult}</p>
                <Link href="/guides" className="btn btn--line mt-3 self-start">
                  Back to the lessons
                </Link>
              </Card>
            )}

            {(detail.state === "needs_parent" || detail.state === "waiting_parent") && (
              <div className="card">
                <h2 className="h3">Your parent or guardian knows</h2>
                <p className="mt-3 max-w-[58ch] text-[16px] leading-[1.6] text-muted">
                  Every class is recorded on video and reviewed by LearnFRC. Before your first one, make sure a
                  parent or guardian knows you&rsquo;re taking live classes, then tick the box. Classes open for
                  you right away.
                </p>
                <AttestForm />
                {waiting && !teaching ? (
                  <p className="hint mt-6">
                    We also emailed {waiting.parentEmail}. You don&rsquo;t have to wait for their answer to join a
                    class.
                  </p>
                ) : null}
              </div>
            )}

            {detail.state === "parent_declined" && (
              <Card title="Classes are closed for this account">
                <p>{CLASS_SENTENCES.parentDeclined}</p>
                <Link href="/guides" className="btn btn--line mt-3 self-start">
                  Back to the lessons
                </Link>
              </Card>
            )}

            {detail.state === "ready" && (
              <Card
                title={
                  detail.clearedBy === "parent" ? "Your parent or guardian said OK" : "You’re set for live classes"
                }
              >
                <p>You can sign up for live classes and join them. Before every class you&rsquo;ll see the recording notice.</p>
                {teachStepLeft ? (
                  <p className="text-muted">To teach, you still need a parent or guardian&rsquo;s OK by email, below.</p>
                ) : null}
                <Link
                  href={backTo ?? "/classes"}
                  className={`btn ${teachStepLeft ? "btn--line" : "btn--go"} mt-3 self-start`}
                >
                  {backTo ? "Back to where you were" : "Find a class"}
                  <Arrow />
                </Link>
              </Card>
            )}

            {teaching && (detail.state === "ready" || detail.state === "needs_parent" || detail.state === "waiting_parent") && (
              <TeachingParentStep waiting={waiting} username={detail.username} />
            )}
          </section>

          {detail.state !== "needs_age" && (
            <p className="hint mt-10">
              Questions about live classes? Write to{" "}
              <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="link">
                {PUBLIC_CONTACT_EMAIL}
              </a>
              .
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
