import type { ReactNode } from "react";
import Link from "next/link";

/**
 * The data table. Every kind of data LearnFRC holds, why it is held, and the
 * one move that gets rid of it.
 *
 * A privacy policy is read by someone asking three questions: what do you have
 * on me, why, and how do I make it stop. Ten paragraphs make the reader
 * reassemble that answer themselves. A short table hands it over, and the
 * sections underneath stay for the detail. It covers the website and the app,
 * which share one account.
 *
 * The file name is historical. Nothing in this table is invented: every row
 * restates something the policy below actually says.
 *
 * Server Component. Static rows cost no client JavaScript.
 */

type Row = { what: string; detail: string; why: string; remove: ReactNode };

/* Phones get one block per row instead of a four-column scroller cut off
   mid-word: the row's name, then each cell under its column head, which
   comes from data-label as a small muted line. */
const CELL =
  "py-4 align-top leading-[1.55] max-sm:block max-sm:border-0 max-sm:p-0 max-sm:pt-3 max-sm:before:block max-sm:before:pb-0.5 max-sm:before:text-[13px] max-sm:before:font-medium max-sm:before:text-muted max-sm:before:content-[attr(data-label)]";

export function DataLedger({
  contactHref,
  classesHref = null,
}: {
  contactHref: string;
  /**
   * The policy's "Live classes" section, only while classes are visible.
   * Null leaves the row out, so a release without classes has no trace.
   */
  classesHref?: string | null;
}) {
  const rows: Row[] = [
    {
      what: "Account",
      detail:
        "Email, name, username and password, plus your team number, role and bio if you add them. Signing in with Google or Apple shares your name and email, and Google a picture link. Some accounts also hold a profile photo link, which is never shown.",
      why: "Signs you in and fills your public profile.",
      remove: (
        <>
          Clear the field in{" "}
          <Link href="/settings" className="link">
            settings
          </Link>
          {" "}(an old photo link has its own delete box there), or delete the
          whole account there or in the app&rsquo;s Settings.
        </>
      ),
    },
    {
      what: "Learning activity",
      detail:
        "Lessons finished, quiz results, XP, streaks, badges, certificates, bookmarks and calculator scenarios you save.",
      why: "Shows your progress and issues department certificates.",
      remove: "Goes with the account when you delete it.",
    },
    ...(classesHref
      ? [
          {
            what: "Live classes",
            detail:
              "Birth month and year, a student’s confirmation that a parent knows, a teacher’s parent’s email and OK, join and leave times, video recordings, transcripts, class chat and AI notes, and the name on a teacher’s hours letter.",
            why: "Records that a parent knows or said OK, keeps every class safe and on topic, and counts teachers’ hours.",
            remove: (
              <>
                Recordings go after 7 days, transcripts and chat after a year,
                and most of the rest with the account. Consent proof and safety
                evidence stay longer:{" "}
                <a href={classesHref} className="link">
                  see Live classes
                </a>
                .
              </>
            ),
          },
        ]
      : []),
    {
      what: "What you send",
      detail:
        "Contact messages, suggested edits, submitted lessons, teacher applications, and reports and blocks.",
      why: "So we can answer, review and act on them.",
      remove: (
        <>
          Edits, submitted lessons and applications go with the account.{" "}
          <Link href={contactHref} className="link">
            Ask
          </Link>{" "}
          for anything else.
        </>
      ),
    },
    {
      what: "Technical",
      detail:
        "The IP address you signed up from, IP records for rate limits, when you were last active, server logs and page counts.",
      why: "Stops abuse, keeps the service up, shows what is used.",
      remove:
        "Rate-limit records go after a day. The sign-up IP goes with the account.",
    },
    {
      what: "Newsletter",
      detail: "Your email address, and only if you opted in.",
      why: "Sends occasional updates about the site.",
      remove: (
        <>
          One click on the unsubscribe link in any email, or{" "}
          <Link href={contactHref} className="link">
            ask
          </Link>
          .
        </>
      ),
    },
  ];

  return (
    <div className="card card--flush">
      <div className="scroll-x">
        <table className="table table--boxed max-sm:block sm:min-w-[46rem]">
          <caption className="sr-only">
            Everything LearnFRC holds, why it is kept, and how to get rid of it
          </caption>
          <thead className="max-sm:hidden">
            <tr>
              <th scope="col" className="w-[9rem]">
                What
              </th>
              <th scope="col">What it is</th>
              <th scope="col">Why it is kept</th>
              <th scope="col">How to remove it</th>
            </tr>
          </thead>
          <tbody className="max-sm:block">
            {rows.map((r) => (
              <tr
                key={r.what}
                className="max-sm:block max-sm:border-b max-sm:border-line max-sm:px-5 max-sm:py-5 max-sm:last:border-b-0"
              >
                {/* A row header, so it reads as a label rather than taking the
                    column heads' muted size and stronger rule. */}
                <th
                  scope="row"
                  className="whitespace-normal border-line py-4 align-top text-[15px] font-medium text-[var(--text)] max-sm:block max-sm:border-0 max-sm:p-0 max-sm:text-[16px]"
                >
                  {r.what}
                </th>
                <td data-label="What it is" className={CELL}>
                  {r.detail}
                </td>
                <td data-label="Why it is kept" className={`${CELL} text-muted`}>
                  {r.why}
                </td>
                <td data-label="How to remove it" className={CELL}>
                  {r.remove}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
