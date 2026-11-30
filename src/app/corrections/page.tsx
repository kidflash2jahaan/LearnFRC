import type { Metadata } from "next";
import Link from "next/link";
import { ReportForm } from "@/components/report-form";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { EmptyState } from "@/components/ui/empty-state";
import { undash } from "@/components/guides/undash";
import { getPublicContributions } from "@/lib/queries";
import {
  formatLogDate,
  sortedCorrections,
  type Correction,
  type CorrectionStatus,
} from "@/lib/corrections";

export const metadata: Metadata = {
  // The root template appends " · LearnFRC", so don't repeat it here.
  title: "Corrections log",
  description:
    "Every substantive correction to a LearnFRC lesson or article: what was wrong, what it says now, and the source we checked it against, plus the problems we know about and haven't fixed yet.",
  alternates: { canonical: "/corrections" },
};

// Reader-submitted edits merge on their own schedule; the editorial half of the
// log is a constant, so this only needs to be fresh-ish.
export const revalidate = 300;

/**
 * A status chip. Each state says what it means in words, and each has its
 * own shape as well as its colour, so it survives greyscale: a lit green LED
 * on a pale green chip for a fix that shipped, a lit red LED on a pale red
 * chip for a problem still open (it is a known error, the one job red has),
 * and an unlit LED on a plain chip for a report that turned out not to be an
 * error.
 */
const STATUS: Record<CorrectionStatus, { label: string; chip: string; led: "go" | "stop" | "off" }> = {
  corrected: { label: "Corrected", chip: "chip--go", led: "go" },
  open: { label: "Not fixed yet", chip: "chip--stop", led: "stop" },
  checked: { label: "Checked, no error", chip: "chip--line", led: "off" },
};

function Stamp({ status }: { status: CorrectionStatus }) {
  const s = STATUS[status];
  return (
    <span className={`chip ${s.chip}`}>
      <Led size="sm" on={s.led !== "off"} tone={s.led === "stop" ? "stop" : "go"} />
      {s.label}
    </span>
  );
}

/**
 * One entry in the log.
 *
 * A reader scanning for "has this bitten me yet" needs the date and the
 * status in a fixed left column they can run their eye down, so the log is
 * rows: when and what state on the left, the account of what happened beside
 * it. No cards: fifteen identical boxes is a wall.
 */
