import { Skeleton } from "@/components/ui/skeleton";

/**
 * The article index while the library is still being read.
 *
 * It holds the finished page's shape so nothing jumps when the real one
 * lands: the hero with its still, the six tiles, the jump chips, and the
 * first desk of rows.
 */
const CHIP_WIDTHS = [118, 112, 232, 138, 178, 168, 132, 196, 250, 168, 136];

function Row() {
  return (
    <div className="grid gap-x-8 gap-y-2 border-b border-line py-5 lg:grid-cols-12">
      <div className="flex flex-col gap-2 lg:col-span-9">
        <Skeleton className="h-5 w-[min(30rem,92%)]" />
        <Skeleton className="h-3.5 w-[min(40rem,100%)]" />
        <Skeleton className="h-3.5 w-[58%]" />
      </div>
      <Skeleton className="h-3.5 w-36 lg:col-span-3 lg:justify-self-end" />
    </div>
  );
}

export default function BlogLoading() {
  return (
    <div aria-busy="true" aria-label="Loading the articles">
      {/* hero */}
      <section className="wrap page lg:flex lg:min-h-[calc(100svh-var(--nav))] lg:flex-col lg:justify-center">
        <div className="g12 items-center gap-y-10">
          <div className="col-span-12 lg:col-span-6">
            <Skeleton className="h-[clamp(40px,4.6vw,66px)] w-[min(34rem,96%)]" />
            <Skeleton className="mt-2 h-[clamp(40px,4.6vw,66px)] w-[min(24rem,70%)]" />
            <div className="mt-6 flex max-w-[52ch] flex-col gap-2.5">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-[94%]" />
              <Skeleton className="h-4 w-[50%]" />
            </div>
            <div className="mt-9 flex flex-wrap gap-3">
              <Skeleton className="h-[52px] w-48 rounded-m" />
              <Skeleton className="h-[52px] w-44 rounded-m" />
            </div>
          </div>
          <Skeleton className="col-span-12 aspect-square rounded-l max-lg:max-w-[520px] lg:col-span-5 lg:col-start-8" />
        </div>
      </section>

      {/* the first six */}
      <section className="wrap pb-[var(--padb)]">
        <Skeleton className="h-[clamp(30px,3.4vw,48px)] w-[min(20rem,72%)]" />
        <div className="mt-10 grid gap-6 max-sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-[230px] rounded-l" />
          ))}
        </div>
      </section>

      {/* every article */}
      <section className="wrap pb-[var(--padb)]">
        <div className="border-t border-line pt-[clamp(48px,6vw,80px)]">
          <Skeleton className="h-[clamp(30px,3.4vw,48px)] w-[min(24rem,80%)]" />
          <Skeleton className="mt-5 h-4 w-[min(32rem,90%)]" />
          <div className="mt-8 flex flex-wrap gap-2">
            {CHIP_WIDTHS.map((w, i) => (
              <Skeleton
                key={i}
                className="h-11 max-w-full rounded-full"
                style={{ width: `${w}px` }}
              />
            ))}
          </div>
        </div>

        <div className="mt-[clamp(56px,7vw,88px)]">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="mt-2 h-3.5 w-72 max-w-full" />
          <div className="mt-5 border-t border-line">
            {Array.from({ length: 6 }, (_, i) => (
              <Row key={i} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
