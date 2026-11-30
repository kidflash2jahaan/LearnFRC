import { Skeleton } from "@/components/ui/skeleton";

/**
 * Mirrors src/app/settings/page.tsx: the same wrap and page padding, the
 * heading, then the rail (identity card, two links, section links) beside
 * the section cards. The cards are drawn as real cards, so their edges don't
 * move when the content swaps in; only what goes inside them pulses. The
 * profile form is the one region whose shape is fixed (every account sees
 * the same fields), so it is mirrored field by field.
 */
export default function SettingsLoading() {
  return (
    <div className="wrap page" aria-busy="true">
      <div className="max-w-[46rem]">
        <Skeleton className="h-[clamp(30px,3.4vw,48px)] w-56" />
        <div className="mt-4 max-w-[52ch] space-y-2">
          <Skeleton className="h-5" />
          <Skeleton className="h-5 w-3/4" />
        </div>
      </div>

      <div className="g12 mt-10 items-start lg:mt-14">
        <div className="col-span-12 lg:col-span-4 xl:col-span-3">
          <div className="card">
            <div className="flex items-center gap-4">
              <Skeleton className="h-14 w-14 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-5 w-40 max-w-full" />
                <Skeleton className="mt-2 h-3.5 w-24" />
              </div>
            </div>
            <Skeleton className="mt-4 h-7 w-20 rounded-full" />
            <div className="mt-5 border-t border-line">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="flex items-baseline justify-between gap-4 border-b border-line py-3 last:border-b-0 last:pb-0"
                >
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-4 w-14" />
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 space-y-3">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-5 w-56 max-w-full" />
          </div>
        </div>

        <div className="col-span-12 mt-6 grid gap-6 lg:col-span-8 lg:col-start-5 lg:mt-0">
          <div className="card">
            <Skeleton className="h-6 w-24" />
            <div className="mt-5 grid gap-5">
              <Skeleton className="h-[72px] rounded-[var(--r-m)]" />
              <Field />
              <Field />
              <div className="grid gap-5 sm:grid-cols-2">
                <Field />
                <Field />
              </div>
              <Field />
              <div className="grid gap-1.5">
                <Skeleton className="h-3.5 w-10" />
                <Skeleton className="h-32 rounded-[var(--r-m)]" />
                <Skeleton className="h-3 w-48" />
              </div>
              <div className="border-t border-line pt-5">
                <Skeleton className="h-[52px] w-full rounded-[var(--r-m)] sm:w-40" />
              </div>
            </div>
          </div>

          {[0, 1].map((i) => (
            <div key={i} className="card">
              <Skeleton className="h-6 w-48" />
              <div className="mt-3 max-w-[56ch] space-y-2">
                <Skeleton className="h-4" />
                <Skeleton className="h-4 w-2/3" />
              </div>
              <div className="mt-5 flex items-center justify-between gap-4 border-t border-line pt-4">
                <div className="min-w-0 flex-1">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="mt-2 h-3 w-56 max-w-full" />
                </div>
                <Skeleton className="h-8 w-[52px] shrink-0 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** One `.field`: label, a 48px control, one hint line. */
function Field() {
  return (
    <div className="grid gap-1.5">
      <Skeleton className="h-3.5 w-28" />
      <Skeleton className="h-12 rounded-[var(--r-m)]" />
      <Skeleton className="h-3 w-3/4" />
    </div>
  );
}
