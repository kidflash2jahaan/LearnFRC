import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { classesVisible } from "@/lib/classes/config";
import { COORDINATOR } from "@/lib/classes/coordinator";
import {
  LETTER_SENTENCES,
  NAME_HELP_EMAIL,
  loadTeacherLetterDesk,
  type TeacherLetter,
} from "@/lib/classes/letters";
import {
  SCHOOL_RULES_NOTE,
  hoursAndMinutes,
  letterTotals,
  pacificDate,
  shortDate,
} from "@/lib/classes/letter-rules";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Led } from "@/components/ui/led";
import { Arrow, ArrowBack } from "@/components/ui/icons";
import { LetterRequestForm } from "./_request-form";

export const metadata: Metadata = {
  title: "Hours letters",
  robots: { index: false, follow: false },
};

/**
 * /classes/teaching/letter: a teacher's hours letters (classes-design.md
 * section 9.2 step 1). The locked name, the date range with a live preview,
 * the request button, and every letter they've asked for.
 *
 * Nothing about classes shows while classes are hidden (section 1), so this
 * page 404s then. It 404s before getSession() reads the auth cookie, so the
 * route is marked dynamic, or the build would prerender the hidden 404.
 */
export const dynamic = "force-dynamic";

const STATUS_WORD: Record<TeacherLetter["status"], string> = {
  requested: "Waiting",
  issued: "Signed",
  declined: "Not approved",
  revoked: "Withdrawn",
};

function LetterLine({ l }: { l: TeacherLetter }) {
  return (
    <li className="border-b border-line py-5">
      <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] text-muted">
        <Badge variant={l.status === "issued" ? "go" : l.status === "requested" ? "default" : "stop"}>
          {l.status === "issued" ? <Led on size="sm" /> : null}
          {STATUS_WORD[l.status]}
        </Badge>
        <span>
          {shortDate(l.period_start)} to {shortDate(l.period_end)}
        </span>
        <span>Asked {shortDate(pacificDate(l.requested_at))}</span>
      </p>
      <p className="mt-3 text-[17px] leading-snug">
        <b className="font-medium">{hoursAndMinutes(l.total_minutes)}</b>{" "}
        <span className="text-muted">
          across {l.class_count} {l.class_count === 1 ? "class" : "classes"}
        </span>
      </p>

      {l.status === "requested" ? (
        <p className="hint mt-2">Waiting for {COORDINATOR.name} to review and sign it.</p>
      ) : null}

      {l.status === "issued" && l.code ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href={`/letters/${l.code}`} className="btn btn--ink btn--sm">
            Open the letter
            <Arrow />
          </Link>
          <span className="label">
            Code <b className="font-medium text-[var(--text)]">{l.code}</b>
            {l.issued_at ? `, signed ${shortDate(pacificDate(l.issued_at))}` : ""}
          </span>
        </div>
      ) : null}

      {l.status === "declined" ? (
        <p className="mt-2 max-w-[62ch] text-[15px] leading-[1.5] text-muted">
          {COORDINATOR.name} didn&rsquo;t sign this one: {l.decline_reason}
        </p>
      ) : null}

      {l.status === "revoked" ? (
        <p className="mt-2 max-w-[62ch] text-[15px] leading-[1.5] text-muted">
          Withdrawn{l.revoked_at ? ` on ${shortDate(pacificDate(l.revoked_at))}` : ""}, and its verify page
          says so now. Why: {l.revoked_reason}
        </p>
      ) : null}
    </li>
  );
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <section className="wrap page">
      <nav aria-label="Breadcrumb">
        <Link href="/classes/teaching" className="tlink tlink--muted nudge">
          <ArrowBack />
          <span>Your classes</span>
        </Link>
      </nav>
      <div className="mt-6 max-w-[920px]">{children}</div>
    </section>
  );
}

export default async function TeacherLetterPage() {
  if (!(await classesVisible())) notFound();
  const { user } = await getSession();
  if (!user) redirect("/login?next=/classes/teaching/letter");

  const result = await loadTeacherLetterDesk(user);
  if (!result.ok && result.code === "server") {
    return (
      <Frame>
        <p className="error" role="alert">
          {result.error}
        </p>
      </Frame>
    );
  }
  if (!result.ok) {
    return (
      <Frame>
        <div className="max-w-[620px]">
          <h1 className="h1">Letters come with teaching.</h1>
          <p className="lead mt-6">{result.error}</p>
          {result.error === LETTER_SENTENCES.notTeacher ? (
            <Link href="/apply/teach" className="btn btn--go mt-10">
              Teach a live class
              <Arrow />
            </Link>
          ) : null}
        </div>
      </Frame>
    );
  }

  const desk = result.desk;
  const allTime = letterTotals(desk.classes);

  return (
    <Frame>
      <h1 className="h1 max-w-[16ch]">A signed letter for your service hours</h1>
      <p className="lead mt-6">
        Pick the dates and ask for a letter. {COORDINATOR.name}, LearnFRC&rsquo;s volunteer
        coordinator, checks it against the class records and signs it. Then you can print it, and anyone
        you give it to can check it online.
      </p>

      <div className="frame mt-12 grid md:grid-cols-2">
        <div className="p-[var(--card-pad)]">
          <p className="label">Name on your letters</p>
          <p className="h3 mt-2.5 break-words">{desk.letterName}</p>
          <p className="hint mt-3">
            Locked when you were accepted, so it matches what your school knows.{" "}
            <a
              href={`mailto:${NAME_HELP_EMAIL}?subject=${encodeURIComponent("Name on my LearnFRC hours letters")}`}
              className="link"
            >
              Wrong? Write to us
            </a>
            .
          </p>
        </div>
        <div className="border-line p-[var(--card-pad)] max-md:border-t md:border-l">
          <p className="label">Approved teaching time, all classes</p>
          <p className="num num--l mt-2.5">
            {hoursAndMinutes(allTime.totalMinutes)}
            <span className="text-[15px] text-muted">
              , {allTime.classCount} {allTime.classCount === 1 ? "class" : "classes"}
            </span>
          </p>
          <p className="hint mt-3">Counted from join and leave times, only while a student was in the room.</p>
        </div>
      </div>

      <div className="well mt-6 p-5">
        <p className="text-[15px] font-medium">Before you ask</p>
        <p className="mt-2 text-[15px] leading-[1.55]">{SCHOOL_RULES_NOTE}</p>
      </div>

      <section className="mt-16">
        <h2 className="h2">Ask for a letter</h2>
        {desk.blocked ? (
          <p className="well mt-6 max-w-[62ch]">{LETTER_SENTENCES.noLetters}</p>
        ) : (
          <LetterRequestForm
            classes={desk.classes}
            defaultStart={desk.defaultPeriod.start}
            defaultEnd={desk.defaultPeriod.end}
            today={desk.today}
            openRequests={desk.openRequests}
            maxOpenRequests={desk.maxOpenRequests}
            signerName={COORDINATOR.name}
          />
        )}
      </section>

      <section className="mt-16">
        <h2 className="h2">Your letters</h2>
        {desk.letters.length === 0 ? (
          <EmptyState title="None yet" className="mt-6">
            Letters you ask for show up here, signed or not.
          </EmptyState>
        ) : (
          <ul className="mt-6 border-t border-line">
            {desk.letters.map((l) => (
              <LetterLine key={l.id} l={l} />
            ))}
          </ul>
        )}
      </section>
    </Frame>
  );
}