function Entry({ c }: { c: Correction }) {
  const raisedLabel = c.status === "corrected" ? "What was wrong" : "What was raised";
  const outcomeLabel =
    c.status === "corrected"
      ? "What it says now"
      : c.status === "open"
        ? "Where it stands"
        : "What we found";

  return (
    <li
      id={c.id}
      className="grid scroll-mt-[calc(var(--nav)+24px)] gap-x-8 gap-y-4 border-b border-line py-8 last:border-b-0 lg:grid-cols-12"
    >
      {/* left: when, and what state it is in */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 lg:col-span-3 lg:block">
        <time dateTime={c.date} className="block text-[15px] font-medium">
          {formatLogDate(c.date)}
        </time>
        <span className="lg:mt-3 lg:block">
          <Stamp status={c.status} />
        </span>
        {c.affects.length > 0 && (
          <p className="w-full text-[14px] leading-[1.5] text-muted lg:mt-4">
            {c.affects.map((t, i) => (
              <span key={t.path}>
                <Link href={t.path} className="link">
                  {undash(t.title)}
                </Link>
                {i < c.affects.length - 1 && <span aria-hidden="true">, </span>}
              </span>
            ))}
          </p>
        )}
      </div>

      {/* right: the account */}
      <div className="min-w-0 lg:col-span-8 lg:col-start-5">
        <h3 className="h4">
          <a href={`#${c.id}`} className="text-[var(--text)] no-underline hover:text-go-ink">
            {undash(c.summary)}
          </a>
        </h3>

        <dl className="mt-4 grid max-w-[68ch] gap-4">
          <div>
            <dt className="text-[14px] font-medium">{raisedLabel}</dt>
            <dd className="mt-1 text-[16px] leading-[1.6] text-muted">{undash(c.raised)}</dd>
          </div>
          <div>
            <dt className="text-[14px] font-medium">{outcomeLabel}</dt>
            <dd className="mt-1 text-[16px] leading-[1.6] text-muted">{undash(c.outcome)}</dd>
          </div>
        </dl>

        {c.quote && (
          <figure className="mt-5 max-w-[68ch]">
            <figcaption className="label">What the page says now</figcaption>
            <blockquote className="well mt-2 text-[16px] leading-[1.6]">{undash(c.quote)}</blockquote>
          </figure>
        )}

        {(c.sources?.length || c.reportedAt) && (
          <ul className="mt-5 flex flex-col gap-1">
            {c.sources?.map((s) => (
              <li key={s.url} className="text-[14px] text-muted">
                Source:{" "}
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="link">
                  {undash(s.title)}
                </a>
              </li>
            ))}
            {c.reportedAt && (
              <li className="text-[14px] text-muted">
                Reported at:{" "}
                <a
                  href={c.reportedAt.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  {undash(c.reportedAt.title)}
                </a>
              </li>
            )}
          </ul>
        )}
      </div>
    </li>
  );
}

/** A section heading row for the log: the heading and, on the right, a count. */
function LogHead({ id, title, note }: { id: string; title: string; note?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
      <h2 id={id} className="h3">
        {title}
      </h2>
      {note && <p className="small">{note}</p>}
    </div>
  );
}

/**
 * /corrections: the public record of what this site got wrong.
 *
 * A hero that says it plainly and offers the report form, the four counts in
 * one quiet row (the open problems first, at the same size as the fixes), a
 * key to the three statuses, then the log itself: known problems first, then
 * corrections and checks, then reader edits that were merged, then the two
 * ways to report something.
 */
export default async function CorrectionsPage() {
  const entries = sortedCorrections();
  const open = entries.filter((c) => c.status === "open");
  const logged = entries.filter((c) => c.status !== "open");
  const correctedCount = entries.filter((c) => c.status === "corrected").length;
  const checkedCount = entries.filter((c) => c.status === "checked").length;

  // The other half of the record: edit suggestions readers sent through the
  // "Suggest an edit" control that were reviewed and merged. Real rows, real
  // dates, real people. Nothing hand-written about this section.
  const { resolved } = await getPublicContributions();
  const merged = resolved.filter((c) => c.kind === "edit" && c.status === "merged");

  // The page's argument is the count itself: a log that only ever listed wins
  // would not be worth publishing, so the open problems come first.
  const tally = [
    { n: open.length, label: "Known and not fixed" },
    { n: correctedCount, label: "Corrected" },
    { n: checkedCount, label: "Checked, not an error" },
    { n: merged.length, label: "Reader edits merged" },
  ];

  const KEY: [CorrectionStatus, string][] = [
    ["corrected", "The content was wrong or misleading and has been changed."],
    [
      "checked",
      "Someone reported an error, we checked, and the content turned out to be right. Logged anyway, because a log that only lists wins isn't a log.",
    ],
    [
      "open",
      "A problem we know about and haven't fixed yet. Listed here so you can see it before it bites you.",
    ],
  ];

  return (
    <>
      {/* ===================== HERO ===================== */}
      <section className="enter wrap page" aria-labelledby="corrections-h">
        <div className="max-w-[820px]">
          <EnterTitle id="corrections-h" className="h1">
            Corrections log: everything this site has got wrong
          </EnterTitle>
          <p className="lead mt-6" data-enter-item="1">
            LearnFRC&rsquo;s lessons are AI-assisted: drafted from primary
            sources, then reviewed and edited by hand. That process gets things
            wrong sometimes. This page is where those mistakes are written down,
            with what it says now and the source you can check it against.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3" data-enter-item="2">
            <a href="#report" className="btn btn--go">
              Report something wrong
              <Arrow />
            </a>
            <span className="hint">No account and no email address needed.</span>
          </div>
        </div>

        {/* the counts, one quiet row */}
        <dl
          className="mt-[clamp(48px,6vw,80px)] grid grid-cols-2 gap-x-6 gap-y-8 border-t border-line pt-8 lg:grid-cols-4"
          aria-label="Log totals"
          data-enter-item="3"
        >
          {tally.map((t) => (
            <div key={t.label} className="flex flex-col-reverse">
              <dt className="label mt-2">{t.label}</dt>
              <dd className="num num--l">{t.n}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ===================== HOW TO READ IT ===================== */}
      <section className="wrap pb-[var(--padb)]" aria-labelledby="key-h">
        <div className="split">
          <div className="split__text lg:col-span-5">
            <h2 id="key-h" className="h2">
              How to read the log
            </h2>
            <p className="lead mt-5">
              This log opened on {formatLogDate("2026-08-10")}. Entries dated that
              day include older fixes that were confirmed against the live pages
              when the log was started, so the date is when the entry was written
              down, not always when the edit shipped. From here on, each
              correction is logged as it happens. It covers content accuracy
              only, it is not a changelog for site features.
            </p>
          </div>

          <dl className="split__ui lg:col-span-6 lg:col-start-7">
            {KEY.map(([status, meaning]) => (
              <div
                key={status}
                className="grid gap-x-6 gap-y-2 border-b border-line py-5 first:pt-0 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)] sm:items-baseline"
              >
                <dt>
                  <Stamp status={status} />
                </dt>
                <dd className="text-[16px] leading-[1.6] text-muted">{meaning}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ===================== THE LOG =====================
          Known problems first. They're the least flattering and the most
          useful thing on the page. */}
      <div className="wrap pb-[var(--padb)]">
        {open.length > 0 && (
          <section aria-labelledby="open-log" className="border-t border-line pt-10">
            <LogHead
              id="open-log"
              title="Known problems, not yet fixed"
              note="Found during review, not corrected yet"
            />
            <ul className="mt-2">
              {open.map((c) => (
                <Entry key={c.id} c={c} />
              ))}
            </ul>
          </section>
        )}

        <section
          aria-labelledby="logged"
          className={`border-t border-line pt-10 ${open.length > 0 ? "mt-[clamp(56px,7vw,88px)]" : ""}`}
        >
          <LogHead
            id="logged"
            title="Corrections and checks"
            note={`${logged.length} ${logged.length === 1 ? "entry" : "entries"}, newest first`}
          />
          {logged.length ? (
            <ul className="mt-2">
              {logged.map((c) => (
                <Entry key={c.id} c={c} />
              ))}
            </ul>
          ) : (
            <EmptyState className="mt-6 max-w-[560px]" title="Nothing logged yet">
              The first entry lands the first time something here turns out to
              be wrong.
            </EmptyState>
          )}
        </section>

        {/* Reader edits that were reviewed and merged, straight from the
            database. Tighter than the log above: there is no "what was wrong
            / what it says now" pair to print. */}
        <section
          aria-labelledby="reader-edits"
          className="mt-[clamp(56px,7vw,88px)] border-t border-line pt-10"
        >
          <LogHead id="reader-edits" title="Reader edits, merged" />
          <p className="small mt-2 max-w-[62ch] text-[15px]">
            Changes readers submitted through &ldquo;Suggest an edit&rdquo; that
            were reviewed and merged into the content. Every suggestion, merged
            or declined, is on the{" "}
            <Link href="/contributions" className="link">
              contributions page
            </Link>
            .
          </p>

          {merged.length ? (
            <ul className="mt-4">
              {merged.map((m) => (
                <li
                  key={m.id}
                  className="grid gap-x-8 gap-y-3 border-b border-line py-6 last:border-b-0 lg:grid-cols-12"
                >
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 lg:col-span-3 lg:block">
                    <time dateTime={m.date} className="block text-[15px] font-medium">
                      {formatLogDate(m.date)}
                    </time>
                    <span className="lg:mt-3 lg:block">
                      <span className="chip chip--go">
                        <Led size="sm" on />
                        Merged
                      </span>
                    </span>
                  </div>
                  <div className="min-w-0 lg:col-span-8 lg:col-start-5">
                    <h3 className="text-[17px] font-medium leading-snug">
                      {m.targetPath ? (
                        <Link href={m.targetPath} className="link link--ink">
                          {m.targetTitle}
                        </Link>
                      ) : (
                        m.targetTitle
                      )}
                    </h3>
                    {m.note && (
                      <p className="well mt-3 max-w-[68ch] text-muted">
                        {m.note.slice(0, 400)}
                      </p>
                    )}
                    <p className="mt-2 text-[14px] text-muted">
                      Reported by{" "}
                      {m.byUsername ? (
                        <Link href={`/u/${m.byUsername}`} className="link">
                          @{m.byUsername}
                        </Link>
                      ) : (
                        "a member"
                      )}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState className="mt-6 max-w-[560px]" title="No reader edits merged yet">
              The first one to land shows up here with the date and the handle
              that sent it.
            </EmptyState>
          )}
        </section>

        {/* ===================== REPORTING =====================
            The no-account route first and in full, not a link to a control
            that tells signed-out readers to make an account. */}
        <section
          id="report"
          aria-labelledby="report-h"
          className="mt-[clamp(56px,7vw,88px)] scroll-mt-[calc(var(--nav)+24px)] border-t border-line pt-10"
        >
          <h2 id="report-h" className="h2">
            Report an error
          </h2>
          <p className="lead mt-4">Two ways, and the first one needs nothing from you at all.</p>

          <div className="mt-10 grid gap-x-6 gap-y-12 lg:grid-cols-12 lg:items-start">
            <div className="card lg:col-span-7">
              <h3 className="h3">Just tell me</h3>
              <p className="mt-2 max-w-[58ch] text-[16px] leading-[1.6] text-muted">
                No account and no email needed. Describe what&rsquo;s wrong and
                send it. The email field is optional and exists only if you want
                a reply. A correction to a fact gets an entry on this page
                whether or not the person who reported it wrote the fix, and
                whether or not they told me who they are.
              </p>
              <div className="mt-6">
                <ReportForm kind="error" />
              </div>
            </div>

            <div className="lg:col-span-4 lg:col-start-9 lg:pt-[var(--card-pad)]">
              <h3 className="h3">Write the fix yourself</h3>
              <p className="mt-2 max-w-[52ch] text-[16px] leading-[1.6] text-muted">
                Open the lesson or article, scroll to the &ldquo;Sources and
                corrections&rdquo; box at the bottom, and use{" "}
                <strong className="font-semibold text-[var(--text)]">Suggest an edit</strong>.
                You can rewrite the text yourself: it goes into a review queue
                that is public from the moment you submit it. This one needs a
                free account, because the change is credited to you.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/guides" className="btn btn--line">
                  Browse the lessons
                </Link>
                <Link href="/contributions" className="tlink">
                  <span>See the open queue</span>
                  <Arrow />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
