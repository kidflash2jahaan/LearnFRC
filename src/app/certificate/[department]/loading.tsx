import { Skeleton } from "@/components/ui/skeleton";

/**
 * Loading UI for /certificate/[department].
 *
 * THE STATE THIS MATCHES, AND WHY. The route renders two different pages: a
 * "not earned yet" page, and the earned certificate. A single skeleton cannot
 * be both, so it is drawn for the earned one, because the only link into this
 * route anywhere in the app is the "Get certificate" button on the department
 * page, which shows only when the department is complete.
 *
 * Geometry is copied from the earned branch of page.tsx: the same wrap and
 * padding, the same chrome row, the same 56rem sheet with its inner rule, so
 * the content swap is not a visible jump. It stops after the certificate.
 */
export default function CertificateLoading() {
  return (
    <section className="wrap page" aria-busy="true" aria-label="Loading the certificate">
      {/* chrome: back link, share, print */}
      <div className="mx-auto mb-8 flex max-w-[56rem] flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-11 w-48" />
        <div className="flex flex-wrap items-center gap-3">
          <Skeleton className="h-11 w-28 rounded-m" />
          <Skeleton className="h-[52px] w-52 rounded-m" />
        </div>
      </div>

      {/* the certificate */}
      <div className="relative mx-auto max-w-[56rem] rounded-l border border-line bg-surface p-[clamp(8px,1.2vw,14px)]">
        <div className="relative rounded-[14px] border border-line-strong px-[clamp(20px,5vw,64px)] pb-[clamp(28px,4.5vw,52px)] pt-[clamp(28px,5vw,60px)]">
          {/* the seal */}
          <div className="mb-6 flex justify-center sm:absolute sm:right-[clamp(20px,3vw,36px)] sm:top-[clamp(20px,3vw,36px)] sm:mb-0">
            <Skeleton className="size-[124px] rounded-full" />
          </div>

          <Skeleton className="mx-auto h-9 w-40" />
          <Skeleton className="mx-auto mt-[clamp(28px,4vw,44px)] h-4 w-48" />
          <Skeleton className="mx-auto mt-[clamp(24px,3.4vw,36px)] h-5 w-40" />
          <Skeleton className="mx-auto mt-3 h-[clamp(40px,4.6vw,66px)] w-[min(26rem,90%)]" />

          <div className="mx-auto mt-[clamp(20px,3vw,30px)] flex max-w-[36rem] items-center gap-4">
            <span aria-hidden="true" className="h-px flex-1 bg-line" />
            <Skeleton className="h-6 w-48 shrink-0" />
            <span aria-hidden="true" className="h-px flex-1 bg-line" />
          </div>

          <div className="mx-auto mt-[clamp(16px,2.4vw,24px)] flex max-w-[52ch] flex-col items-center gap-2.5">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </div>

          <div className="mx-auto mt-[clamp(32px,4.4vw,48px)] grid max-w-[44rem] gap-x-8 gap-y-5 border-t border-line pt-6 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i}>
                <Skeleton className="h-5 w-36 max-w-full" />
                <Skeleton className="mt-1.5 h-3.5 w-24 max-w-full" />
              </div>
            ))}
          </div>

          <Skeleton className="mx-auto mt-[clamp(20px,3vw,30px)] h-4 w-36" />
        </div>
      </div>
    </section>
  );
}
