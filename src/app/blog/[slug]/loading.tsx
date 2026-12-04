import { Skeleton } from "@/components/ui/skeleton";

/**
 * An article while its markdown is still being read.
 *
 * It holds the finished page's shape: the back link, the title, the lede and
 * the meta line, the prose column with "On this page" beside it at 1280 and
 * up, then the dark bridge band. Prose is drawn as lines of text rather than
 * one grey slab, so it reads as a page on its way.
 */

/** A placeholder that has to read on the dark band instead of the ground. */
const ON_NIGHT = "bg-night-2";

/** One paragraph of prose, at the 66ch measure `.prose` sets. */
function Para({ widths }: { widths: string[] }) {
  return (
    <div className="flex flex-col gap-3">
      {widths.map((w, i) => (
        <Skeleton key={i} className="h-4" style={{ width: w }} />
      ))}
    </div>
  );
}

export default function ArticleLoading() {
  return (
    <div aria-busy="true" aria-label="Loading the article">
      <div className="wrap page pb-[clamp(48px,6vw,80px)]">
        <div className="g12 gap-y-12">
          <div className="col-span-12 min-w-0 max-w-[700px] xl:col-span-8">
            <Skeleton className="h-11 w-36" />
            <Skeleton className="mt-4 h-[clamp(34px,3.4vw,50px)] w-[min(36rem,96%)]" />
            <Skeleton className="mt-2 h-[clamp(34px,3.4vw,50px)] w-[min(24rem,70%)]" />
            <div className="mt-5 flex max-w-[60ch] flex-col gap-2.5">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-[78%]" />
            </div>
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
              <Skeleton className="h-4 w-[min(22rem,80%)]" />
              <Skeleton className="h-11 w-24 rounded-m" />
            </div>

            <div className="mt-12 max-w-[66ch]">
              <Para widths={["100%", "96%", "99%", "62%"]} />
              <Skeleton className="mt-14 h-7 w-[58%]" />
              <div className="mt-4">
                <Para widths={["100%", "93%", "97%", "58%"]} />
              </div>
              <Skeleton className="mt-6 h-28 rounded-m" />
              <Skeleton className="mt-14 h-7 w-[46%]" />
              <div className="mt-4">
                <Para widths={["100%", "90%", "95%", "71%", "44%"]} />
              </div>
            </div>
          </div>

          <div className="hidden xl:col-span-3 xl:col-start-10 xl:block">
            <Skeleton className="h-3.5 w-28" />
            <div className="mt-3 flex flex-col gap-4">
              {[92, 76, 88, 64, 84, 70].map((w, i) => (
                <Skeleton key={i} className="h-4" style={{ width: `${w}%` }} />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* the bridge band */}
      <section className="band-night py-[clamp(72px,9vw,120px)]">
        <div className="wrap split split--wide items-start">
          <div className="split__text">
            <Skeleton className={`h-[clamp(30px,3.4vw,48px)] w-[min(26rem,90%)] ${ON_NIGHT}`} />
            <Skeleton className={`mt-5 h-4 w-[min(30rem,100%)] ${ON_NIGHT}`} />
            <Skeleton className={`mt-2.5 h-4 w-[70%] ${ON_NIGHT}`} />
          </div>
          <div className="split__ui">
            <div className="flex flex-col gap-6">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className={`h-5 w-[86%] ${ON_NIGHT}`} />
              ))}
            </div>
            <Skeleton className={`mt-9 h-[52px] w-56 rounded-m ${ON_NIGHT}`} />
          </div>
        </div>
      </section>
    </div>
  );
}
