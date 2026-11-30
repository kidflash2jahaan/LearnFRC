import { Skeleton } from "@/components/ui/skeleton";

/**
 * The dashboard's fallback, mirroring page.tsx section for section:
 *   hero         avatar + greeting, lead, two buttons; the next-up tile beside
 *   progress     the one frame: figures and level, the boards, the certificate
 *   departments  the heading row, then rows in two columns
 *
 * Tuned to the RETURNING learner, which is who waits on this page. The
 * frame and the tile are drawn for real (their 1px edges are what makes the
 * fallback land where the content does); only what goes inside them pulses.
 * The badges are left out because they sit well below the fold.
 */
export default function DashboardLoading() {
  return (
    <div aria-busy="true">
      {/* ===================== HERO ===================== */}
      <section className="wrap page pb-0">
        <div className="g12 items-center">
          <div className="col-span-12 lg:col-span-7">
            <div className="flex items-center gap-5">
              <Skeleton className="h-16 w-16 shrink-0 rounded-full" />
              <Skeleton className="h-[clamp(40px,4.6vw,66px)] w-72 max-w-full" />
            </div>
            <div className="mt-6 max-w-[46ch] space-y-2">
              <Skeleton className="h-5" />
              <Skeleton className="h-5 w-2/3" />
            </div>
            <div className="mt-9 flex flex-wrap gap-3">
              <Skeleton className="h-[52px] w-52 rounded-[var(--r-m)]" />
              <Skeleton className="h-[52px] w-36 rounded-[var(--r-m)]" />
            </div>
          </div>
          <div className="col-span-12 mt-10 lg:col-span-5 lg:col-start-8 lg:mt-0">
            <div className="card">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="mt-3 h-7 w-4/5" />
              <Skeleton className="mt-2 h-4 w-1/2" />
              <Skeleton className="mt-7 h-2 w-full rounded-full" />
            </div>
          </div>
        </div>
      </section>

      {/* ===================== PROGRESS ===================== */}
      <section className="wrap mt-[clamp(48px,6vw,80px)]">
        <div className="frame">
          <div className="frame__bar">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3.5 w-14" />
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)_minmax(0,4fr)]">
            <div className="border-b border-line md:col-span-2 lg:col-span-1 lg:border-b-0">
              <div className="grid grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className={`px-4 py-5 sm:px-6 ${i % 3 !== 0 ? "border-l border-line" : ""} ${
                      i >= 3 ? "border-t border-line" : ""
                    }`}
                  >
                    <Skeleton className="h-8 w-12" />
                    <Skeleton className="mt-2.5 h-3.5 w-16" />
                  </div>
                ))}
              </div>
              <div className="border-t border-line px-4 py-5 sm:px-6">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="mt-3 h-2 w-full rounded-full" />
                <Skeleton className="mt-3 h-3.5 w-32" />
              </div>
            </div>
            <div className="border-b border-line px-4 py-5 sm:px-6 md:border-b-0 lg:border-l">
              <Skeleton className="h-[52px] w-full rounded-[12px]" />
              <Skeleton className="mt-4 h-12 w-full rounded-[12px]" />
              <Skeleton className="mt-3 h-4 w-3/4" />
            </div>
            <div className="px-4 py-5 sm:px-6 md:border-l md:border-line">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-6 h-4 w-40" />
              <Skeleton className="mt-3 h-2 w-full rounded-full" />
              <Skeleton className="mt-3 h-3.5 w-24" />
            </div>
          </div>
        </div>
      </section>

      {/* ===================== DEPARTMENTS ===================== */}
      <section className="wrap mt-[clamp(64px,8vw,112px)]">
        <Skeleton className="h-6 w-56" />
        <div className="mt-10 grid gap-x-[var(--col-gap)] border-t border-line lg:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex min-h-[64px] items-center gap-5 border-b border-line py-3">
              <div className="min-w-0 flex-1">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="mt-2 h-3 w-24" />
              </div>
              <Skeleton className="hidden h-2 w-32 rounded-full sm:block" />
              <Skeleton className="h-4 w-10" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
