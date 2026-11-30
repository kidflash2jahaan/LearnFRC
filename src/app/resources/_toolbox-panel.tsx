import type { ResourceLink } from "@/lib/app/resources";
import { ArrowOut } from "@/components/ui/icons";
import { undash } from "@/components/guides/undash";

/** A toolbox link with its printed host. The host label comes from hostLabel
    in src/lib/app/resources.ts, the one copy the citations table and the app
    also use, so the three can't drift. */
export type ShelfLink = ResourceLink;

/**
 * One shelf of the toolbox: its name, one line on what is on it, and the
 * links as rows. No box around it: a shelf is a heading and a list, and the
 * rows' own rules are enough to hold it together.
 *
 * Every link leaves the site, so every one says so to a screen reader and
 * every one prints its host, because the domain is how people recognise a
 * doc they already trust.
 *
 * Server Component. The section id is the jump target the rail links to.
 */
export function ShelfBin({
  id,
  category,
  blurb,
  links,
}: {
  id: string;
  category: string;
  blurb: string;
  links: ShelfLink[];
}) {
  return (
    <section
      id={id}
      className="scroll-mt-[calc(var(--nav)+24px)]"
      aria-labelledby={`${id}-heading`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 id={`${id}-heading`} className="h3">
          {category}
        </h3>
        <p className="small tabular-nums">
          {links.length} {links.length === 1 ? "link" : "links"}
        </p>
      </div>
      {blurb && <p className="small mt-1.5 max-w-[60ch] text-[15px]">{undash(blurb)}</p>}

      <ul className="rows mt-5">
        {links.map((link) => (
          <li key={link.url}>
            <a href={link.url} target="_blank" rel="noopener noreferrer">
              <span>
                {undash(link.title)}
                <span className="vh"> (opens in a new tab)</span>
              </span>
              <span className="flex shrink-0 items-center gap-3">
                <span className="row-meta">{link.host}</span>
                <ArrowOut />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
