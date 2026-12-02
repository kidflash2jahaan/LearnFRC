import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import {
  loadTeacherDesk,
  type DeskTeacher,
  type DeskTeacherApplication,
} from "@/lib/app/class-teachers";
import { PARENT_STEP_WORDS, TEACH_ANSWERS } from "@/lib/classes/teacher-rules";
import { CollapsiblePanel } from "@/components/admin/collapsible-panel";
import { AdminLocked, DeskHead, Meta, Said, sentence } from "@/components/admin/desk";
import { EmptyState } from "@/components/ui/empty-state";
import { ArrowOut, Caret } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { DecisionControls } from "./_decision-controls";
import { LetterNameControls, SuspendControls } from "./_teacher-controls";

export const metadata: Metadata = {
  title: "Teachers",
  robots: { index: false, follow: false },
};

/**
 * The teacher desk (classes-design.md section 7.6): pending applications
 * with everything the applicant wrote, their age group and parent status.
 * Each shows what its own form asked: the short form (since Dec 1: seasons,
 * roles, one idea explained, one situation), the long second form (every
 * answer it had, modules and class plan included) or the first form;
 * an experience check box per application (every season with The Blue
 * Alliance and FRC Events links, the soft flags, the reference), the answers
 * grouped with word counts, and a folded scoring guide; Accept (needs the
 * "I checked their seasons" tick; copies the name to the locked letter name;
 * never offered on a first-form application) and Reject; current
 * teachers with their classes and approved minutes, Suspend, Unsuspend and
 * "Change letter name" (super admins, with a note).
 *
 * Open to super admins and the safety lead (loadTeacherDesk checks).
 * Deciding applications and changing letter names are super admins' only;
 * the safety lead sees the desk and can suspend.
 *
 * Works while classes are hidden, like the rest of /admin/classes, so
 * applications can be read before launch. No `dynamic` export: the session
 * read makes the route dynamic already.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function utcDay(iso: string | null): string {
  if (!iso) return "not recorded";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "not recorded";
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

function timeAgo(iso: string): string {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

/** 135 to "2h 15m". */
function minutesWord(n: number): string {
  if (n < 60) return `${n}m`;
  return `${Math.floor(n / 60)}h ${n % 60}m`;
}

function Answer({ label, text, words }: { label: string; text: string; words?: number }) {
  return (
    <Said
      label={sentence(label)}
      extra={words != null ? <span className="font-medium text-[var(--text)] tabular-nums">{words} words</span> : null}
    >
      {text}
    </Said>
  );
}

/** A group of answers under one heading. */
function AnswerGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0 border-t border-line pt-5">
      <h4 className="h4">{title}</h4>
      <div className="mt-4 grid gap-5">{children}</div>
    </div>
  );
}

/** The scoring guide, folded above the list (spec section 5). */
function HowToScore() {
  return (
    <details className="group well mb-6 max-w-[72ch]">
      <summary className="disclosure min-h-11 gap-3">
        How to score one
        <Caret />
      </summary>
      <div className="mt-2 grid gap-2.5 pb-1 text-[15px] leading-relaxed">
        <p>
          Score three things 0 to 2. Experience: the events check out and what they ticked fits their seasons.
          Explanation: it&rsquo;s correct, starts from what a rookie already knows, and ends with a real check
          question. Judgment: the situation stays in the class, protects the student who shared their school, and
          follows the code.
        </p>
        <p>
          Accept when the seasons check out, the explanation is correct, judgment scores 2, and the total is 5 or
          more out of 6.
        </p>
        <p>
          Any one of these is a no: agreeing to a DM or another app, asking for or sharing contact details, or
          treating the code as optional.
        </p>
        <p>
          Older long-form applications also have a class plan, a second situation and why they want to teach.
          Read them, but score the same three things. Making up an answer for a student in that second situation
          is still a no.
        </p>
        <p>When you turn someone down, give one concrete thing to change. They can apply again.</p>
      </div>
    </details>
  );
}

