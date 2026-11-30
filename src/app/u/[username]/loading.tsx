import { Skeleton } from "@/components/ui/skeleton";

/**
 * Loading UI for /u/[username].
 *
 * This is the slowest page on the site and the one where a fallback matters
 * most: it is `force-dynamic` and runs its admin queries before anything can
 * render, and a stranger arriving from a shared link has no prior page to
 * look at.
 *
 * It mirrors page.tsx: the header on columns 1 to 7 with the rank frame on 8
 * to 12, then the badge list. The rank frame is drawn as the real frame (its
 * bar, its body, its three-figure strip), because its edges are what has to
 * be in the right place when the data lands.
 *
 * Two calls settled against the live data rather than guessed: no bio block
 * (only a handful of profiles have one), and two badge rows (the closest
 * single shape to the average and to the many profiles with none).
 */
export default function PublicProfileLoading() {
  return (
    <div aria-busy="true">
      <section className="wrap page pb-0">
        <div className="g12 items-start">
          <div className="col-span-12 lg:col-span-7">
            <Skeleton className="h-[clamp(40px,4.6vw,66px)] w-80 max-w-full" />
            <div className="mt-6 flex flex-wrap gap-2">
              <Skeleton className="h-7 w-20 rounded-full" />
              <Skeleton className="h-7 w-24 rounded-full" />
              <Skeleton className="h-7 w-32 rounded-full" />
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Skeleton className="h-[52px] w-44 rounded-[var(--r-m)]" />
              <Skeleton className="h-4 w-48 max-w-full" />
            </div>
          </div>

          <div className="col-span-12 mt-10 lg:col-span-5 lg:col-start-8 lg:mt-0">
            <div className="frame">
              <div className="frame__bar">
                <Skeleton className="h-3.5 w-10" />
                <Skeleton className="h-3.5 w-20" />
              </div>
              <div className="frame__body">
                <div className="flex items-center gap-4">
                  <Skeleton className="h-14 w-14 shrink-0 rounded-full" />
                  <Skeleton className="h-10 w-20" />
                </div>
                <Skeleton className="mt-6 h-2 w-full rounded-full" />
                <Skeleton className="mt-3 h-3.5 w-48 max-w-full" />
              </div>
              <div className="grid grid-cols-3 border-t border-line">
                {[0, 1, 2].map((i) => (
                  <div key={i} className={`px-4 py-5 sm:px-6 ${i > 0 ? "border-l border-line" : ""}`}>
                    <Skeleton className="h-7 w-12" />
                    <Skeleton className="mt-2.5 h-3.5 w-14" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="wrap mt-[clamp(64px,8vw,112px)] pb-[clamp(64px,8vw,120px)]">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="mt-3 h-4 w-full max-w-[46ch]" />
        <div className="mt-10 border-t border-line">
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center gap-4 border-b border-line py-4">
              <Skeleton className="h-3 w-3 shrink-0 rounded-full" />
              <Skeleton className="h-5 w-44 max-w-full" />
              <Skeleton className="hidden h-4 flex-1 md:block" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
