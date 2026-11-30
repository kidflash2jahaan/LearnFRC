import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { clampPct, pluralize } from "@/lib/utils";

export type CrewMember = {
  userId: string;
  name: string;
  isYou: boolean;
};

/**
 * The crew frame beside the team's hero: who else from the team is actually
 * here, and how far along everyone is between them.
 *
 * The avatar lineup is `aria-hidden` on purpose. It is a picture of a group,
 * and the same people are listed by name, rank and progress in the roster
 * table further down the page, which is the version worth reading aloud.
 *
 * The figure is printed next to its meter, never instead of it.
 *
 * Server Component, no client bundle.
 */
export function CrewPanel({
  teamNumber,
  avgPct,
  totalCompleted,
  totalNeeded,
  memberCount,
  members,
}: {
  teamNumber: number;
  avgPct: number;
  totalCompleted: number;
  totalNeeded: number;
  memberCount: number;
  members: CrewMember[];
}) {
  // Six marks is where an overlapped row stops reading as a group and starts
  // reading as a smear. Past that the count carries it.
  const shown = members.slice(0, 6);
  const overflow = Math.max(0, memberCount - shown.length);
  const pct = clampPct(avgPct);

  return (
    <div className="frame">
      <div className="frame__bar">
        <b>Team {teamNumber}</b>
        <span>{pluralize(memberCount, "member")}</span>
      </div>

      <div className="frame__body">
        {shown.length === 0 ? (
          <p className="small">Nobody has signed in yet.</p>
        ) : (
          <div className="flex items-center" aria-hidden="true">
            {shown.map((m, i) => (
              <span
                key={m.userId}
                className="relative -ml-2.5 rounded-full first:ml-0"
                style={{ zIndex: shown.length - i }}
              >
                <Avatar
                  name={m.name}
                  seed={m.userId}
                  // Spotting yourself in a stack matters more than the stack
                  // looking uniform, so your own mark is the one ringed green.
                  className={`h-12 w-12 text-[14px] ring-2 ${m.isYou ? "ring-go" : "ring-surface"}`}
                />
              </span>
            ))}
            {overflow > 0 && (
              <span className="avatar relative -ml-2.5 h-12 w-12 text-[13px] ring-2 ring-surface">
                +{overflow}
              </span>
            )}
          </div>
        )}

        <div className="mt-8 border-t border-line pt-6">
          <p className="label">How far the crew has got</p>
          <p className="num num--xl mt-2.5">
            {pct}%<span className="text-[16px] text-muted"> done</span>
          </p>
          <Progress
            value={pct}
            className="mt-4"
            label={`${totalCompleted.toLocaleString()} of ${totalNeeded.toLocaleString()} lessons finished between you`}
          />
          <p className="small mt-3">
            {totalCompleted.toLocaleString()} of {totalNeeded.toLocaleString()} lessons
            finished between you
          </p>
        </div>
      </div>
    </div>
  );
}
