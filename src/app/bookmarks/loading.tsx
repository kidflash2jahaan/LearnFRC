import { Skeleton } from "@/components/ui/skeleton";

/**
 * The bookmarks fallback, mirroring page.tsx: the hero split (words left, the
 * still's frame right), then the list as rows with the summary frame beside
 * it.
 *
 * Tuned to the POPULATED state, which is the state this page exists for and
 * the one a returning member waits on. The still's frame keeps its dark
 * ground and ratio, so the swap doesn't move it.
 */
export default function BookmarksLoading() {
  return (
    <div aria-busy="true">
      <section className="wrap page pb-0">
        <div className="split items-center">
          <div className="split__text">
            <Skeleton className="h-[clamp(40px,4.6vw,66px)] w-full max-w-[14ch]" />
            <Skeleton className="mt-3 h-[clamp(40px,4.6vw,66px)] w-2/3 max-w-[10ch]" />
            <div className="mt-5 max-w-[46ch] space-y-2">
              <Skeleton className="h-5" />
              <Skeleton className="h-5 w-3/5" />
            </div>
            <div className="mt-9 flex flex-wrap gap-3">
              <Skeleton className="h-[52px] w-48 rounded-[var(--r-m)]" />
              <Skeleton className="h-[52px] w-48 rounded-[var(--r-m)]" />
            </div>
          </div>
          <div className="split__ui">
            <div className="still" style={{ aspectRatio: "4 / 3" }} />
          </div>
        </div>
      </section>

      <section className="wrap mt-[clamp(64px,8vw,112px)] pb-[clamp(64px,8vw,120px)]">
        <div className="g12 items-start">
          <div className="col-span-12 lg:col-span-8">
            <Skeleton className="h-6 w-44" />
            <div className="mt-5 border-t border-line">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="grid items-center gap-x-6 gap-y-3 border-b border-line px-1 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-4"
                >
                  <div className="min-w-0 space-y-2">
                    <Skeleton className="h-5 w-4/5" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-3.5 w-48" />
                  </div>
                  <Skeleton className="h-11 w-24 rounded-[12px]" />
                </div>
              ))}
            </div>
          </div>
          <div className="col-span-12 mt-10 lg:col-span-4 lg:col-start-9 lg:mt-0">
            <div className="frame">
              <div className="frame__bar">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3.5 w-20" />
              </div>
              <div className="grid grid-cols-2 border-b border-line">
                <div className="px-5 py-5">
                  <Skeleton className="h-7 w-10" />
                  <Skeleton className="mt-2.5 h-3.5 w-14" />
                </div>
                <div className="border-l border-line px-5 py-5">
                  <Skeleton className="h-7 w-12" />
                  <Skeleton className="mt-2.5 h-3.5 w-24" />
                </div>
              </div>
              <div className="px-5 py-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex justify-between gap-4 border-b border-line py-3 last:border-b-0">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-4 w-5" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
