import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { requireClassReviewer } from "@/lib/app/class-reviewers";
import { COORDINATOR } from "@/lib/classes/coordinator";
import {
  PLAYBOOK_ALWAYS,
  PLAYBOOK_HOLDS_NOTE,
  PLAYBOOK_INTRO,
  PLAYBOOK_SECTIONS,
  PLAYBOOK_TITLE,
  playbookPieces,
} from "@/lib/classes/playbook";
import { ClassReviewLocked } from "../holds/_locked";
import { DeskHead, DeskSection } from "@/components/admin/desk";
import { Led } from "@/components/ui/led";

export const metadata: Metadata = {
  // The root template appends " · LearnFRC".
  title: "Safety playbook",
  robots: { index: false, follow: false },
};

/**
 * /admin/classes/playbook: the one-page escalation playbook (classes-design.md
 * section 8.4), linked from every urgent class email. The text lives in
 * src/lib/classes/playbook.ts. Behind the same check as every class page
 * (super admins and the safety lead), so nothing about classes shows on the
 * site before they're launched.
 */

function Sentence({ text }: { text: string }) {
  return (
    <>
      {playbookPieces(text).map((p, i) =>
        p.href ? (
          p.external ? (
            <a key={i} href={p.href} className="link" target="_blank" rel="noopener noreferrer">
              {p.text}
            </a>
          ) : (
            <Link key={i} href={p.href} className="link">
              {p.text}
            </Link>
          )
        ) : (
          <span key={i}>{p.text}</span>
        )
      )}
    </>
  );
}

export default async function PlaybookPage() {
  const { user } = await getSession();
  if (!user) redirect("/login?next=/admin/classes/playbook");
  const gate = await requireClassReviewer(user);
  if (!gate.ok) return <ClassReviewLocked what="The safety playbook is for the people who review classes." />;

  return (
    <div className="wrap page">
      <DeskHead crumbs={[{ href: "/admin/classes", label: "Classes" }]} current="Playbook" title={PLAYBOOK_TITLE}>
        <p className="lead">{PLAYBOOK_INTRO}</p>
      </DeskHead>

      {/* Each case is one card: what it looks like on the left, what to do on
          the right from 1024, stacked under it on smaller screens. */}
      <ol className="mt-12 grid gap-4 lg:mt-16">
        {PLAYBOOK_SECTIONS.map((s) => (
          <li
            key={s.id}
            id={s.id}
            className={s.urgent ? "card grid gap-4 border-stop lg:grid-cols-12 lg:gap-x-6" : "card grid gap-4 lg:grid-cols-12 lg:gap-x-6"}
          >
            <div className="min-w-0 lg:col-span-5">
              <h2 className="h3 flex items-start gap-3">
                {s.urgent ? <Led on tone="stop" className="mt-[0.4em] shrink-0" /> : null}
                <span>{s.title}</span>
              </h2>
              {s.examples ? <p className="small mt-2 max-w-[66ch]">{s.examples}</p> : null}
            </div>
            <div className="min-w-0 lg:col-span-7">
              {s.paragraphs?.map((p, i) => (
                <p key={i} className="mt-4 max-w-[66ch] text-[16px] leading-[1.65] first:mt-0">
                  <Sentence text={p} />
                </p>
              ))}
              {s.steps ? (
                <div className={s.paragraphs?.length ? "prose mt-4 text-[16px]" : "prose text-[16px]"}>
                  <ol>
                    {s.steps.map((step, i) => (
                      <li key={i}>
                        <Sentence text={step} />
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ol>

      <DeskSection id="always-h" title="Every time">
        <div className="card grid gap-6 lg:grid-cols-12 lg:gap-x-6">
          <div className="prose text-[16px] lg:col-span-5">
            <ul>
              {PLAYBOOK_ALWAYS.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 lg:col-span-7">
            <p className="small max-w-[64ch]">
              <Sentence text={PLAYBOOK_HOLDS_NOTE} /> The holds are on{" "}
              <Link href="/admin/classes/holds" className="link">
                /admin/classes/holds
              </Link>
              .
            </p>
            <p className="mt-6 border-t border-line pt-4 text-[15px] font-medium">
              {COORDINATOR.name}, <span className="font-normal text-muted">{COORDINATOR.title}</span>
            </p>
          </div>
        </div>
      </DeskSection>
    </div>
  );
}
