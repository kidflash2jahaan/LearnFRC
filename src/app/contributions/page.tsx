import type { Metadata } from "next";
import Link from "next/link";
import { getPublicContributions, type PublicContribution } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { blockedSetFor, withoutBlockedUsernames } from "@/lib/app/blocks";
import { REPORT_REASONS } from "@/lib/app/reports";
import { ReportControl } from "@/components/safety/report-control";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { EmptyState } from "@/components/ui/empty-state";
import { DISCORD_URL, GITHUB_URL } from "@/lib/community";

export const metadata: Metadata = {
  // The root template appends " · LearnFRC", so it is not repeated here.
  title: "Community contributions",
  description:
    "See what the LearnFRC community is improving in the open: pending edit suggestions and new-lesson proposals, plus what's recently been merged. Anyone with an account can suggest a change.",
  alternates: { canonical: "/contributions" },
};

// Rendered per request, because what a signed-in reader sees depends on who
// they have blocked (src/lib/app/blocks.ts): a blocked member's suggestions
// are left off for them. The queue itself is still read from the one-minute
// cache in getPublicContributions, so this costs a session check, not a query.
export const dynamic = "force-dynamic";

/**
 * /contributions: every change to the site, in the open.
 *
 * WHAT THIS PAGE IS FOR: a stranger or a member asks "is this site edited by
 * one person behind a curtain, or can I fix the thing I just found wrong?" So
 * the page has two jobs: show the queue as it actually stands, and tell
 * somebody how to add to it. The hero does the second, with the queue's two
 * counts in a small frame beside it; the rest of the page is the queue.
 *
 * Open items get room and quote the author's note, because they are things
 * you might act on. Resolved items are receipts, so they are one line each and
 * run in two columns.
 *
 * THREE STATES, NEVER BY COLOUR ALONE. Open is a plain chip with an unlit LED,
 * merged a green chip with a lit one, declined a plain chip in muted text,
 * and all three carry the word.
 *
 * Behaviour is unchanged: same route, same `dynamic`, same metadata, same
 * `getPublicContributions()` and `getSession()` calls, same block filtering,
 * same report control, same links out.
 *
 * Server Component.
 */

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const s = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30);
  return `${mo}mo ago`;
}

/** `edit` and `submission` are the two things a member can file. */
function kindLabel(kind: PublicContribution["kind"]): string {
  return kind === "edit" ? "Edit suggestion" : "Lesson proposal";
}

/** The state of one line, in words as well as shape. */
function StatusStamp({ status }: { status: PublicContribution["status"] }) {
  if (status === "merged")
    return (
      <span className="chip chip--go">
        <Led size="sm" on />
        Merged
      </span>
    );
  if (status === "declined")
    return (
      <span className="chip chip--line text-muted">
        <Led size="sm" />
        Declined
      </span>
    );
  return (
    <span className="chip chip--line">
      <Led size="sm" />
      Open
    </span>
  );
}

/** Who filed it, and when. */
function Byline({ c }: { c: PublicContribution }) {
  const when = timeAgo(c.date);
  return (
    <p className="mt-1.5 text-[14px] text-muted">
      Filed by{" "}
      {c.byUsername ? (
        <Link href={`/u/${c.byUsername}`} className="link">
          @{c.byUsername}
        </Link>
      ) : (
        <span className="text-[var(--text)]">a member</span>
      )}
      {when ? `, ${when}` : ""}
    </p>
  );
}

/** One open item: status and kind on the left, the work on the right. */
function OpenEntry({ c, canReport }: { c: PublicContribution; canReport: boolean }) {
  return (
    <li className="grid gap-x-8 gap-y-3 border-b border-line py-7 lg:grid-cols-12">
      <div className="flex flex-wrap items-center gap-3 lg:col-span-3 lg:block">
        <StatusStamp status={c.status} />
        <p className="text-[14px] text-muted lg:mt-3">{kindLabel(c.kind)}</p>
      </div>

      <div className="min-w-0 lg:col-span-8 lg:col-start-5">
        <h3 className="text-[18px] font-medium leading-snug">
          {c.targetPath ? (
            <Link href={c.targetPath} className="link link--ink">
              {c.targetTitle}
            </Link>
          ) : (
            c.targetTitle
          )}
        </h3>

        <Byline c={c} />

        {/* The author's own words, quoted rather than paraphrased: this is
            what tells a reader whether the change is worth their time. */}
        {c.note && (
          <figure className="mt-4 max-w-[64ch]">
            <figcaption className="label">What they wrote</figcaption>
            <blockquote className="well mt-2 text-[15px] leading-[1.55]">
              &ldquo;{c.note.slice(0, 400)}&rdquo;
            </blockquote>
          </figure>
        )}

        {/* Signed in and not your own: the author's words are theirs, so
            they can be reported (src/lib/app/reports.ts). */}
        {canReport && (
          <div className="mt-3">
            <ReportControl
              reasons={REPORT_REASONS}
              contentKind={c.kind}
              contentId={c.id}
              surface="contributions"
              label="Report"
              what={c.kind === "edit" ? "this suggestion" : "this proposal"}
            />
          </div>
        )}
      </div>
    </li>
  );
}

