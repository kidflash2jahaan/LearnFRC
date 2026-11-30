import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Led } from "@/components/ui/led";
import { Progress } from "@/components/ui/progress";
import { Caret } from "@/components/ui/icons";
import { clampPct } from "@/lib/utils";
import type { MemberDeptProgress } from "@/lib/queries";

export type ProgressMember = {
  userId: string;
  name: string;
  isYou: boolean;
  completed: number;
  depts: MemberDeptProgress[];
};

/**
 * Each person's progress, department by department.
 *
 * One fold per teammate. Closed, it's a name, an overall figure and a strip of
 * small cells, one per department, filled from the bottom by how much of that
 * department they've done, so a coach can scan the whole team for gaps
 * without opening anything. Open, it lists the departments they've started
 * with a bar, the furthest lesson they've reached and the next one, then the
 * departments they haven't touched in one line.
 *
 * Server Component: native <details>, so it opens and closes with no
 * JavaScript and prints open.
 */
export function MemberProgress({ members }: { members: ProgressMember[] }) {
  return (
    <ul className="grid gap-3">
      {members.map((m) => {
        const total = m.depts.reduce((s, d) => s + d.total, 0);
        const pct = total ? clampPct((m.completed / total) * 100) : 0;
        const started = m.depts.filter((d) => d.completed > 0).sort((a, b) => b.completed / b.total - a.completed / a.total);
        const untouched = m.depts.filter((d) => d.completed === 0);
        return (
          <li key={m.userId}>
            <details open={m.isYou} className="group rounded-[var(--r-l)] border border-line bg-surface">
              <summary className="flex min-h-[72px] rounded-[var(--r-l)] cursor-pointer list-none flex-wrap items-center gap-x-5 gap-y-3 px-[var(--card-pad)] py-4 [&::-webkit-details-marker]:hidden">
                {/* A 14rem basis, not 0: on a phone the department strip and
                    the Open control wrap under the name instead of crushing it
                    to one letter. */}
                <span className="flex min-w-0 flex-[1_1_14rem] items-center gap-3">
                  <Avatar name={m.name} seed={m.userId} className="h-10 w-10 shrink-0 text-[13px]" />
                  <span className="min-w-0">
                    <span className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="truncate font-medium">{m.name}</span>
                      {m.isYou && (
                        <Badge variant="go">
                          <Led on size="sm" />
                          You
                        </Badge>
                      )}
                    </span>
                    <span className="small mt-0.5 block tabular-nums">
                      {m.completed} of {total} lessons, {Math.round(pct)}%
                    </span>
                  </span>
                </span>
                <span
                  className="flex shrink-0 gap-1"
                  role="img"
                  aria-label={`${m.name}'s progress by department: ${m.depts
                    .map((d) => `${d.name} ${d.total ? Math.round((d.completed / d.total) * 100) : 0}%`)
                    .join(", ")}`}
                >
                  {m.depts.map((d) => {
                    const p = d.total ? d.completed / d.total : 0;
                    return (
                      <span
                        key={d.slug}
                        title={`${d.name}: ${d.completed} of ${d.total}`}
                        className="relative block h-7 w-2.5 overflow-hidden rounded-[3px] bg-sunk shadow-[inset_0_0_0_1px_var(--line)]"
                      >
                        <span className="absolute inset-x-0 bottom-0 bg-go" style={{ height: `${Math.round(p * 100)}%` }} />
                      </span>
                    );
                  })}
                </span>
                <span aria-hidden="true" className="ml-auto inline-flex shrink-0 items-center gap-2 text-[14px] font-medium text-muted">
                  <span className="group-open:hidden">Open</span>
                  <span className="hidden group-open:inline">Close</span>
                  <Caret className="transition-transform duration-200 ease-pit group-open:rotate-180" />
                </span>
              </summary>

              <div className="border-t border-line px-[var(--card-pad)] pb-[var(--card-pad)] pt-5">
                {started.length === 0 ? (
                  <p className="text-[15px] text-muted">
                    {m.isYou ? "You haven't" : `${m.name} hasn't`} finished a lesson yet.
                  </p>
                ) : (
                  <ul className="grid gap-x-8 gap-y-6 min-[760px]:grid-cols-2">
                    {started.map((d) => {
                      const dp = d.total ? clampPct((d.completed / d.total) * 100) : 0;
                      return (
                        <li key={d.slug} className="min-w-0">
                          <span className="flex items-baseline justify-between gap-2 text-[14px]">
                            <span className="truncate font-medium">{d.name}</span>
                            <span className="shrink-0 tabular-nums text-muted">
                              {d.completed} of {d.total}, {Math.round(dp)}%
                            </span>
                          </span>
                          <Progress
                            value={dp}
                            className="mt-2"
                            label={`${d.name}: ${d.completed} of ${d.total} lessons`}
                          />
                          {d.furthest && (
                            <p className="small mt-2">
                              Furthest: {d.furthest.moduleTitle}, &ldquo;{d.furthest.title}&rdquo;
                            </p>
                          )}
                          <p className="mt-1 text-[14px] leading-[1.45]">
                            {d.next ? (
                              <>
                                Next:{" "}
                                <Link href={d.next.href} className="link">
                                  {d.next.title}
                                </Link>
                              </>
                            ) : (
                              <span className="inline-flex items-center gap-2 font-medium">
                                <Led on size="sm" />
                                Department finished
                              </span>
                            )}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {untouched.length > 0 && started.length > 0 && (
                  <p className="small mt-6">
                    Not started yet: {untouched.map((d) => d.name).join(", ")}
                  </p>
                )}
              </div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
