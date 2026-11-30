import type { ReactNode } from "react";
import Link from "next/link";
import { formatLogDate, lastCorrectionForPath } from "@/lib/corrections";
import type { Resource } from "@/lib/types";
import { ArrowOut } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { undash } from "@/components/guides/undash";

/**
 * The colophon at the foot of the page: where the facts came from, when the
 * page was last corrected, and how to tell us it is wrong.
 *
 * This exists because the loudest criticism of LearnFRC is that its content
 * reads as machine-generated. The honest answer is not a badge claiming the
 * opposite, it is showing the reader the primary sources, dating the last fix,
 * and putting the report-an-error control next to both.
 *
 * It is drawn as part of the page, not as a card: a framed box would make it
 * look like a sidebar the reader can skip. The sources are full-width rows
 * with the host beside each one, because the host is what tells you the
 * authority of a source before you decide to click it.
 *
 * Rules this component holds itself to:
 *  - It never invents a citation. `sources` renders only what it is handed, and
 *    a page with no source data gets no list rather than a padded one.
 *  - It claims nothing beyond what the site already says in its footer:
 *    AI-assisted, drafted from primary sources, reviewed for accuracy,
 *    corrected in the open.
 *  - It reuses the existing "Suggest an edit" control (passed in as `children`)
 *    instead of adding a second, competing report-an-error affordance.
 *
 * Server Component: no state, no effects, nothing crossing a client boundary.
 * `children` arrives as an already-created element, which is how the
 * client-only edit control gets in here.
 */

/** Hostname of a URL, minus a leading www., shown beside a source. */
function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/**
 * Pull the external references a markdown body actually links to.
 *
 * Articles have no `resources` column (lessons do), so their sources have to
 * come from the prose itself. These are real links a human put in the text,
 * nothing here is generated, and the UI labels them as exactly that:
 * "references linked in this article", not "sources we verified this against".
 * Returns [] for the roughly two thirds of articles that link out to nothing.
 */
export function extractLinkedReferences(markdown: string, limit = 10): Resource[] {
  const out: Resource[] = [];
  const seen = new Set<string>();
  // [label](https://…), the negative lookbehind drops image embeds ![alt](…).
  const re = /(?<!!)\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g;
  for (const m of markdown.matchAll(re)) {
    const title = m[1].replace(/[*_`]/g, "").trim();
    const url = m[2].replace(/[.,;]+$/, "");
    const host = hostOf(url);
    if (!title || !host) continue;
    // Internal links dressed as absolute URLs are not references.
    if (host === "learnfrc.com") continue;
    if (seen.has(url)) continue;
    seen.add(url);
    out.push({ title, url });
    if (out.length >= limit) break;
  }
  return out;
}

export function Provenance({
  kind,
  path,
  sources,
  children,
}: {
  kind: "lesson" | "article";
  /** Site-relative path of this page, which keys the corrections log lookup. */
  path: string;
  /** Authoritative references. Empty means the list is simply not rendered. */
  sources: Resource[];
  /** The existing Suggest-an-edit control. */
  children?: ReactNode;
}) {
  const noun = kind === "lesson" ? "lesson" : "article";
  const corrected = lastCorrectionForPath(path);
  const heading =
    sources.length === 0
      ? "Corrections"
      : kind === "lesson"
        ? "Sources"
        : "References linked in this article";

  return (
    <section
      id="sources"
      aria-labelledby="provenance-heading"
      className="mt-14"
    >
      <h2 id="provenance-heading" className="h3 text-[24px]">
        {heading}
      </h2>

      {sources.length > 0 && (
        <ul className="rows mt-4">
          {sources.map((r) => (
            <li key={r.url}>
              <a href={r.url} target="_blank" rel="noopener noreferrer" className="nudge">
                <span className="min-w-0 leading-snug">
                  {undash(r.title)}
                  <span className="sr-only"> (opens in a new tab)</span>
                </span>
                <span className="flex shrink-0 items-center gap-4">
                  <span className="row-meta max-sm:hidden">{hostOf(r.url)}</span>
                  <ArrowOut />
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}

      <p className="small mt-5 max-w-[62ch] text-[15px]">
        This {noun} is AI-assisted: drafted from primary sources, then reviewed
        and edited by hand. Errors still get through. When one is reported we fix
        it and write down what changed, in public, in the{" "}
        <Link href="/corrections" className="link">
          corrections log
        </Link>
        .
      </p>

      {/* The one dated record on the page. */}
      {corrected && (
        <p className="small mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px]">
          <Led on size="sm" />
          <span className="font-medium text-ink">Last corrected</span>
          <time dateTime={corrected.date}>{formatLogDate(corrected.date)}</time>
          {/* ::before widens the tap target to 44px without moving the row */}
          <Link
            href={`/corrections#${corrected.id}`}
            className="link relative before:absolute before:inset-x-0 before:inset-y-[-11px] before:content-['']"
          >
            See what changed
          </Link>
        </p>
      )}

      {children}
    </section>
  );
}
