import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { COORDINATOR } from "@/lib/classes/coordinator";
import { loadLettersDesk, type DeskClass, type DeskLetter } from "@/lib/classes/letters";
import { hoursAndMinutes, pacificDate, shortDate } from "@/lib/classes/letter-rules";
import { AdminLocked, DeskError, DeskHead, DeskSection, Meta } from "@/components/admin/desk";
import { EmptyState } from "@/components/ui/empty-state";
import { Arrow } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { LetterControls } from "./_letter-controls";

export const metadata: Metadata = {
  // The root template appends " · LearnFRC".
  title: "Hours letters",
  robots: { index: false, follow: false },
};

/**
 * /admin/classes/letters: the signing desk (classes-design.md section 9.2
 * steps 2 and 6). Requests waiting for the safety lead, oldest first, each
 * with the locked name, the classes with links to their review pages and
 * any flags on them; recently signed letters, which can be withdrawn; and
 * recently declined or withdrawn ones.
 *
 * Open to super admins and the safety lead (requireClassReviewer, inside
 * loadLettersDesk). Only the safety lead signs. It works whether or not
 * classes are visible, like the rest of /admin/classes, so reviewers can
 * finish their work while classes are switched off.
 */

const VERDICT_WORD: Record<string, string> = {
  looks_fine: "looks fine",
  needs_review: "needed a look",
  urgent: "urgent",
};

function when(iso: string | null): string {
  return iso ? shortDate(pacificDate(iso)) : "";
}

function ClassRow({ c }: { c: DeskClass }) {
  const notes: string[] = [];
  if (c.onOtherLetter) notes.push(`already on ${c.onOtherLetter}`);
  if (c.currentStatus && c.currentStatus !== "approved") notes.push(`now ${c.currentStatus}`);
  if (c.restrictedHidden) notes.push(`safety review, ${COORDINATOR.name.split(" ")[0]} has it`);
  else {
    if (c.verdict) notes.push(`notes: ${VERDICT_WORD[c.verdict] ?? c.verdict}`);
    if (c.restricted) notes.push("restricted review");
    if (c.flagCount) notes.push(`${c.flagCount} ${c.flagCount === 1 ? "flag" : "flags"}`);
    if (c.chatBlocked) notes.push(`${c.chatBlocked} chat ${c.chatBlocked === 1 ? "message" : "messages"} stopped`);
  }
  if (c.reports) notes.push(`${c.reports} ${c.reports === 1 ? "report" : "reports"}`);
  return (
    <tr>
      <td className="whitespace-nowrap">{shortDate(c.date)}</td>
      <td>
        <Link href={c.reviewPath} className="link">
          {c.title}
        </Link>
        {c.topic ? <span className="block text-[14px] text-muted">{c.topic}</span> : null}
        {c.minutesNote ? <span className="block text-[14px] text-muted">{c.minutesNote}</span> : null}
      </td>
      <td className="num-col">{c.minutes}</td>
      <td className="text-[14px] text-muted">{notes.length ? notes.join(", ") : "no flags"}</td>
    </tr>
  );
}

function who(l: DeskLetter): string {
  return l.teacherHandle ? `@${l.teacherHandle}` : "a deleted account";
}

