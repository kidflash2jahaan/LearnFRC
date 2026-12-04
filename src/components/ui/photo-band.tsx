import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { stills, type StillName, type TrailerStill } from "@/components/ui/stills";

/**
 * The dark photo band: a trailer still full bleed on the ink ground, the
 * words on its quiet side. At 1024 and up the photo fills the band and the
 * words sit on columns 8-12 (or 1-5 with side="left"); below 1024 the photo
 * stacks on top and the words sit on the ink under it.
 *
 * Everything inside is on a dark band, so .btn--go, .btn--night, .link and
 * .lead already have their night colours. One per page at most, and never
 * the same still twice on a page.
 *
 * `name={null}` (the default) draws the same band with no photo: plain ink,
 * the words on columns 1 to 7. That is every band on the site today: a photo
 * goes in only when it clearly shows the page's subject. Better no picture
 * than one that has nothing to do with the page.
 *
 * A plain band always gets an `aside`: its second block (the lead and the
 * buttons, a form, or the figures) on columns 8 to 12, bottom-aligned, so
 * the band's right half is never empty ink. Under 1024 it stacks under the
 * words.
 *
 *   <PhotoBand
 *     labelledBy="close-h"
 *     aside={<>
 *       <p className="lead">...</p>
 *       <div className="mt-9 flex flex-wrap gap-3">
 *         <Link className="btn btn--go" href="/paths/new-member-onboarding">Start the beginner path<Arrow /></Link>
 *       </div>
 *     </>}
 *   >
 *     <h2 className="h2" id="close-h">Started by a student on FRC team 5835</h2>
 *   </PhotoBand>
 */
export function PhotoBand({
  name = null,
  still,
  side = "right",
  focus,
  tint = 0.2,
  preload = false,
  labelledBy,
  className,
  children,
  aside,
  flushFoot = false,
}: {
  /** null for a plain ink band with no photo. */
  name?: StillName | null;
  still?: TrailerStill;
  /** Which side of the photo the words sit on at 1024+. */
  side?: "left" | "right";
  focus?: string;
  /** Flat ink tint over the photo at 1024+, 0 to 0.6. Never a gradient. */
  tint?: number;
  preload?: boolean;
  /** The id of the band's heading. */
  labelledBy?: string;
  className?: string;
  children: React.ReactNode;
  /** The second block, on columns 8 to 12 beside the words (plain bands). */
  aside?: React.ReactNode;
  /** Set on the last band of a page so the ink footer joins it with no gap. */
  flushFoot?: boolean;
}) {
  const s = still ?? (name ? stills[name] : null);
  return (
    <section
      className={cn("band-night photo-band", className)}
      data-side={side}
      aria-labelledby={labelledBy}
      {...(flushFoot ? { "data-flush-foot": "" } : {})}
      {...(s ? {} : { "data-plain": "" })}
      {...(aside ? { "data-aside": "" } : {})}
      style={{ "--photo-tint": tint } as React.CSSProperties}
    >
      {s ? (
        <div className="photo-band__media">
          <Image
            src={s.src}
            alt={s.alt}
            fill
            sizes="100vw"
            placeholder="blur"
            preload={preload}
            style={{ objectPosition: focus ?? s.focus }}
          />
        </div>
      ) : null}
      <div className="wrap g12">
        <div className="photo-band__text">{children}</div>
        {aside ? <div className="photo-band__aside">{aside}</div> : null}
      </div>
    </section>
  );
}
