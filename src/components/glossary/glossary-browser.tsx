"use client";

import * as React from "react";
import Link from "next/link";
import { glossarySlug, type GlossaryTerm } from "@/lib/glossary-data";
import { cn } from "@/lib/utils";
import { Arrow, SearchIcon } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { EmptyState } from "@/components/ui/empty-state";
import { undash } from "@/components/guides/undash";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

/**
 * The glossary: every FRC term, searchable, as a list of rows.
 *
 * A search box, two rows of filters (category, then first letter), a live
 * count, and the terms as rows, because this is a list you scan for one word,
 * not a wall of cards. Each row is the term, the first lines of its
 * definition and its category, and the whole row is the link.
 *
 * Every filter is a real toggle with `aria-pressed`, and the pressed one
 * lights its LED and gets an ink edge, so the state never rests on colour
 * alone. Filtering just makes the list shorter: nothing animates.
 *
 * A Client Component, because three filters and a search box are genuine
 * state. The filtering itself is unchanged.
 */
export function GlossaryBrowser({
  terms,
  categories,
}: {
  terms: GlossaryTerm[];
  categories: readonly string[];
}) {
  const [query, setQuery] = React.useState("");
  const [activeCategory, setActiveCategory] = React.useState("All");
  const [activeLetter, setActiveLetter] = React.useState("All");
  const uid = React.useId();
  const searchId = `${uid}-search`;

  // Stable counts per starting letter (over the full set, not the filtered
  // one) so the alphabet rail doesn't jitter as other filters change.
  const letterCounts = React.useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of terms) {
      const l = (t.term[0] ?? "").toUpperCase();
      if (l) counts[l] = (counts[l] ?? 0) + 1;
    }
    return counts;
  }, [terms]);

  // When nothing contains the query, fall back to close spellings, so a
  // typo like "odometery" still lands on Odometry instead of an empty list.
  const { filtered, fuzzy } = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = terms
      .filter((t) => activeCategory === "All" || t.category === activeCategory)
      .filter(
        (t) => activeLetter === "All" || (t.term[0] ?? "").toUpperCase() === activeLetter
      )
      .sort((a, b) => a.term.localeCompare(b.term));
    const exact = pool.filter(
      (t) =>
        !q ||
        t.term.toLowerCase().includes(q) ||
        (t.abbr ?? "").toLowerCase().includes(q) ||
        (t.alsoCalled ?? []).some((a) => a.toLowerCase().includes(q)) ||
        t.definition.toLowerCase().includes(q)
    );
    if (exact.length > 0 || q.length < 4) return { filtered: exact, fuzzy: false };
    const close = pool.filter((t) => isCloseSpelling(q, t));
    return { filtered: close, fuzzy: close.length > 0 };
  }, [terms, query, activeCategory, activeLetter]);

  const chips = ["All", ...categories];
  const hasFilters =
    query.trim() !== "" || activeCategory !== "All" || activeLetter !== "All";

  function clearFilters() {
    setQuery("");
    setActiveCategory("All");
    setActiveLetter("All");
  }

  return (
    <div>
      {/* ---- search ---- */}
      <div className="field max-w-[560px]">
        <label htmlFor={searchId} className="field-label">
          Search the glossary
        </label>
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="A term, an acronym or a phrase"
            className="input pl-11"
          />
        </div>
      </div>

      {/* ---- category ---- */}
      <fieldset className="mt-8 min-w-0 border-0 p-0">
        <legend className="label mb-3">Category</legend>
        <div className="flex flex-wrap gap-2">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setActiveCategory(c)}
              aria-pressed={activeCategory === c}
              className="chip"
            >
              <Led size="sm" />
              {c}
            </button>
          ))}
        </div>
      </fieldset>

      {/* ---- first letter ----
          One row that scrolls sideways on a phone (inside its own scroller,
          the page never does), and wraps from 640px up. */}
      <fieldset className="mt-6 min-w-0 border-0 p-0">
        <legend className="label mb-3">First letter</legend>
        <div className="scroll-x -mx-1 px-1 pb-1">
          <div className="flex w-max gap-[3px] sm:w-auto sm:flex-wrap">
            <LetterButton
              label="All"
              pressed={activeLetter === "All"}
              onClick={() => setActiveLetter("All")}
              wide
            />
            {LETTERS.map((letter) => {
              const count = letterCounts[letter] ?? 0;
              return (
                <LetterButton
                  key={letter}
                  label={letter}
                  disabled={count === 0}
                  pressed={activeLetter === letter}
                  onClick={() => setActiveLetter(letter)}
                  title={
                    count > 0
                      ? `${count} term${count === 1 ? "" : "s"}`
                      : "No terms start with this letter"
                  }
                />
              );
            })}
          </div>
        </div>
      </fieldset>

      {/* ---- results ---- */}
      <div
        className="mt-12 flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-2"
        aria-live="polite"
      >
        {/* A real h2: the page heading is the h1 and every term below is an h3. */}
        <h2 className="h4">
          {fuzzy ? (
            <>
              No exact match for &ldquo;{query.trim()}&rdquo;, so here{" "}
              {filtered.length === 1 ? "is the closest spelling" : "are the closest spellings"}
            </>
          ) : (
            <>
              <span className="num">{filtered.length}</span>{" "}
              {filtered.length === 1 ? "term" : "terms"}
              {hasFilters ? " match" : ""}
            </>
          )}
        </h2>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className="btn btn--ghost btn--sm">
            Clear filters
          </button>
        )}
      </div>

      {filtered.length > 0 ? (
        <ul className="mt-4 border-t border-line">
          {filtered.map((t) => (
            <li key={t.term}>
              <Link
                href={`/glossary/${glossarySlug(t.term)}`}
                className="group grid gap-x-8 gap-y-1.5 border-b border-line py-5 text-[var(--text)] no-underline lg:grid-cols-12 lg:items-baseline"
              >
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1 lg:col-span-4">
                  <h3 className="h4">
                    <span className="uline group-hover:[background-position:left_100%] group-hover:[background-size:100%_1.5px] group-focus-visible:[background-size:100%_1.5px]">
                      {t.term}
                    </span>
                  </h3>
                  {t.abbr && t.abbr !== t.term && <span className="chip">{t.abbr}</span>}
                </span>
                <span className="line-clamp-2 text-[15px] leading-[1.55] text-muted lg:col-span-6">
                  {undash(t.definition)}
                </span>
                <span className="flex items-center justify-between gap-4 text-[14px] text-muted lg:col-span-2 lg:justify-end">
                  {t.category}
                  <Arrow className="text-muted group-hover:[transform:translateX(3px)] group-hover:text-[var(--text)]" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          className="mt-4 max-w-[560px]"
          title={
            query.trim() ? (
              <>No terms match &ldquo;{query.trim()}&rdquo;</>
            ) : (
              "No terms match those filters"
            )
          }
          action={
            <button type="button" onClick={clearFilters} className="btn btn--line btn--sm">
              Clear filters
            </button>
          }
        >
          Clear the filters and start again, or send it in as a term worth adding.
        </EmptyState>
      )}
    </div>
  );
}

/**
 * True when the query is a typo away from the term's name, abbreviation, an
 * alternate name, or one word of the name: one edit for short queries, two
 * from six letters up.
 */
function isCloseSpelling(q: string, t: GlossaryTerm): boolean {
  const limit = q.length < 6 ? 1 : 2;
  const names = [t.term, t.abbr ?? "", ...(t.alsoCalled ?? [])]
    .map((n) => n.toLowerCase())
    .filter(Boolean);
  const words = names.flatMap((n) => n.split(/[^a-z0-9]+/)).filter((w) => w.length >= 4);
  return [...names, ...words].some(
    (c) => Math.abs(c.length - q.length) <= limit && editDistance(q, c) <= limit
  );
}

/** Levenshtein distance between two short strings. */
function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev = cur;
  }
  return prev[b.length];
}

/** One 44px letter toggle. A letter with no terms is disabled, not hidden,
    so the alphabet keeps its shape. */
function LetterButton({
  label,
  pressed,
  onClick,
  disabled = false,
  title,
  wide = false,
}: {
  label: string;
  pressed: boolean;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
  wide?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={pressed}
      title={title}
      className={cn(
        "inline-grid h-11 shrink-0 place-items-center rounded-s border border-line bg-surface text-[15px] font-medium text-[var(--text)]",
        "transition-[border-color,background-color,transform] duration-[var(--m-out)] ease-pit",
        "hover:border-line-strong active:scale-[0.96]",
        "aria-pressed:border-ink aria-pressed:bg-go-soft aria-pressed:shadow-[inset_0_0_0_0.5px_var(--ink)]",
        "disabled:cursor-not-allowed disabled:border-transparent disabled:bg-transparent disabled:text-line-strong disabled:hover:border-transparent",
        wide ? "px-4" : "w-11"
      )}
    >
      {label}
    </button>
  );
}
