import type { ReactNode } from "react";
import { EnterTitle } from "@/components/motion/primitives";
import { Still } from "@/components/ui/still";
import type { StillName } from "@/components/ui/stills";

/**
 * The layout every sign-in, sign-up and recovery page shares: one form
 * column on the left, one trailer still beside it on the right at 1024 and
 * up (form on 1 to 6 and still on 8 to 12 at 1024, form on 1 to 5 and still
 * on 7 to 12 from 1280, so the form never gets narrower than its fields).
 * Under 1024 the still drops out and the form column centres at 460px, so the
 * form is the whole page on a phone.
 *
 * The heading rises once on load (the hero entrance) and the still settles.
 * The form itself never waits on an animation: people come here to get
 * through, so the fields are there from the first frame.
 *
 * Pass `title` for the h1, or leave it out when the children render their
 * own (the username step does, with an id its section points at). Never a
 * caption under the still.
 */
export function AuthShell({
  title,
  lead,
  still,
  focus,
  children,
}: {
  /** Plain text: the h1, which rises word by word. */
  title?: string;
  lead?: ReactNode;
  /** The trailer still beside the form at 1024+. */
  still?: StillName;
  /** Override the still's crop. */
  focus?: string;
  children: ReactNode;
}) {
  return (
    <div className="wrap page">
      <div className="g12 enter items-start">
        <div className="col-span-12 w-full max-lg:mx-auto max-lg:max-w-[460px] lg:col-span-6 xl:col-span-5">
          {title ? <EnterTitle className="h2">{title}</EnterTitle> : null}
          {lead ? (
            <div className="lead mt-4" data-enter-item="1">
              {lead}
            </div>
          ) : null}
          <div className={title || lead ? "mt-9" : undefined}>{children}</div>
        </div>

        {still ? (
          <div
            className="hidden lg:sticky lg:top-[calc(var(--nav)+24px)] lg:col-span-5 lg:col-start-8 lg:block xl:col-span-6 xl:col-start-7"
            data-enter-media
          >
            {/* A 16:9 still cropped to 4:5 renders about 2.2 times wider than
                its frame (the frame's height times 16/9), so `sizes` asks for
                that width, not the frame's, or the photo is upscaled soft. */}
            <Still
              name={still}
              focus={focus}
              ratio="4 / 5"
              preload
              sizes="(min-width: 1280px) 1400px, (min-width: 1024px) 80vw, 1px"
              className="max-h-[calc(100svh-var(--nav)-48px)] w-full"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
