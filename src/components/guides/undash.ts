/**
 * Dash-free display text.
 *
 * The catalogue (lesson bodies, takeaways, titles, taglines, sources) was
 * written with em and en dashes, and the site's copy rule is that none show.
 * This rewrites them for DISPLAY only: metadata, JSON-LD, slugs and heading
 * ids keep the stored text, so nothing a crawler or a deep link reads changes.
 *
 *   9–12, PreK–8, 2025–26        ->  9-12, PreK-8, 2025-26
 *   run your team — and fund it — like   ->  run your team (and fund it) like
 *   Project 1 — Make a NEO spin  ->  Project 1: Make a NEO spin
 *   championships — but the real ->  championships, but the real
 *
 * `undash` is for plain strings. `rehypeUndash` is the same rules for a
 * rendered markdown tree, where a dash can sit next to bold text or a link.
 */

const ANY = /[–—]/;
const ANY_G = /\s*[–—]\s*/g;
const LEAD = /^\s*[–—]\s*/;
const TRAIL = /\s*[–—]\s*$/;

// ranges: an en dash between two word characters, or any dash between digits
function ranges(s: string): string {
  return s
    .replace(/(\w)–(\w)/g, "$1-$2")
    .replace(/(\d)\s*[–—]\s*(\d)/g, "$1-$2");
}

// a pair of dashes around an aside, inside one sentence, becomes brackets
function pairs(s: string): string {
  return s.replace(
    /\s*[–—]\s*([^–—.!?;:\n()]{1,80}?)\s*[–—]\s*/g,
    " ($1) "
  );
}

// a short label before the first dash reads as a title: "Project 1: ..."
function label(s: string): string {
  return s.replace(/^([^,–—]{1,40}?)\s*[–—]\s*/, (m, left: string) =>
    left.trim().split(/\s+/).length <= 3 ? `${left.trim()}: ` : m
  );
}

// a lone dash: a colon when a list follows it, otherwise a comma
function single(s: string): string {
  return s.replace(ANY_G, (_m, at: number, all: string) => {
    const rest = all.slice(at + _m.length).split(/[.!?;]/)[0];
    return (rest.match(/,/g)?.length ?? 0) >= 2 ? ": " : ", ";
  });
}

// tidy the punctuation the swaps leave behind
function tidy(s: string): string {
  return s
    .replace(/,\s*,/g, ",")
    .replace(/\s+,/g, ",")
    .replace(/,\s*([.!?;:)])/g, "$1")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/\s+([.!?;:])/g, "$1")
    .replace(/ {2,}/g, " ");
}

/** Plain display strings: titles, taglines, takeaways, quiz text, sources. */
export function undash(s: string): string;
export function undash(s: string | null): string | null;
export function undash(s: string | null | undefined): string | null | undefined;
export function undash(s: string | null | undefined): string | null | undefined {
  if (!s || !ANY.test(s)) return s;
  let v = pairs(ranges(s));
  v = v.replace(LEAD, "").replace(TRAIL, "");
  v = single(label(v));
  return tidy(v).trim();
}

/* ---- the markdown tree version ---------------------------------------- */

type HNode = {
  type: string;
  tagName?: string;
  value?: string;
  children?: HNode[];
};

/** Never touch code, or anything else that is shown verbatim. */
const VERBATIM = new Set(["code", "pre", "kbd", "samp", "var", "script", "style"]);
const EMPHASIS = new Set(["strong", "b", "em", "i"]);

// the next text sibling, with only inline elements in between
function nextText(kids: HNode[], i: number): number {
  for (let j = i + 1; j < kids.length && j <= i + 4; j++) {
    if (kids[j].type === "text") return j === i + 1 ? -1 : j;
    if (kids[j].type !== "element") return -1;
  }
  return -1;
}

// one run of sibling nodes: a paragraph, a list item, a heading, a cell
function fixSiblings(kids: HNode[]) {
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i];
    if (k.type !== "text" || !k.value || !ANY.test(k.value)) continue;
    let v = pairs(ranges(k.value));

    // a dash just before bold text or a link: close it after, or keep going
    if (TRAIL.test(v)) {
      const j = nextText(kids, i);
      const nv = j >= 0 ? (kids[j].value ?? "") : "";
      const m = j >= 0 ? /^([^–—.!?;:\n()]{0,80}?)\s*[–—]\s*/.exec(nv) : null;
      if (m) {
        v = v.replace(TRAIL, " (");
        kids[j].value = `${m[1]})${nv.slice(m[0].length) ? " " : ""}${nv.slice(m[0].length)}`;
      } else {
        v = v.replace(TRAIL, i === kids.length - 1 ? "" : ", ");
      }
    }

    // a dash just after bold text reads as a definition: "**Term**: what it is"
    if (LEAD.test(v)) {
      const prev = kids[i - 1];
      const afterEmphasis =
        !!prev && prev.type === "element" && EMPHASIS.has(prev.tagName ?? "");
      v = v.replace(LEAD, i === 0 ? "" : afterEmphasis ? ": " : ", ");
    }

    if (i === 0) v = label(v);
    k.value = tidy(single(v));
  }
}

function walk(node: HNode) {
  if (node.type === "element" && VERBATIM.has(node.tagName ?? "")) return;
  const kids = node.children;
  if (!kids || kids.length === 0) return;
  fixSiblings(kids);
  for (const k of kids) if (k.children) walk(k);
}

/** Rehype plugin: the `undash` rules over every text node outside code. */
export function rehypeUndash() {
  return (tree: HNode) => {
    walk(tree);
  };
}
