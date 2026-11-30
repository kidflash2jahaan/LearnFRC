"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { SearchIcon } from "@/components/ui/icons";

type Dept = {
  slug: string;
  name: string;
  tagline: string | null;
  icon: string;
  difficulty: string | null;
};
type LessonHit = {
  slug: string;
  title: string;
  summary: string;
  moduleSlug: string;
  deptSlug: string;
  deptName: string;
};
type ResultItem =
  | { type: "dept"; href: string; dept: Dept }
  | { type: "lesson"; href: string; lesson: LessonHit };

/**
 * The search palette, on ⌘K / Ctrl+K or the header's Search button.
 *
 * A white sheet over a light ink wash: the field on top, results grouped
 * into Departments and Lessons, the highlighted row filled sunk. It pops in
 * over 220ms (still under reduced motion); the highlight itself is instant,
 * because arrow keys repeat faster than any transition and a smeared cursor
 * loses your place.
 *
 * Behaviour is unchanged: same shortcut, same `open-search` event, same lazily
 * fetched index, same filtering, same arrow/enter handling, same ARIA combobox.
 */
export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const [loaded, setLoaded] = React.useState(false);
  const [depts, setDepts] = React.useState<Dept[]>([]);
  const [lessons, setLessons] = React.useState<LessonHit[]>([]);

  // open via ⌘K / Ctrl+K or custom event
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-search", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-search", onOpen);
    };
  }, []);

  // lazy-load the index the first time it opens
  React.useEffect(() => {
    if (open && !loaded) {
      fetch("/api/search-index")
        .then((r) => r.json())
        .then((d) => {
          setDepts(d.departments ?? []);
          setLessons(d.lessons ?? []);
          setLoaded(true);
        })
        .catch(() => setLoaded(true));
    }
  }, [open, loaded]);

  // Closing clears the box, and typing moves the cursor back to the top of the
  // list. Both used to be effects that called setState the moment they ran,
  // which is a cascading render for something that is only ever caused by an
  // event. They live in the handlers now: `query` and `open` have exactly one
  // writer each, so there is nothing left to synchronise after the fact.
  const onOpenChange = React.useCallback((next: boolean) => {
    setOpen(next);
    if (!next) {
      setQuery("");
      setActive(0);
    }
  }, []);

  const onQueryChange = React.useCallback((next: string) => {
    setQuery(next);
    setActive(0);
  }, []);

  const results = React.useMemo<ResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const deptHits = depts
      .filter(
        (d) =>
          !q ||
          d.name.toLowerCase().includes(q) ||
          (d.tagline ?? "").toLowerCase().includes(q)
      )
      .slice(0, q ? 5 : 14)
      .map<ResultItem>((d) => ({
        type: "dept",
        href: `/guides/${d.slug}`,
        dept: d,
      }));

    const lessonHits = q
      ? lessons
          .filter(
            (l) =>
              l.title.toLowerCase().includes(q) ||
              l.summary.toLowerCase().includes(q)
          )
          .slice(0, 8)
          .map<ResultItem>((l) => ({
            type: "lesson",
            href: `/guides/${l.deptSlug}/${l.moduleSlug}/${l.slug}`,
            lesson: l,
          }))
      : [];

    return [...deptHits, ...lessonHits];
  }, [query, depts, lessons]);

  const go = React.useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router]
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const r = results[active];
      if (r) go(r.href);
    }
  };

  const firstLesson = results.findIndex((r) => r.type === "lesson");

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="palette-backdrop" />
        <DialogPrimitive.Content
          onKeyDown={onKeyDown}
          aria-describedby={undefined}
          className="palette"
        >
          <DialogPrimitive.Title className="sr-only">
            Search LearnFRC
          </DialogPrimitive.Title>

          <div className="palette__field">
            <SearchIcon />
            <label htmlFor="cmdk-input" className="sr-only">
              Search departments and lessons
            </label>
            <input
              id="cmdk-input"
              autoFocus
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search departments and lessons"
              autoComplete="off"
              role="combobox"
              aria-expanded={results.length > 0}
              aria-controls="cmdk-list"
              aria-autocomplete="list"
              aria-activedescendant={
                results[active] ? `cmdk-opt-${active}` : undefined
              }
              /* The focus indicator is the field row's own: a 2px green line
                 under the whole row while the input has focus (globals.css,
                 .palette__field:focus-within), so it never sits outside the
                 sheet's rounded edge. */
              className="text-[var(--ink)] focus-visible:outline-none"
            />
          </div>

          <div
            id="cmdk-list"
            role="listbox"
            aria-label="Search results"
            className="palette__list"
          >
            {!loaded && <p className="palette__empty">Loading the index</p>}

            {loaded && results.length === 0 && (
              <p className="palette__empty">
                {query.trim()
                  ? <>Nothing called &ldquo;{query}&rdquo; yet. Try a department name, like Safety.</>
                  : "The search index didn't load. Close this and try again in a moment."}
              </p>
            )}

            {results.map((r, i) => {
              const isActive = i === active;
              const [title, sub, meta] =
                r.type === "dept"
                  ? [r.dept.name, r.dept.tagline ?? "", "Department"]
                  : [r.lesson.title, r.lesson.deptName, "Lesson"];
              return (
                <React.Fragment key={r.href}>
                  {i === 0 && r.type === "dept" ? (
                    <p className="label palette__group" aria-hidden="true">Departments</p>
                  ) : null}
                  {i === firstLesson ? (
                    <p className="label palette__group" aria-hidden="true">Lessons</p>
                  ) : null}
                  <button
                    id={`cmdk-opt-${i}`}
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(r.href)}
                    className="palette__item"
                  >
                    <span>
                      <b>{title}</b>
                      {sub && <small>{sub}</small>}
                    </span>
                    <span className="palette__meta">{meta}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          <p className="palette__foot">
            <span><kbd>&uarr;</kbd><kbd>&darr;</kbd> to move</span>
            <span><kbd>Enter</kbd> to open</span>
            <span><kbd>Esc</kbd> to close</span>
          </p>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
