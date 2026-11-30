import { Skeleton } from "@/components/ui/skeleton";

/**
 * /admin is the heaviest render on the site: the dashboard view-model and the
 * feedback list are awaited in one `Promise.all` before a single byte of the
 * page can be produced. That wait is what this covers.
 *
 * The rule this file follows: draw everything that is KNOWN, and only put a
 * placeholder where a figure goes. The cards, their dividers and every panel
 * header do not depend on the query, so they are real here, not grey blocks.
 * What pulses is the handful of words and numbers the database has not handed
 * over yet.
 *
 * Geometry is read off src/app/admin/page.tsx:
 *  - head     the split: words on the left, the "Waiting on a person" frame
 *             on the right with its rows
 *  - totals   one card, four cells, 2 across under 1024 and 4 at 1024+
 *  - tally    one card, three columns of 4 / 4 / 3 readings
 *  - panels   every one is CLOSED on first paint, so each is a bare 64px
 *             header: Growth, Activation funnel, six in the two-column grid,
 *             Feedback.
 *
 * Known and accepted mismatch: a NON-admin gets the locked page, which this
 * looks nothing like. That branch returns before any query runs, so it
 * renders about as fast as this can be swapped out.
 */

/** A closed panel: the card is real, the title is not. */
function PanelRow() {
  return (
    <div className="card card--flush flex min-h-16 items-center justify-between gap-4 px-[var(--card-pad)]">
      <Skeleton className="h-5 w-48 max-w-[60%]" />
      <Skeleton className="h-3.5 w-14" />
    </div>
  );
}

/** One reading in the tally card. */
function ReadingRow() {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <span className="min-w-0 flex-1">
        <Skeleton className="h-4 w-40 max-w-full" />
        <Skeleton className="mt-2 h-3 w-28 max-w-full" />
      </span>
      <Skeleton className="h-6 w-14 shrink-0" />
    </div>
  );
}

function SectionHead({ w }: { w: string }) {
  return (
    <div>
      <Skeleton className={`h-7 ${w} max-w-full`} />
      <Skeleton className="mt-3 h-3.5 w-full max-w-[52ch]" />
    </div>
  );
}

export default function AdminLoading() {
  return (
    <div className="wrap page" aria-busy="true">
      <span className="vh" role="status">
        Loading the admin dashboard
      </span>

      <header className="split items-start">
        <div className="split__text">
          <Skeleton className="h-[clamp(30px,3.4vw,48px)] w-full max-w-[24ch]" />
          <Skeleton className="mt-2 h-[clamp(30px,3.4vw,48px)] w-3/5" />
          <div className="mt-6 grid max-w-[52ch] gap-2.5">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <Skeleton className="mt-6 h-4 w-48" />
        </div>
        <div className="split__ui">
          <div className="frame">
            <div className="frame__bar">
              <Skeleton className="h-3.5 w-36" />
            </div>
            <div className="divide-y divide-line">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex min-h-14 items-center gap-4 px-5 py-3">
                  <Skeleton className="h-7 w-10 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <Skeleton className="h-4 w-full max-w-[14rem]" />
                    <Skeleton className="mt-2 h-3 w-28" />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </header>

      <section className="mt-16 lg:mt-20">
        <SectionHead w="w-64" />
        <div className="card card--flush mt-6 grid grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className={`border-line p-[var(--card-pad)] ${i % 2 === 1 ? "border-l" : ""} ${i >= 2 ? "max-lg:border-t" : ""} ${i === 2 ? "lg:border-l" : ""}`}
            >
              <Skeleton className="h-[clamp(36px,3.4vw,46px)] w-3/4" />
              <Skeleton className="mt-3 h-3 w-full" />
              <Skeleton className="mt-1.5 h-3 w-1/2" />
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16 lg:mt-20">
        <Skeleton className="h-7 w-48" />
        <div className="card card--flush mt-6 grid grid-cols-1 divide-y divide-line lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {[4, 4, 3].map((rows, col) => (
            <div key={col} className="p-[var(--card-pad)]">
              <Skeleton className="h-5 w-28" />
              <div className="mt-4 divide-y divide-line">
                {Array.from({ length: rows }).map((_, i) => (
                  <ReadingRow key={i} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16 lg:mt-20">
        <SectionHead w="w-72" />
        <div className="mt-6 grid gap-4">
          <PanelRow />
          <PanelRow />
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <PanelRow key={i} />
            ))}
          </div>
          <PanelRow />
        </div>
      </section>
    </div>
  );
}
