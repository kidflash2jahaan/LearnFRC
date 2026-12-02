import type { ReactNode } from "react";
import { EnterTitle } from "@/components/motion/primitives";

/**
 * The layout every sign-in, sign-up and recovery page shares: one form
 * column, centred at 460px at every width, so the form is the whole page.
 * No picture beside it: people come here to get through, and a robot next
 * to a password field tells them nothing.
 *
 * The heading rises once on load (the hero entrance). The form itself never
 * waits on an animation, so the fields are there from the first frame.
 *
 * Pass `title` for the h1, or leave it out when the children render their
 * own (the username step does, with an id its section points at).
 */
export function AuthShell({
  title,
  lead,
  children,
}: {
  /** Plain text: the h1, which rises word by word. */
  title?: string;
  lead?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="wrap page">
      <div className="enter mx-auto w-full max-w-[460px]">
        {title ? <EnterTitle className="h2">{title}</EnterTitle> : null}
        {lead ? (
          <div className="lead mt-4" data-enter-item="1">
            {lead}
          </div>
        ) : null}
        <div className={title || lead ? "mt-9" : undefined}>{children}</div>
      </div>
    </div>
  );
}
