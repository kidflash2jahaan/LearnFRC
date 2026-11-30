import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * The small line icons Pit Lane uses, drawn on one 18px grid at a 1.8 stroke
 * so they all read as one set. Server Components, no client JS.
 *
 * `Arrow` carries the `.m-arrow` class: inside a .btn, .tlink, .tile, a
 * .rows link or any `.nudge` parent it moves 3px on hover.
 */

type IconProps = { className?: string; title?: string };

function svgProps(title?: string) {
  return title
    ? ({ role: "img", "aria-label": title } as const)
    : ({ "aria-hidden": true } as const);
}

/** Forward arrow. Moves right on hover. */
export function Arrow({ className, title }: IconProps) {
  return (
    <svg
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("m-arrow", className)}
      {...svgProps(title)}
    >
      <path d="M3.5 9h11M10 4.5 14.5 9 10 13.5" />
    </svg>
  );
}

/** Back arrow, for "Previous". Moves left on hover inside a `.nudge`. */
export function ArrowBack({ className, title }: IconProps) {
  return (
    <svg
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("m-arrow m-arrow--back", className)}
      {...svgProps(title)}
    >
      <path d="M14.5 9h-11M8 4.5 3.5 9 8 13.5" />
    </svg>
  );
}

/** A link that leaves LearnFRC. Moves up and right inside a `.nudge`. */
export function ArrowOut({ className, title }: IconProps) {
  return (
    <svg
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("m-arrow m-arrow--out", className)}
      {...svgProps(title)}
    >
      <path d="M6 12 12.5 5.5M7 5.5h5.5V11" />
    </svg>
  );
}

/** A small chevron, for a menu trigger. Turns over when its trigger is open. */
export function Caret({ className }: { className?: string }) {
  return (
    <svg
      width="11"
      height="7"
      viewBox="0 0 14 9"
      aria-hidden="true"
      className={cn("caret shrink-0", className)}
    >
      <path
        d="M1.5 1.5 7 7l5.5-5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SearchIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="M12.6 12.6 17 17" />
    </svg>
  );
}

export function MenuIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M3 6h14M3 14h14" />
    </svg>
  );
}

export function CloseIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M5 5l10 10M15 5 5 15" />
    </svg>
  );
}

/** A filled play triangle, for a trailer or narrated video link. */
export function PlayIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 18 18" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M5.5 3.8v10.4c0 .6.7 1 1.2.6l7.6-5.2a.8.8 0 0 0 0-1.3L6.7 3.2c-.5-.4-1.2 0-1.2.6z" />
    </svg>
  );
}

/** A check in a circle, for a short list of plain facts. */
export function CheckCircle({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="10" cy="10" r="8" />
      <path d="m6.5 10.2 2.4 2.4 4.6-5" />
    </svg>
  );
}

export function MinusIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" className={className}>
      <path d="M3 8h10" />
    </svg>
  );
}

export function PlusIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" className={className}>
      <path d="M3 8h10M8 3v10" />
    </svg>
  );
}

/** The tick and cross a quiz option draws when it is marked (`.opt__mark`). */
export function OptMark() {
  return (
    <svg className="opt__mark" viewBox="0 0 22 22" aria-hidden="true">
      <path className="mk-ok" d="M5 11.5l4 4 8-9" />
      <path className="mk-no" d="M6.5 6.5l9 9M15.5 6.5l-9 9" />
    </svg>
  );
}
