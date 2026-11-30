import { Skeleton } from "@/components/ui/skeleton";

/**
 * Loading UI for /leaderboard.
 *
 * The same geometry as page.tsx: the hero split (words on seven columns, the
 * top-three frame on five), then the board under its section header, so the
 * content swap doesn't jump. Flat sunk blocks that pulse gently and hold still
 * under reduced motion.
 *
 * DELIBERATELY NOT DRAWN: the referral InviteCard above the board. It renders
 * only for a signed-in member with a username, and a fallback cannot know who
 * is asking. Drawing it would invent a card for every signed-out visitor.
 * It also stops after six table rows, and leaves out the closing photo band.
 * Content growing in below a skeleton is not a jump.
 */
export default function LeaderboardLoading() {
  return (
    <div aria-busy="true">
      {/* ===================== HERO ===================== */}
      <section className="page lg:flex lg:min-h-[calc(100svh-var(--nav))] lg:items-center">
        <div className="wrap g12 items-center gap-y-12">
          <div className="col-span-7 max-lg:col-span-12">
            {/* the h1, two lines at desktop and three on a phone */}
            <div className="flex flex-col gap-3">
              <Skeleton className="h-10 w-full max-w-[34rem] lg:h-16" />
              <Skeleton className="h-10 w-4/5 max-w-[28rem] lg:h-16" />
              <Skeleton className="h-10 w-3/5 sm:hidden" />
            </div>
            <div className="mt-6 flex max-w-[52ch] flex-col gap-2.5">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-11/12" />
              <Skeleton className="h-5 w-2/3" />
            </div>
            <div className="mt-10 flex flex-wrap gap-3">
              <Skeleton className="h-[52px] w-48 rounded-m" />
              <Skeleton className="h-[52px] w-52 rounded-m" />
            </div>
          </div>

          {/* the top-three frame */}
          <div className="frame col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1">
            <div className="frame__bar">
              <Skeleton className="h-3.5 w-16" />
              <Skeleton className="h-3.5 w-20" />
            </div>
            <div className="frame__body grid gap-6">
              {[0, 1, 2].map((i) => (
                <div key={i}>
                  <div className="flex items-center gap-3.5">
                    <Skeleton className="h-5 w-6 shrink-0" />
                    <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
                    <div className="min-w-0 flex-1">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="mt-1.5 h-3.5 w-24" />
                    </div>
                    <Skeleton className="h-5 w-20 shrink-0" />
                  </div>
                  <Skeleton className="mt-3 h-2 w-full rounded-full" />
                </div>
              ))}
            </div>
            <div className="frame__foot">
              <Skeleton className="h-3.5 w-56 max-w-full" />
            </div>
          </div>
        </div>
      </section>

      {/* ===================== THE BOARD ===================== */}
      <section className="section--tight">
        <div className="wrap">
          {/* The rail (heading, lead, switch) beside the board at 1280+,
              stacked above it below that, as on the page. */}
          <div className="g12 items-start gap-y-10">
            <div className="col-span-4 max-xl:col-span-12">
              <Skeleton className="h-10 w-64 max-w-full lg:h-12" />
              <div className="mt-5 flex flex-col gap-2.5">
                <Skeleton className="h-5 w-full max-w-[46ch]" />
                <Skeleton className="h-5 w-3/4 max-w-[34ch]" />
              </div>
              <Skeleton className="mt-8 h-[52px] w-full max-w-[440px] rounded-[12px]" />
              <Skeleton className="mt-4 h-4 w-full max-w-[46ch]" />
            </div>

            <div className="col-span-8 col-start-5 min-w-0 max-xl:col-span-12 max-xl:col-start-1">
              {/* the top-three frame, split in three; one row each on a phone */}
              <div className="frame grid grid-cols-1 sm:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className={`flex items-center gap-3 px-5 py-4 sm:block sm:p-[var(--card-pad)] ${
                      i > 0 ? "border-line max-sm:border-t sm:border-l" : ""
                    }`}
                  >
                    <Skeleton className="h-6 w-5 shrink-0 sm:h-8 sm:w-8" />
                    <div className="flex min-w-0 flex-1 items-center gap-3 sm:mt-5">
                      <Skeleton className="h-10 w-10 shrink-0 rounded-full sm:h-12 sm:w-12" />
                      <div className="min-w-0 flex-1">
                        <Skeleton className="h-4 w-28 max-w-full" />
                        <Skeleton className="mt-1.5 h-3.5 w-20 max-w-full" />
                      </div>
                    </div>
                    <Skeleton className="h-6 w-16 shrink-0 sm:mt-6 sm:h-8 sm:w-28" />
                    <Skeleton className="mt-2 hidden h-3.5 w-32 sm:block" />
                  </div>
                ))}
              </div>

              {/* ranks four and down */}
              <div className="card card--flush mt-6">
                <div className="px-5 pb-3 pt-4">
                  <Skeleton className="h-3.5 w-44" />
                </div>
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 border-t border-line px-5 py-3">
                    <Skeleton className="h-4 w-8 shrink-0" />
                    <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
                    <div className="min-w-0 flex-1">
                      <Skeleton className="h-4 w-40 max-w-full" />
                      <Skeleton className="mt-1.5 h-3.5 w-28 max-w-full" />
                    </div>
                    <Skeleton className="hidden h-4 w-8 shrink-0 sm:block" />
                    <Skeleton className="hidden h-4 w-8 shrink-0 md:block" />
                    <Skeleton className="h-4 w-16 shrink-0" />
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
