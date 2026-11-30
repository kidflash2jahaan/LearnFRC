import { ShareButton } from "@/components/share-button";
import { cn } from "@/lib/utils";

/**
 * "Challenge your team" is the small referral ask, shown at the two moments
 * somebody is actually pleased with themselves: the instant a lesson is passed,
 * and on an earned certificate.
 *
 * It is drawn as a `.well`, the recessed aside, and that is the whole design
 * decision here. A full panel with a badge and a headline would put a
 * marketing card next to the thing the person came to look at. An aside is
 * the right weight for a suggestion: it sits beside the moment rather than
 * interrupting it.
 *
 * No client hooks of its own, so it renders from a server page (certificate) or
 * a client one (lesson-complete) either way. ShareButton is the only boundary,
 * and the link comes from a server-provided username, so SSR is stable.
 */
export function TeamChallenge({
  username,
  className,
  via,
}: {
  username: string;
  className?: string;
  /** Share surface for attribution, appended as &via=. Without it a signup
      earned here lands in the referral bucket with no surface, which is how
      every referral before today ended up unattributed. */
  via?: "certificate" | "lesson-milestone";
}) {
  const link = `https://learnfrc.com/signup?ref=${username}${via ? `&via=${via}` : ""}`;

  return (
    <div
      className={cn(
        "well flex flex-col gap-4 p-5 text-left sm:flex-row sm:items-center sm:justify-between sm:gap-6",
        className
      )}
    >
      <div className="min-w-0">
        <p className="text-[16px] font-medium text-[var(--text)]">Challenge your team</p>
        <p className="mt-1 text-[15px] leading-[1.5] text-muted">
          They learn free, you both get{" "}
          <b className="font-semibold text-[var(--text)]">+25 XP</b>, and one of
          you gets the bragging rights.
        </p>
      </div>
      <div className="shrink-0">
        <ShareButton
          variant="outline"
          label="Send it"
          text="I'm learning every part of FRC, free, on LearnFRC. Think you can keep up? Join me:"
          url={link}
        />
      </div>
    </div>
  );
}