/**
 * The first thing in an entry: every season with the two places to check
 * it, the soft flags, and the reference (emailed only when the event results
 * can't confirm the seasons, and only to ask whether they were on the team).
 */
function ExperienceCheck({ app }: { app: DeskTeacherApplication }) {
  return (
    <div className="well mt-5 max-w-[76ch]">
      <h4 className="font-medium">Experience check</h4>
      {app.seasons.length ? (
        <ul className="mt-3 grid gap-3">
          {app.seasons.map((s) => (
            <li key={s.year} className="min-w-0 text-[15px] leading-snug">
              <span className="font-medium">
                {s.year}, team {s.team}
              </span>
              <span className="break-words text-muted">: {s.events}</span>
              <span className="mt-1 flex flex-wrap gap-x-5">
                <a href={s.tbaUrl} className="tlink tlink--go nudge text-[14px]" target="_blank" rel="noopener noreferrer">
                  <span>The Blue Alliance</span>
                  <ArrowOut />
                </a>
                <a href={s.frcEventsUrl} className="tlink tlink--go nudge text-[14px]" target="_blank" rel="noopener noreferrer">
                  <span>FRC Events</span>
                  <ArrowOut />
                </a>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2">No seasons listed.</p>
      )}
      {app.flags.length ? (
        <ul className="mt-4 flex flex-wrap gap-2">
          {app.flags.map((f) => (
            <li key={f} className="chip chip--stop">
              {sentence(f)}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-4">
        <span className="label">Reference: </span>
        {app.referenceName || app.referenceEmail ? (
          <>
            {app.referenceName}
            {app.referenceEmail ? (
              <>
                {", "}
                <a
                  // Encoded, so an address can't add a recipient or a header
                  // (the server also refuses URL characters in it).
                  href={`mailto:${encodeURIComponent(app.referenceEmail).replace(/%40/g, "@")}?subject=${encodeURIComponent("Checking a LearnFRC teacher application")}`}
                  className="link break-all"
                >
                  {app.referenceEmail}
                </a>
              </>
            ) : null}
          </>
        ) : (
          "none given"
        )}
      </p>
    </div>
  );
}

function ApplicationEntry({ app, canDecide }: { app: DeskTeacherApplication; canDecide: boolean }) {
  const handle = app.username ? `@${app.username}` : "this account";
  const firstForm = app.formVersion == null;
  // The second form (Nov 9 to Dec 1) asked more than the short one does now.
  const longForm = app.formVersion === 2;
  const years = [...app.seasons].map((s) => s.year).sort((a, b) => a - b);
  return (
    <li className="py-8 first:pt-0 last:pb-0">
      <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
        <span className="min-w-0 max-w-full truncate text-[18px] font-medium">
          {app.username ? `@${app.username}` : "No username"}
        </span>
        {firstForm ? <span className="chip chip--line">First form: no season check</span> : null}
        {longForm ? <span className="chip chip--line">Older long form</span> : null}
      </p>
      <Meta className="mt-1">
        <span className="whitespace-nowrap">Age {app.ageBand ?? "not answered"}</span>
        <span className="whitespace-nowrap">{sentence(PARENT_STEP_WORDS[app.parentStep])}</span>
        <span className="whitespace-nowrap">Team {app.teamNumber ?? "not given"}</span>
        <span className="min-w-0 max-w-full truncate">{app.teamRoleLabel}</span>
        <span className="whitespace-nowrap">Came in {timeAgo(app.createdAt)}</span>
      </Meta>
      {!firstForm ? (
        <p className="small mt-1 min-w-0 break-words">
          {app.seasons.length} FRC {app.seasons.length === 1 ? "season" : "seasons"} ({years.join(", ")}), team{" "}
          {app.seasons[0]?.team ?? "not given"}
          {app.roles.length ? `, ${app.roles.join(", ")}` : ""}
        </p>
      ) : null}
      {app.parentSameNetwork || app.bioHasContact || !app.codeCurrent ? (
        <ul className="mt-3 grid gap-1.5 text-[15px]">
          {app.parentSameNetwork ? (
            <li className="flex items-start gap-2.5">
              <Led on tone="stop" size="sm" className="mt-[7px]" />
              Parent OK decided from the student&rsquo;s own network, which families and schools often share
            </li>
          ) : null}
          {app.bioHasContact ? (
            <li className="flex items-start gap-2.5">
              <Led on tone="stop" size="sm" className="mt-[7px]" />
              Bio has contact details (they&rsquo;ll be asked to remove them before scheduling)
            </li>
          ) : null}
          {!app.codeCurrent ? (
            <li className="flex items-start gap-2.5 text-muted">
              <Led size="sm" className="mt-[7px]" />
              Agreed to code version {app.codeVersion}; they&rsquo;ll agree to the new one before scheduling
            </li>
          ) : null}
        </ul>
      ) : null}

      {!firstForm ? <ExperienceCheck app={app} /> : null}

      <div className="mt-6 grid gap-5">
        <div className="min-w-0">
          <p className="label">Name for hours letters, locked on accept</p>
          <p className="mt-1 text-[18px] font-medium">{app.legalName}</p>
        </div>

        {firstForm ? (
          <>
            <Answer label={"Topics they’d teach"} text={app.topics} />
            {app.pickedTopics.length ? <PickedTopics app={app} /> : null}
            {app.experience ? <Answer label="FRC experience" text={app.experience} /> : null}
            {app.samplePlan ? <Answer label={"How they’d teach one lesson"} text={app.samplePlan} /> : null}
            {app.availability ? <Answer label="Availability" text={app.availability} /> : null}
            {app.referenceName || app.referenceEmail ? (
              <Answer
                label="Adult reference"
                text={[app.referenceName, app.referenceEmail].filter(Boolean).join(", ")}
              />
            ) : null}
          </>
        ) : (
          <>
            <AnswerGroup title="Experience">
              {app.roles.length ? <Answer label="What they worked on" text={app.roles.join(", ")} /> : null}
              {app.experience ? (
                <Answer
                  label={TEACH_ANSWERS.experience.label}
                  text={app.experience}
                  words={app.wordCounts.experience}
                />
              ) : null}
              {app.otherPrograms ? <Answer label="Other robotics programs" text={app.otherPrograms} /> : null}
            </AnswerGroup>

            <AnswerGroup title={longForm ? "The lesson" : "The explanation"}>
              {app.teachingIdea ? <Answer label="The idea they explain" text={app.teachingIdea} /> : null}
              {app.pickedTopics.length ? <PickedTopics app={app} /> : null}
              {longForm ? (
                <div className="min-w-0">
                  <p className="label">Sample lesson</p>
                  {app.sampleLesson ? (
                    <p className="mt-1 text-[16px]">
                      <a href={app.sampleLesson.url} className="link" target="_blank" rel="noopener noreferrer">
                        {app.sampleLesson.title}
                      </a>
                      {app.sampleLesson.moduleTitle ? (
                        <span className="ml-2 text-[14px] text-muted">in {app.sampleLesson.moduleTitle}</span>
                      ) : null}
                    </p>
                  ) : (
                    <p className="mt-1 text-[16px]">That lesson is no longer on LearnFRC.</p>
                  )}
                </div>
              ) : null}
              {app.teachingSample ? (
                <Answer
                  label={TEACH_ANSWERS.teachingSample.label}
                  text={app.teachingSample}
                  words={app.wordCounts.teachingSample}
                />
              ) : null}
              {app.samplePlan ? (
                <Answer label={TEACH_ANSWERS.samplePlan.label} text={app.samplePlan} words={app.wordCounts.samplePlan} />
              ) : null}
            </AnswerGroup>

            <AnswerGroup title={app.scenarioTeaching ? "Two situations" : "The situation"}>
              {app.scenarioSafety ? (
                <div className="min-w-0">
                  <p className="small max-w-[68ch]">{TEACH_ANSWERS.scenarioSafety.situation}</p>
                  <div className="mt-3">
                    <Answer
                      label={TEACH_ANSWERS.scenarioSafety.label}
                      text={app.scenarioSafety}
                      words={app.wordCounts.scenarioSafety}
                    />
                  </div>
                </div>
              ) : null}
              {app.scenarioTeaching ? (
                <div className="min-w-0">
                  <p className="small max-w-[68ch]">{TEACH_ANSWERS.scenarioTeaching.situation}</p>
                  <div className="mt-3">
                    <Answer
                      label={TEACH_ANSWERS.scenarioTeaching.label}
                      text={app.scenarioTeaching}
                      words={app.wordCounts.scenarioTeaching}
                    />
                  </div>
                </div>
              ) : null}
            </AnswerGroup>

            <AnswerGroup title="Practical">
              {app.motivation ? (
                <Answer label={TEACH_ANSWERS.motivation.label} text={app.motivation} words={app.wordCounts.motivation} />
              ) : null}
              {longForm ? <Answer label="How often" text={app.teachOften ?? "not given"} /> : null}
              {app.availability ? <Answer label="Availability" text={app.availability} /> : null}
              {app.codeQuestions ? <Answer label="About the teacher code" text={app.codeQuestions} /> : null}
              <Answer label="Wrote it themselves" text={app.ownWords ? "Yes" : "No"} />
            </AnswerGroup>
          </>
        )}
      </div>

      {canDecide ? (
        <DecisionControls id={app.id} handle={handle} legalName={app.legalName} canAccept={!firstForm} />
      ) : (
        <p className="small mt-6 border-t border-line pt-5">A super admin decides applications.</p>
      )}
    </li>
  );
}

function PickedTopics({ app }: { app: DeskTeacherApplication }) {
  return (
    <div className="min-w-0">
      <p className="label">Picked from LearnFRC</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {app.pickedTopics.map((t) => (
          <li key={t.id} className="chip chip--line">
            <span className="text-muted">{t.kind === "module" ? "Module" : "Lesson"}:</span> {t.title}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TeacherEntry({ t, canDecide }: { t: DeskTeacher; canDecide: boolean }) {
  const handle = t.username ? `@${t.username}` : "this account";
  return (
    <li className="py-5 first:pt-0 last:pb-0">
      <div className="grid gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
        <div className="min-w-0">
          <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            <span className="min-w-0 truncate text-[17px] font-medium">
              {t.username ? `@${t.username}` : "No username"}
            </span>
            {t.suspendedAt ? <span className="chip chip--stop">Suspended</span> : null}
            {t.lettersBlocked ? <span className="chip chip--line">No letters</span> : null}
            {!t.codeCurrent ? <span className="chip chip--line">Old code</span> : null}
          </p>
          <Meta className="mt-1">
            <span className="min-w-0 max-w-full truncate">Letters say {t.letterName}</span>
            <span className="whitespace-nowrap">Age {t.ageBand ?? "not answered"}</span>
            <span className="whitespace-nowrap">Since {utcDay(t.grantedAt)}</span>
          </Meta>
          <Meta className="mt-1">
            <span className="whitespace-nowrap">{t.upcomingClasses} upcoming</span>
            <span className="whitespace-nowrap">{t.totalClasses} classes</span>
            <span className="whitespace-nowrap">{t.approvedClasses} approved</span>
            <span className="whitespace-nowrap font-medium text-[var(--text)]">{minutesWord(t.approvedMinutes)} approved time</span>
          </Meta>
          {t.letterNameChange ? (
            <p className="small mt-1 max-w-[68ch] break-words">
              Name changed {utcDay(t.letterNameChange.at)}
              {t.letterNameChange.note ? `: ${t.letterNameChange.note}` : ""}
            </p>
          ) : null}
          {t.suspendedAt ? (
            <p className="small mt-1 max-w-[68ch] break-words">
              Suspended {utcDay(t.suspendedAt)}
              {t.suspendedReason ? `: ${t.suspendedReason}` : ""}
            </p>
          ) : null}
          {canDecide ? <LetterNameControls userId={t.userId} handle={handle} current={t.letterName} /> : null}
        </div>
        <SuspendControls userId={t.userId} handle={handle} suspended={!!t.suspendedAt} />
      </div>
    </li>
  );
}

function StaffOnly() {
  return (
    <AdminLocked title="This desk is for class reviewers" href="/" action="Back to LearnFRC">
      Teacher applications are read by LearnFRC&rsquo;s super admins and the safety lead. Nothing is wrong
      with your account.
    </AdminLocked>
  );
}

export default async function TeacherDeskPage() {
  const { user } = await getSession();
  if (!user) redirect("/login?next=/admin/classes/teachers");

  const desk = await loadTeacherDesk(user);
  if (!desk.ok) return <StaffOnly />;
  const { pending, teachers, decided, canDecide } = desk;
  const active = teachers.filter((t) => !t.suspendedAt).length;

  return (
    <div className="wrap page">
      <DeskHead
        crumbs={[{ href: "/admin/classes", label: "Classes" }]}
        current="Teachers"
        title="Who teaches live classes"
      >
        <p className="lead">
          Applications from /apply/teach land here. Accepting copies the name they gave to the locked name on
          their hours letters. Suspending stops their teaching and cancels their upcoming classes; students
          are told only that the teacher can&rsquo;t teach it.
        </p>
      </DeskHead>

      <div className="mt-12 grid gap-4 lg:mt-16">
        <CollapsiblePanel
          title="Applications"
          badge={`${pending.length} waiting`}
          defaultOpen={pending.length > 0}
        >
          {pending.length === 0 ? (
            <EmptyState title="Nobody is waiting">
              Applications come in from{" "}
              <Link href="/apply/teach" className="link">
                /apply/teach
              </Link>
              .
            </EmptyState>
          ) : (
            <>
              <HowToScore />
              <ul className="min-w-0 divide-y divide-line">
                {pending.map((app) => (
                  <ApplicationEntry key={app.id} app={app} canDecide={canDecide} />
                ))}
              </ul>
              {desk.pendingTruncated ? (
                <p className="small mt-5">60 shown, which is the page size. More come up once you clear these.</p>
              ) : null}
            </>
          )}
        </CollapsiblePanel>

        <CollapsiblePanel
          title="Teachers"
          badge={`${active} teaching${teachers.length > active ? `, ${teachers.length - active} suspended` : ""}`}
          defaultOpen={pending.length === 0 && teachers.length > 0}
        >
          {teachers.length === 0 ? (
            <EmptyState title="No teachers yet">Accepting an application adds them here.</EmptyState>
          ) : (
            <ul className="min-w-0 divide-y divide-line">
              {teachers.map((t) => (
                <TeacherEntry key={t.userId} t={t} canDecide={canDecide} />
              ))}
            </ul>
          )}
        </CollapsiblePanel>

        <CollapsiblePanel title="Decided">
          {decided.length === 0 ? (
            <EmptyState title="Nothing decided yet" />
          ) : (
            <ul className="min-w-0 divide-y divide-line">
              {decided.map((a) => (
                <li key={a.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span className="min-w-0 max-w-full truncate font-medium">
                      {a.username ? `@${a.username}` : "No username"}
                    </span>
                    <span className={a.statusWord === "accepted" ? "chip chip--go" : "chip"}>
                      {a.statusWord === "accepted" ? <Led on size="sm" /> : null}
                      {sentence(a.statusWord)}
                    </span>
                    <span className="whitespace-nowrap text-[14px] text-muted">{utcDay(a.reviewedAt ?? a.createdAt)}</span>
                  </p>
                  {a.reviewNote ? (
                    <p className="small mt-1 max-w-[68ch] break-words">Note: {a.reviewNote}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CollapsiblePanel>
      </div>
    </div>
  );
}
