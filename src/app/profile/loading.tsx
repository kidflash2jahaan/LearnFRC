import { Skeleton } from "@/components/ui/skeleton";

/**
 * The profile fallback, mirroring page.tsx section for section: the header
 * with the three-figure frame beside it, the "Everything on file" table in
 * its card (eight rows, the real count), and the badge list. The frame and
 * the card are drawn for real, because their edges are what has to be in
 * the right place when the data lands; only what is written inside pulses.
 */
export default function ProfileLoading() {
  return (
    <div aria-busy="true">
      <section className="wrap page pb-0">
        <div className="g12 items-end">
          <div className="col-span-12 lg:col-span-7">
            <div className="flex items-center gap-5">
              <Skeleton className="h-20 w-20 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-[clamp(30px,3.4vw,48px)] w-72 max-w-full" />
                <Skeleton className="mt-2 h-4 w-28" />
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <Skeleton className="h-7 w-20 rounded-full" />
              <Skeleton className="h-7 w-24 rounded-full" />
              <Skeleton className="h-7 w-32 rounded-full" />
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Skeleton className="h-[52px] w-44 rounded-[var(--r-m)]" />
              <Skeleton className="h-[52px] w-48 rounded-[var(--r-m)]" />
            </div>
          </div>
          <div className="col-span-12 mt-10 lg:col-span-5 lg:col-start-8 lg:mt-0">
            <div className="frame grid grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className={`px-4 py-6 sm:px-6 ${i > 0 ? "border-l border-line" : ""}`}>
                  <Skeleton className="h-9 w-14" />
                  <Skeleton className="mt-3 h-3.5 w-16" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <Skeleton className="mt-4 h-4 w-full max-w-[52ch]" />
      </section>

      <section className="wrap mt-[clamp(64px,8vw,112px)]">
        <Skeleton className="h-6 w-52" />
        <div className="card card--flush mt-10">
          <div className="scroll-x">
            <div className="min-w-[34rem] px-5">
              {Array.from({ length: 9 }).map((_, i) => (
                <div
                  key={i}
                  className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)_minmax(0,1.3fr)] gap-4 border-b border-line py-3.5 last:border-b-0"
                >
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-4 w-44" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="wrap mt-[clamp(64px,8vw,112px)] pb-[clamp(64px,8vw,120px)]">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="mt-3 h-4 w-full max-w-[40ch]" />
        <div className="mt-10 border-t border-line">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 border-b border-line py-4">
              <Skeleton className="h-3 w-3 shrink-0 rounded-full" />
              <Skeleton className="h-5 w-52 max-w-full" />
              <Skeleton className="hidden h-4 flex-1 md:block" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
