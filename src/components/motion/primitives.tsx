import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * PIT LANE MOTION
 * ===============
 *
 * Motion on this site is small and answers a person. The rules (docs/DESIGN.md):
 *
 *   - A hero enters ONCE on load: its h1 rises word by word out of masks,
 *     then the lead and actions fade up 12px, the media settles from .98.
 *     That is <EnterTitle> inside an element with the `enter` class.
 *   - Hover: linked cards lift 2px (.tile / .lift), buttons step up 1px and
 *     press on click, underlines draw left to right, arrows nudge 3px.
 *   - The LED (ui/led) pops on with a light spring for current, selected,
 *     correct and saved states.
 *   - NOTHING animates because the page scrolled. No section fade-ins, no
 *     reveals, no parallax, no scroll-jacking.
 *   - Under prefers-reduced-motion (and Performance mode) everything is
 *     visible and still; moments jump to their end state.
 *
 * Server Components, no client JS. The entrance is plain CSS keyframes in
 * globals.css, so it needs no hydration and never leaves text invisible.
 *
 * COMPAT: the old notebook primitives (Reveal, RevealGroup, Straighten, Draw,
 * Ink, Lift, nbMotion) still export with the same props so unconverted pages
 * compile and render. The arrivals are now inert (scroll arrivals are gone),
 * tilts are ignored, and Lift is the Pit Lane hover lift.
 */

/* ------------------------------------------------------------------ */
/*  The hero entrance                                                  */
/* ------------------------------------------------------------------ */

type TitleTag = "h1" | "h2" | "p" | "span";

/**
 * A heading that rises word by word out of masks, once, on load. Put it
 * inside an element with the `enter` class (the hero), and mark the lead,
 * the actions and the media that follow it with `data-enter-item="1"`,
 * `"2"`, `"3"` (their order) and `data-enter-media`.
 *
 *   <section className="enter section">
 *     <EnterTitle className="h1">Free lessons for every job on an FRC team</EnterTitle>
 *     <p className="lead mt-6" data-enter-item="1">394 lessons in 11 departments...</p>
 *     <div className="mt-10 flex gap-3" data-enter-item="2">...</div>
 *     <div data-enter-media>...</div>
 *   </section>
 *
 * Takes plain text only. The heading keeps its full text as its accessible
 * name, so a screen reader reads one heading, not a list of words.
 */
export function EnterTitle({
  as: Tag = "h1",
  children,
  className,
  id,
}: {
  as?: TitleTag;
  children: string;
  className?: string;
  id?: string;
}) {
  const words = children.trim().split(/\s+/);
  // A heading can carry a name of its own; a paragraph can't, so there the
  // words stay readable as they are.
  const heading = Tag === "h1" || Tag === "h2";
  return (
    <Tag id={id} className={cn("enter-title", className)} aria-label={heading ? children : undefined}>
      {words.map((w, i) => (
        <React.Fragment key={`${w}-${i}`}>
          <span className="w" aria-hidden={heading ? true : undefined}>
            <span style={{ "--i": i } as React.CSSProperties}>{w}</span>
          </span>
          {i < words.length - 1 ? " " : null}
        </React.Fragment>
      ))}
    </Tag>
  );
}

/* ------------------------------------------------------------------ */
/*  Compat: the notebook primitives, same props                         */
/* ------------------------------------------------------------------ */

type PaperTag =
  | "div" | "section" | "article" | "aside" | "header" | "footer" | "nav"
  | "ul" | "ol" | "li" | "dl" | "dt" | "dd"
  | "figure" | "figcaption" | "p" | "span" | "b" | "strong" | "em"
  | "h2" | "h3" | "h4" | "hr" | "td" | "th";

export type PaperMotionProps = React.HTMLAttributes<HTMLElement> & {
  /** The element to render. Each primitive has a sensible default. */
  as?: PaperTag;
  /** Put the class on the single child element instead of rendering a new one. */
  asChild?: boolean;
};

type ChildProps = { className?: string; style?: React.CSSProperties };

function el(
  motionClass: string,
  tag: PaperTag,
  { as, asChild, className, style, children, ...rest }: PaperMotionProps,
) {
  const Tag = as ?? tag;
  if (asChild && React.isValidElement<ChildProps>(children) && children.type !== React.Fragment) {
    return React.cloneElement(children, {
      ...rest,
      className: cn(motionClass, className, children.props.className),
      style: { ...children.props.style, ...style },
    });
  }
  return React.createElement(Tag, { ...rest, className: cn(motionClass, className) || undefined, style }, children);
}

/** Compat. Was a scroll arrival; now renders the element, still. */
export function Reveal(props: PaperMotionProps) {
  return el("", "div", props);
}

/** Compat. Was a staggered scroll arrival; now renders the element, still. */
export function RevealGroup(props: PaperMotionProps) {
  return el("", "div", props);
}

/** Compat. Was a taped card straightening; now renders the element, flat. `tilt` is ignored. */
export function Straighten({ tilt: _tilt, ...rest }: PaperMotionProps & { tilt?: number }) {
  void _tilt;
  return el("", "div", rest);
}

/** Compat. Was a line drawing itself on scroll; now a still block-level line. */
export function Draw(props: PaperMotionProps) {
  return el("block", "div", props);
}

/** Compat. Was ink landing on a figure; now a still inline-block figure. */
export function Ink(props: PaperMotionProps) {
  return el("inline-block", "span", props);
}

/**
 * The hover lift for a whole-card link or button: 2px up, a firmer border,
 * the soft card shadow. `tilt` is ignored. Prefer `.tile` on a <Link>.
 */
export function Lift({ tilt: _tilt, ...rest }: PaperMotionProps & { tilt?: number }) {
  void _tilt;
  return el("lift", "div", rest);
}

/**
 * Class names for elements a component can't wrap. The arrivals are empty
 * strings now; `lift` is the Pit Lane hover lift.
 */
export const nbMotion = {
  reveal: "",
  revealGroup: "",
  straighten: "",
  draw: "",
  ink: "",
  lift: "lift",
  tilt: "",
} as const;
