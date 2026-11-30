import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { EnterTitle } from "@/components/motion/primitives";
import { Caret } from "@/components/ui/icons";
import { stills, type StillName } from "@/components/ui/stills";

/**
 * The shared parts of a /tools page, built on the Pit Lane primitives so all
 * six calculators read as one set. No hooks in here: the calculators are
 * client components and import these, and the tools index imports the still.
 *
 *   <ToolHeader crumb="Gear ratio" title="..." lead="..." note="..." still="quizAndGear" zoom={1.9} origin="82% 100%" />
 *   <Stat value="8.46" unit=":1" label="Overall reduction" />
 *   <Disclosure id="gr-notes" open={open} onToggle={() => setOpen(!open)} title="Where every number came from">...</Disclosure>
 */

/* ------------------------------------------------------------------ */
/*  A cropped trailer still                                            */
/* ------------------------------------------------------------------ */

/**
 * A trailer still in a rounded frame, like <Still>, plus a zoom. Two of the
 * stills have words burned in at the top left (quizAndGear, canWiring), and a
 * ratio alone can't crop them out, so this scales the photo about `origin`
 * with the independent `scale` property. That composes with the hero's
 * photo-settle animation, which writes `transform`. No caption, ever.
 */
export function ToolStill({
  name,
  alt,
  ratio = "16 / 10",
  zoom = 1,
  origin = "50% 50%",
  focus,
  sizes = "(min-width: 1280px) 520px, (min-width: 1024px) 40vw, 100vw",
  preload = false,
  className,
}: {
  name: StillName;
  /** Override the still's alt when the crop shows only part of it. */
  alt?: string;
  ratio?: string;
  /** 1 is no zoom. 1.5 shows the middle two thirds around `origin`. */
  zoom?: number;
  /** Where the zoom is anchored, as a CSS transform-origin. */
  origin?: string;
  focus?: string;
  sizes?: string;
  preload?: boolean;
  className?: string;
}) {
  const s = stills[name];
  return (
    <div className={cn("still", className)} style={{ "--ratio": ratio } as React.CSSProperties}>
      <Image
        src={s.src}
        alt={alt ?? s.alt}
        fill
        sizes={sizes}
        placeholder="blur"
        preload={preload}
        style={{
          objectPosition: focus ?? s.focus,
          scale: zoom === 1 ? undefined : String(zoom),
          transformOrigin: origin,
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  The top of a tool page                                             */
/* ------------------------------------------------------------------ */

/**
 * Breadcrumb, the tool's name, one line on what it answers, where the
 * numbers come from, and a still on the right. The page's hero: it enters
 * once on load (the h1 rises, the lines fade up, the photo settles).
 * It stays shorter than a screen so the calculator starts high on the page.
 */
export function ToolHeader({
  crumb,
  title,
  lead,
  note,
  still,
  alt,
  zoom,
  origin,
  focus,
}: {
  /** The tool's short name in the breadcrumb. */
  crumb: string;
  /** Plain text: the h1 rises word by word. */
  title: string;
  lead: React.ReactNode;
  note?: React.ReactNode;
  still: StillName;
  /** The still's alt, when the crop shows only part of it. */
  alt?: string;
  zoom?: number;
  origin?: string;
  focus?: string;
}) {
  // A zoomed still shows fewer source pixels, so ask for a wider file.
  const z = zoom ?? 1;
  const sizes =
    z > 1
      ? `(min-width: 1280px) ${Math.round(520 * z)}px, (min-width: 1024px) ${Math.round(40 * z)}vw, ${Math.round(100 * z)}vw`
      : undefined;
  return (
    <section className="enter pb-[clamp(48px,6vw,88px)] pt-[clamp(24px,3vw,40px)]">
      <div className="wrap g12 items-center">
        <div className="col-span-7 max-lg:col-span-12">
          <nav aria-label="Breadcrumb">
            <ol className="m-0 flex list-none flex-wrap items-center gap-x-2 p-0 text-[14px] text-muted">
              <li className="flex items-center gap-2">
                <Link href="/tools" className="link link--ink inline-flex min-h-[44px] items-center">
                  Tools
                </Link>
                <span aria-hidden="true">/</span>
              </li>
              <li aria-current="page">{crumb}</li>
            </ol>
          </nav>
          <EnterTitle className="h1 mt-3 max-w-[20ch]">{title}</EnterTitle>
          <p className="lead mt-6" data-enter-item="1">
            {lead}
          </p>
          {note ? (
            <p className="small mt-5 max-w-[58ch]" data-enter-item="2">
              {note}
            </p>
          ) : null}
        </div>
        <div
          className="col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1 max-lg:mt-10 print:hidden"
          data-enter-media
          data-enter-photo
        >
          <ToolStill name={still} alt={alt} zoom={z} origin={origin} focus={focus} sizes={sizes} preload />
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  The result column                                                  */
/* ------------------------------------------------------------------ */

/**
 * The result frame beside a calculator's inputs. Its column is sticky at
 * 1024 and up; on a short laptop screen the frame can be taller than the
 * room under the header, so it caps at the screen and scrolls inside itself
 * with its bar pinned, and the last rows never sit out of reach.
 *
 *   <div className="... lg:sticky lg:top-[calc(var(--nav)+24px)]">
 *     <div className={RESULT_FRAME}><div className={RESULT_BAR}>...</div>...</div>
 *   </div>
 */
export const RESULT_FRAME = "frame lg:max-h-[calc(100dvh-var(--nav)-48px)] lg:overflow-y-auto";
export const RESULT_BAR = "frame__bar lg:sticky lg:top-0 lg:z-[1] lg:bg-[var(--surface)]";

/* ------------------------------------------------------------------ */
/*  Readouts                                                           */
/* ------------------------------------------------------------------ */

/** A figure over its label: the way every result on a tool page is shown. */
export function Stat({
  value,
  unit,
  label,
  size = "l",
  className,
}: {
  value: React.ReactNode;
  unit?: React.ReactNode;
  label: React.ReactNode;
  /** "xl" for the one headline figure, "l" for the rest. */
  size?: "xl" | "l";
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className={cn("num break-words", size === "xl" ? "num--xl" : "num--l")}>
        {value}
        {unit ? (
          <span className="ml-1.5 text-[17px] tracking-normal text-muted">{unit}</span>
        ) : null}
      </p>
      <p className="label mt-2.5">{label}</p>
    </div>
  );
}

/** A label and a value on one line, for the small facts under a result. */
export function Fact({ term, children }: { term: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-b border-line py-2.5 last:border-b-0">
      <dt className="text-[14px] text-muted">{term}</dt>
      <dd className="m-0 text-right text-[15px] font-medium tabular-nums">{children}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Section head and disclosure                                        */
/* ------------------------------------------------------------------ */

/** A section's h2 on the left and its lead on the right (the .sechead row). */
export function SectionHead({
  id,
  title,
  lead,
  className,
}: {
  id?: string;
  title: React.ReactNode;
  lead?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("sechead", className)}>
      <h2 className="h2" id={id}>
        {title}
      </h2>
      {lead ? <p className="lead">{lead}</p> : <span aria-hidden="true" />}
    </div>
  );
}

/**
 * A show/hide row for advanced inputs and the formulas and sources. The
 * panel only exists while open, the same as before.
 */
export function Disclosure({
  id,
  open,
  onToggle,
  title,
  size = "h3",
  children,
  className,
}: {
  id: string;
  open: boolean;
  onToggle: () => void;
  title: React.ReactNode;
  /** "h3" for a page-level block, "small" for an inline advanced panel. */
  size?: "h3" | "small";
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("border-y border-line", className)}>
      <button
        type="button"
        className={cn(
          "group flex w-full items-center justify-between gap-6 text-left",
          size === "h3" ? "min-h-[76px] py-4" : "min-h-[56px] py-2.5",
        )}
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={id}
      >
        <span className={cn("uline", size === "h3" ? "h3" : "text-[15px] font-medium")}>{title}</span>
        <span className="inline-flex shrink-0 items-center gap-2 text-[14px] font-medium text-muted group-hover:text-[var(--text)]">
          {open ? "Hide" : "Show"}
          <Caret className="transition-[rotate] duration-200 group-aria-expanded:rotate-180" />
        </span>
      </button>
      {open ? (
        <div id={id} className={size === "h3" ? "pb-12 pt-2" : "pb-6 pt-2"}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

/** One column of the formulas-and-sources panel: a small head and a list. */
export function NoteColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <h3 className="h4 border-b border-line pb-3">{title}</h3>
      <ul className="m-0 mt-5 grid list-none gap-3.5 p-0 text-[15px] leading-relaxed text-muted [&_li]:relative [&_li]:pl-5 [&_li]:before:absolute [&_li]:before:left-0 [&_li]:before:top-[0.62em] [&_li]:before:size-1.5 [&_li]:before:rounded-full [&_li]:before:bg-line-strong">
        {children}
      </ul>
    </div>
  );
}

/**
 * A link to a source outside LearnFRC, opened in a new tab. It sits inside a
 * sentence, so the 44px target is vertical padding on the inline box: it
 * grows what a finger can hit without moving a line, and .link draws its
 * underline on the content box, so the line still hugs the words.
 */
export function SourceLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="link py-[13px]">
      {children}
    </a>
  );
}

/* ------------------------------------------------------------------ */
/*  The working                                                        */
/* ------------------------------------------------------------------ */

/**
 * Every formula a calculator uses, with the entered numbers substituted in,
 * in a frame with the sheet's actions in its bar. From 640 up it's a
 * three-column table that scrolls inside itself rather than widening the
 * page; on a phone each row stacks (name, formula, your numbers) so nothing
 * hides off the right edge.
 *
 * `tabIndex` on the scroller because the table is 46rem wide and holds no
 * links: below that width the scroller is reachable by pointer only, and the
 * right-hand columns couldn't be read from a keyboard at all.
 */
export function WorkingTable({
  caption,
  actions,
  children,
}: {
  caption: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="frame">
      {/* On a phone the actions become their own toolbar row under the title
          rather than squeezing it. */}
      <div className="frame__bar max-sm:flex-col max-sm:items-stretch max-sm:gap-0 max-sm:px-0">
        <b className="shrink-0 max-sm:flex max-sm:min-h-[52px] max-sm:items-center max-sm:px-5">The working</b>
        {actions ? (
          <div className="flex flex-wrap items-center justify-end gap-1 max-sm:justify-start max-sm:border-t max-sm:border-line max-sm:px-2 max-sm:py-1">
            {actions}
          </div>
        ) : null}
      </div>
      <div className="scroll-x" tabIndex={0}>
        <table className="table table--boxed max-sm:block sm:min-w-[46rem]">
          <caption className="sr-only">{caption}</caption>
          <thead className="max-sm:sr-only">
            <tr>
              <th scope="col">What</th>
              <th scope="col">Formula</th>
              <th scope="col">With your numbers</th>
            </tr>
          </thead>
          <tbody className="max-sm:block">{children}</tbody>
        </table>
      </div>
    </div>
  );
}

/** One line of the working. Both code cells wrap rather than truncate. */
export function MathRow({
  title,
  formula,
  work,
}: {
  title: React.ReactNode;
  formula: React.ReactNode;
  work: React.ReactNode;
}) {
  // Under 640 the row is a small stack with the frame's phone padding.
  const cell = "align-top max-sm:block max-sm:border-0 max-sm:p-0";
  return (
    <tr className="max-sm:grid max-sm:gap-1.5 max-sm:border-b max-sm:border-line max-sm:px-[18px] max-sm:py-4 max-sm:last:border-b-0">
      {/* A row header, set back to running type so it wraps. */}
      <th
        scope="row"
        className={`w-[15rem] whitespace-normal border-b-line py-3 text-[15px] font-medium leading-snug text-[var(--text)] max-sm:w-auto ${cell}`}
      >
        {title}
      </th>
      <td className={cell}>
        <code className="block break-words font-code text-[13px] leading-relaxed text-[var(--text)]">
          {formula}
        </code>
      </td>
      <td className={cell}>
        <code className="block break-words font-code text-[13px] leading-relaxed tabular-nums text-muted">
          {work}
        </code>
      </td>
    </tr>
  );
}
