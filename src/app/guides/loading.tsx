import { Skeleton } from "@/components/ui/skeleton";
import { WALL_CELLS } from "./_pit-row";

/**
 * /guides reads the session and, for a signed-in reader, the per-department
 * progress, so this is the fallback most likely to be seen. It holds the real
 * page's shape so nothing jumps when it lands: the hero's title and words, the section
 * head, then the twelve tiles on the same 4 / 3 / 2 grid.
 */
export default function GuidesLoading() {
  return (
    <div aria-busy="true">
      <section className="wrap page pb-[clamp(48px,6vw,80px)]">
        <div className="herohead">
          <div className="herohead__title">
            <Skeleton className="h-[clamp(40px,4.6vw,66px)] w-[min(34rem,92%)]" />
            <Skeleton className="mt-3 h-[clamp(40px,4.6vw,66px)] w-[min(22rem,70%)]" />
          </div>
          <div className="herohead__body">
            <div className="mt-6 flex max-w-[52ch] flex-col gap-2.5">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-[62%]" />
            </div>
            <div className="mt-10 flex flex-wrap gap-3">
              <Skeleton className="h-[52px] w-56 rounded-m" />
              <Skeleton className="h-[52px] w-48 rounded-m" />
            </div>
          </div>
        </div>
      </section>

      <section className="pb-[var(--padb)]">
        <div className="wrap">
          <div className="sechead">
            <Skeleton className="h-[clamp(30px,3.4vw,48px)] w-[min(20rem,80%)]" />
            <div className="flex flex-col gap-2.5">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-[70%]" />
            </div>
          </div>
          <div className="grid grid-cols-4 gap-6 max-[1279px]:gap-4 max-lg:grid-cols-3 max-sm:grid-cols-2 max-sm:gap-3">
            {Array.from({ length: WALL_CELLS }, (_, i) => (
              <Skeleton key={i} className="h-[168px] rounded-l" />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
