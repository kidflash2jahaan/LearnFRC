import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  GLOSSARY,
  glossarySlug,
  hasGlossaryDepth,
  type GlossaryTerm,
} from "@/lib/glossary-data";
import { getAllDepartmentSlugs, getDepartmentBySlug, flattenLessons } from "@/lib/queries";
import { JsonLd } from "@/components/json-ld";
import { undash } from "@/components/guides/undash";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow, ArrowOut } from "@/components/ui/icons";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

// Daily background ISR floor, matching the rest of the catalog-backed routes.
// These pages now link into real lessons, so they have to re-render when the
// catalog moves; content edits still push live via /api/revalidate.
export const revalidate = 86400;

// Slug → term, built once. Also the lookup for generateStaticParams and the
// page/metadata resolvers, so every path here agrees on slugs.
const BY_SLUG = new Map<string, GlossaryTerm>(
  GLOSSARY.map((t) => [glossarySlug(t.term), t])
);
const BY_TERM = new Map<string, GlossaryTerm>(GLOSSARY.map((t) => [t.term, t]));

/* ───────────────────────── lesson matching ─────────────────────────── */

type LessonMatch = {
  path: string;
  title: string;
  summary: string | null;
  departmentName: string;
  moduleTitle: string;
};

/**
 * Every published lesson, flattened to the fields needed for matching and for
 * rendering a link. Built from the existing cached catalog helpers, so no new
 * query surface, and no lesson `content` (the list columns are enough, and
 * pulling 400 markdown bodies to fuzzy-match a glossary term would be absurd).
 *
 * Sorted by path so the index, and therefore every tie-break below it, is
 * deterministic regardless of what order Postgres hands back the departments.
 */
const lessonIndex = cache(async (): Promise<LessonMatch[]> => {
  const slugs = await getAllDepartmentSlugs();
  const depts = await Promise.all(slugs.map((s) => getDepartmentBySlug(s)));
  const out: LessonMatch[] = [];
  for (const d of depts) {
    if (!d) continue;
    for (const l of flattenLessons(d)) {
      out.push({
        path: `/guides/${l.departmentSlug}/${l.moduleSlug}/${l.slug}`,
        title: l.title,
        summary: l.summary,
        departmentName: l.departmentName,
        moduleTitle: l.moduleTitle,
      });
    }
  }
  return out.sort((a, b) => a.path.localeCompare(b.path));
});

