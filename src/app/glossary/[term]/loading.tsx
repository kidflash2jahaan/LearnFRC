import { Skeleton } from "@/components/ui/skeleton";

/**
 * A term while the catalogue is still being read.
 *
 * It holds the finished page's shape: the breadcrumb, the term at h1 size,
 * the definition at lede size, the "where you meet it" well, the rows of
 * lessons, and the related terms in their column at 1024 and up, so nothing
 * shifts when the real page arrives.
 */
export default function GlossaryTermLoading() {
  return (
    <div className="wrap page" aria-busy="true" aria-label="Loading the term">
      <div className="g12 gap-y-16">
        <div className="col-span-12 min-w-0 lg:col-span-8">
          {/* breadcrumb */}
          <div className="flex min-h-11 items-center gap-3">
            <Skeleton className="h-3.5 w-12" />
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="h-3.5 w-24" />
          </div>

          {/* the term */}
          <Skeleton className="mt-4 h-[clamp(40px,4.6vw,66px)] w-[min(22rem,80%)]" />
          <Skeleton className="mt-5 h-4 w-32" />

          {/* the definition */}
          <div className="mt-6 flex max-w-[60ch] flex-col gap-3">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-[92%]" />
            <Skeleton className="h-5 w-[48%]" />
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Skeleton className="h-[52px] w-48 rounded-m" />
            <Skeleton className="h-[52px] w-40 rounded-m" />
          </div>

          {/* where you meet it */}
          <Skeleton className="mt-12 h-40 max-w-[66ch] rounded-m" />

          {/* the lessons */}
          <Skeleton className="mt-16 h-7 w-[min(20rem,80%)]" />
          <Skeleton className="mt-3 h-4 w-64" />
          <div className="mt-5 border-t border-line">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex flex-col gap-2 border-b border-line py-4">
                <Skeleton className="h-3.5 w-40" />
                <Skeleton className="h-5 w-[min(26rem,86%)]" />
                <Skeleton className="h-3.5 w-[min(34rem,94%)]" />
              </div>
            ))}
          </div>
        </div>

        {/* related terms */}
        <div className="col-span-12 lg:col-span-3 lg:col-start-10 lg:pt-[60px]">
          <Skeleton className="h-3.5 w-28" />
          <div className="mt-3 border-t border-line">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex min-h-14 flex-col justify-center gap-1.5 border-b border-line py-3">
                <Skeleton className="h-4 w-[70%]" />
                <Skeleton className="h-3 w-[40%]" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
