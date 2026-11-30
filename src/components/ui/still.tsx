import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { PlayIcon } from "@/components/ui/icons";
import { stills, type StillName, type TrailerStill } from "@/components/ui/stills";

/**
 * A framed still: a trailer render or a photo in a rounded frame, cropped to
 * a ratio. No border, and never a caption under it: the alt text and the
 * words around it do that job.
 *
 * With `href` the whole frame is a link and the photo zooms 1.03 inside it on
 * hover. `play` adds the green play badge (only when it really links to a
 * video). `preload` for the one above-the-fold image on a page.
 *
 * `zoom` scales the photo about `origin` (the independent `scale` property,
 * so it composes with the hero's photo settle, which writes `transform`).
 * Use it to crop past the words burned into canWiring and quizAndGear, which
 * `focus` alone can't do because cover only overflows on one axis.
 *
 *   <Still name="robotMechanism" ratio="4 / 3" sizes="(min-width: 1024px) 40vw, 100vw" />
 *   <Still name="fieldWide" href="https://youtu.be/Si9IBfL8tNQ" play label="Watch the 2-minute trailer on YouTube" />
 */
export function Still({
  name,
  still,
  ratio = "16 / 9",
  focus,
  sizes = "(min-width: 1024px) 50vw, 100vw",
  href,
  label,
  play = false,
  preload = false,
  zoom = 1,
  origin = "50% 50%",
  className,
}: {
  /** One of the trailer stills in ui/stills.ts. */
  name?: StillName;
  /** Or any other image with the same shape. */
  still?: TrailerStill;
  /** CSS aspect-ratio of the frame. */
  ratio?: string;
  /** Override the still's own object-position. */
  focus?: string;
  sizes?: string;
  href?: string;
  /** The link's accessible name when the still is a link. Required with href. */
  label?: string;
  play?: boolean;
  preload?: boolean;
  /** 1 is no zoom. 1.5 shows the middle two thirds around `origin`. */
  zoom?: number;
  /** Where the zoom is anchored, as a CSS transform-origin. */
  origin?: string;
  className?: string;
}) {
  const s = still ?? (name ? stills[name] : undefined);
  if (!s) return null;
  const img = (
    <Image
      src={s.src}
      alt={href ? "" : s.alt}
      fill
      sizes={sizes}
      placeholder="blur"
      preload={preload}
      style={{
        objectPosition: focus ?? s.focus,
        scale: zoom === 1 ? undefined : String(zoom),
        transformOrigin: zoom === 1 ? undefined : origin,
      }}
    />
  );
  const style = { "--ratio": ratio } as CSSProperties;
  const badge = play ? (
    <span className="still__play" aria-hidden="true">
      <PlayIcon />
    </span>
  ) : null;

  if (href) {
    const external = /^https?:\/\//.test(href);
    const linkLabel = label ?? s.alt;
    return external ? (
      <a href={href} className={cn("still", className)} style={style} aria-label={linkLabel}>
        {img}
        {badge}
      </a>
    ) : (
      <Link href={href} className={cn("still", className)} style={style} aria-label={linkLabel}>
        {img}
        {badge}
      </Link>
    );
  }
  return (
    <div className={cn("still", className)} style={style}>
      {img}
      {badge}
    </div>
  );
}
