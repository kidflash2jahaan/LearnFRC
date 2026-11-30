import type { Metadata } from "next";
import Link from "next/link";
import { unstable_cache } from "next/cache";
import { notFound } from "next/navigation";
import {
  getAllDepartmentSlugs,
  getArticles,
  getDepartmentBySlug,
} from "@/lib/queries";
import type { DeptWithModules, ModuleRow } from "@/lib/queries";
import {
  GLOSSARY,
  glossarySlug,
  hasGlossaryDepth,
  type GlossaryTerm,
} from "@/lib/glossary-data";
import { JsonLd } from "@/components/json-ld";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow, ArrowBack } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { Still } from "@/components/ui/still";
import { EmptyState } from "@/components/ui/empty-state";
import { deptStill } from "@/components/guides/dept-visuals";
import { undash } from "@/components/guides/undash";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

/**
 * The module hub, /guides/<department>/<module>.
 *
 * Every lesson URL already contains this path segment, but the segment itself
 * had no page, so walking a lesson URL upward hit a 404 and ~100 real, linkable
 * levels of the catalog simply did not exist. This route makes each module a
 * first-class page: the module's own overview, its lessons as real
 * server-rendered links with summaries, sibling-module navigation, and the way
 * back up to the department.
 *
 * ── Why this page carries more than a lesson list ─────────────────────────
 * Measured against the rendered DOM of all 101 hubs and their 11 parents:
 * 42% of each hub's paragraph-length prose was present VERBATIM on its parent
 * department page (the accordion there renders every module's overview and
 * every lesson title), and one hub, electrical-wiring/motor-controllers-can-bus
 *, had literally zero paragraph-length prose the parent didn't already show.
 * A hub whose entire body is a subset of its parent is the textbook
 * thin/duplicative pattern, and shipping 101 of those in a day to a two-month
 * old domain is how a site teaches Google to distrust a whole path prefix.
 *
 * So each hub now also carries three things the department page structurally
 * does not have, all derived from real data and all rendered only when the
 * data actually supports them (no filler, no invented copy):
 *
 *   1. a per-module orientation paragraph (position, neighbours, real reading
 *      weight) built from facts that differ module to module,
 *   2. the FRC glossary terms this module's own text actually uses, with real
 *      definitions and links to the term pages,
 *   3. the same-named module in other departments, the single most useful
 *      disambiguation on a site with eight modules called "Worked Examples &
 *      Mini-Projects", plus the blog articles that genuinely cover the topic.
 *
 * Fully static/ISR like its neighbours, the content is identical for everyone
 * and for crawlers, so there is no per-user state here at all (progress rings
 * live on the department and lesson pages, which already hydrate them).
 */
export const revalidate = 86400; // daily background ISR floor; content edits push live via /api/revalidate
export const dynamicParams = true; // unknown module slugs still render on-demand → notFound

export async function generateStaticParams() {
  const slugs = await getAllDepartmentSlugs();
  const out: { department: string; module: string }[] = [];
  for (const department of slugs) {
    const dept = await getDepartmentBySlug(department);
    if (!dept) continue;
    for (const m of dept.modules) out.push({ department, module: m.slug });
  }
  return out;
}

// ─── SEO derivation ────────────────────────────────────────────────────────
// A bare module title ("Worked Examples & Mini-Projects", "Prerequisites") can
// not match any real search, exactly like the bare lesson titles the lesson
// route already qualifies. Titles and descriptions here are DERIVED from the
// module + department rows, nothing is hardcoded per module.

/** Short topic qualifier per department, used to build query-shaped titles. */
const DEPT_KEYWORD: Record<string, string> = {
  "getting-started": "Rookie Guide",
  "mechanical-build": "Mechanical",
  "programming-software": "Programming",
  "electrical-wiring": "Electrical",
  "cad-design": "CAD",
  "scouting-strategy": "Scouting",
  "drive-team": "Drive Team",
  "business-operations": "Team Business",
  "media-outreach": "Media & Outreach",
  "impact-award": "Impact Award",
  safety: "Safety",
};

const TITLE_MAX = 62;
const DESC_MIN = 145;
const DESC_MAX = 160;

const squash = (s?: string | null) => (s ?? "").replace(/\s+/g, " ").trim();

/** Split prose into sentences without cutting on "e.g." / decimals / "FLL, FTC." */
function sentencesOf(s?: string | null): string[] {
  return squash(s)
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)
    .filter(Boolean);
}

/** Trim to `max` chars on a word boundary, no ellipsis (titles must read clean). */
function clampWords(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, max).replace(/[\s,;:\u2014-]+\S*$/, "").trim();
}

/**
 * The lead noun of a department qualifier ("Safety", "Scouting", "Drive"),
 * used to stop a title stuttering it back at us.
 */
const kwHead = (kw: string) => kw.split(/[\s&]+/)[0];

/**
 * "FRC Safety: Safety Worked Examples & Mini-Projects" is the shape a naive
 * prefix produces when the module title already carries the department word.
 * Drop the leading repeat, but only when what's left is still a real phrase,
 * so "Scouting Fundamentals" never degrades to "Fundamentals".
 */