// A cue only counts as a hit on a whole-token boundary, so "CAN" never matches
// "can", and "PID" never matches "rapid".
function cueRegex(phrase: string): RegExp {
  const esc = phrase.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`, "i");
}

const TITLE_HIT = 6;
const SUMMARY_HIT = 3;
/** Multi-word cues are far less likely to be coincidental, so they weigh more. */
const PHRASE_WEIGHT = 1.5;
/**
 * Floor for showing a lesson at all: one title hit, or two summary hits. Set
 * deliberately high. On a page whose whole job is to send readers somewhere
 * useful, a wrong link costs more than an empty section.
 */
const MIN_SCORE = 6;
const MAX_LESSONS = 3;

/**
 * The two or three lessons that genuinely cover this term, scored against real
 * lesson titles and summaries at build time. Returns [] when nothing clears
 * the bar: several terms (KitBot, Rookie All-Star) have no lesson that
 * actually discusses them, and an honest empty section beats a
 * plausible-looking wrong link.
 */
function matchLessons(t: GlossaryTerm, index: LessonMatch[]): LessonMatch[] {
  const cues = t.lessonCues ?? [];
  if (!cues.length) return [];
  const compiled = cues.map((c) => ({
    re: cueRegex(c),
    weight: c.includes(" ") ? PHRASE_WEIGHT : 1,
  }));
  return index
    .map((l) => {
      let score = 0;
      for (const { re, weight } of compiled) {
        if (re.test(l.title)) score += TITLE_HIT * weight;
        if (l.summary && re.test(l.summary)) score += SUMMARY_HIT * weight;
      }
      return { score, l };
    })
    .filter((x) => x.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score || a.l.title.localeCompare(b.l.title))
    .slice(0, MAX_LESSONS)
    .map((x) => x.l);
}

/* ───────────────────────── related terms ───────────────────────────── */

/** Meaningful tokens for keyword-overlap scoring (drops short/stop words). */
const STOP = new Set([
  "the", "and", "that", "with", "for", "from", "into", "over", "one", "its",
  "are", "was", "has", "have", "each", "not", "but", "can", "team", "teams",
  "robot", "robots", "frc", "first", "used", "use", "using", "other",
]);
function tokens(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 3 && !STOP.has(w))
  );
}

/**
 * Up to 4 related terms. Curated `related` entries lead (the heuristic is fine
 * inside a category and poor across them, and the cross-category hops are the
 * ones worth having); the existing category + keyword-overlap score then fills
 * whatever slots are left, with a deterministic alphabetical tiebreak.
 */
function relatedTerms(self: GlossaryTerm, n = 4): GlossaryTerm[] {
  const picked: GlossaryTerm[] = [];
  const seen = new Set<string>([self.term]);
  for (const name of self.related ?? []) {
    const t = BY_TERM.get(name);
    if (!t || seen.has(t.term)) continue;
    seen.add(t.term);
    picked.push(t);
    if (picked.length >= n) return picked;
  }

  const mine = tokens(`${self.term} ${self.definition}`);
  const fill = GLOSSARY.filter((t) => !seen.has(t.term))
    .map((t) => {
      let score = t.category === self.category ? 3 : 0;
      const theirs = tokens(`${t.term} ${t.definition}`);
      for (const w of theirs) if (mine.has(w)) score += 1;
      return { t, score };
    })
    .sort((a, b) => b.score - a.score || a.t.term.localeCompare(b.t.term))
    .slice(0, n - picked.length)
    .map((r) => r.t);
  return [...picked, ...fill];
}

/* ───────────────────────────── metadata ────────────────────────────── */

/**
 * A clean 140 to 160 character meta description built only from the term and
 * its real definition (never fabricated), with a neutral site tail to reach
 * length and a word-boundary trim when the combined text runs long.
 */
function buildDescription(t: GlossaryTerm): string {
  const MAX = 160;
  let d = `${t.term}: ${t.definition}`;
  if (d.length < 140) d += " Part of the LearnFRC glossary of FRC terms and acronyms.";
  if (d.length > MAX) {
    const cut = d.slice(0, MAX - 1);
    const lastSpace = cut.lastIndexOf(" ");
    d = (lastSpace > 120 ? cut.slice(0, lastSpace) : cut).replace(/[\s\u2014:-]+$/, "") + "…";
  }
  return d;
}

/** Every genuine alternate name for the term, deduped against the term itself. */
function alternateNames(t: GlossaryTerm): string[] {
  const out: string[] = [];
  const seen = new Set([t.term.toLowerCase()]);
  for (const n of [t.abbr, ...(t.alsoCalled ?? [])]) {
    if (!n) continue;
    const k = n.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(n);
  }
  return out;
}

export function generateStaticParams() {
  return GLOSSARY.map((t) => ({ term: glossarySlug(t.term) }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ term: string }>;
}): Promise<Metadata> {
  const { term } = await params;
  const t = BY_SLUG.get(term);
  if (!t) return { title: "Term not found" };
  const url = `${SITE}/glossary/${term}`;
  const description = buildDescription(t);
  return {
    title: `${t.term}, FRC Glossary`,
    description,
    alternates: { canonical: url },
    // A term with no hand-written "in a match" section is a definition and
    // nothing more. It still renders for anyone who browses to it, but it
    // doesn't go in the index: thin pages at this scale are a real liability.
    ...(hasGlossaryDepth(t) ? {} : { robots: { index: false, follow: true } }),
    openGraph: {
      title: `${t.term}, FRC Glossary`,
      description,
      url,
      type: "article",
      images: [{ url: `${SITE}/opengraph-image`, width: 1200, height: 630 }],
    },
  };
}

/**
 * One term, as a reading page.
 *
 * The breadcrumb, the term, and its definition at the size of a lede, then
 * what a person wants next in the order they want it: where the term shows
 * up in a real match, the lessons that use it, and the terms filed nearest to
 * it. At 1024 and up the related terms sit in a quiet column on the right, so
 * the definition is never pushed down by them.
 */
export default async function GlossaryTermPage({
  params,
}: {
  params: Promise<{ term: string }>;
}) {
  const { term } = await params;
  const t = BY_SLUG.get(term);
  if (!t) notFound();

  const slug = glossarySlug(t.term);
  const url = `${SITE}/glossary/${slug}`;
  const related = relatedTerms(t);
  const lessons = matchLessons(t, await lessonIndex());
  const altNames = alternateNames(t);
  const shortName = t.abbr && t.abbr !== t.term ? t.abbr : t.term;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "DefinedTerm",
          name: t.term,
          description: t.definition,
          url,
          inDefinedTermSet: `${SITE}/glossary`,
          ...(altNames.length ? { alternateName: altNames } : {}),
          // The practical "where you meet it" copy is a disambiguating
          // elaboration on the definition, not the definition itself.
          ...(t.inMatch ? { disambiguatingDescription: t.inMatch } : {}),
          ...(lessons.length
            ? {
                subjectOf: lessons.map((l) => ({
                  "@type": "LearningResource",
                  name: l.title,
                  url: `${SITE}${l.path}`,
                })),
              }
            : {}),
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE },
            { "@type": "ListItem", position: 2, name: "Glossary", item: `${SITE}/glossary` },
            { "@type": "ListItem", position: 3, name: t.term, item: url },
          ],
        }}
      />

      <div className="wrap page">
        <div className="g12 gap-y-16">
          {/* ===================== THE TERM ===================== */}
          <article className="col-span-12 min-w-0 lg:col-span-8" aria-labelledby="term-h">
            <header className="enter">
              {/* Matches the BreadcrumbList schema above. */}
              <nav aria-label="Breadcrumb" data-enter-item="1">
                <ol className="flex flex-wrap items-center gap-x-2 text-[14px] text-muted">
                  <li className="flex items-center gap-2 after:text-line-strong after:content-['/']">
                    <Link href="/" className="inline-flex min-h-11 items-center hover:text-[var(--text)]">
                      <span className="uline">Home</span>
                    </Link>
                  </li>
                  <li className="flex items-center gap-2 after:text-line-strong after:content-['/']">
                    <Link href="/glossary" className="inline-flex min-h-11 items-center hover:text-[var(--text)]">
                      <span className="uline">Glossary</span>
                    </Link>
                  </li>
                  <li aria-current="page" className="flex min-h-11 items-center text-[var(--text)]">
                    {t.term}
                  </li>
                </ol>
              </nav>

              <EnterTitle id="term-h" className="h1 mt-4">
                {t.term}
              </EnterTitle>

              <p className="mt-5 flex flex-wrap items-center gap-2 text-[15px] text-muted" data-enter-item="2">
                <span>{t.category}</span>
                {t.abbr && t.abbr !== t.term && <span className="chip">{t.abbr}</span>}
              </p>

              <p className="mt-6 max-w-[60ch] text-[clamp(19px,1.5vw,22px)] leading-[1.55]" data-enter-item="3">
                {undash(t.definition)}
              </p>

              {t.alsoCalled && t.alsoCalled.length > 0 && (
                <p className="mt-5 flex flex-wrap items-center gap-2 text-[15px] text-muted" data-enter-item="4">
                  <span>Also called</span>
                  {t.alsoCalled.map((n) => (
                    <span key={n} className="chip chip--line">
                      {n}
                    </span>
                  ))}
                </p>
              )}

              {(t.internalLink || t.link) && (
                <div className="mt-8 flex flex-wrap gap-3" data-enter-item="5">
                  {t.internalLink && (
                    <Link href={t.internalLink} className="btn btn--go">
                      Read the full guide
                      <Arrow />
                    </Link>
                  )}
                  {t.link && (
                    <a
                      href={t.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn--line nudge"
                    >
                      Official source
                      <ArrowOut />
                      <span className="vh"> (opens in a new tab)</span>
                    </a>
                  )}
                </div>
              )}
            </header>

            {/* ===================== IN A MATCH =====================
                Hand-written per term, and left out entirely rather than
                filled with anything generic. */}
            {t.inMatch && (
              <section className="well mt-12 max-w-[66ch] p-6" aria-labelledby="in-match-h">
                <h2 id="in-match-h" className="h4">
                  Where you actually meet {shortName}
                </h2>
                <p className="mt-2.5 text-[16px] leading-[1.65]">{undash(t.inMatch)}</p>
              </section>
            )}

            {/* ===================== THE LESSONS =====================
                Real lessons from the catalogue, matched at build time on
                titles and summaries. Left out when nothing scores high
                enough, see matchLessons. */}
            {lessons.length > 0 && (
              <section className="mt-16" aria-labelledby="lessons-h">
                <h2 id="lessons-h" className="h3">
                  {lessons.length === 1 ? "A lesson that uses" : `${lessons.length} lessons that use`} {shortName}
                </h2>
                <p className="small mt-2">Free to read, and none of them need an account.</p>

                <ul className="mt-5 border-t border-line">
                  {lessons.map((l) => (
                    <li key={l.path}>
                      <Link
                        href={l.path}
                        className="group flex items-start justify-between gap-6 border-b border-line py-4 text-[var(--text)] no-underline"
                      >
                        <span className="min-w-0">
                          <span className="label block">
                            {l.departmentName}, {undash(l.moduleTitle)}
                          </span>
                          <h3 className="mt-1 text-[17px] font-medium leading-snug">
                            <span className="uline group-hover:[background-position:left_100%] group-hover:[background-size:100%_1.5px]">
                              {undash(l.title)}
                            </span>
                          </h3>
                          {l.summary && (
                            <span className="mt-1.5 block max-w-[62ch] text-[15px] leading-[1.5] text-muted">
                              {undash(l.summary)}
                            </span>
                          )}
                        </span>
                        <Arrow className="mt-6 text-muted group-hover:[transform:translateX(3px)] group-hover:text-[var(--text)]" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

          </article>

          {/* ===================== FILED NEXT TO IT =====================
              A quiet column at 1024 and up, after the article below that. */}
          {related.length > 0 && (
            <aside
              className="col-span-12 min-w-0 lg:col-span-3 lg:col-start-10"
              aria-labelledby="related-h"
            >
              <div className="lg:sticky lg:top-[calc(var(--nav)+24px)] lg:pt-[60px]">
                <h2 id="related-h" className="label">
                  Related terms
                </h2>
                <ul className="mt-3 border-t border-line">
                  {related.map((r) => (
                    <li key={r.term}>
                      <Link
                        href={`/glossary/${glossarySlug(r.term)}`}
                        className="group flex min-h-14 items-center justify-between gap-4 border-b border-line py-3 text-[var(--text)] no-underline"
                      >
                        <span className="min-w-0">
                          <span className="block font-medium leading-snug">
                            <span className="uline group-hover:[background-position:left_100%] group-hover:[background-size:100%_1.5px]">
                              {r.term}
                            </span>
                          </span>
                          <span className="mt-0.5 block text-[13px] text-muted">{r.category}</span>
                        </span>
                        <Arrow className="text-muted group-hover:[transform:translateX(3px)] group-hover:text-[var(--text)]" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          )}

          {/* ===================== WAYS OUT =====================
              Its own grid cell after the aside, so on a phone the related
              terms come before the page's way out instead of after it. At
              1024 and up it sits under the article, the aside's column
              beside it left empty. */}
          <div className="col-span-12 flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-line pt-6 lg:col-span-8">
            <p className="small mr-auto max-w-[46ch]">
              {t.term} is one of {GLOSSARY.length.toLocaleString()} terms in the
              glossary. The lessons are where these words get used in order,
              instead of one at a time.
            </p>
            <Link href="/glossary" className="tlink">
              <span>Back to the glossary</span>
            </Link>
            <Link href="/guides" className="tlink">
              <span>Browse the lessons</span>
              <Arrow />
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
