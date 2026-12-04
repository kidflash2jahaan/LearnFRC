import { Skeleton } from "@/components/ui/skeleton";

/**
 * A module hub, before it lands. The same shapes the hub opens with, in the
 * same order: the hero (trail and title on the left, lead, meta and buttons
 * on the right), then the section
 * head and the lesson rows.
 *
 * Not drawn: the terms, the same-name note and the module table. They render
 * only when the data supports them, so guessing them would shift the page for
 * every module that has none. Six rows because six is the median module.
 */
export default function ModuleLoading() {
  return (
    <div aria-busy="true">
      <section className="wrap page pb-[clamp(24px,3vw,40px)]">
        <div className="herohead">
          <div className="herohead__title">
            <div className="flex min-h-11 items-center gap-2">
              <Skeleton className="h-4 w-14" />
              <Skeleton className="h-4 w-36" />
            </div>
            <Skeleton className="mt-4 h-[clamp(40px,4.6vw,66px)] w-[min(100%,26ch)]" />
            <Skeleton className="mt-3 h-[clamp(40px,4.6vw,66px)] w-[min(100%,16ch)]" />
          </div>
          <div className="herohead__body">
            <div className="mt-6 flex max-w-[52ch] flex-col gap-2.5">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-[92%]" />
              <Skeleton className="h-5 w-[58%]" />
            </div>
            <Skeleton className="mt-6 h-4 w-72" />
            <div className="mt-10 flex flex-wrap gap-3">
              <Skeleton className="h-[52px] w-52 rounded-m" />
              <Skeleton className="h-[52px] w-44 rounded-m" />
            </div>
          </div>
        </div>
      </section>

      <section className="wrap pb-[clamp(64px,8vw,96px)] pt-[clamp(24px,4vw,48px)]">
        <div className="sechead">
          <Skeleton className="h-[clamp(30px,3.4vw,48px)] w-[min(100%,18ch)]" />
          <Skeleton className="h-5 w-[min(100%,34ch)]" />
        </div>
        <div className="border-t border-line">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-start justify-between gap-4 border-b border-line py-5">
              <div className="min-w-0 flex-1">
                <Skeleton className="h-5 w-[min(100%,34ch)]" />
                <Skeleton className="mt-2.5 h-4 w-[min(100%,58ch)]" />
              </div>
              <Skeleton className="h-4 w-14 shrink-0 max-sm:hidden" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
