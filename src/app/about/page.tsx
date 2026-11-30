import type { Metadata } from "next";
import Link from "next/link";
import { getDepartments, getArticles } from "@/lib/queries";
import { JsonLd } from "@/components/json-ld";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/email";
import { EnterTitle } from "@/components/motion/primitives";
import { Still } from "@/components/ui/still";
import { Led } from "@/components/ui/led";
import { Arrow, ArrowOut } from "@/components/ui/icons";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";
// The contact form. learnfrc.com publishes no MX record, so an @learnfrc.com
// address would bounce; the form works without one. The address people can
// write to directly is PUBLIC_CONTACT_EMAIL, which the JSON-LD below also
// carries.
const CONTACT_PATH = "/contact";
const REPO = "https://github.com/kidflash2jahaan/LearnFRC";
const AUTHOR = "Jahaan Pardhanani";
const MANUAL = "https://www.firstinspires.org/robotics/frc/game-and-season";

export const metadata: Metadata = {
  title: "About LearnFRC: who writes it and how it's checked",
  description:
    "LearnFRC is a free FRC curriculum built and maintained by Jahaan Pardhanani, a high-school student. Here's how lessons are drafted from primary sources, reviewed for accuracy, and corrected in the open.",
  alternates: { canonical: "/about" },
  openGraph: {
    type: "website",
    url: `${SITE}/about`,
    title: "About LearnFRC: who writes it and how it's checked",
    description:
      "Who builds LearnFRC, how its lessons are drafted from primary sources and reviewed, and how to suggest a correction.",
  },
};

// The counts below come from the live catalog, so this page can never drift
// out of date the way a hard-coded "394 lessons" would.
export const revalidate = 86400;

/**
 * The colophon: who writes LearnFRC, what it's written from, and what happens
 * when it's wrong. A reader lands here to decide whether to trust a page
 * before they rely on it in the pit, so it reads top to bottom in the order
 * that question goes, with an "On this page" list beside it at 1024+.
 *
 * Server Component. Nothing on this page holds state.
 */

/** How a lesson gets written. Four steps, in order, drawn as a numbered log. */
const PIPELINE: { title: string; body: string }[] = [
  {
    title: "Start from primary sources",
    body: "Every lesson is scoped against the documents that actually govern FRC: the WPILib docs, the FIRST game manual and team updates, and vendor documentation from the companies whose parts you're using. Each department page lists the sources its lessons draw from, and lessons link out to the originals so you can check the claim yourself.",
  },
  {
    title: "Draft with AI assistance",
    body: "The first draft of a lesson is AI-assisted, written against those sources rather than from memory. This is disclosed on every page of the site, not buried here. You should always know how what you're reading was made.",
  },
  {
    title: "Review for accuracy before publishing",
    body: "Drafts are reviewed against the sources before they go live. Rules, part numbers, deadlines, and API names are the things most likely to be wrong or out of date, so those get checked hardest, and anything that couldn't be verified gets cut rather than hedged.",
  },
  {
    title: "Fix it in the open when it's wrong",
    body: "Readers can suggest an edit on any lesson or article. Every open suggestion is public on the contributions page: you can see what's been reported, what's been merged, and who reported it.",
  },
];

