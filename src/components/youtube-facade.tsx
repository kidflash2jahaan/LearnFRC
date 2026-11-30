"use client";

import * as React from "react";
import Image, { type StaticImageData } from "next/image";
import { PlayIcon } from "@/components/ui/icons";

/**
 * A YouTube video as a poster until someone asks for it.
 *
 * Nothing from YouTube loads until the play button is pressed, so the page
 * stays as fast as it was and sets no YouTube cookies for readers who never
 * press play. Pressing play swaps in the youtube-nocookie player with autoplay
 * on, so one press is all it takes, and focus moves into the player so a
 * keyboard user lands on its controls instead of on a button that is gone.
 *
 * Drawn as a .still: a rounded frame, the poster zooming 1.03 inside it on
 * hover, and the label in a small ink pill. Over our own poster the green
 * play badge sits in the middle; over YouTube's thumbnail (which has the
 * video's title burned in across the middle) the play icon moves into the
 * pill instead. `poster={null}` draws no picture at all: the frame's own ink
 * with the badge in the middle, for a video no still relates to. No caption
 * under it.
 */
export function YouTubeFacade({
  videoId,
  title,
  poster,
  sizes,
  label,
  playLabel,
  preload = false,
}: {
  videoId: string;
  /** The iframe's accessible title once it's playing. */
  title: string;
  /** Our own image, YouTube's thumbnail when left out, or null for none. */
  poster?: StaticImageData | string | null;
  sizes: string;
  /** What the play button says. */
  label: string;
  /** The button's accessible name. */
  playLabel: string;
  /** Load the poster first: only when it sits on the first screen. */
  preload?: boolean;
}) {
  const [playing, setPlaying] = React.useState(false);
  const frame = React.useRef<HTMLIFrameElement>(null);

  React.useEffect(() => {
    if (playing) frame.current?.focus();
  }, [playing]);

  const src = poster === undefined ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : poster;
  // YouTube's own thumbnails carry their title across the middle
  const centreBadge = poster !== undefined;

  return (
    <div className="still" style={{ "--ratio": "16 / 9" } as React.CSSProperties}>
      {playing ? (
        <iframe
          ref={frame}
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={playLabel}
          className="still--link group absolute inset-0 block h-full w-full cursor-pointer focus-visible:outline-offset-[-4px] focus-visible:outline-white focus-visible:after:absolute focus-visible:after:inset-0 focus-visible:after:shadow-[inset_0_0_0_3px_var(--ink),inset_0_0_0_6px_#fff]"
        >
          {src ? <Image src={src} alt="" fill sizes={sizes} preload={preload} className="object-cover" /> : null}
          {centreBadge ? (
            <span className="still__play group-hover:scale-[1.08] group-active:scale-[0.94]" aria-hidden="true">
              <PlayIcon />
            </span>
          ) : null}
          <span aria-hidden="true" className="chip chip--ink absolute bottom-4 left-4 gap-1.5">
            {centreBadge ? null : <PlayIcon className="size-[14px]" />}
            {label}
          </span>
        </button>
      )}
    </div>
  );
}
