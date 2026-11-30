import Link from "next/link";

export type Clause = { id: string; title: string };

/**
 * The contents of the terms: every clause, reachable in one click, at every
 * width. Above the clauses on a phone, a quiet sticky column beside them from
 * 1024px up. A contract prints its contents on the first page, so this has
 * no scroll spy, no state and no `"use client"`: no JavaScript ships for it.
 */
export function ClauseIndex({
  clauses,
  contactHref,
}: {
  clauses: Clause[];
  /** Route to the contact form. Was a `mailto:` on a domain with no MX record. */
  contactHref: string;
}) {
  return (
    <nav aria-label="Contents">
      <p className="label mb-2">Contents</p>
      <ol className="grid border-t border-line sm:grid-cols-2 sm:gap-x-6 lg:grid-cols-1 lg:border-t-0">
        {clauses.map((c) => (
          <li key={c.id} className="border-b border-line lg:border-b-0">
            <a
              href={`#${c.id}`}
              className="flex min-h-11 items-center py-1.5 text-[14px] leading-[1.35] text-muted no-underline transition-colors duration-[var(--m-out)] ease-pit hover:text-[var(--text)]"
            >
              <span className="uline">{c.title}</span>
            </a>
          </li>
        ))}
      </ol>
      <p className="hint mt-4">
        Something here unclear?{" "}
        <Link href={contactHref} className="link">
          Ask about it
        </Link>
        , no account needed.
      </p>
    </nav>
  );
}
