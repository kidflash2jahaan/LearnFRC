"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Arrow, Caret } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { EmptyState } from "@/components/ui/empty-state";
import { undash } from "@/components/guides/undash";

type Lesson = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  estimated_minutes: number;
};
type ModuleT = {
  id: string;
  slug: string;
  title: string;
  overview: string | null;
  is_prerequisite?: boolean;
  lessons: Lesson[];
};

/**
 * The department's curriculum: one calm row per module, each opening into the
 * rows of its lessons. Progress is the LED: a lesson's LED is lit when it is
 * done, a module's when every lesson in it is. Every LED has words beside it
 * (the count, or a hidden "done"), so the state is never colour alone.
 *
 * WHY THE LESSON LIST IS ALWAYS MOUNTED. These `<a href>`s are the only crawl
 * paths from the eleven department hubs to the ~394 lesson pages. Collapsing
 * animates the panel shut rather than unmounting it, so every lesson link ships
 * in the server HTML. The 0fr to 1fr grid row is the height:auto transition,
 * with no measurement and no hydration branch, and `inert` keeps a collapsed
 * panel out of the tab order and the accessibility tree.
 *
 * Client, and only just: the single piece of state is which modules are open.
 */
export function DepartmentModules({
  departmentSlug,
  modules,
  completedIds,
}: {
  departmentSlug: string;
  modules: ModuleT[];
  completedIds: string[];
}) {
  const completed = React.useMemo(() => new Set(completedIds), [completedIds]);
  const [open, setOpen] = React.useState<Record<string, boolean>>(() =>
    Object.fromEntries(modules.map((m, i) => [m.id, i === 0]))
  );

  // Number the regular modules 1..N. A prerequisite module is not part of that
  // sequence, so it gets "Start here" instead of a number.
  let regular = 0;
  const labels = modules.map((m) => (m.is_prerequisite ? "pre" : String(++regular)));

  if (modules.length === 0) {
    return (
      <EmptyState title="No modules here yet">
        This department hasn&rsquo;t got any published modules. Check back soon,
        or pick another department.
      </EmptyState>
    );
  }

  return (
    <ol className="m-0 list-none border-t border-line p-0">
      {modules.map((m, mi) => {
        const total = m.lessons.length;
        const done = m.lessons.filter((l) => completed.has(l.id)).length;
        const pct = total ? Math.round((done / total) * 100) : 0;
        const isOpen = !!open[m.id];
        const isPre = !!m.is_prerequisite;
        const label = labels[mi];
        const moduleComplete = total > 0 && done === total;

        return (
          <li key={m.id} className="border-b border-line">
            <h3 className="m-0 text-base">
              <button
                type="button"
                onClick={() => setOpen((o) => ({ ...o, [m.id]: !o[m.id] }))}
                aria-expanded={isOpen}
                aria-controls={`mod-panel-${m.id}`}
                className="group flex min-h-[72px] w-full cursor-pointer items-center gap-4 py-4 text-left"
              >
                <Led on={moduleComplete} className="mt-[7px] self-start" />

                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-display text-[19px] font-medium leading-[1.25] tracking-[-0.01em]">
                      {undash(m.title)}
                    </span>
                    {isPre && <span className="chip chip--go">Start here</span>}
                    {moduleComplete && <span className="sr-only">, module complete</span>}
                  </span>
                  <span className="small mt-1 block">
                    {isPre ? "Recommended first. " : `Module ${label}. `}
                    {done} of {total} {total === 1 ? "lesson" : "lessons"} done
                  </span>
                </span>

                {/* The bar never travels alone: the count is in the line above. */}
                <span className="meter hidden w-24 shrink-0 sm:block" aria-hidden="true">
                  <span className="meter__bar" style={{ width: `${pct}%` }} />
                </span>

                <span
                  aria-hidden="true"
                  className="grid size-11 shrink-0 place-items-center rounded-s text-muted transition-colors duration-[var(--m-out)] group-hover:bg-sunk group-hover:text-ink"
                >
                  <Caret className="transition-[rotate] duration-[260ms] ease-spring group-aria-expanded:rotate-180" />
                </span>
              </button>
            </h3>

            <div
              id={`mod-panel-${m.id}`}
              inert={!isOpen}
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-[320ms] ease-arrive motion-reduce:transition-none",
                isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
              )}
            >
              <div className="overflow-hidden">
                <div className="pb-6 sm:pl-7">
                  {m.overview && (
                    <p className="small max-w-[62ch] text-[15px]">{undash(m.overview)}</p>
                  )}

                  {/* The accordion header can't be this link, because it is the
                      disclosure button and a link inside a button is invalid.
                      It also keeps a real inbound link to every module hub in
                      the department page's server HTML. */}
                  <Link
                    href={`/guides/${departmentSlug}/${m.slug}`}
                    className={cn("tlink tlink--go text-[15px]", m.overview ? "mt-1" : "")}
                  >
                    <span>Read the module overview</span>
                    <Arrow />
                  </Link>

                  <ul className="rows mt-2">
                    {m.lessons.map((l) => {
                      const isDone = completed.has(l.id);
                      return (
                        <li key={l.id}>
                          {/* The title is the first child so the row's drawn
                              underline lands under it; the LED is moved in
                              front of it with `order`. */}
                          <Link
                            href={`/guides/${departmentSlug}/${m.slug}/${l.slug}`}
                            className="justify-start"
                          >
                            <span className="min-w-0 leading-snug">
                              {undash(l.title)}
                              {isDone && <span className="sr-only"> (done)</span>}
                            </span>
                            <Led on={isDone} size="sm" className="order-first" />
                            {l.estimated_minutes ? (
                              <span className="row-meta ml-auto hidden pl-2 sm:block">
                                {l.estimated_minutes} min
                              </span>
                            ) : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