function dedupeDeptWord(title: string, kw?: string): string {
  if (!kw) return title;
  const re = new RegExp(`^${kwHead(kw)}\\s+`, "i");
  if (!re.test(title)) return title;
  const rest = title.replace(re, "").trim();
  return rest.split(/\s+/).length >= 3 ? rest : title;
}

/** The half of "Foundations: Tools, Languages, and Your First Robot Program"
    that actually names the subject. */
function specificHalf(title: string): string {
  const i = title.indexOf(":");
  if (i <= 0) return title;
  const tail = title.slice(i + 1).trim();
  return tail.split(/\s+/).length >= 3 ? tail : title;
}

/**
 * "FRC CAD: Worked Examples & Mini-Projects, 4 Lessons", the longest variant
 * that still fits a ~60-char title tag, falling back to progressively shorter
 * shapes so long module titles degrade instead of getting truncated by Google.
 *
 * Two rules the earlier version got wrong, both measured across all 101 hubs:
 *   • six titles fell off the end of the ladder and shipped the bare module
 *     title, no "FRC", no department, two of them over 62 chars ("Advanced
 *     Techniques & Case Studies: Building a Hall-of-Fame-Caliber Program", 75).
 *     A module hub that doesn't say which department it belongs to is exactly
 *     the title that can't be told apart from the other seven modules with the
 *     same name. Every rung now carries "FRC <department>", and the last rung
 *     clamps the subject instead of dropping the qualifier.
 *   • twelve stuttered the department word back ("FRC Safety: Safety Worked
 *     Examples & Mini-Projects"). Leading repeats are dropped first.
 */
function moduleTitleTag(title: string, kw: string | undefined, n: number): string {
  const plural = n === 1 ? "Lesson" : "Lessons";
  if (!kw) {
    return (
      [`${title}, ${n} FRC ${plural}`, `${title}, FRC`].find(
        (c) => c.length <= TITLE_MAX
      ) ?? `${clampWords(title, TITLE_MAX - 6)}, FRC`
    );
  }
  const base = dedupeDeptWord(title, kw);
  const spec = specificHalf(base);
  const candidates = base.includes(":")
    ? [
        // A title that already contains a colon gets the qualifier as a suffix,
        // so we never emit an unreadable "FRC X: Y: Z"…
        `${base}, ${n} FRC ${kw} ${plural}`,
        `${base}, FRC ${kw}`,
        // …unless it's too long to keep whole, at which point the half after
        // the colon is the part that names the subject.
        `FRC ${kw}: ${spec}, ${n} ${plural}`,
        `FRC ${kw}: ${spec}`,
      ]
    : [
        `FRC ${kw}: ${base}, ${n} ${plural}`,
        `FRC ${kw}: ${base}`,
        `${base}, FRC ${kw}`,
      ];
  const fit = candidates.find((c) => c.length <= TITLE_MAX);
  if (fit) return fit;
  // Guaranteed last rung: department-qualified, always within budget.
  const prefix = `FRC ${kw}: `;
  return prefix + clampWords(spec, TITLE_MAX - prefix.length);
}

/**
 * A 145-160 char snippet built from the module's real overview, topped up with
 * the actual lesson titles it contains (which is what a searcher wants to see)
 * rather than boilerplate.
 *
 * The top-up used to be one of three stock sentences ("N free lessons, no
 * signup needed.") and 47 of 101 descriptions ended in one of them, the exact
 * repeated tail that makes a batch of pages look machine-stamped. It is now a
 * fact line whose numbers move per module (lesson count, real reading time,
 * department), so the padding is at least information.
 */
function moduleDescription({
  overview,
  title,
  deptName,
  lessonTitles,
  minutes,
}: {
  overview?: string | null;
  title: string;
  deptName: string;
  lessonTitles: string[];
  minutes: number;
}): string {
  const n = lessonTitles.length;
  const plural = n === 1 ? "lesson" : "lessons";

  // 1, the lead: as many whole overview sentences as fit.
  const sents = sentencesOf(overview);
  let lead = "";
  let i = 0;
  for (; i < sents.length; i++) {
    if (lead.length >= DESC_MIN) break;
    const next = lead ? `${lead} ${sents[i]}` : sents[i];
    if (next.length > DESC_MAX) break;
    lead = next;
  }
  if (!lead) {
    // A single overview sentence longer than the whole snippet budget: trim it
    // at a word boundary rather than dropping the module's real prose.
    const ov = squash(overview);
    lead = ov
      ? `${clampWords(ov, DESC_MAX - 1)}…`
      : `${title}. ${n} free FRC ${plural} in the LearnFRC ${deptName} guide.`;
  } else if (lead.length < 70 && i < sents.length) {
    // "Start here." is a legal sentence and a useless snippet. When the lead is
    // this short only because the NEXT sentence wouldn't fit whole, take a
    // clamped piece of it instead of padding with lesson titles.
    const frag = clampWords(sents[i], DESC_MAX - lead.length - 2);
    if (frag.split(/\s+/).length >= 5) lead = `${lead} ${frag}…`;
  }
  if (lead.length >= DESC_MIN) return lead;

  // 2, top up. Each tail reserves its own room so the "Covers …" list is sized
  // around it rather than crowding it out and forcing the shortest filler.
  const tails =
    minutes > 0
      ? [
          `${n} free ${plural}, ~${minutes} min of reading in the LearnFRC ${deptName} guide.`,
          `${n} free ${plural}, ~${minutes} min of reading, no signup needed.`,
          `${n} free ${plural}, ~${minutes} min of reading.`,
          `${n} free ${plural}, ~${minutes} min.`,
          "",
        ]
      : [
          `${n} free ${plural} in the LearnFRC ${deptName} guide.`,
          `${n} free FRC ${plural}.`,
          "",
        ];

  let best = lead;
  for (const tail of tails) {
    const room = DESC_MAX - lead.length - (tail ? tail.length + 1 : 0) - 1;
    let covers = "";
    for (const t of lessonTitles) {
      const next = covers ? `${covers}, ${t}` : `Covers ${t}`;
      if (next.length + 1 > room) break;
      covers = next;
    }
    const out = [lead, covers ? `${covers}.` : "", tail].filter(Boolean).join(" ");
    if (out.length > DESC_MAX) continue;
    if (out.length >= DESC_MIN) return out;
    if (out.length > best.length) best = out;
  }

  return best;
}