export default async function AboutPage() {
  const [departments, articles] = await Promise.all([
    getDepartments(),
    getArticles(),
  ]);

  const deptCount = departments.length;
  const moduleCount = departments.reduce((s, d) => s + d.moduleCount, 0);
  const lessonCount = departments.reduce((s, d) => s + d.lessonCount, 0);
  const articleCount = articles.length;

  const tally = [
    { value: deptCount, label: "Departments", note: "one per job on a team" },
    { value: moduleCount, label: "Modules", note: "a department, broken up" },
    { value: lessonCount, label: "Lessons", note: "drafted, then checked by hand" },
    { value: articleCount, label: "Articles", note: "longer, for one season" },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        "@id": `${SITE}/about#page`,
        url: `${SITE}/about`,
        name: "About LearnFRC",
        description:
          "Who builds LearnFRC, how its lessons are drafted from primary sources and reviewed for accuracy, and how to suggest a correction.",
        isPartOf: { "@id": `${SITE}/#website` },
        about: { "@id": `${SITE}/#org` },
        mainEntity: { "@id": `${SITE}/#person` },
      },
      {
        // Site-wide author identity. Article schema across the blog should
        // reference this @id rather than re-declaring an author each time.
        "@type": "Person",
        "@id": `${SITE}/#person`,
        name: AUTHOR,
        url: `${SITE}/about`,
        description:
          "High-school student in the FIRST Robotics Competition community; builds, writes, and edits LearnFRC.",
        // No `email`. The domain runs no mail server, so any address here is a
        // machine-readable claim that resolves to a bounce, and this node
        // describes a minor. Reach him through the Organization contactPoint.
        knowsAbout: [
          "FIRST Robotics Competition",
          "FRC robot design",
          "WPILib",
          "Swerve drive",
          "CAD for FRC",
          "FRC electrical and controls",
          "FRC team operations",
        ],
        sameAs: ["https://github.com/kidflash2jahaan"],
        mainEntityOfPage: { "@id": `${SITE}/about#page` },
      },
      {
        "@type": "Organization",
        "@id": `${SITE}/#org`,
        name: "LearnFRC",
        url: SITE,
        logo: `${SITE}/opengraph-image`,
        description:
          "A free, complete learning platform for the FIRST Robotics Competition.",
        founder: { "@id": `${SITE}/#person` },
        // ContactPoint inherits `url` from Thing and has `email` of its own,
        // so this is valid schema.org: the form and the address, both of which
        // answer. The address is the public contact one, never a personal
        // mailbox, and it sits on the Organization, not the Person.
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          url: `${SITE}${CONTACT_PATH}`,
          email: PUBLIC_CONTACT_EMAIL,
          availableLanguage: "English",
        },
        sameAs: [REPO],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE },
          {
            "@type": "ListItem",
            position: 2,
            name: "About",
            item: `${SITE}/about`,
          },
        ],
      },
    ],
  };

  const ON_THIS_PAGE = [
    { href: "#what", label: "What LearnFRC is" },
    { href: "#how", label: "How a lesson gets written" },
    { href: "#who", label: "Who is responsible" },
    { href: "#trust", label: "What it isn\u2019t" },
    { href: "#correct", label: "Sending a correction" },
    { href: "#follow", label: "Following new pages" },
  ];

  return (
    <>
      <JsonLd data={jsonLd} />

      {/* ---- hero ---------------------------------------------------- */}
      <section className="enter wrap g12 items-center gap-y-10 pb-[clamp(64px,8vw,112px)] pt-[clamp(32px,4vw,56px)]">
        <div className="col-span-7 max-lg:col-span-12">
          <EnterTitle className="h1">One student, every department</EnterTitle>
          <p className="lead mt-6" data-enter-item="1">
            LearnFRC is a free FRC curriculum built and maintained by {AUTHOR}, a high-school
            student. This page is the honest version: who writes it, what it&rsquo;s drafted
            from, how it gets checked, and how to tell me when it&rsquo;s wrong.
          </p>
          <div className="mt-10 flex flex-wrap gap-3" data-enter-item="2">
            <Link href="/guides" className="btn btn--go max-sm:w-full">
              Browse the guides
              <Arrow />
            </Link>
            <a href="#how" className="btn btn--line max-sm:w-full">
              How lessons are made
            </a>
          </div>
        </div>
        <div className="col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1" data-enter-media>
          <div data-enter-photo>
            <Still
              name="robotOnField"
              ratio="4 / 3"
              sizes="(min-width: 1280px) 694px, (min-width: 1024px) 54vw, 134vw"
              preload
            />
          </div>
        </div>
      </section>

      {/* ---- the long read: one column, "On this page" beside it ------- */}
      <div className="wrap g12 pb-[clamp(64px,8vw,120px)]">
        <nav
          aria-label="On this page"
          className="col-span-3 col-start-10 row-start-1 self-start max-lg:hidden lg:sticky lg:top-[calc(var(--nav)+24px)]"
        >
          <p className="label">On this page</p>
          <ul className="mt-2 grid">
            {ON_THIS_PAGE.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="tlink tlink--muted text-[15px]">
                  <span>{l.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="col-span-7 row-start-1 max-lg:col-span-12">
          {/* ---- what it is ---- */}
          <section id="what" aria-labelledby="what-h">
            <h2 className="h2" id="what-h">
              A curriculum, not a forum thread
            </h2>
            <div className="prose mt-6">
              <p>
                LearnFRC is a free, structured curriculum for the FIRST Robotics Competition. It
                covers {deptCount} departments, from mechanical build and CAD to programming,
                electrical, controls, strategy, business and outreach, broken into {moduleCount}{" "}
                modules and {lessonCount} lessons, plus {articleCount} longer articles on the
                things teams ask about every season: budgets, grants, offseason events, swerve,
                scouting.
              </p>
              <p>
                It exists because most of what a rookie needs to know is real but scattered: a
                Chief Delphi thread from 2019, a paragraph in the WPILib docs, a vendor PDF,
                someone&rsquo;s team handbook that never left their Drive. LearnFRC puts it in
                one place, in an order that makes sense if you&rsquo;re starting from zero.
              </p>
              <p>
                Everything is free to read without an account. An account only exists so the
                site can remember what you&rsquo;ve finished, group you with your team, and let
                you suggest edits under your name.
              </p>
            </div>

            {/* the catalogue today, counted live */}
            <dl className="mt-10 grid grid-cols-4 items-start gap-6 border-t border-line pt-6 max-sm:grid-cols-2">
              {tally.map((t) => (
                <div key={t.label} className="flex flex-col-reverse">
                  {/* The note lives inside the <dt>: a <dl>'s grouping <div>
                      may hold only <dt> and <dd>. */}
                  <dt className="mt-2.5 font-medium">
                    {t.label}
                    <span className="small mt-0.5 block font-normal">{t.note}</span>
                  </dt>
                  <dd className="num num--xl">{t.value.toLocaleString()}</dd>
                </div>
              ))}
            </dl>
            <p className="small mt-6 max-w-[56ch]">
              Counted from the catalogue when this page was built, not typed in by hand. No ads,
              nothing to buy, no paid tier.
            </p>
          </section>

          {/* ---- how a page gets written ---- */}
          <section id="how" aria-labelledby="how-h" className="mt-[clamp(72px,9vw,112px)]">
            <h2 className="h2" id="how-h">
              You should be able to check my work
            </h2>
            <p className="lead mt-5">
              Before you rely on a page in your pit, you should be able to judge whether to trust
              it. Here&rsquo;s the whole process, in order.
            </p>

            <div className="frame mt-8">
              <ol className="frame__body grid gap-7">
                {PIPELINE.map((step, i) => (
                  <li key={step.title} className="grid grid-cols-[32px_minmax(0,1fr)] gap-x-4">
                    {/* The number is decorative: the <ol> carries the order. */}
                    <span
                      aria-hidden="true"
                      className="num grid size-8 place-items-center rounded-s bg-sunk text-[15px]"
                    >
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <h3 className="h3">{step.title}</h3>
                      <p className="mt-2 max-w-[64ch] text-[15.5px] leading-[1.6] text-muted">
                        {step.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="frame__foot flex-wrap py-3">
                <p className="small">
                  Every correction anyone has sent is visible, including the ones still open.
                </p>
                <Link href="/contributions" className="btn btn--ink btn--sm">
                  See the correction queue
                </Link>
              </div>
            </div>
          </section>

          {/* ---- who ---- */}
          <section id="who" aria-labelledby="who-h" className="mt-[clamp(72px,9vw,112px)]">
            <h2 className="h2" id="who-h">
              One person, and his name is on it
            </h2>
            <div className="prose mt-6">
              <p>
                I&rsquo;m {AUTHOR}, a high-school student on FRC team 5835, and I build, write,
                edit and run the site.
              </p>
              <p>
                That&rsquo;s worth saying plainly, because it tells you how to read this site.
                There&rsquo;s no company behind LearnFRC, no editorial staff, and no
                institutional review board. What there is instead: primary sources on every
                claim, a disclosed drafting process, a public correction queue, and one person
                whose name is on all of it. If something here is wrong, it&rsquo;s mine to fix,
                and{" "}
                <Link className="link" href={CONTACT_PATH}>
                  you can tell me directly
                </Link>
                , without an account.
              </p>
              <p>
                The code is public on{" "}
                <a className="link" href={REPO} target="_blank" rel="noopener noreferrer">
                  GitHub
                </a>
                .
              </p>
            </div>

            <div className="card mt-8 max-w-[34rem]">
              <p className="h4">{AUTHOR}</p>
              <p className="small mt-1">
                Writes, edits, builds and runs the site. No company, no editorial staff, no review
                board.
              </p>
              <dl className="mt-5 grid gap-2 border-t border-line pt-5">
                {[
                  ["Drafted", "AI-assisted, against sources"],
                  ["Reviewed", "by hand, before publishing"],
                  ["Corrected", "in public, with the date"],
                ].map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[12px_6.5rem_minmax(0,1fr)] items-center gap-x-3">
                    <Led on />
                    <dt className="font-medium">{k}</dt>
                    <dd className="text-[15px] text-muted">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          {/* ---- the four disclaimers: each a claim and its consequence ---- */}
          <section id="trust" aria-labelledby="trust-h" className="mt-[clamp(72px,9vw,112px)]">
            <h2 className="h2" id="trust-h">
              Four things LearnFRC won&rsquo;t pretend to be
            </h2>
            <dl className="mt-8 border-t border-line">
              <div className="border-b border-line py-5">
                <dt className="h4">Not the rulebook</dt>
                <dd className="mt-2 max-w-[62ch] text-[16px] leading-relaxed text-muted">
                  LearnFRC explains the game, but the{" "}
                  <a className="link" href={MANUAL} target="_blank" rel="noopener noreferrer">
                    official FIRST game manual
                  </a>{" "}
                  is the only authority on rules. Where they disagree, the manual wins and
                  we&rsquo;re wrong.
                </dd>
              </div>
              <div className="border-b border-line py-5">
                <dt className="h4">Not affiliated with FIRST</dt>
                <dd className="mt-2 max-w-[62ch] text-[16px] leading-relaxed text-muted">
                  LearnFRC is an independent educational project and is not affiliated with,
                  sponsored by, or endorsed by FIRST®. FIRST® and FRC® are trademarks of FIRST.
                </dd>
              </div>
              <div className="border-b border-line py-5">
                <dt className="h4">Not a substitute for building</dt>
                <dd className="mt-2 max-w-[62ch] text-[16px] leading-relaxed text-muted">
                  Reading about swerve is not the same as assembling one. The lessons are written
                  to get you to the shop faster, not to replace it.
                </dd>
              </div>
              <div className="border-b border-line py-5">
                <dt className="h4">Not finished</dt>
                <dd className="mt-2 max-w-[62ch] text-[16px] leading-relaxed text-muted">
                  Content is added and revised all the time, and a lesson written for one season
                  may need updating for the next.
                </dd>
              </div>
            </dl>
          </section>

          {/* ---- corrections ---- */}
          <section id="correct" aria-labelledby="correct-h" className="mt-[clamp(72px,9vw,112px)]">
            <h2 className="h2" id="correct-h">
              Corrections are the most useful thing you can send
            </h2>
            <div className="prose mt-6">
              <p>There are two ways to send one.</p>
              <p>
                <strong>Suggest an edit on the page itself.</strong> Open any{" "}
                <Link className="link" href="/guides">
                  lesson
                </Link>{" "}
                or{" "}
                <Link className="link" href="/blog">
                  article
                </Link>{" "}
                and use the &ldquo;Suggest an edit&rdquo; control. You&rsquo;ll need a free
                account so the change is attributable to someone. Your suggestion lands in a
                public queue on the{" "}
                <Link className="link" href="/contributions">
                  contributions page
                </Link>
                , where anyone can see what&rsquo;s open, what was merged, and who sent it.
              </p>
              <p>
                <strong>Or just describe it.</strong>{" "}
                If it&rsquo;s faster to say what&rsquo;s
                wrong than to write the fix, use the{" "}
                <Link className="link" href={CONTACT_PATH}>
                  contact form
                </Link>{" "}
                with the page URL. No account, and no email address unless you want a reply.
              </p>
              <p>
                Rule references, part numbers, prices and deadlines go stale every season. Those
                are exactly the reports worth sending.
              </p>
            </div>
          </section>

          {/* ---- following ---- */}
          <section id="follow" aria-labelledby="follow-h" className="mt-[clamp(72px,9vw,112px)]">
            <h2 className="h2" id="follow-h">
              New pages, however you read things
            </h2>
            <div className="prose mt-6">
              <p>
                New articles are published to an{" "}
                <a className="link" href="/rss.xml">
                  RSS feed
                </a>{" "}
                you can add to any reader, and there&rsquo;s an email list in the footer of every
                page if you&rsquo;d rather get new lessons that way. Both are free, and the email
                list is one-click unsubscribe.
              </p>
            </div>
          </section>

          {/* ---- the close: the one question this page can't answer ---- */}
          <section aria-label="Contact" className="card mt-[clamp(72px,9vw,112px)] flex flex-wrap items-center justify-between gap-5">
            <p className="max-w-[46ch]">
              Questions, corrections, or something you wish LearnFRC covered? Use the form, or
              email{" "}
              <a className="link [overflow-wrap:anywhere]" href={`mailto:${PUBLIC_CONTACT_EMAIL}`}>
                {PUBLIC_CONTACT_EMAIL}
              </a>
              .
            </p>
            <Link href={CONTACT_PATH} className="btn btn--go shrink-0 max-sm:w-full">
              Message me
            </Link>
          </section>

          <ul className="mt-6 flex flex-wrap gap-2.5">
            <li>
              <a href={REPO} target="_blank" rel="noopener noreferrer" className="chip">
                Source on GitHub
                <ArrowOut className="size-4" />
              </a>
            </li>
            <li>
              <a href="/rss.xml" className="chip">
                RSS feed
              </a>
            </li>
            <li>
              <Link href="/privacy" className="chip">
                Privacy policy
              </Link>
            </li>
            <li>
              <Link href="/terms" className="chip">
                Terms of service
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </>
  );
}