function Request({ l, canSign }: { l: DeskLetter; canSign: boolean }) {
  const label = `${who(l)}'s letter`;
  const problems = [
    ...(l.blocked ? ["This is an owner or staff account, or one on the no-letters list. It can't get a letter."] : []),
    ...(l.currentLetterName ? [`The locked name is "${l.currentLetterName}" now, not the one on this request.`] : []),
    ...l.drift,
  ];
  return (
    <li id={`letter-${l.id}`} className="card">
      <Meta>
        <span className="font-medium text-[var(--text)]">
          {l.teacherHandle ? (
            <Link href={`/u/${l.teacherHandle}`} className="link link--ink">
              {who(l)}
            </Link>
          ) : (
            who(l)
          )}
        </span>
        <span>Asked {when(l.requestedAt)}</span>
        {l.suspendedAt ? (
          <span className="chip chip--stop">
            Suspended {when(l.suspendedAt)}
            {l.suspendedReason ? `: ${l.suspendedReason}` : ""}
          </span>
        ) : null}
      </Meta>
      <h3 className="h3 mt-3 break-words">{l.letterName}</h3>
      <p className="mt-1.5 text-[15px]">
        <b className="num text-[20px]">{hoursAndMinutes(l.totalMinutes)}</b>{" "}
        <span className="text-muted">
          across {l.classCount} {l.classCount === 1 ? "class" : "classes"}, {shortDate(l.start)} to {shortDate(l.end)}
        </span>
      </p>

      <div className="scroll-x mt-5 rounded-m border border-line">
        <table className="table table--boxed min-w-[40rem]">
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Class</th>
              <th scope="col" className="num-col">
                Minutes
              </th>
              <th scope="col">Review</th>
            </tr>
          </thead>
          <tbody>
            {l.classes.map((c) => (
              <ClassRow key={c.classId} c={c} />
            ))}
          </tbody>
        </table>
      </div>

      {problems.length ? (
        <div className="mt-5 max-w-[64ch] rounded-m border border-stop bg-stop-soft p-4 text-[15px] leading-[1.5]">
          <p className="flex items-center gap-2.5 font-medium">
            <Led on tone="stop" size="sm" />
            Can&rsquo;t be signed as it is
          </p>
          <ul className="mt-2 grid gap-1 pl-5 [list-style:disc]">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <LetterControls id={l.id} label={label} mode="request" canSign={canSign && problems.length === 0} />
    </li>
  );
}

function Issued({ l }: { l: DeskLetter }) {
  return (
    <li className="px-[var(--card-pad)] py-5">
      <Meta>
        <span className="font-medium text-[var(--text)]">{who(l)}</span>
        <span>Signed {when(l.issuedAt)}</span>
        {l.decidedByHandle ? <span>by @{l.decidedByHandle}</span> : null}
      </Meta>
      <p className="mt-1.5 break-words text-[16px] leading-snug">
        <b className="font-medium">{l.letterName}</b>{" "}
        <span className="text-muted">
          {hoursAndMinutes(l.totalMinutes)}, {l.classCount} {l.classCount === 1 ? "class" : "classes"},{" "}
          {shortDate(l.start)} to {shortDate(l.end)}
        </span>
      </p>
      {l.code ? (
        <p className="mt-1 flex flex-wrap gap-x-6">
          <Link href={`/letters/${l.code}`} className="tlink tlink--go nudge">
            <span>Open {l.code}</span>
            <Arrow />
          </Link>
          <Link href={`/verify/${l.code}`} className="tlink tlink--go nudge">
            <span>Its verify page</span>
            <Arrow />
          </Link>
        </p>
      ) : null}
      <LetterControls id={l.id} label={`${who(l)}'s letter ${l.code ?? ""}`.trim()} mode="issued" canSign={false} />
    </li>
  );
}

function Closed({ l }: { l: DeskLetter }) {
  const revoked = l.status === "revoked";
  return (
    // On a phone the chip and the date share the first line and the words take
    // the full width under them; from 640 it's one row.
    <li className="flex flex-wrap items-baseline gap-x-4 gap-y-2 px-[var(--card-pad)] py-3.5">
      <span className="chip">{revoked ? "Withdrawn" : "Declined"}</span>
      <span className="min-w-0 flex-1 text-[15px] leading-snug max-sm:order-last max-sm:min-w-full">
        <b className="font-medium">{who(l)}</b>{" "}
        <span className="text-muted">
          {l.letterName}
          {l.code ? `, ${l.code}` : ""}
        </span>
        <span className="mt-0.5 block break-words text-[14px] text-muted">
          {revoked ? l.revokedReason : l.declineReason}
        </span>
      </span>
      <span className="ml-auto shrink-0 text-[14px] tabular-nums text-muted">{revoked ? when(l.revokedAt) : when(l.requestedAt)}</span>
    </li>
  );
}

function Locked({ message }: { message: string }) {
  return <AdminLocked title="Class reviewers only">{message}</AdminLocked>;
}

export default async function LettersDeskPage() {
  const { user } = await getSession();
  if (!user) redirect("/login?next=/admin/classes/letters");

  const result = await loadLettersDesk(user);
  if (!result.ok) {
    if (result.code === "forbidden") return <Locked message={result.error} />;
    return <DeskError message={result.error} back={{ href: "/admin/classes", label: "Back to classes" }} />;
  }
  const desk = result.desk;

  return (
    <div className="wrap page">
      <DeskHead
        crumbs={[{ href: "/admin/classes", label: "Classes" }]}
        current="Letters"
        title="Letters to sign, and letters signed"
      >
        <p className="lead">
          Each request lists the approved classes it counts, with links to their reviews. Signing gives the
          letter its code and emails the teacher. A signed letter can be withdrawn later, and its verify page
          then says so.
        </p>
        {!desk.canSign ? (
          <p className="small">
            Only {COORDINATOR.name}, as the safety lead, signs letters, since each one carries his signature. You
            can decline a request or withdraw a signed letter.
          </p>
        ) : null}
      </DeskHead>

      <DeskSection id="waiting-h" title="Waiting to be signed" count={desk.requests.length} countLabel="waiting">
        {desk.requests.length === 0 ? (
          <EmptyState title="Nothing is waiting">
            New requests land here and in the safety lead&rsquo;s inbox.
          </EmptyState>
        ) : (
          <ul className="grid gap-4">
            {desk.requests.map((l) => (
              <Request key={l.id} l={l} canSign={desk.canSign} />
            ))}
          </ul>
        )}
      </DeskSection>

      <DeskSection id="signed-h" title="Signed" count={desk.issued.length} countLabel="signed">
        {desk.issued.length === 0 ? (
          <EmptyState title="No letters signed yet" />
        ) : (
          <ul className="card card--flush divide-y divide-line">
            {desk.issued.map((l) => (
              <Issued key={l.id} l={l} />
            ))}
          </ul>
        )}
      </DeskSection>

      {desk.closed.length > 0 ? (
        <DeskSection
          id="closed-h"
          title="Declined and withdrawn"
          lead={desk.closed.length > 1 ? `The last ${desk.closed.length}, newest first.` : undefined}
        >
          <ul className="card card--flush divide-y divide-line">
            {desk.closed.map((l) => (
              <Closed key={l.id} l={l} />
            ))}
          </ul>
        </DeskSection>
      ) : null}
    </div>
  );
}