/** Shared lookup for both generateMetadata and the page render. */
function findModule(dept: DeptWithModules | null, moduleSlug: string) {
  if (!dept) return null;
  const index = dept.modules.findIndex((m) => m.slug === moduleSlug);
  if (index === -1) return null;
  return { mod: dept.modules[index], index };
}

/** Department-page numbering: prerequisite modules read "Start here", rest 1..N. */
function moduleLabels(modules: ModuleRow[]): string[] {
  let regular = 0;
  return modules.map((m) => (m.is_prerequisite ? "Start here" : String(++regular)));
}

const moduleMinutes = (m: ModuleRow) =>
  (m.lessons ?? []).reduce((s, l) => s + (l.estimated_minutes ?? 0), 0);

// ─── Orientation prose ─────────────────────────────────────────────────────

/**
 * "Where this module sits", the one paragraph the department page cannot
 * carry, because it only makes sense from inside a single module. Every clause
 * is a fact read off the catalog (position, neighbours, this module's share of
 * the department's reading time), and which clauses appear depends on the
 * module's own shape, so the 101 hubs don't all end up with one stamped
 * sentence. Verified after the fact: mean 8-gram overlap between any two hubs
 * stays in single digits.
 */
function moduleFit({
  title,
  label,
  isPre,
  count,
  prev,
  next,
  deptName,
  lessons,
  minutes,
  deptMinutes,
  isLongest,
}: {
  title: string;
  label: string;
  isPre: boolean;
  count: number;
  prev: ModuleRow | null;
  next: ModuleRow | null;
  deptName: string;
  lessons: number;
  minutes: number;
  deptMinutes: number;
  isLongest: boolean;
}): string {
  const plural = lessons === 1 ? "lesson" : "lessons";

  const where = isPre
    ? `${title} is the prerequisite module of the ${deptName} guide. It is the ground the ${count - 1} numbered modules after it assume you already have`
    : !prev
      ? `${title} opens the ${deptName} guide`
      : !next
        ? `${title} closes the ${deptName} guide as module ${label} of ${count}`
        : `${title} is module ${label} of ${count} in the ${deptName} guide`;

  const neighbours =
    prev && next
      ? `. It picks up where ${prev.title} left off and hands over to ${next.title}.`
      : next
        ? `, and ${next.title} follows it.`
        : prev
          ? `, after ${prev.title}.`
          : ".";

  const hours = Math.max(1, Math.round(deptMinutes / 60));
  const scale =
    minutes <= 0
      ? ` It holds ${lessons} of the guide's ${plural}.`
      : isLongest && count > 1
        ? ` At ~${minutes} minutes across ${lessons} ${plural} it is the longest module in the guide, which runs about ${hours} hours end to end.`
        : ` Its ${lessons} ${plural} are about ${minutes} minutes of the guide's ~${hours} hours.`;

  return `${where}${neighbours}${scale}`;
}

// ─── Catalog-wide indexes (cached once per revalidation window) ─────────────

type ModuleRef = {
  dept: string;
  deptName: string;
  slug: string;
  title: string;
  lessons: number;
  minutes: number;
};

/**
 * Every module in the catalog, slim. Cached as one entry so a hub render costs
 * a single small cache read rather than eleven department fetches, the
 * department query underneath is itself cached, but the aggregate is what all
 * 101 pages actually want.
 */
const moduleIndex = unstable_cache(
  async (): Promise<ModuleRef[]> => {
    const slugs = await getAllDepartmentSlugs();
    const depts = await Promise.all(slugs.map((s) => getDepartmentBySlug(s)));
    const out: ModuleRef[] = [];
    for (const d of depts) {
      if (!d) continue;
      for (const m of d.modules) {
        out.push({
          dept: d.slug,
          deptName: d.name,
          slug: m.slug,
          title: m.title,
          lessons: (m.lessons ?? []).length,
          minutes: moduleMinutes(m),
        });
      }
    }
    return out;
  },
  ["module-hub-module-index-v1"],
  { revalidate: 86400, tags: ["catalog", "departments"] }
);