/** One resolved line: a receipt, so it is one line. */
function ResolvedLine({ c }: { c: PublicContribution }) {
  const when = timeAgo(c.date);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line py-3.5">
      <StatusStamp status={c.status} />
      <span className="min-w-0 flex-1 text-[16px] font-medium leading-snug">
        {c.targetPath ? (
          <Link href={c.targetPath} className="link link--ink">
            {c.targetTitle}
          </Link>
        ) : (
          c.targetTitle
        )}
      </span>
      <span className="shrink-0 text-[14px] text-muted">{when}</span>
    </li>
  );
}

export default async function ContributionsPage() {
  const [queue, { user, profile }] = await Promise.all([getPublicContributions(), getSession()]);
  // Anything filed by somebody the reader blocked is left off, for them only.
  const blocked = await blockedSetFor(user?.id);
  const open = withoutBlockedUsernames(queue.open, blocked, (c) => c.byUsername);
  const resolved = withoutBlockedUsernames(queue.resolved, blocked, (c) => c.byUsername);
  const myHandle = profile?.username?.toLowerCase() ?? null;
  const canReport = (c: PublicContribution) =>
    !!user && (!c.byUsername || c.byUsername.toLowerCase() !== myHandle);

  return (
    <>
      {/* ===================== HERO ===================== */}
      <section className="enter wrap page" aria-labelledby="contrib-h">
        <div className="g12 items-center gap-y-10">
          <div className="col-span-12 lg:col-span-6">
            <EnterTitle id="contrib-h" className="h1">
              Every change to this site, in the open
            </EnterTitle>
            <p className="lead mt-6" data-enter-item="1">
              Anyone with an account can suggest an edit or propose a lesson.
              This is the whole queue: the part waiting on a review and the part
              that already went live.
            </p>
            <p className="mt-5 max-w-[52ch] text-[16px] leading-[1.6]" data-enter-item="2">
              Open the lesson or article that is wrong, scroll to the bottom,
              and hit &ldquo;Suggest an edit&rdquo;. Say what is wrong and what it
              should say instead. You keep the credit when it lands.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3" data-enter-item="3">
              <Link href="/guides" className="btn btn--go">
                Find something to improve
                <Arrow />
              </Link>
              <a href={DISCORD_URL} className="btn btn--line" target="_blank" rel="noopener noreferrer">
                Join the Discord
              </a>
            </div>
            <p className="small mt-5 max-w-[52ch]" data-enter-item="3">
              Want to help build the site or the app itself? The code is{" "}
              <a className="link" href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                on GitHub
              </a>
              , and every change comes in as a pull request.
            </p>
          </div>

          {/* The queue right now, as two honest counts. */}
          <div className="col-span-12 lg:col-span-5 lg:col-start-8" data-enter-media>
            <div className="frame">
              <div className="frame__bar">
                <b>The queue right now</b>
              </div>
              <div className="frame__body grid grid-cols-2 gap-6">
                <div>
                  <p className="num num--xl">{open.length}</p>
                  <p className="label mt-2.5">Waiting on a review</p>
                </div>
                <div>
                  <p className="num num--xl">{resolved.length}</p>
                  <p className="label mt-2.5">Recently decided</p>
                </div>
              </div>
              <div className="frame__foot py-3">
                <p className="small">
                  Every suggestion is read by a person, and the decision is written
                  here either way.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== WAITING ON A REVIEW ===================== */}
      <section className="wrap pb-[var(--padb)]" aria-labelledby="open-h">
        <div className="border-t border-line pt-10">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
            <div>
              <h2 id="open-h" className="h2">
                Waiting on a review
              </h2>
              <p className="lead mt-4">
                Filed, not yet decided. The note under each one is the
                author&rsquo;s own, so you can see the argument before you open
                the page.
              </p>
            </div>
            {open.length > 0 && (
              <p className="small tabular-nums">
                {open.length} {open.length === 1 ? "item" : "items"}
              </p>
            )}
          </div>

          {open.length === 0 ? (
            <EmptyState
              className="mt-8 max-w-[560px]"
              title="Nothing is waiting on a review"
              action={
                <Link href="/guides" className="btn btn--line btn--sm">
                  Open a lesson
                </Link>
              }
            >
              Every suggestion filed so far has been decided. Spot something
              wrong? Open a lesson and suggest the fix.
            </EmptyState>
          ) : (
            <ul className="mt-4">
              {open.map((c) => (
                <OpenEntry key={`${c.kind}-${c.id}`} c={c} canReport={canReport(c)} />
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* ===================== ALREADY DECIDED =====================
          The densest block on the page. These are receipts: the reader wants
          to know the queue moves, not to study each line. */}
      {resolved.length > 0 && (
        <section className="wrap pb-[var(--padb)]" aria-labelledby="decided-h">
          <div className="border-t border-line pt-10">
            <h2 id="decided-h" className="h2">
              Already decided
            </h2>
            <p className="lead mt-4">
              The last few that were merged or turned down. A declined suggestion
              stays on the record too.
            </p>

            {/* One column: a short receipt list read newest first, which two
                columns turned into a zigzag. */}
            <ul className="mt-8 max-w-[840px] border-t border-line">
              {resolved.map((c) => (
                <ResolvedLine key={`${c.kind}-${c.id}`} c={c} />
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
