import { Skeleton } from "@/components/ui/skeleton";
import { TITLE_BLOCK_CELL } from "./_mastery-panel";

/**
 * A department, before the catalogue read resolves. It holds the real page's
 * shape so nothing shifts when it lands: the type-led hero (trail, title,
 * lead, buttons, with the four figures as a card beside them), then the module rows beside the notes
 * column. It can't know the department, so it draws no still: ten of the
 * eleven have none.
 */
export default function DepartmentLoading() {
  return (
    <div aria-busy="true">
      <section className="wrap page pb-[clamp(40px,5vw,64px)]">
        <div className="g12 w-full items-end gap-y-10">
          <div className="col-span-7 max-lg:col-span-12">
            <div className="flex min-h-11 items-center">
              <Skeleton className="h-4 w-48" />
            </div>
            <Skeleton className="mt-6 h-[clamp(40px,4.6vw,66px)] w-[min(30rem,88%)]" />
            <div className="mt-6 flex max-w-[52ch] flex-col gap-2.5">
              <Skeleton className="h-5 w-[92%]" />
              <Skeleton className="h-5 w-[54%]" />
            </div>
            <Skeleton className="mt-10 h-[52px] w-48 rounded-m" />
          </div>
          {/* the four figures, as the card on the right-hand columns */}
          <div className="col-start-8 col-span-5 max-lg:col-span-12 max-lg:col-start-1">
            <div className="card grid grid-cols-2 gap-x-6 gap-y-8">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className={TITLE_BLOCK_CELL}>
                  <Skeleton className="h-3.5 w-20" />
                  <Skeleton className="h-[30px] w-14" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="wrap pb-[var(--padb)] pt-[clamp(40px,5vw,64px)]">
        <div className="g12 gap-y-16">
          <div className="col-span-8 min-w-0 max-lg:col-span-12">
            <Skeleton className="h-[clamp(30px,3.4vw,48px)] w-[min(22rem,80%)]" />
            <div className="mt-5 flex max-w-[60ch] flex-col gap-2.5">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-[70%]" />
            </div>
            <div className="mt-10 border-t border-line">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="flex min-h-[72px] items-center gap-4 border-b border-line py-4">
                  <Skeleton className="size-3 shrink-0 rounded-full" />
                  <div className="min-w-0 flex-1">
                    <Skeleton className="h-5 w-[min(18rem,72%)]" />
                    <Skeleton className="mt-2 h-3.5 w-40" />
                  </div>
                  <Skeleton className="hidden h-2 w-24 shrink-0 sm:block" />
                  <Skeleton className="size-11 shrink-0" />
                </div>
              ))}
            </div>
          </div>
          <div className="col-start-10 col-span-3 grid content-start gap-10 max-lg:col-span-12 max-lg:col-start-1 lg:pt-3">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i}>
                <Skeleton className="h-5 w-36" />
                <div className="mt-4 flex flex-col gap-2.5">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-[86%]" />
                  <Skeleton className="h-4 w-[70%]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
