import Link from "next/link";
import { ShareButton } from "@/components/share-button";
import { InviteQr } from "./invite-qr";
import { CopyLink } from "./copy-link";
import { teamInviteUrl, teamInviteDisplayUrl } from "./invite-link";

/**
 * "Get your team on here": the invite surface for /teams and the dashboard.
 *
 * THREE CONTROLS, ONE LINK
 *  - the link itself, written out and copyable (group chat, Discord, a text)
 *  - the native share sheet (a phone, in a pit)
 *  - a QR code (thirty students in a room, which is the only one of the three
 *    that works at a team meeting)
 * All three hand out the exact same URL from `teamInviteUrl`, because a surface
 * whose copy button and share button emit different links splits its own
 * attribution in half. That bug has already shipped on this page once.
 *
 * NO MEMBERSHIP, NO TOKEN, NO EXPIRY. Joining a team here means putting the
 * team number on your profile, which the signup form already asks for. So the
 * link is a plain referral link and the QR is a QR of that link: nothing to
 * revoke, nothing to rotate, and nothing that stops working while a printed
 * sheet is still pinned to a shop wall.
 *
 * HOW IT IS DRAWN. A card with the words and controls on the left and the QR
 * on the right, on its own white plate with a 1px line. The code stays black
 * on white whatever the page around it does, because a QR tinted to match a
 * page is a QR that fails to scan.
 *
 * SERVER COMPONENT. The QR is encoded during the server render (lib/qr.ts,
 * ~250 lines of pure arithmetic) so none of the encoder ships to the browser;
 * the copy and share buttons are the only client boundaries.
 *
 * Callers must not render this without a username. The link is meaningless
 * without a `?ref=`, so the prop is required and /teams branches around it.
 */
export function TeamInvite({
  username,
  teamNumber,
  referralCount,
  tone = "crew",
  via,
}: {
  /** Referral username. Never null, see the note above. */
  username: string;
  /** Null for a member who has not set a team number yet. */
  teamNumber: number | null;
  /** How many accounts have signed up through this member so far. */
  referralCount: number;
  /**
   * `solo` is the state 109 of 144 teams are actually in: one member, an empty
   * roster. The invite is not a footer there, it is the page's whole answer.
   */
  tone?: "solo" | "crew";
  /**
   * Surface tag for `?via=`. Defaults to the /teams tag. The dashboard slot
   * passes its own so the two placements stay distinguishable in
   * `referral_surface`; see src/lib/signup-attribution.ts.
   */
  via?: string;
}) {
  const link = teamInviteUrl(username, via);
  const shown = teamInviteDisplayUrl(username, via);
  const solo = tone === "solo";
  const teamLabel = teamNumber ? `#${teamNumber}` : "your team";

  // An offer, not an accusation. "Nobody else has joined" is a true sentence
  // that reads as a failure report to the one person who did.
  const heading = solo
    ? `Bring the rest of ${teamLabel} in`
    : "Invite the rest of the crew";

  const body = solo ? (
    <>
      Right now you&apos;re the only one from {teamLabel} here, so this link is
      the whole job. Drop it in the team chat, or put the code on the projector
      at your next meeting and the room signs up in one go.{" "}
      <b className="font-semibold text-[var(--text)]">Every lesson is free</b>, and you
      both get +25 XP once they confirm their email.
    </>
  ) : (
    <>
      Send this to someone on {teamLabel}. They get every lesson on LearnFRC,
      free, and land on the roster automatically.{" "}
      {referralCount > 0 && (
        <>
          <b className="font-semibold text-[var(--text)]">
            {referralCount}{" "}
            {referralCount === 1 ? "teammate has" : "teammates have"}
          </b>{" "}
          joined through you.{" "}
        </>
      )}
      You <b className="font-semibold text-[var(--text)]">both get +25 XP</b> once they
      confirm their email.
    </>
  );

  const shareText = teamNumber
    ? `Team ${teamNumber} is on LearnFRC. Free lessons for every subteam, mechanical through scouting. Join us:`
    : "Learn every part of FRC, free. Join me on LearnFRC:";

  return (
    <div className="card grid gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-12">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 className="h3">{heading}</h2>
          {/* The crew body already says how many joined through you. */}
          {solo && referralCount > 0 && (
            <p className="shrink-0">
              <span className="num text-[24px]">{referralCount}</span>
              <span className="label"> joined so far</span>
            </p>
          )}
        </div>
        <p className="mt-3 max-w-[60ch] text-[15px] leading-[1.55] text-muted">{body}</p>

        <div className="mt-6 max-w-[560px]">
          <CopyLink url={link} />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <ShareButton
            variant="brand"
            label={solo ? "Send the link" : "Share invite"}
            text={shareText}
            url={link}
          />
          <Link href="/teams/print" className="btn btn--line btn--sm">
            Printable handout
          </Link>
        </div>
      </div>

      {/* The code on its own white plate, which is the scanner's quiet zone,
          not decoration. Black on white in every context. */}
      <div className="flex flex-col items-center gap-3 md:w-[13rem]">
        <div className="rounded-m border border-line bg-white p-3">
          <InviteQr
            url={link}
            title={`QR code for ${shown}`}
            className="h-[10.5rem] w-[10.5rem]"
          />
        </div>
        <p className="small max-w-[13rem] text-center">
          The same link as a code. Put it on the projector at a meeting.
        </p>
      </div>
    </div>
  );
}
