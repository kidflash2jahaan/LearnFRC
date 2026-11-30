import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/email";
import { classesVisible } from "@/lib/classes/config";
import { CLASS_LIMITS } from "@/lib/classes/constants";
import { COORDINATOR } from "@/lib/classes/coordinator";
import { TEACHER_CODE } from "@/lib/classes/notice";
import { canApplyIn, type TeachApplyMode } from "@/lib/classes/teacher-rules";
import { teachDraftKey } from "@/lib/classes/teach-draft";
import { loadTeachApplyState, type TeachApplyState } from "@/lib/app/class-teachers";
import { scheduleTopicOptions } from "@/lib/app/classes-teaching";
import { SIGNED_IN_VERSION_IN_PAGE } from "@/lib/signed-in-routes";
import { usernameStepHref } from "@/lib/usernames";
import { BioContactLine } from "@/components/classes/bio-contact-line";
import { TeachForm } from "./_teach-form";
import { DropTeachDraft } from "./_drop-draft";
import { WithdrawTeachForm } from "./_withdraw-form";
import { CodeAgreeForm } from "./_code-form";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow, CheckCircle } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { Still } from "@/components/ui/still";

export const metadata: Metadata = {
  title: "Teach a live class",
  description:
    "Experienced FRC students teach short, free live classes on LearnFRC lessons to other FRC students. Every class is recorded on video and reviewed. Apply to teach.",
  alternates: { canonical: "/apply/teach" },
};

// Per viewer, and a 404 while classes are hidden: never prerendered, so the
// hidden 404 can't outlive the switch being turned on.
export const dynamic = "force-dynamic";

/**
 * Applying to teach live classes (classes-design.md sections 2, 3.1 and 11).
 *
 * Hidden (404) until live classes are visible: both switches (section 1).
 *
 * Someone who already teaches is sent to /classes/teaching, their own page
 * (SIGNED_IN_VERSION_IN_PAGE, src/lib/signed-in-routes.ts).
 *
 * What the role is, what it needs, then where you stand. Teaching is the
 * only role LearnFRC takes applications for (/apply sends people here while
 * classes are visible). Where you stand comes from loadTeachApplyState
 * (src/lib/app/class-teachers.ts), the same answer the app's
 * GET /api/app/apply gives in `roles`.
 *
 * Ages: the age question lives at /classes/ready and stays neutral, so this
 * page doesn't print the age range (or the code, whose first line states it)
 * to anyone who hasn't answered it yet. Once the answer is stored, the
 * requirements say 13 to 17 plainly.
 *
 * Teachers need at least one full FRC season (FULL_SEASON_SENTENCE in
 * src/lib/classes/teacher-rules.ts): the form asks it first, and the server
 * refuses without it.
 *
 * Nothing here promises that an adult sits in on a first class. Every class,
 * the first included, is recorded on video and reviewed afterwards.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** `2026-09-22T23:13:50Z` to `Sep 22, 2026`, in UTC, as /apply does. */
