import { ShareButton } from "@/components/share-button";
import { CopyLink } from "@/components/team/copy-link";

/**
 * The referral ask on the leaderboard and the dashboard.
 *
 * Deliberately the thin version of the invite. The full panel on /teams hands
 * out a QR code, a share sheet and a printable handout, because that page is
 * where somebody goes to recruit. Here the reader came to look at a standing,
 * so this is one card: the board is more fun with your teammates on it, here
 * is the link that puts them there.
 *
 * ONE URL, EVERY CONTROL. The written-out link and the share sheet emit the
 * same string. A surface whose copy button and share button hand out different
 * links splits its own attribution in half, and that bug has shipped here once
 * already.
 *
 * Server Component. `CopyLink` is the clipboard boundary and `ShareButton` is
 * the share one, both leaves.
 */
export function InviteCard({
  username,
  count,
  via,
}: {
  username: string;
  count: number;
  /** Share surface for attribution, appended to the referral link as &via=. */
  via?: "dashboard" | "leaderboard";
}) {
  const link = via
    ? `https://learnfrc.com/signup?ref=${username}&via=${via}`
    : `https://learnfrc.com/signup?ref=${username}`;

  return (
    <div className="card grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 className="h3">A board is better with your team on it</h2>
          {count > 0 && (
            <p className="shrink-0">
              <span className="num text-[24px]">{count}</span>
              <span className="label"> joined</span>
            </p>
          )}
        </div>
        <p className="mt-3 max-w-[52ch] text-[15px] leading-[1.55] text-muted">
          Send this to someone on your team. They get every lesson on LearnFRC,
          free, and you both get <b className="font-semibold text-[var(--text)]">+25 XP</b>{" "}
          once they confirm their email.
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <CopyLink url={link} label="Referral link" />
        <div>
          <ShareButton
            variant="brand"
            label="Share it"
            text="Learn every part of FRC, free. Join me on LearnFRC:"
            url={link}
          />
        </div>
      </div>
    </div>
  );
}