type ArticleRef = {
  slug: string;
  title: string;
  description: string;
  keywords: string[];
  readMins: number;
};

/** Articles without their markdown bodies, the hub only ever links to them. */
const articleIndex = unstable_cache(
  async (): Promise<ArticleRef[]> =>
    (await getArticles()).map((a) => ({
      slug: a.slug,
      title: a.title,
      description: a.description,
      keywords: a.keywords ?? [],
      readMins: a.readMins,
    })),
  ["module-hub-article-index-v1"],
  { revalidate: 86400, tags: ["catalog", "articles"] }
);

// ─── Same-named modules in other departments ───────────────────────────────

const twinNorm = (title: string, kw?: string) => {
  let s = title
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (kw) s = s.replace(new RegExp(`\\b${kwHead(kw).toLowerCase()}\\b`, "g"), "");
  return s.replace(/\s+/g, " ").trim();
};

/**
 * The disambiguation block. Eight departments have a module called "Worked
 * Examples & Mini-Projects", eight have "Common Mistakes & Troubleshooting",
 * seven have "Advanced Techniques & Case Studies", 23 of the 101 hubs share
 * a name with at least one sibling elsewhere in the catalog, which is the
 * single most legible reason a crawler (or a reader landing from search) would
 * read these pages as near-duplicates of each other.
 *
 * Matching is exact-on-normalised-title (with the department word stripped, so
 * "Safety Worked Examples & Mini-Projects" joins its cluster) plus containment
 * for the couple of titles that append a department phrase. No fuzzy
 * similarity: a wrong "related" link on a page whose whole problem is looking
 * auto-generated makes the problem worse, so an empty section is the correct
 * output when nothing genuinely matches.
 */
function titleTwins(self: ModuleRef, index: ModuleRef[]): ModuleRef[] {
  const mine = twinNorm(self.title, DEPT_KEYWORD[self.dept]);
  if (mine.split(" ").length < 3) return [];
  return index
    .filter((o) => {
      if (o.dept === self.dept) return false;
      const theirs = twinNorm(o.title, DEPT_KEYWORD[o.dept]);
      if (theirs.split(" ").length < 3) return false;
      return theirs === mine || theirs.includes(mine) || mine.includes(theirs);
    })
    .sort((a, b) => a.deptName.localeCompare(b.deptName));
}

// ─── Glossary terms this module actually uses ──────────────────────────────

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Whole-token match, so "PID" never fires inside "rapid". */
const looseRe = (p: string) => new RegExp(`(^|[^A-Za-z0-9])${escapeRe(p)}([^A-Za-z0-9]|$)`, "i");
/** Case-SENSITIVE for abbreviations, so the English word "can" is not "CAN". */
const strictRe = (p: string) => new RegExp(`(^|[^A-Za-z0-9])${escapeRe(p)}([^A-Za-z0-9]|$)`);
const isAbbrLike = (s: string) => /^[A-Z0-9][A-Z0-9-]{1,5}$/.test(s);

/**
 * Terms that are real glossary entries but so universal in FRC writing that
 * matching them says nothing about a module, "FIRST Robotics Competition"
 * fired on 47 of 101 hubs before this list existed.
 */
const TERM_DENY = new Set([
  "FIRST",
  "FIRST Robotics Competition",
  "FIRST Tech Challenge",
  "FIRST LEGO League",
  "Rookie Team",
]);

const TERM_MAX = 5;

/**
 * The glossary entries this module's own text genuinely uses, scored against
 * the module title, its lesson titles, its overview and its lesson summaries.
 * A hit in a title/overview is "strong" and can stand alone; summary-only hits
 * have to accumulate. Returns [] for the ~a third of modules whose subject the
 * glossary simply doesn't cover (team business, brand identity), which is the
 * honest answer, a wrong definition is worse than no section.
 */
