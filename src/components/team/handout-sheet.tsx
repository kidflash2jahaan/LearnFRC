import { Fragment } from "react";
import { InviteQr } from "./invite-qr";
import { teamInviteUrl, teamInviteDisplayUrl } from "./invite-link";

/**
 * THE HANDOUT, the artifact that actually gets printed.
 *
 * Kept as its own component, separate from the route, for two reasons: the
 * route is only an auth gate, and a sheet that goes on paper has to be
 * renderable in isolation so it can be checked without logging anyone in.
 *
 * WHAT THE QR ENCODES
 * Exactly `teamInviteUrl(username)`, the same string /teams copies and shares,
 * from the same module, so the code on paper and the link on screen cannot
 * drift apart. It is a plain referral signup link: no token, no expiry, no use
 * cap, and it confers nothing on its own. Scanning it opens the ordinary
 * signup form and whoever scanned still makes their own account. That is also
 * why the sheet has no "expires on" line and never needs reprinting.
 *
 * WHITE, WITH 1PX LINES. A printer throws background colour away by default,
 * so nothing on the sheet depends on a fill surviving: the step numerals are
 * ink numbers in outlined squares, not white numerals knocked out of a filled
 * disc. The only fill is the green FRC box in the wordmark, and the page opts
 * #sheet back into exact colour for it.
 *
 * THE "WHAT YOUR TEAMMATES WILL SEE" NOTE IS NOT DECORATION. Readers are
 * minors and half of them will never open Settings. The sheet states, on
 * paper, exactly which fields a teammate can see, exactly which they cannot,
 * and how to undo it, before they scan rather than after.
 *
 * NOTHING HERE ANIMATES, and nothing here is a client component. A component
 * whose entire job is to print cannot depend on a frame ever arriving.
 */
export function HandoutSheet({
  username,
  teamNumber,
}: {
  /** Referral username. The sheet is meaningless without one. */
  username: string;
  /** Optional: the sheet renders correctly on a username alone. */
  teamNumber: number | null;
}) {
  const joinUrl = teamInviteUrl(username);
  const shownUrl = teamInviteDisplayUrl(username);
  const teamLine = teamNumber ? `Team ${teamNumber}` : "Your team";
  const withNumber = teamNumber
    ? ` and put ${teamNumber} in the team number box`
    : "";

  return (
    <div
      id="sheet"
      className="rounded-[var(--r-l)] border border-line bg-white p-[clamp(24px,4vw,44px)] text-ink print:border-0 print:p-8"
    >
      {/* Masthead */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line pb-5">
        <span className="wordmark text-[24px]">
          <span className="wordmark__learn">learn</span>
          <span className="wordmark__frc">FRC</span>
        </span>
        <span className="label">{teamNumber ? `Team ${teamNumber}` : "Free for every team"}</span>
      </div>

      <div className="pt-7">
        <h1 className="h2">{teamLine} is on LearnFRC</h1>
        <p className="mt-4 max-w-[62ch] text-[16px] leading-[1.6] text-muted">
          Free lessons for every seat on the team: mechanical, electrical, CAD,
          programming, controls, scouting, strategy, safety, business and
          outreach. No cost, no trial, no card. Take the subteam you actually
          work on and start.
        </p>
      </div>

      {/* Code and steps. The `print:` variant is not redundant with `sm:`:
          browsers disagree about which width a print media query resolves
          against, and this layout stacking on paper would push the sheet onto
          a second page, which is the one thing a one-page handout must not
          do. */}
      <div className="mt-9 grid gap-9 sm:grid-cols-[minmax(0,12rem)_1fr] print:grid-cols-[minmax(0,11rem)_1fr] print:gap-7">
        <div>
          {/* The code sits on its own white plate. That plate is the scanner's
              quiet zone, not a decoration, which is why nothing tints it. */}
          <div className="rounded-m border border-line bg-white p-2.5">
            {/* Same encoder and same component as the on-screen invite panel:
                one QR implementation in this codebase, not two. */}
            <InviteQr
              url={joinUrl}
              className="h-auto w-full"
              title={`QR code linking to ${shownUrl}`}
            />
          </div>
          <p className="label mt-4">Or type this in</p>
          {/* Someone copies this by hand, so it breaks after a slash, a ? or
              an &, never mid-word unless one piece is wider than the column. */}
          <p className="mt-1 text-[15px] font-medium [overflow-wrap:anywhere]">
            {shownUrl.split(/(?<=[/?&])/).map((part, i) => (
              <Fragment key={i}>
                {i > 0 && <wbr />}
                {part}
              </Fragment>
            ))}
          </p>
        </div>

        <ol className="flex flex-col gap-6">
          <Step
            n={1}
            title="Scan the code"
            body="Point your phone camera at it and tap the link that pops up. There is no app to install."
          />
          <Step
            n={2}
            title="Make a free account"
            body={`About thirty seconds: an email address and a username${withNumber}. That number is what puts you on the team sheet with everyone else.`}
          />
          <Step
            n={3}
            title="Pick your subteam, start lesson one"
            body="Choose what you actually do on the team. Every lesson you finish shows up for the whole crew, and you both get +25 XP the moment you confirm your email."
          />
        </ol>
      </div>

      {/* What sharing actually means, stated on paper, before anyone scans. */}
      <div className="mt-9 rounded-m border border-line p-5">
        <p className="text-[15px] font-medium">What your teammates will see</p>
        <p className="mt-2 text-[14px] leading-[1.6] text-muted">
          Everyone who signs up with the same team number shares one team
          sheet. On it, your teammates can see{" "}
          <b className="font-semibold text-ink">
            your username, which lessons you have finished and
            when you were last active
          </b>
          . They cannot see your real name or your email, and they cannot
          change anything on your account. Clear the team number in Settings
          whenever you like: your lessons and XP stay yours either way.
        </p>
      </div>

      {/* Footer */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-line pt-4">
        <span className="label">Free for good, no card, every subteam</span>
        <span className="label">learnfrc.com</span>
      </div>
    </div>
  );
}

/**
 * One numbered step. The numeral is outlined, not filled: a white numeral
 * knocked out of a solid disc is the single most common thing to vanish when
 * a browser strips backgrounds for print.
 */
function Step({ n, title, body }: { n: number; title: string; body: string }) {
  return (
    <li className="flex gap-4">
      <span
        className="num flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--r-s)] border border-line-strong text-[17px]"
        aria-hidden="true"
      >
        {n}
      </span>
      <span className="min-w-0">
        <span className="h4 block">{title}</span>
        <span className="mt-1 block text-[15px] leading-[1.55] text-muted">{body}</span>
      </span>
    </li>
  );
}