function day(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/** The apply section's heading, and the short line under it, for each state. */
const HEADS: Record<TeachApplyMode, { title: string; slug: string }> = {
  hidden: { title: "Not open yet", slug: "check back soon" },
  "signed-out": { title: "Applying needs an account", slug: "free, and it takes a minute" },
  "no-handle": { title: "Choose your username first", slug: "one step, then back here" },
  "needs-age": { title: "One quick question first", slug: "asked once" },
  "device-blocked": { title: "Not available here", slug: "live classes" },
  adult: { title: "Live classes are for students", slug: "lessons are all still yours" },
  "parent-declined": { title: "Your parent or guardian said no", slug: "live classes" },
  suspended: { title: "Your teaching is paused", slug: "nothing to apply for" },
  "code-outdated": { title: "The teacher code changed", slug: "agree again to keep teaching" },
  teacher: { title: "You’re a teacher", slug: "nothing to apply for" },
  pending: { title: "Your application", slug: "waiting on a decision" },
  again: { title: "Apply again", slug: "about 30 to 45 minutes, saves as you go" },
  new: { title: "Apply", slug: "about 30 to 45 minutes, saves as you go" },
};

/** One state card: a sentence or two, and its controls. */
function StateCard({ children }: { children: ReactNode }) {
  return <div className="card mt-6">{children}</div>;
}

const body = "max-w-[60ch] text-[16px] leading-[1.6]";

/** "free, and it takes a minute" to "Free, and it takes a minute". */
function upper(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Modes where this account's draft has no use: sent (from this device or
 * another), already teaching, or unable to apply. The page deletes the draft
 * on this device when it shows one of them. A teacher never sees this page
 * (they go to /classes/teaching, which deletes it too).
 */
const NO_DRAFT_MODES: TeachApplyMode[] = ["pending", "code-outdated", "suspended", "adult", "parent-declined"];

/** What still stands between an applicant or teacher and their first class. */
function BeforeYouSchedule({ state }: { state: TeachApplyState }) {
  const items: ReactNode[] = [];
  if (state.parentStep === "not_asked" || state.parentStep === "waiting") {
    items.push(
      <li key="parent">
        A parent or guardian says OK once, by email.{" "}
        {state.parentStep === "waiting" ? (
          "You've asked; it's waiting on their answer."
        ) : (
          <Link href="/classes/ready" className="link">
            Ask them
          </Link>
        )}
      </li>
    );
  }
  if (state.parentStep === "declined") {
    items.push(
      <li key="declined">
        Your parent or guardian didn&rsquo;t OK live classes, so you can&rsquo;t schedule one. If that&rsquo;s
        changed, write to{" "}
        <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="link">
          {PUBLIC_CONTACT_EMAIL}
        </a>
        .
      </li>
    );
  }
  if (state.bioHasContact) {
    items.push(
      <li key="bio">
        <BioContactLine />
      </li>
    );
  }
  if (items.length === 0) return null;
  return (
    <div className="well mt-5">
      <p className="font-medium">Before you can schedule a class</p>
      <div className="prose mt-2 text-[15px]"><ul>{items}</ul></div>
    </div>
  );
}

export default async function TeachApplyPage() {
  if (!(await classesVisible())) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const state = await loadTeachApplyState(user);
  if (state.mode === "hidden") notFound();
  // Someone who already teaches goes to their teaching page
  // (src/lib/signed-in-routes.ts). Suspended teachers and ones who need to
  // agree to a new code stay here, because this page explains those.
  if (state.mode === "teacher") redirect(SIGNED_IN_VERSION_IN_PAGE["/apply/teach"]);

  const mode = state.mode;
  const head = HEADS[mode];
  // The age range and the code are printed only once the age is known.
  const ageKnown = state.ageBand !== null;
  // Modules and their lessons, for the module picker and the sample lesson.
  const groups = canApplyIn(mode) ? await scheduleTopicOptions() : [];
  const closed =
    state.application?.status === "rejected" || state.application?.status === "withdrawn"
      ? state.application
      : null;

  return (
    <div className="wrap page">
      <section className="enter split items-center">
        <div className="split__text">
          <EnterTitle className="h1">Teach a live class</EnterTitle>
          <p className="lead mt-6" data-enter-item="1">
            Experienced FRC students teach short live classes on LearnFRC lessons, to other FRC students.
            It&rsquo;s free for everyone, it runs on learnfrc.com, and every class is recorded on video and
            reviewed afterwards.
          </p>
          <div className="mt-9" data-enter-item="2">
            <a href="#apply" className="btn btn--go">
              Go to the application
              <Arrow />
            </a>
          </div>
        </div>
        <div className="split__ui" data-enter-media>
          <div data-enter-photo>
            <Still name="robotWithPhone" ratio="4 / 3" preload sizes="(min-width: 1024px) 40vw, 100vw" />
          </div>
        </div>
      </section>

      <section aria-labelledby="what" className="mt-[clamp(72px,9vw,128px)]">
        <h2 id="what" className="h2">
          What teachers do
        </h2>
        <dl className="mt-10 border-t border-line">
          {[
            {
              term: "Pick a topic",
              text: `Schedule a class on a LearnFRC lesson or module you know well: ${CLASS_LIMITS.minDurationMinutes} to ${CLASS_LIMITS.maxDurationMinutes} minutes, up to ${CLASS_LIMITS.maxCapacity} students, 2 hours to ${CLASS_LIMITS.scheduleMaxAheadDays} days ahead.`,
            },
            {
              term: "Teach it live",
              text: "Classes run in LearnFRC’s own video rooms on learnfrc.com. Your camera is optional, and students’ cameras stay off. You can mute anyone, and remove anyone who breaks the rules.",
            },
            {
              term: "Keep it in the class",
              text: "Everyone in a class sees each other’s LearnFRC usernames. There’s no private messaging, and the class chat won’t send links outside LearnFRC and the docs, @handles, emails, phone numbers or other apps’ usernames. That includes your messages.",
            },
            {
              term: "After the class",
              text: `Every class, your first one included, is recorded on video and transcribed, and LearnFRC reviews it. Classes LearnFRC approves count toward an hours letter signed by ${COORDINATOR.name}, our volunteer coordinator.`,
            },
          ].map((j) => (
            <div key={j.term} className="g12 gap-y-2 border-b border-line py-6">
              <dt className="h4 col-span-4 max-lg:col-span-12">{j.term}</dt>
              <dd className="col-span-7 col-start-6 max-w-[64ch] text-[16px] leading-[1.6] text-muted max-lg:col-span-12 max-lg:col-start-1">
                {j.text}
              </dd>
            </div>
          ))}
        </dl>

        <div className="g12 mt-8">
          <div className="well col-span-7 col-start-6 max-lg:col-span-12 max-lg:col-start-1">
            <p className="font-medium">Hours, honestly</p>
            <p className="mt-1.5">
              Check your school&rsquo;s rules first. Some schools don&rsquo;t count online service, some need a
              registered nonprofit, and some want an adult present at every session. LearnFRC is an
              independent, student-run project, not a registered nonprofit, and an adult isn&rsquo;t present at
              every class. Misreporting hours means removal from teaching and withdrawn letters.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="need" className="g12 mt-[clamp(72px,9vw,128px)]">
        <h2 id="need" className="h2 col-span-4 max-lg:col-span-12">
          What you need
        </h2>
        <ul className="col-span-7 col-start-6 grid gap-4 max-lg:col-span-12 max-lg:col-start-1 max-lg:mt-8">
          {[
            "A LearnFRC account with a username.",
            "At least one full FRC season: a build season and at least one official event. FTC or FLL experience is welcome, but it doesn’t count on its own.",
            ageKnown
              ? "To be 13 to 17. Live classes are for students, teachers included."
              : "To answer one quick question about your age. We ask once.",
            "A parent or guardian’s OK, once, by email. You can apply before they answer; you can’t schedule a class until they say OK.",
            `To agree to the teacher code${ageKnown ? ", below" : ""}.`,
            "About 30 to 45 minutes for the application. It saves on this device as you go.",
          ].map((line) => (
            <li key={line} className="flex items-start gap-3 text-[16px] leading-[1.55]">
              <CheckCircle className="mt-0.5 size-5 shrink-0 text-go-ink" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="apply" className="mt-[clamp(72px,9vw,128px)] border-t border-line pt-[clamp(48px,6vw,72px)]">
        <div className="max-w-[760px]">
          <h2 id="apply" className="h2">
            {head.title}
          </h2>
          <p className="lead mt-3">{upper(head.slug)}</p>

          {mode === "signed-out" && (
            <StateCard>
              <p className={body}>
                An application is tied to your LearnFRC account and your username. An account is free and
                takes a minute.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
                <Link href="/login?next=/apply/teach" className="btn btn--go">
                  Sign in and apply
                </Link>
                <span className="small">
                  No account yet?{" "}
                  <Link href="/signup?next=/apply/teach" className="link">
                    Make one
                  </Link>
                  , it&rsquo;s free and it comes straight back here.
                </span>
              </div>
            </StateCard>
          )}

          {mode === "no-handle" && (
            <StateCard>
              <p className={body}>
                Everyone in a class sees your username, and it&rsquo;s how the reviewer knows who applied.
                Choose the one your students will see, or keep the one you have, and you&rsquo;ll come
                straight back here.
              </p>
              <Link href={usernameStepHref("/apply/teach")} className="btn btn--go mt-6">
                Choose your username
              </Link>
            </StateCard>
          )}

          {mode === "needs-age" && (
            <StateCard>
              <p className={body}>
                Before you apply, answer one quick question. We ask once, so we know whether a parent or
                guardian needs to say OK.
              </p>
              <Link href="/classes/ready?next=/apply/teach" className="btn btn--go mt-6">
                Answer it
              </Link>
            </StateCard>
          )}

          {mode === "device-blocked" && (
            <StateCard>
              <p className={body}>
                Live classes aren&rsquo;t available on this device. If that&rsquo;s a mistake, a parent or guardian
                can write to{" "}
                <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="link">
                  {PUBLIC_CONTACT_EMAIL}
                </a>
                .
              </p>
            </StateCard>
          )}

          {mode === "adult" && (
            <StateCard>
              <p className={body}>
                Live classes are for students 13 to 17, teachers included. Lessons are all still yours.
              </p>
            </StateCard>
          )}

          {mode === "parent-declined" && (
            <StateCard>
              <p className={body}>
                Your parent or guardian didn&rsquo;t OK live classes, so you can&rsquo;t apply to teach. If
                that&rsquo;s changed, write to{" "}
                <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="link">
                  {PUBLIC_CONTACT_EMAIL}
                </a>
                .
              </p>
            </StateCard>
          )}

          {mode === "suspended" && (
            <StateCard>
              <p className={body}>
                Your teaching on LearnFRC is paused, and your upcoming classes were canceled. Your account and
                your lessons aren&rsquo;t affected. If you have questions, write to{" "}
                <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="link">
                  {PUBLIC_CONTACT_EMAIL}
                </a>
                .
              </p>
            </StateCard>
          )}

          {mode === "code-outdated" && state.teacher && (
            <StateCard>
              <p className={body}>
                The teacher code changed since you agreed to it. Read it and agree again before you schedule
                your next class.
              </p>
              <CodeAgreeForm codeVersion={state.codeVersion} />
            </StateCard>
          )}

          {mode === "pending" && state.application && (
            <>
              <StateCard>
                <p className="label flex items-center gap-2.5">
                  <Led on size="sm" />
                  Sent {day(state.application.createdAt) ?? "recently"}
                </p>
                <p className="h4 mt-3">It&rsquo;s on the desk, waiting to be read.</p>
                <p className={`${body} mt-2 text-muted`}>
                  You&rsquo;ll get an email either way, and this page says where it stands until then.
                </p>
                <WithdrawTeachForm />
              </StateCard>
              <BeforeYouSchedule state={state} />
            </>
          )}

          {canApplyIn(mode) && state.username && (
            <>
              {closed && (
                <div className="card mt-6">
                  <p>
                    <span className="chip">
                      {closed.status === "withdrawn"
                        ? `Withdrawn ${day(closed.reviewedAt) ?? "earlier"}`
                        : `Turned down ${day(closed.reviewedAt) ?? "earlier"}`}
                    </span>
                  </p>
                  <p className={`${body} mt-3`}>
                    {closed.status === "withdrawn"
                      ? "You pulled that one back before it was decided. You can send another whenever you like."
                      : state.previousAnswers
                        ? "That one was turned down, which isn’t a permanent answer. Your last answers are filled in below. Read what the reviewer wrote, change what needs changing, and send it again."
                        : "That one was turned down, which isn’t a permanent answer. Read what the reviewer wrote, change what needs changing, and send it again."}
                  </p>
                  {closed.reviewNote && (
                    <div className="well mt-4">
                      <p className="label">What the reviewer wrote back</p>
                      <p className="mt-1.5 whitespace-pre-line">{closed.reviewNote}</p>
                    </div>
                  )}
                </div>
              )}
              <BeforeYouSchedule state={state} />
              <div className="mt-8">
                <TeachForm
                  username={state.username}
                  teamNumber={state.teamNumber}
                  teamRole={state.teamRoleLabel}
                  again={!!closed}
                  groups={groups}
                  codeVersion={state.codeVersion}
                  draftKey={teachDraftKey(user?.id ?? "")}
                  previous={state.previousAnswers}
                  thisYear={new Date().getUTCFullYear()}
                />
              </div>
            </>
          )}
          {user && NO_DRAFT_MODES.includes(mode) ? <DropTeachDraft userId={user.id} /> : null}
        </div>
      </section>

      {ageKnown && !canApplyIn(mode) && mode !== "code-outdated" ? (
        <section aria-labelledby="code" className="mt-[clamp(72px,9vw,128px)]">
          <div className="max-w-[760px]">
            <h2 id="code" className="h2">
              The teacher code
            </h2>
            <div className="prose mt-8 text-[17px]">
              <ul>
                {TEACHER_CODE.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      <p className="small mt-[clamp(56px,7vw,96px)] max-w-[68ch] border-t border-line pt-6">
        Just want to take a class? See{" "}
        <Link href="/classes" className="link">
          live classes
        </Link>
        . Questions about teaching go to{" "}
        <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="link">
          {PUBLIC_CONTACT_EMAIL}
        </a>
        .
      </p>
    </div>
  );
}