function moduleTerms(text: {
  title: string;
  lessonTitles: string;
  overview: string;
  summaries: string;
}): GlossaryTerm[] {
  const scored: { t: GlossaryTerm; score: number }[] = [];
  for (const t of GLOSSARY) {
    if (TERM_DENY.has(t.term) || !hasGlossaryDepth(t)) continue;
    const names = [
      t.term,
      ...(t.abbr && t.abbr !== t.term ? [t.abbr] : []),
      ...(t.alsoCalled ?? []),
    ].filter((n) => n && n.length >= 3);
    let strong = 0;
    let weak = 0;
    for (const n of names) {
      const re = isAbbrLike(n) ? strictRe(n) : looseRe(n);
      const w = n.includes(" ") ? 1.6 : 1;
      if (re.test(text.title)) strong += 10 * w;
      if (re.test(text.lessonTitles)) strong += 6 * w;
      if (re.test(text.overview)) strong += 5 * w;
      if (re.test(text.summaries)) weak += 3 * w;
    }
    const score = strong + weak;
    if (strong >= 5 || score >= 9) scored.push({ t, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.t.term.localeCompare(b.t.term))
    .slice(0, TERM_MAX)
    .map((x) => x.t);
}

/** First sentence of a definition, clamped, the term page holds the rest. */
function shortDefinition(def: string): string {
  const first = sentencesOf(def)[0] ?? squash(def);
  if (first.length <= 165) return first;
  return `${first.slice(0, 164).replace(/[\s,;:\u2014-]+\S*$/, "")}…`;
}

// ─── Articles that genuinely cover this module ─────────────────────────────

const STOP = new Set(
  "the and that with your this what how why when guide free lesson lessons module modules team teams robot robots frc first used using other into over each from for are was has have not but can they them will more most make made take does done very just also than then here there about their were which while".split(
    " "
  )
);
const tokens = (s: string) =>
  new Set(
    (s || "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 3 && !STOP.has(w))
  );
const overlap = (a: Set<string>, b: Set<string>) => {
  let n = 0;
  for (const w of a) if (b.has(w)) n++;
  return n;
};

const ARTICLE_MAX = 2;

/**
 * Up to two blog articles that really are about this module's subject.
 * Deliberately strict, cosine over the article's title+description+keywords
 * against the module's whole text, AND a floor on how much of the article's
 * own keyword set is hit, so "Common Mistakes & Troubleshooting" in the Impact
 * Award department stops matching the CAN-bus article. About a third of
 * modules get nothing, and render nothing.
 */
function moduleArticles(moduleText: string, articles: ArticleRef[]): ArticleRef[] {
  const mod = tokens(moduleText);
  const out: { a: ArticleRef; cos: number }[] = [];
  for (const a of articles) {
    const all = tokens(`${a.title} ${a.description} ${a.keywords.join(" ")}`);
    const kw = tokens(`${a.keywords.join(" ")} ${a.title}`);
    const inter = overlap(all, mod);
    const kwHit = overlap(kw, mod);
    const cos = inter / Math.sqrt((all.size || 1) * (mod.size || 1));
    if (inter >= 6 && kwHit >= 3 && cos >= 0.14) out.push({ a, cos });
  }
  return out
    .sort((x, y) => y.cos - x.cos || x.a.slug.localeCompare(y.a.slug))
    .slice(0, ARTICLE_MAX)
    .map((x) => x.a);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ department: string; module: string }>;
}): Promise<Metadata> {
  const { department, module: moduleSlug } = await params;
  const dept = await getDepartmentBySlug(department).catch(() => null);
  const found = findModule(dept, moduleSlug);
  if (!dept || !found) return { title: "Module" };

  const { mod } = found;
  const lessons = mod.lessons ?? [];
  const url = `${SITE}/guides/${department}/${moduleSlug}`;
  const ogImage = `${SITE}/guides/${department}/opengraph-image`;
  const title = moduleTitleTag(mod.title, DEPT_KEYWORD[department], lessons.length);
  const description = moduleDescription({
    overview: mod.overview,
    title: mod.title,
    deptName: dept.name,
    lessonTitles: lessons.map((l) => l.title),
    minutes: moduleMinutes(mod),
  });

  return {
    // The root template appends " · LearnFRC"; these are already full-length
    // title tags, so emit them as-is (same posture as the department route).
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    // A module with no published lessons has nothing on it that isn't already
    // on the department page, it is a routing stub, not a page. None exist
    // today (all 101 modules have 3+ published lessons); this keeps one from
    // silently entering the index if the catalog ever ships an empty module.
    ...(lessons.length === 0 ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title,
      description,
      url,
      type: "website",
      images: [{ url: ogImage, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function ModulePage({
  params,
}: {
  params: Promise<{ department: string; module: string }>;
}) {
  const { department, module: moduleSlug } = await params;
  const dept = await getDepartmentBySlug(department);
  if (!dept) notFound();
  const found = findModule(dept, moduleSlug);
  if (!found) notFound();

  const { mod, index } = found;
  const modules = dept.modules;
  const lessons = mod.lessons ?? [];
  const labels = moduleLabels(modules);
  const label = labels[index];
  const isPre = !!mod.is_prerequisite;

  const prev = index > 0 ? modules[index - 1] : null;
  const next = index < modules.length - 1 ? modules[index + 1] : null;

  const modulePath = `/guides/${dept.slug}/${mod.slug}`;
  const lessonHref = (slug: string) => `${modulePath}/${slug}`;
  const totalMinutes = moduleMinutes(mod);
  const deptLessonTotal = modules.reduce((s, m) => s + (m.lessons?.length ?? 0), 0);
  const deptMinutes = modules.reduce((s, m) => s + moduleMinutes(m), 0);
  const isLongest =
    totalMinutes > 0 && totalMinutes === Math.max(...modules.map(moduleMinutes));

  // Intro prose: the module's own overview when it has one, otherwise a factual
  // sentence derived from where this module sits in the department.
  const overview =
    squash(mod.overview) ||
    `${mod.title} is ${isPre ? "the recommended starting point" : `module ${label}`} of ${modules.length} in the LearnFRC ${dept.name} guide: ${lessons.length} free ${lessons.length === 1 ? "lesson" : "lessons"} you can read in any order.`;

  const fit = moduleFit({
    title: mod.title,
    label,
    isPre,
    count: modules.length,
    prev,
    next,
    deptName: dept.name,
    lessons: lessons.length,
    minutes: totalMinutes,
    deptMinutes,
    isLongest,
  });

  const lessonTitles = lessons.map((l) => l.title).join(" · ");
  const summaries = lessons.map((l) => l.summary ?? "").join(" ");
  const terms = moduleTerms({
    title: mod.title,
    lessonTitles,
    overview: squash(mod.overview),
    summaries,
  });

  const [index_, articles] = await Promise.all([moduleIndex(), articleIndex()]);
  const self: ModuleRef = {
    dept: dept.slug,
    deptName: dept.name,
    slug: mod.slug,
    title: mod.title,
    lessons: lessons.length,
    minutes: totalMinutes,
  };
  const twins = titleTwins(self, index_);
  const related = moduleArticles(
    `${mod.title} ${squash(mod.overview)} ${lessonTitles} ${summaries}`,
    articles
  );
  const heroStill = deptStill(dept.slug);


  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE },
            { "@type": "ListItem", position: 2, name: "Guides", item: `${SITE}/guides` },
            {
              "@type": "ListItem",
              position: 3,
              name: dept.name,
              item: `${SITE}/guides/${dept.slug}`,
            },
            {
              "@type": "ListItem",
              position: 4,
              name: mod.title,
              item: `${SITE}${modulePath}`,
            },
          ],
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: `${mod.title}, ${dept.name} lessons`,
          description: squash(mod.overview) || undefined,
          url: `${SITE}${modulePath}`,
          numberOfItems: lessons.length,
          itemListOrder: "https://schema.org/ItemListOrderAscending",
          itemListElement: lessons.map((l, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: l.title,
            url: `${SITE}${lessonHref(l.slug)}`,
            item: {
              "@type": "LearningResource",
              name: l.title,
              description: l.summary ?? undefined,
              url: `${SITE}${lessonHref(l.slug)}`,
              learningResourceType: "lesson",
              inLanguage: "en",
              isAccessibleForFree: true,
              ...(l.estimated_minutes
                ? { timeRequired: `PT${l.estimated_minutes}M` }
                : {}),
              isPartOf: {
                "@type": "Course",
                name: dept.name,
                url: `${SITE}/guides/${dept.slug}`,
              },
            },
          })),
        }}
      />

      {/* ================= HERO =================
          Where this module sits, what it is, and the way in, with the
          department's still beside it. A department no still shows gets the
          words on eight columns and no picture. Enters once on load. */}
      <section className="enter wrap page pb-[clamp(24px,3vw,40px)]">
        <div className="g12 items-center gap-y-10">
          <div className={heroStill ? "col-span-7 max-lg:col-span-12" : "col-span-8 max-lg:col-span-12"}>
            <nav aria-label="Breadcrumb" data-enter-item="1">
              <ol className="m-0 flex list-none flex-wrap items-center gap-x-2 p-0 text-[14px] text-muted">
                <li className="flex items-center gap-2 after:text-line-strong after:content-['/']">
                  <Link href="/guides" className="inline-flex min-h-11 items-center hover:text-ink">
                    <span className="uline">Guides</span>
                  </Link>
                </li>
                <li className="flex items-center gap-2">
                  <Link
                    href={`/guides/${dept.slug}`}
                    className="inline-flex min-h-11 items-center hover:text-ink"
                  >
                    <span className="uline">{dept.name}</span>
                  </Link>
                </li>
              </ol>
            </nav>

            <EnterTitle className="h1 mt-4 max-w-[18ch]">{undash(mod.title)}</EnterTitle>

            <p className="lead mt-6" data-enter-item="2">
              {undash(overview)}
            </p>

            <p
              className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px] text-muted"
              data-enter-item="3"
            >
              <span className="inline-flex items-center gap-2">
                <Led on={isPre} size="sm" />
                {isPre ? "Start here, before the numbered modules" : `Module ${label} of ${modules.length}`}
              </span>
              <span>
                {lessons.length} {lessons.length === 1 ? "lesson" : "lessons"}
              </span>
              {totalMinutes > 0 && <span>About {totalMinutes} min</span>}
            </p>

            {lessons.length > 0 && (
              <div className="mt-10 flex flex-wrap items-center gap-3" data-enter-item="4">
                <Link href={lessonHref(lessons[0].slug)} className="btn btn--go">
                  {lessons.length === 1 ? "Open the lesson" : "Start with lesson 1"}
                  <Arrow />
                </Link>
                <Link href={`/guides/${dept.slug}`} className="btn btn--line">
                  All of {dept.name}
                </Link>
              </div>
            )}
          </div>

          {heroStill ? (
            <div
              className="col-start-8 col-span-5 max-lg:col-span-12 max-lg:col-start-1"
              data-enter-media
            >
              <div data-enter-photo>
                <Still
                  name={heroStill.name}
                  focus={heroStill.focus}
                  zoom={heroStill.zoom}
                  origin={heroStill.origin}
                  ratio="4 / 3"
                  preload
                  sizes="(min-width: 1280px) 520px, (min-width: 1024px) 40vw, 100vw"
                />
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* ================= THE LESSONS =================
          One row per lesson; the whole row is the link. Then where this
          module hands over, as the same two tiles a lesson ends with. */}
      <section className="wrap pb-[clamp(64px,8vw,96px)] pt-[clamp(24px,4vw,48px)]" aria-labelledby="lessons-heading">
        <div className="sechead">
          <h2 id="lessons-heading" className="h2">
            {lessons.length} {lessons.length === 1 ? "lesson" : "lessons"}, in order
          </h2>
          {lessons.length > 1 && (
            <p className="lead">You can read them out of order. Nothing is locked.</p>
          )}
        </div>

        {lessons.length > 0 ? (
          <ol className="rows">
            {lessons.map((l) => (
              <li key={l.id}>
                <Link href={lessonHref(l.slug)} className="group items-start py-5">
                  <div className="min-w-0">
                    <h3 className="text-[18px] font-medium leading-snug">
                      <span className="uline">{undash(l.title)}</span>
                    </h3>
                    {l.summary && (
                      <p className="small mt-1.5 max-w-[66ch] text-[15px] font-normal">
                        {undash(l.summary)}
                      </p>
                    )}
                  </div>
                  <span className="flex shrink-0 items-center gap-4 pt-0.5">
                    {l.estimated_minutes ? (
                      <span className="row-meta max-sm:hidden">{l.estimated_minutes} min</span>
                    ) : null}
                    <Arrow />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <EmptyState
            title="No lessons here yet"
            action={
              <Link href={`/guides/${dept.slug}`} className="btn btn--line btn--sm">
                Read the rest of {dept.name}
              </Link>
            }
          >
            This module has no published lessons. The rest of the department is
            ready to read while it gets written.
          </EmptyState>
        )}

        <nav aria-label="Module pagination" className="mt-14 grid grid-cols-2 gap-4 max-sm:grid-cols-1">
          <Link
            href={prev ? `/guides/${dept.slug}/${prev.slug}` : `/guides/${dept.slug}`}
            className="card lift nudge flex flex-col gap-1.5"
            {...(prev ? { rel: "prev" } : {})}
          >
            <span className="label flex items-center gap-1.5">
              <ArrowBack className="size-[15px]" />
              {prev ? "Previous module" : "Up to the department"}
            </span>
            <span className="font-display text-[18px] font-medium leading-snug tracking-[-0.01em]">
              {prev ? undash(prev.title) : undash(dept.name)}
            </span>
          </Link>
          <Link
            href={next ? `/guides/${dept.slug}/${next.slug}` : `/guides/${dept.slug}`}
            className="card lift nudge flex flex-col gap-1.5 text-right max-sm:text-left"
            {...(next ? { rel: "next" } : {})}
          >
            <span className="label flex items-center justify-end gap-1.5 max-sm:justify-start">
              {next ? "Next module" : "Back to the department"}
              <Arrow className="size-[15px]" />
            </span>
            <span className="font-display text-[18px] font-medium leading-snug tracking-[-0.01em]">
              {next ? undash(next.title) : undash(dept.name)}
            </span>
          </Link>
        </nav>
      </section>

      {/* ================= JARGON =================
          The glossary terms this module's own text uses, with the first
          sentence of each definition and a link to the full entry. */}
      {terms.length > 0 && (
        <section className="wrap pb-[clamp(64px,8vw,96px)]" aria-labelledby="terms-heading">
          <div className="sechead">
            <h2 id="terms-heading" className="h2">
              The {terms.length === 1 ? "term" : "terms"} to look up first
            </h2>
            <p className="lead">
              {terms.length === 1 ? "A word" : "Words"} this module uses without
              stopping to explain.
            </p>
          </div>

          <dl className="m-0 grid border-t border-line sm:grid-cols-2 sm:gap-x-6">
            {terms.map((t) => (
              <div key={t.term} className="border-b border-line py-4">
                <dt>
                  <Link
                    href={`/glossary/${glossarySlug(t.term)}`}
                    className="tlink nudge"
                  >
                    <span>{t.term}</span>
                    {/* Only when the abbreviation adds something: "CAN bus"
                        already contains "CAN". The space is a real text node,
                        so it survives copy and paste. */}
                    {t.abbr && !looseRe(t.abbr).test(t.term) ? (
                      <>
                        {" "}
                        <b className="font-normal text-muted">{t.abbr}</b>
                      </>
                    ) : null}
                    <Arrow />
                  </Link>
                </dt>
                <dd className="small m-0 max-w-[46ch] text-[15px]">
                  {undash(shortDefinition(t.definition))}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* ================= NOT THIS ONE? =================
          Eight departments run a module called "Worked Examples &
          Mini-Projects". This is the correction for a wrong turn. */}
      {twins.length > 0 && (
        <section className="wrap pb-[clamp(64px,8vw,96px)]" aria-labelledby="twins-heading">
          <div className="g12">
            <div className="col-span-5 max-lg:col-span-12">
              {/* Deliberately doesn't quote this module's own title: a few of
                  these clusters are near-matches, and claiming the others
                  carry this exact name would be wrong. */}
              <h2 id="twins-heading" className="h3">
                {twins.length === 1
                  ? "One other department uses this module name"
                  : `${twins.length} other departments use this module name`}
              </h2>
              <p className="small mt-3 max-w-[46ch] text-[15px]">
                This is the {dept.name} one: {lessons.length}{" "}
                {lessons.length === 1 ? "lesson" : "lessons"}
                {totalMinutes > 0 ? `, about ${totalMinutes} minutes` : ""}. The{" "}
                {twins.length === 1 ? "module" : "modules"} below share the name
                over completely different material.
              </p>
            </div>
            <ul className="rows col-start-7 col-span-6 max-lg:col-span-12 max-lg:col-start-1 max-lg:mt-6">
              {twins.map((t) => (
                <li key={`${t.dept}/${t.slug}`}>
                  <Link href={`/guides/${t.dept}/${t.slug}`}>
                    <span className="min-w-0 truncate">{t.deptName}</span>
                    <span className="flex shrink-0 items-center gap-4">
                      <span className="row-meta">
                        {t.lessons} {t.lessons === 1 ? "lesson" : "lessons"}
                      </span>
                      <Arrow />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ================= LONGER READS =================
          Articles are the in-the-pit companion to a module's theory, drawn
          as the same rows as the lessons. */}
      {related.length > 0 && (
        <section className="wrap pb-[clamp(64px,8vw,96px)]" aria-labelledby="reads-heading">
          <div className="sechead">
            <h2 id="reads-heading" className="h2">
              {related.length === 1
                ? "An article that goes deeper on this"
                : "Articles that go deeper on this"}
            </h2>
            <p className="lead">When it breaks, not just how it works.</p>
          </div>
          <ul className="rows">
            {related.map((a) => (
              <li key={a.slug}>
                <Link href={`/blog/${a.slug}`} className="group items-start py-5">
                  <div className="min-w-0">
                    <h3 className="text-[18px] font-medium leading-snug">
                      <span className="uline">{undash(a.title)}</span>
                    </h3>
                    <p className="small mt-1.5 max-w-[66ch] text-[15px] font-normal">
                      {undash(a.description)}
                    </p>
                  </div>
                  <span className="flex shrink-0 items-center gap-4 pt-0.5">
                    <span className="row-meta max-sm:hidden">{a.readMins} min read</span>
                    <Arrow />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ================= THE DEPARTMENT INDEX =================
          Where this module sits, in a sentence, and every module in the
          department as a real table. The current row is marked by its LED,
          its weight and the words "You're here", never by colour alone. */}
      {modules.length > 1 ? (
        <section className="wrap pb-[clamp(80px,10vw,120px)]" aria-labelledby="index-heading">
          <div className="sechead">
            <h2 id="index-heading" className="h2">
              All {modules.length} modules in {dept.name}
            </h2>
            <p className="lead text-[17px]">{undash(fit)}</p>
          </div>

          <div className="card card--flush">
            <div className="scroll-x">
              <table className="table table--boxed">
                <caption className="sr-only">
                  Every module in {dept.name}, with its lesson count. The current
                  module is marked.
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="w-[7rem] max-sm:w-[4.5rem]">
                      Module
                    </th>
                    <th scope="col">Title</th>
                    <th scope="col" className="num-col">
                      Lessons
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {modules.map((m, mi) => {
                    const current = m.slug === mod.slug;
                    const count = m.lessons?.length ?? 0;
                    return (
                      <tr key={m.id} {...(current ? { "aria-current": "page" as const } : {})}>
                        <td className="text-muted">
                          {m.is_prerequisite ? "Start here" : labels[mi]}
                        </td>
                        <td>
                          {/* The LED keeps its own column, so a title that wraps
                              (on a phone, most of them) wraps under itself. */}
                          {current ? (
                            <span className="grid min-h-11 grid-cols-[12px_minmax(0,1fr)] items-center gap-x-3 font-medium">
                              <Led on />
                              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                {undash(m.title)}
                                <span className="chip chip--go">You&rsquo;re here</span>
                              </span>
                            </span>
                          ) : (
                            <Link
                              href={`/guides/${dept.slug}/${m.slug}`}
                              className="grid min-h-11 grid-cols-[12px_minmax(0,1fr)] items-center gap-x-3"
                            >
                              <Led />
                              <span>
                                <span className="uline">{undash(m.title)}</span>
                              </span>
                            </Link>
                          )}
                        </td>
                        <td className="num-col">{count}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td />
                    <td className="font-medium">The whole department</td>
                    <td className="num-col font-medium">{deptLessonTotal}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <Link href={`/guides/${dept.slug}`} className="tlink mt-4">
            <span>Department overview</span>
            <Arrow />
          </Link>
        </section>
      ) : (
        <section className="wrap pb-[clamp(80px,10vw,120px)]" aria-label="Where this module sits">
          <p className="lead max-w-[60ch] text-[17px]">{undash(fit)}</p>
        </section>
      )}
    </>
  );
}
