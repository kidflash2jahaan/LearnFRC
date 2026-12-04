import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { loadParentRequest, type ParentRequestView } from "@/lib/app/class-consent";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/email";
import { PARENT_LIMITS, classesVisible } from "@/lib/classes/config";
import { CLASS_NOTICE, CLASS_NOTICE_CHECKBOX } from "@/lib/classes/notice";
import { PARENT_COOKIE } from "@/lib/classes/consent-rules";
import { PARENT_NOTICE } from "@/lib/classes/emails-parent";
import { Badge } from "@/components/ui/badge";
import { Led } from "@/components/ui/led";
import { DecideForm } from "./_decide-form";

export const metadata: Metadata = {
  title: "A parent or guardian's OK",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

// Reads the lf_parent cookie, and is a 404 while classes are hidden: never
// prerendered, so the hidden 404 can't outlive the switch being turned on.
export const dynamic = "force-dynamic";

/**
 * Where a parent or guardian decides (classes-design.md section 5.1). No
 * account needed. The emailed link goes through
 * /classes/parent/open/<token>, which leaves the token in the lf_parent
 * cookie and sends the browser here, so the token is never in this page's
 * URL. This page reads the cookie: the full notice, a name field, and
 * I agree / I don't agree (a POST, so nothing is decided by opening a link).
 *
 * The URL only ever carries what happened, never who: ?done=agreed or
 * ?done=declined after an answer, ?link=closed for a used or expired link,
 * ?link=busy when one network tried too often.
 */

type Search = { link?: string; done?: string };

/**
 * One answered or closed state: a heading and a few plain lines. A yes gets
 * the lit "saved" chip above the heading; the other states have no light, so
 * nothing sits there as a stray off dot.
 *
 * A type-led hero (.herohead): the heading on columns 1-7, the lines and the
 * way back on 8-12, so the right half is never empty.
 */
function Receipt({ on = false, title, children }: { on?: boolean; title: string; children: ReactNode }) {
  return (
    <div className="herohead">
      <div className="herohead__title">
        {on && (
          <p className="mb-6">
            <Badge variant="go">
              <Led on size="sm" />
              Answer saved
            </Badge>
          </p>
        )}
        <h1 className="h1">{title}</h1>
      </div>
      <div className="herohead__body">
        <div className="mt-6 flex flex-col gap-4 text-[17px] leading-[1.6] text-muted">{children}</div>
        <div className="mt-10">
          <Link href="/" className="btn btn--line">
            Go to LearnFRC
          </Link>
        </div>
      </div>
    </div>
  );
}

const contact = (
  <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="link">
    {PUBLIC_CONTACT_EMAIL}
  </a>
);

export default async function ParentOkPage({ searchParams }: { searchParams: Promise<Search> }) {
  if (!(await classesVisible())) notFound();
  const { link, done } = await searchParams;
  const token = (await cookies()).get(PARENT_COOKIE)?.value;
  const view: ParentRequestView = token ? await loadParentRequest(token) : { open: false };

  if (!view.open) {
    return (
      <div className="wrap page">
        {done === "agreed" ? (
          <Receipt on title="Thank you. You said OK.">
            <p>
              Live classes are open for your teen now. We&rsquo;ve emailed them to say so. Every class is
              recorded and reviewed, and your teen accepts the recording notice before each one.
            </p>
            <p>If you change your mind, write to {contact} and we&rsquo;ll close classes for them.</p>
          </Receipt>
        ) : done === "declined" ? (
          <Receipt title="Got it. You didn't say OK.">
            <p>
              Live classes stay closed for your teen, and we&rsquo;ve emailed them to say so. Every lesson on
              LearnFRC is still free for them to read.
            </p>
            <p>If you change your mind, write to {contact}.</p>
          </Receipt>
        ) : link === "busy" ? (
          <Receipt title="Too many tries from this network.">
            <p>Wait an hour, then press the button in the email again. Nothing was changed.</p>
          </Receipt>
        ) : link === "closed" || token ? (
          <Receipt title="This link has been used, or it has expired.">
            <p>
              Each email&rsquo;s button works once, for {PARENT_LIMITS.tokenDays} days. If your teen still wants
              your OK for live classes, they can send a new request from LearnFRC.
            </p>
            <p>Questions? Write to {contact}.</p>
          </Receipt>
        ) : (
          <Receipt title="Use the button in the email.">
            <p>
              This page is where a parent or guardian answers a request about LearnFRC&rsquo;s live classes. It
              opens from the button in the email we sent you.
            </p>
            <p>Questions? Write to {contact}.</p>
          </Receipt>
        )}
      </div>
    );
  }

  return (
    <div className="wrap page">
      {/* A type-led hero, then each part as a split: its heading (and what
          it means) on the left, the list, the notice or the form on the
          right, so the right half is never empty. Reading order is unchanged,
          and under 1024 it all stacks in that order. */}
      <header className="herohead">
        <div className="herohead__title">
          <h1 className="h1 break-words">@{view.studentHandle} asked for your OK for live classes.</h1>
        </div>
        <div className="herohead__body">
          <p className="lead mt-6">
            On LearnFRC they can only teach a live class if you say OK. Here&rsquo;s what that means, then your
            answer.
          </p>
        </div>
      </header>

      <section aria-labelledby="facts" className="split mt-14 border-t border-line pt-10">
        <h2 id="facts" className="h3 split__text">
          What you&rsquo;re saying OK to
        </h2>
        <div className="prose split__ui">
          <ul>
            {PARENT_NOTICE.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="notice" className="split mt-14 border-t border-line pt-10">
        <h2 id="notice" className="h3 split__text">
          What your teen accepts before every class
        </h2>
        <div className="well split__ui p-6">
          <p className="text-[15px] font-medium">The recording notice</p>
          <div className="mt-3 flex flex-col gap-3 text-[15px] leading-[1.6]">
            {CLASS_NOTICE.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <p className="font-semibold">&ldquo;{CLASS_NOTICE_CHECKBOX}&rdquo;</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="answer" className="split mt-14 border-t border-line pt-10">
        <div className="split__text">
          <h2 id="answer" className="h3">
            Your answer
          </h2>
          <p className="mt-3 max-w-[60ch] text-[16px] leading-[1.6] text-muted">
            This link works once. If you say no, your teen can&rsquo;t teach or take live classes. Whichever you
            choose, we&rsquo;ll email your teen to let them know, and you can change your mind later by writing to{" "}
            {contact}.
          </p>
        </div>
        <div className="split__ui">
          <DecideForm />
        </div>
      </section>
    </div>
  );
}
