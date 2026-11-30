import { Skeleton } from "@/components/ui/skeleton";

/**
 * A lesson, before it lands. The only job of this file is that nothing moves
 * when the real page arrives, so it draws the same three zones the lesson
 * opens with: the module rail (columns 1-3 at 1024+, after the article below
 * that), the reading column with its trail, title, meta, lede, controls and
 * the first runs of prose, and "On this page" at 1280+.
 *
 * Not drawn: the takeaways, the article links, the save prompt and the mobile
 * progress card. They render only for some lessons or some readers, so
 * guessing them would shift the page for every lesson that has none.
 */
export default function LessonLoading() {
  return (
    <div className="wrap page" aria-busy="true">
      <div className="g12 items-start">
        <div className="col-span-12 row-start-1 min-w-0 max-w-[720px] lg:col-span-9 lg:col-start-4 lg:max-w-none xl:col-span-6 xl:col-start-5">
          <div className="flex min-h-11 flex-wrap items-center gap-2">
            <Skeleton className="h-4 w-14" />
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-40" />
          </div>
          <Skeleton className="mt-2.5 h-[clamp(34px,3.7vw,52px)] w-[min(100%,24ch)]" />
          <Skeleton className="mt-2 h-[clamp(34px,3.7vw,52px)] w-[min(100%,14ch)]" />
          <div className="mt-4 flex min-h-11 flex-wrap items-center gap-6">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-28 rounded-full" />
          </div>
          <div className="mt-3 flex max-w-[60ch] flex-col gap-2.5">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-[64%]" />
          </div>
          <div className="mt-7 flex gap-3">
            <Skeleton className="h-11 w-36 rounded-[12px]" />
            <Skeleton className="h-11 w-24 rounded-[12px]" />
          </div>

          <div className="mt-10 border-t border-line pt-10 max-sm:mt-7 max-sm:pt-7">
            <Skeleton className="h-8 w-[min(100%,20ch)]" />
            <div className="mt-4 grid max-w-[66ch] gap-3">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-[97%]" />
              <Skeleton className="h-4 w-[93%]" />
              <Skeleton className="h-4 w-[68%]" />
            </div>
            <Skeleton className="mt-8 h-40 max-w-[66ch] rounded-l" />
            <Skeleton className="mt-12 h-7 w-[min(100%,16ch)]" />
            <div className="mt-4 grid max-w-[66ch] gap-3">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-[91%]" />
              <Skeleton className="h-4 w-[47%]" />
            </div>
          </div>

          <Skeleton className="mt-12 h-[22rem] rounded-l" />
        </div>

        <div className="col-span-12 row-start-2 mt-14 border-t border-line pt-8 lg:col-span-3 lg:col-start-1 lg:row-start-1 lg:mt-0 lg:border-t-0 lg:pt-1.5">
          <div className="px-2.5">
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="mt-2 h-5 w-[80%]" />
          </div>
          <div className="mt-3.5 grid gap-2">
            {[88, 74, 92, 66].map((w, i) => (
              <Skeleton key={i} className="h-11 rounded-[12px]" style={{ width: `${w}%` }} />
            ))}
          </div>
        </div>

        <div className="col-span-2 col-start-11 row-start-1 hidden pt-1.5 xl:block">
          <Skeleton className="h-3.5 w-24" />
          <div className="mt-3 grid gap-3 pl-4">
            {[92, 78, 86, 64, 70].map((w, i) => (
              <Skeleton key={i} className="h-4" style={{ width: `${w}%` }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
