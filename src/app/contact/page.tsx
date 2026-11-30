import type { Metadata } from "next";
import Link from "next/link";
import { ReportForm } from "@/components/report-form";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/email";
import { EnterTitle } from "@/components/motion/primitives";
import { Still } from "@/components/ui/still";
import { Arrow } from "@/components/ui/icons";

export const metadata: Metadata = {
  // The root template appends " · LearnFRC", so don't repeat it here.
  title: "Contact",
  description:
    "Reach LearnFRC without an account: report an error, ask about the terms, or request access to or deletion of your data. No sign-up, no email address required.",
  alternates: { canonical: "/contact" },
};

/** What the one form is actually for: the case, then an example. */
const USES: { slug: string; text: string }[] = [
  {
    slug: "A factual error",
    text: "Something wrong in a lesson, article, or glossary entry: a stale rule reference, a wrong part number, a price that changed.",
  },
  {
    slug: "A privacy request",
    text: "Access to, correction of, or deletion of your account data, including full account deletion.",
  },
  {
    slug: "Anything else",
    text: "A question about the Terms of Service, a takedown or attribution issue, or anything else that needs a human.",
  },
];

/**
 * The site's contact page: the form, and the one public email address.
 *
 * learnfrc.com publishes no MX record, so an @learnfrc.com address would
 * bounce. The address printed here, in the footer and on /privacy, /terms and
 * /about is PUBLIC_CONTACT_EMAIL (src/lib/email.ts), a school mailbox that
 * does receive mail. The form reaches the same person and needs no email
 * address at all, so it stays the page's main way in.
 *
 * LAYOUT: the form is the page. The words and the form on columns 1-7, a
 * still and what the form is for beside them at 1024+. ReportForm swaps
 * itself for its own confirmation on success, so the form isn't boxed: a
 * card appearing inside a card would read as a fault.
 *
 * Server Component. The form itself is the only client leaf.
 */
export default function ContactPage() {
  return (
    <div className="enter wrap page g12 gap-y-14">
      <div className="col-span-7 max-lg:col-span-12">
        <EnterTitle className="h1">{"Tell me what\u2019s wrong"}</EnterTitle>
        <p className="lead mt-6" data-enter-item="1">
          One form, straight to the person who runs the site. You don&rsquo;t need an account,
          and you don&rsquo;t need to give an email address unless you want a reply.
        </p>

        {/* ---- the form ---- */}
        <section
          aria-labelledby="send"
          className="mt-12 border-t border-line pt-8"
          data-enter-item="2"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h2 id="send" className="h3">
              Send a message
            </h2>
            <p className="small">Nothing sent here is published.</p>
          </div>
          <div className="mt-6">
            <ReportForm
              kind="contact"
              messageLabel="Your message"
              messagePlaceholder="What's the issue? If it's about a specific page, a link or the lesson title helps."
              pageLabel="Page it's about"
              submitLabel="Send message"
            />
          </div>
        </section>

        <p className="well mt-10 max-w-[62ch]">
          Rather email? Write to{" "}
          <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="link [overflow-wrap:anywhere]">
            {PUBLIC_CONTACT_EMAIL}
          </a>
          . It reaches the same person as the form.
        </p>

        {/* ---- the other route ---- */}
        <section aria-labelledby="edit" className="mt-16 border-t border-line pt-8">
          <h2 id="edit" className="h3">
            Want to fix the text yourself?
          </h2>
          <p className="mt-3 max-w-[64ch] text-muted">
            Every lesson and article has a{" "}
            <strong className="font-semibold text-ink">Suggest an edit</strong> control that lets
            you rewrite the markdown directly. That one needs a free account, because the change
            is credited to you and shows up in a public queue on the{" "}
            <Link href="/contributions" className="link">
              contributions page
            </Link>
            . The form above needs nothing at all.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/corrections" className="btn btn--line max-sm:w-full">
              See the corrections log
              <Arrow />
            </Link>
            <Link href="/guides" className="btn btn--ghost max-sm:w-full">
              Browse the guides
            </Link>
          </div>
        </section>

        <p className="small mt-14 max-w-[68ch]">
          See also the{" "}
          <Link href="/privacy" className="link">
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link href="/terms" className="link">
            Terms of Service
          </Link>
          . LearnFRC is an independent educational project and is not affiliated with or
          endorsed by FIRST®. FIRST® and FRC® are trademarks of FIRST.
        </p>
      </div>

      {/* ---- beside it: a still, and what the form is for ---- */}
      <aside className="col-span-4 col-start-9 self-start max-lg:col-span-12 max-lg:col-start-1 lg:sticky lg:top-[calc(var(--nav)+24px)]">
        <div className="max-lg:hidden" data-enter-media>
          <Still name="robotMechanism" ratio="4 / 3" sizes="(min-width: 1280px) 410px, 32vw" preload />
        </div>
        <section aria-labelledby="uses" className="lg:mt-8">
          <h2 id="uses" className="h4">
            What this is for
          </h2>
          <dl className="mt-3 border-t border-line">
            {USES.map((u) => (
              <div key={u.slug} className="border-b border-line py-4">
                <dt className="font-medium">{u.slug}</dt>
                <dd className="mt-1 text-[15px] leading-[1.5] text-muted">{u.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </aside>
    </div>
  );
}
