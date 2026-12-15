import Link from "next/link";
import { extractHeadings } from "@/components/markdown";
import { Arrow } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import type { BridgeLesson } from "@/lib/article-bridge";
import { getPathBySlug, stepHref, SYSTEMCORE_PATH_SLUG } from "@/lib/paths-data";
import { LessonRows } from "@/components/blog/article-next-step";

/**
 * The way from the two Systemcore articles into the lessons.
 *
 * /blog/frc-systemcore and /blog/frc-2027-biocore are 45% of blog traffic,
 * and a blog reader views 1.29 pages. The account ask at the end of an
 * article made one signup ever. So on these two pages the ask is a path
 * instead: six existing lessons in order, none of which need an account.
 *
 * Three pieces, all pointing at the same path:
 *  - a "Start here" card inside the article, after its first section;
 *  - a bar on phones (systemcore-path-bar.tsx) while the article is read;
 *  - the end block that replaces the signup hook.
 *
 * The card and the end block carry `data-systemcore-cta`, so the bar can step
 * aside while either one is on screen.
 *
 * Server components, so the card and the end block are in the HTML.
 */

/** The articles that get the path instead of the signup hook. */
export const SYSTEMCORE_PATH_ARTICLES: ReadonlySet<string> = new Set([
  "frc-systemcore",
  "frc-2027-biocore",
]);

// is this one of the two path articles
export function isSystemcorePathArticle(slug: string): boolean {
  return SYSTEMCORE_PATH_ARTICLES.has(slug);
}

export const SYSTEMCORE_PATH_HREF = `/paths/${SYSTEMCORE_PATH_SLUG}`;

// the path's steps as lesson rows
export function systemcorePathLessons(): BridgeLesson[] {
  const path = getPathBySlug(SYSTEMCORE_PATH_SLUG);
  return (path?.steps ?? []).map((s) => ({
    title: s.label,
    summary: s.note,
    href: stepHref(s),
  }));
}

/**
 * Split an article's markdown just before its second top-level section, so
 * the card can sit after the first one. Returns null when there's no second
 * section, or when rendering the halves separately would change any heading
 * id (a repeated heading text is numbered across the whole document, and the
 * contents rail links to those ids).
 */
export function splitAfterFirstSection(content: string): [string, string] | null {
  const lines = content.split("\n");
  let inFence = false;
  let sections = 0;
  let cut = -1;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith("```") || line.startsWith("~~~")) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    // "#" and "##" both render as a section heading (h1 becomes h2)
    if (/^#{1,2}\s+\S/.test(line)) {
      sections++;
      if (sections === 2) {
        cut = i;
        break;
      }
    }
  }
  if (cut <= 0) return null;
  const head = lines.slice(0, cut).join("\n");
  const rest = lines.slice(cut).join("\n");

  // the ids must come out the same either way
  const whole = extractHeadings(content).map((h) => h.id);
  const parts = [...extractHeadings(head), ...extractHeadings(rest)].map((h) => h.id);
  if (whole.length !== parts.length || whole.some((id, i) => id !== parts[i])) {
    return null;
  }
  return [head, rest];
}

/** One line under the card's title, matched to the article it sits in. */
const INTRO: Record<string, string> = {
  "frc-systemcore":
    "This article covers what's changing. Six free lessons, in order, take you from the new hardware to a first command-based program.",
  "frc-2027-biocore":
    "BIOCORE is also the first season on Systemcore, the controller that replaces the roboRIO. Six free lessons, in order, take your team from the new hardware to a first command-based program.",
};

/**
 * "Start here": the path inside the article. A plain bordered card in the
 * text column, the LED lit because this is where to begin, the six lessons as
 * titles only (the notes would make it a page of its own on a phone), and the
 * one button.
 */
export function SystemcoreStartHere({ slug }: { slug: string }) {
  const lessons = systemcorePathLessons();
  if (lessons.length === 0) return null;
  return (
    <aside
      data-systemcore-cta=""
      aria-labelledby="start-here-h"
      className="my-12 rounded-l border border-line bg-surface p-[var(--card-pad)]"
    >
      <p className="label flex items-center gap-2.5">
        <Led on size="sm" />
        Start here
      </p>
      <h2 id="start-here-h" className="h3 mt-2">
        Your first Systemcore program
      </h2>
      <p className="mt-2 max-w-[56ch] text-[15px] leading-[1.55] text-muted">
        {INTRO[slug] ?? INTRO["frc-systemcore"]}
      </p>
      <div className="mt-5">
        <LessonRows lessons={lessons} numbered summaries={false} />
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Link href={SYSTEMCORE_PATH_HREF} className="btn btn--go btn--sm">
          Start the Systemcore path
          <Arrow />
        </Link>
        <span className="hint">Free, and no account needed.</span>
      </div>
    </aside>
  );
}

/**
 * The end of the article: where the signup hook used to be on these two
 * pages. Same box and LED as that hook, lit, with the path instead of an
 * account ask.
 */
export function SystemcorePathCta() {
  const count = systemcorePathLessons().length;
  if (count === 0) return null;
  return (
    <section
      data-systemcore-cta=""
      className="wrap pt-[clamp(64px,8vw,104px)]"
      aria-labelledby="path-cta-h"
    >
      <div className="grid grid-cols-[12px_minmax(0,1fr)] gap-x-5 gap-y-5 rounded-l border border-line-strong p-[var(--card-pad)] sm:grid-cols-[12px_minmax(0,1fr)_auto] sm:items-center">
        <Led on className="mt-1.5 self-start sm:mt-0 sm:self-center" />
        <div className="min-w-0">
          <h2 id="path-cta-h" className="h4">
            Next: your first Systemcore program
          </h2>
          <p className="mt-1.5 max-w-[58ch] text-[15px] leading-[1.55] text-muted">
            {count} lessons in order: what changes from the roboRIO, wiring,
            setting up WPILib and the Systemcore, deploying, then command-based
            code.
          </p>
          <p className="hint mt-2">Free, and no account needed. Your progress saves in this browser.</p>
        </div>
        <Link
          href={SYSTEMCORE_PATH_HREF}
          className="btn btn--go btn--sm col-start-2 justify-self-start sm:col-start-3"
        >
          Start the Systemcore path
          <Arrow />
        </Link>
      </div>
    </section>
  );
}
