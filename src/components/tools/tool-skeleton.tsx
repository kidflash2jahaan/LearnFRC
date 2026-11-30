import { Skeleton } from "@/components/ui/skeleton";

/**
 * The loading shape every /tools calculator shares, so nothing jumps when the
 * real page arrives: the header with its still, the inputs frame on the left
 * and the result frame on the right, then the first section under them.
 *
 * Every tool page awaits getSession() (cookies plus a Supabase round trip),
 * so it's never prerendered and navigation shows this until that resolves.
 * Rendered as a <div> because the root layout already owns the <main>
 * landmark, and a second one would break the skip link.
 */
export function ToolPageSkeleton({
  fields = 6,
  resultFirst = false,
}: {
  /** How many input fields the calculator's first frame holds. */
  fields?: number;
  /** Under 1024 the result frame sits above the inputs on this page. */
  resultFirst?: boolean;
}) {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">
        Loading the calculator
      </p>

      {/* The header: breadcrumb, h1, lead, note, still. */}
      <section className="pb-[clamp(48px,6vw,88px)] pt-[clamp(24px,3vw,40px)]">
        <div className="wrap g12 items-center">
          <div className="col-span-7 max-lg:col-span-12">
            <div className="flex min-h-[44px] items-center">
              <Skeleton className="h-3.5 w-36" />
            </div>
            <Skeleton className="mt-3 h-[clamp(36px,4.2vw,60px)] w-full max-w-[13ch] rounded-m" />
            <Skeleton className="mt-2 h-[clamp(36px,4.2vw,60px)] w-full max-w-[9ch] rounded-m" />
            <div className="mt-6 grid max-w-[52ch] gap-2.5">
              <Skeleton className="h-4" />
              <Skeleton className="h-4" />
              <Skeleton className="h-4 w-3/5" />
            </div>
            <div className="mt-5 grid max-w-[58ch] gap-2">
              <Skeleton className="h-3" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          </div>
          <div className="col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1 max-lg:mt-10">
            <Skeleton className="aspect-[16/10] w-full rounded-l" />
          </div>
        </div>
      </section>

      {/* The calculator: inputs left, result right. */}
      <section>
        <div className="wrap g12 items-start">
          <div className="frame col-span-7 max-lg:col-span-12">
            <div className="frame__bar">
              <Skeleton className="h-3.5 w-28" />
            </div>
            <div className="frame__body grid gap-x-5 gap-y-6 sm:grid-cols-2">
              {Array.from({ length: fields }).map((_, i) => (
                <div key={i} className="grid gap-2">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-12 rounded-m" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
              ))}
            </div>
          </div>

          <div
            className={`frame col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1 ${
              resultFirst ? "max-lg:row-start-1 max-lg:mb-6" : "max-lg:mt-6"
            }`}
          >
            <div className="frame__bar">
              <Skeleton className="h-3.5 w-20" />
            </div>
            <div className="frame__body">
              <Skeleton className="h-7 w-4/5 rounded-m" />
              <Skeleton className="mt-3 h-3.5 w-full" />
              <Skeleton className="mt-2 h-3.5 w-2/3" />
              <div className="mt-7 grid gap-6 border-t border-line pt-6">
                <Skeleton className="h-[clamp(36px,3.4vw,46px)] w-2/5 rounded-m" />
                <div className="grid grid-cols-2 gap-6">
                  <Skeleton className="h-[30px] w-3/5 rounded-m" />
                  <Skeleton className="h-[30px] w-3/5 rounded-m" />
                </div>
              </div>
            </div>
            <div className="grid gap-4 border-t border-line px-7 py-5 max-sm:px-[18px]">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-3.5 w-full" />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* The first section under the calculator. */}
      <section className="section">
        <div className="wrap">
          <div className="sechead">
            <div className="grid gap-2">
              <Skeleton className="h-[clamp(30px,3.4vw,48px)] w-full max-w-[16ch] rounded-m" />
              <Skeleton className="h-[clamp(30px,3.4vw,48px)] w-full max-w-[10ch] rounded-m" />
            </div>
            <div className="grid gap-2.5">
              <Skeleton className="h-4" />
              <Skeleton className="h-4 w-4/5" />
            </div>
          </div>
          <Skeleton className="h-[340px] w-full rounded-l" />
        </div>
      </section>
    </div>
  );
}
