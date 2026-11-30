import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Still } from "@/components/ui/still";
import { ArrowBack } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";

/**
 * The shared furniture of the staff desks (/admin and everything under it),
 * in Pit Lane: a breadcrumb, a page head, a section header row with its count,
 * a quiet meta line, the locked page and the error page. Server Components,
 * so none of it ships JS.
 *
 * Staff pages are tools, not marketing: no hero entrance, no photo band, one
 * calm column of cards and rows on the wrap. The one still on a desk is on the
 * locked page, which is what a signed-in non-admin sees.
 */

/**
 * Sentence case for a label the shared view-models send in the old slug
 * style ("tally / reach", "unique visitors"): drops a "word / " prefix and
 * capitalises the first letter. Display only; the data is untouched.
 */
export function sentence(text: string): string {
  const s = text.replace(/^[a-z ]+ \/ /, "").trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

export type Crumb = { href: string; label: string };

/** Where this desk sits. Each step is a 44px link; the last item is the page. */
export function Crumbs({ items, current }: { items: Crumb[]; current: string }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-2 text-[14px]">
        {items.map((c) => (
          <li key={c.href} className="flex items-center gap-2">
            <Link href={c.href} className="tlink tlink--muted">
              <span>{c.label}</span>
            </Link>
            <span aria-hidden="true" className="text-line-strong">
              /
            </span>
          </li>
        ))}
        <li aria-current="page" className="flex min-h-11 items-center text-muted">
          {current}
        </li>
      </ol>
    </nav>
  );
}

/** The top of a desk: breadcrumb, the h1, then whatever explains the page. */
export function DeskHead({
  crumbs,
  current,
  title,
  aside,
  children,
}: {
  crumbs?: Crumb[];
  /** The breadcrumb's last item. Defaults to the title. */
  current?: string;
  title: ReactNode;
  /** Something that sits on the right of the head at 1024+ (a status card). */
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const words = (
    <div className="min-w-0">
      {crumbs?.length ? (
        <div className="mb-3">
          <Crumbs items={crumbs} current={current ?? (typeof title === "string" ? title : "")} />
        </div>
      ) : null}
      <h1 className="h2 max-w-[26ch]">{title}</h1>
      {children ? <div className="mt-5 grid max-w-[64ch] gap-3">{children}</div> : null}
    </div>
  );
  if (!aside) return <header>{words}</header>;
  return (
    <header className="split items-start">
      <div className="split__text">{words}</div>
      <div className="split__ui">{aside}</div>
    </header>
  );
}

/** One idea on a desk: a heading with its count, a line under it, then the content. */
export function DeskSection({
  id,
  title,
  count,
  countLabel,
  lead,
  className,
  children,
}: {
  id: string;
  title: string;
  count?: number;
  /** The word after the count ("open", "kept"). */
  countLabel?: string;
  lead?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={cn("mt-16 lg:mt-20", className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 id={id} className="h3">
          {title}
        </h2>
        {count != null ? (
          <p className="label flex items-baseline gap-1.5">
            <span className="num text-[24px] text-[var(--text)]">{count.toLocaleString("en-US")}</span>
            {countLabel ? <span>{countLabel}</span> : null}
          </p>
        ) : null}
      </div>
      {lead ? <div className="small mt-2 max-w-[64ch]">{lead}</div> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}

/** A quiet row of facts about a thing: who, when, where. Items wrap; no separators. */
export function Meta({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <p className={cn("small flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1", className)}>{children}</p>
  );
}

/** A labelled block of someone's own words, at the reading measure. */
export function Said({ label, extra, children }: { label: ReactNode; extra?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="label flex flex-wrap items-baseline gap-x-2">
        <span>{label}</span>
        {extra}
      </p>
      {/* `whitespace-pre-wrap`: these come out of a textarea and people write in paragraphs. */}
      <p className="mt-1 max-w-[68ch] whitespace-pre-wrap break-words text-[16px] leading-[1.55]">{children}</p>
    </div>
  );
}

/**
 * What a signed-in account without the right role sees. The words say why,
 * the button goes somewhere useful, and the one still on the desks sits
 * beside it at 1024+.
 */
export function AdminLocked({
  title,
  href = "/dashboard",
  action = "Back to your dashboard",
  children,
}: {
  title: string;
  href?: string;
  action?: string;
  children: ReactNode;
}) {
  return (
    <div className="wrap page">
      <div className="split items-center">
        <div className="split__text">
          <h1 className="h2">{title}</h1>
          <p className="lead mt-5">{children}</p>
          <div className="mt-8">
            <Link href={href} className="btn btn--go">
              {action}
            </Link>
          </div>
        </div>
        <div className="split__ui">
          <Still name="robotMechanism" ratio="4 / 3" sizes="(min-width: 1024px) 40vw, 100vw" />
        </div>
      </div>
    </div>
  );
}

/** A desk that couldn't load: the server's sentence, and a way back. */
export function DeskError({
  message,
  back,
}: {
  message: string;
  back?: Crumb;
}) {
  return (
    <div className="wrap page">
      <div role="alert" className="card max-w-[640px]">
        <h1 className="h3 flex items-center gap-3">
          <Led on tone="stop" />
          This page didn&rsquo;t load
        </h1>
        <p className="error mt-3">{message}</p>
        {back ? (
          <Link href={back.href} className="tlink mt-4">
            <ArrowBack />
            <span>{back.label}</span>
          </Link>
        ) : null}
      </div>
    </div>
  );
}
