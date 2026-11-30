import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { loadHoldsDesk, type HiddenHold, type HoldSummary } from "@/lib/classes/holds";
import { ClassReviewLocked } from "./_locked";
import { timeAgo, utcDay } from "./_format";
import { DeskError, DeskHead, DeskSection, Meta } from "@/components/admin/desk";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = {
  // The root template appends " · LearnFRC".
  title: "Evidence holds",
  robots: { index: false, follow: false },
};

/**
 * /admin/classes/holds: the evidence LearnFRC is keeping (classes-design.md
 * section 8.2), for the safety lead and super admins. Restricted holds
 * (grooming, sexual content, sextortion, a refusal) show in full to the
 * safety lead only; super admins see that one exists and who's handling it.
 *
 * Everything comes from loadHoldsDesk (src/lib/classes/holds.ts). No
 * `export const dynamic`: getSession() reads the auth cookie, so the route is
 * dynamic already (the rule /admin and /admin/reports follow).
 */

function who(h: HoldSummary): string {
  if (h.subjectHandle) return `@${h.subjectHandle}`;
  if (h.subjectUserId) return "a deleted account";
  return "the whole class";
}

function HiddenRow({ h }: { h: HiddenHold }) {
  return (
    <li className="px-[var(--card-pad)] py-5">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="chip chip--ink">Restricted</span>
        <span className="text-[16px]">
          {h.class ? (
            <>
              {h.class.title}
              <span className="text-muted">, class on {utcDay(h.class.startsAt)}</span>
            </>
          ) : (
            "An account hold"
          )}
        </span>
      </p>
      <Meta className="mt-1.5">
        <span>Taken {timeAgo(h.createdAt)}</span>
        <span>Kept until {utcDay(h.expiresAt)}</span>
      </Meta>
      <p className="small mt-1">{h.placeholder}</p>
    </li>
  );
}

function HoldRow({ h }: { h: HoldSummary }) {
  return (
    <li className="px-[var(--card-pad)] py-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <h3 className="h4 min-w-0">
          <Link
            href={`/admin/classes/holds/${h.id}`}
            className="inline-flex min-h-11 items-center text-[var(--text)] no-underline"
          >
            <span className="uline">{h.reasonLabel}</span>
          </Link>
        </h3>
        <p className="flex flex-wrap gap-2">
          {h.restricted ? <span className="chip chip--ink">Restricted, only you can see it</span> : null}
          {h.expired ? <span className="chip chip--stop">Expired</span> : null}
        </p>
      </div>
      <Meta className="mt-1.5">
        <span className="min-w-0 max-w-full truncate font-medium text-[var(--text)]">{who(h)}</span>
        <span className="whitespace-nowrap">Taken {timeAgo(h.createdAt)}</span>
        <span className="whitespace-nowrap">
          {h.expired ? "Deleted at the next daily sweep" : `Kept until ${utcDay(h.expiresAt)}`}
        </span>
      </Meta>
      <p className="small mt-1">
        {h.class ? (
          <>
            {h.class.title}, {utcDay(h.class.startsAt)}
            {h.class.teacherHandle ? `, taught by @${h.class.teacherHandle}` : ""}
          </>
        ) : (
          "No class in the 90 days before"
        )}
        {". "}
        {h.recordingLabel}.
        {h.ncmecReportId ? ` CyberTipline report ${h.ncmecReportId}.` : ""}
        {h.subjectUserId && !h.subjectAccountExists ? " The account is gone." : ""}
        {h.releasedAt ? ` Released ${utcDay(h.releasedAt)}.` : ""}
      </p>
    </li>
  );
}

export default async function HoldsPage() {
  const { user } = await getSession();
  if (!user) redirect("/login?next=/admin/classes/holds");

  const desk = await loadHoldsDesk(user);
  if (!desk.ok) {
    if (desk.code === "forbidden")
      return <ClassReviewLocked what="Evidence holds can include recordings of minors." />;
    return <DeskError message={desk.error} back={{ href: "/admin/classes", label: "Back to classes" }} />;
  }

  const restrictedCount = desk.holds.filter((h) => h.hidden || h.restricted).length;

  return (
    <div className="wrap page">
      <DeskHead
        crumbs={[{ href: "/admin/classes", label: "Classes" }]}
        current="Holds"
        title="What LearnFRC is keeping, and why"
      >
        <p className="lead">
          A hold keeps a class&rsquo;s transcript, chat, connection details and recording, and the
          person&rsquo;s email and handle, when it may need to go to NCMEC, the police, a parent or a
          ban review. Each one lasts a year from when it was taken and is deleted after that unless
          someone extends it. The{" "}
          <Link href="/admin/classes/playbook" className="link">
            playbook
          </Link>{" "}
          says what to do with one.
        </p>
        {desk.safetyLead ? (
          <p className="small">
            You&rsquo;re the safety lead, so restricted holds show in full here and nowhere else.
            Don&rsquo;t download, screenshot, copy or forward any of it.
          </p>
        ) : restrictedCount > 0 ? (
          <p className="small">
            Restricted holds (sexual content, grooming, sextortion, or a class the AI refused to
            review) open for the safety lead only, until he releases them.
          </p>
        ) : null}
        {!desk.r2Configured ? (
          <p className="small">
            The holds bucket isn&rsquo;t set up yet (no R2 keys), so recordings aren&rsquo;t being copied.
            Everything else is kept.
          </p>
        ) : null}
      </DeskHead>

      <DeskSection id="holds-h" title="Holds" count={desk.holds.length} countLabel="kept">
        {desk.holds.length === 0 ? (
          <EmptyState title="Nothing is being kept">
            A hold appears here when a class is reported, an urgent flag or a refusal comes in, a
            class is rejected for safety, or an account is banned.
          </EmptyState>
        ) : (
          <ul className="card card--flush divide-y divide-line">
            {desk.holds.map((h) => (h.hidden ? <HiddenRow key={h.id} h={h} /> : <HoldRow key={h.id} h={h} />))}
          </ul>
        )}
      </DeskSection>
    </div>
  );
}
