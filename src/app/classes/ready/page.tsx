import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CLASS_SENTENCES, classEligibilityDetail } from "@/lib/app/classes";
import { latestParentRequest } from "@/lib/app/class-consent";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/email";
import { PARENT_LIMITS } from "@/lib/classes/config";
import { birthYearOptions, roughWait, safeClassesNext } from "@/lib/classes/consent-rules";
import { usernameStepHref } from "@/lib/usernames";
import { Still } from "@/components/ui/still";
import { Arrow } from "@/components/ui/icons";
import { AgeForm } from "./_age-form";
import { ParentForm } from "./_parent-form";

export const metadata: Metadata = {
  title: "Get ready for live classes",
  description: "A quick step before your first live class on LearnFRC.",
  robots: { index: false, follow: false },
};

/**
 * The steps before a first live class (classes-design.md sections 4, 5 and
 * 5.1): the one question, then the parent or guardian email, then ready. The
 * class page, /apply/teach and the room send people here with ?next= when
 * classEligibility says a step is missing, and it sends them back.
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

  const waiting = detail.state === "waiting_parent" && user ? await latestParentRequest(user) : null;
  const heading =
    detail.state === "needs_age"
      ? "One quick question"
      : detail.state === "needs_parent" || detail.state === "waiting_parent"
        ? "A parent or guardian's OK"
        : detail.state === "ready"
          ? "You're all set"
          : "Live classes";

  return (
    <div className="wrap page">
      <div className="g12 items-start gap-y-12">
        <div className="col-span-6 max-lg:col-span-12">
          <header>
            <h1 className="h1">{heading}</h1>
          </header>

          {/* The age step's checks read this section up to its own closing
              tag, so nothing inside it may be another <section>. */}
          <section data-consent-step={detail.state} className="mt-10">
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

            {detail.state === "needs_parent" && (
              <div className="card">
                <p className="max-w-[58ch] text-[16px] leading-[1.6] text-muted">
                  Every class is recorded and reviewed, so a parent or guardian says OK once before your first
                  one. They get one email that explains it, with a button to decide.
                  {detail.username ? (
                    <>
                      {" "}
                      The email to them will name you as{" "}
                      <span className="font-semibold text-[var(--text)]">@{detail.username}</span>.
                    </>
                  ) : null}
                </p>
                <ParentForm />
              </div>
            )}

            {detail.state === "waiting_parent" && (
              <>
                <Card title="Waiting for your parent or guardian">
                  <p>
                    We emailed {waiting?.parentEmail ?? "them"}. The button in it works for{" "}
                    {PARENT_LIMITS.tokenDays} days.
                  </p>
                  <p>
                    {waiting && waiting.resendWaitMs > 0
                      ? `You can send it to the same address again in ${roughWait(waiting.resendWaitMs)}, or use a different address now.`
                      : "If it didn't arrive, ask them to check their spam folder, then send it again."}
                  </p>
                  <p className="text-muted">
                    You can sign up for a class already. Joining one opens once they say OK.
                  </p>
                </Card>
                <div className="mt-6 border-t border-line pt-6">
                  <ParentForm again initialEmail={waiting?.parentEmail ?? ""} />
                </div>
              </>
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
              <Card title="Your parent or guardian said OK">
                <p>You can sign up for live classes and join them. Before every class you&rsquo;ll see the recording notice.</p>
                <Link href={next ?? "/classes"} className="btn btn--go mt-3 self-start">
                  {next ? "Back to where you were" : "Find a class"}
                  <Arrow />
                </Link>
              </Card>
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

        {/* A still beside the step at 1024 and up, never under it. */}
        <div className="col-span-5 col-start-8 max-lg:hidden">
          <Still name="robotWithPhone" ratio="4 / 5" sizes="(min-width: 1024px) 36vw, 1px" />
        </div>
      </div>
    </div>
  );
}
