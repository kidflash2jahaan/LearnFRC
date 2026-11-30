import { Skeleton } from "@/components/ui/skeleton";

/**
 * What /admin/team waits on: the team desk view-model. Most of it is
 * ordinary table reads, but working out who is an owner calls
 * `auth.admin.getUserById` once per member, and those are network round
 * trips that do not batch. On a team of six that is the whole wait.
 *
 * Same rule as src/app/admin/loading.tsx: draw everything that is KNOWN and
 * put a placeholder only where data goes. The breadcrumb's place, the panel
 * cards and their 64px headers are real here; what pulses is the handful of
 * words the database has not handed over yet.
 *
 * The "Old applications" panel only exists while an application from before
 * /apply closed is waiting, which should be never, so it isn't drawn:
 * guessing there's one and then taking it away is a worse flicker than one
 * panel appearing a beat later.
 *
 * One deliberate mismatch, the same one /admin's fallback accepts: a
 * signed-in admin who is not a super admin gets the locked page, which looks
 * nothing like this. That branch returns before any query runs.
 */

/** A closed panel: the card is real, the title is not. */
function PanelRow() {
  return (
    <div className="card card--flush flex min-h-16 items-center justify-between gap-4 px-[var(--card-pad)]">
      <Skeleton className="h-5 w-44 max-w-[60%]" />
      <Skeleton className="h-3.5 w-14" />
    </div>
  );
}

export default function AdminTeamLoading() {
  return (
    <div className="wrap page" aria-busy="true">
      <span className="vh" role="status">
        Loading the admin team
      </span>
      <header>
        <Skeleton className="mb-3 h-4 w-28" />
        <Skeleton className="h-[clamp(30px,3.4vw,48px)] w-full max-w-[22ch]" />
        <div className="mt-6 grid max-w-[60ch] gap-2.5">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </header>

      <div className="mt-12 grid gap-4 lg:mt-16">
        <PanelRow />
        <PanelRow />
      </div>
    </div>
  );
}
