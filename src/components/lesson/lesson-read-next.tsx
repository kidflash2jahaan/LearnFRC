import Link from "next/link";
import { getLessonBridge } from "@/lib/lesson-bridge";
import { Arrow, Caret } from "@/components/ui/icons";
import { undash } from "@/components/guides/undash";

/**
 * Articles that go further on this lesson's topic.
 *
 * WHY: before this, 0 of 394 lesson pages linked to a single article, in either
 * direction. That was backwards twice over. Lessons are the site's largest
 * surface (507 of the 691 URLs in the sitemap) and articles are the pages that
 * actually pull search traffic: over 14 days, 91 articles took 243 landings
 * while 394 lessons took 134, roughly ten times the pull per page. Sending
 * internal links from the big surface to the pages that rank helps those
 * rankings, and a lesson reader gets somewhere concrete to go.
 *
 * HOW IT IS DRAWN: a folded row at the foot of the article, beside the
 * department contents (the page puts both in one flush card), so the lesson's
 * lower half reads quiz, save prompt, sources, previous and next, and stops.
 * Open, it is rows, the same as every other scanned list on the page, with
 * the read time beside each title. The links are in the HTML either way.
 *
 * Server Component rendering from a generated static map: no query, no client
 * JS, present in the HTML for crawlers, which is the point. Lessons with no
 * genuine article match are absent from the map and render nothing rather than
 * pointing somewhere irrelevant.
 */

export function LessonReadNext({ lessonId }: { lessonId: string }) {
  const articles = getLessonBridge(lessonId);
  if (articles.length === 0) return null;

  return (
    <details className="group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-[var(--card-pad)] py-3 font-medium [&::-webkit-details-marker]:hidden">
        <span id="read-next-title" className="min-w-0">
          {articles.length === 1
            ? "An article that goes further on this"
            : `${articles.length} articles that go further on this`}
        </span>
        <Caret className="transition-[rotate] duration-[260ms] ease-spring group-open:rotate-180" />
      </summary>

      <div className="border-t border-line px-[var(--card-pad)] pb-[var(--card-pad)] pt-4">
        <p className="small text-[15px]">
          The lesson gets you through the topic. These go wider on it, and each
          reads in one sitting.
        </p>

        <ul className="rows mt-4" aria-labelledby="read-next-title">
          {articles.map((a) => (
            <li key={a.href}>
              <Link href={a.href} className="group items-start py-4">
                <div className="min-w-0">
                  <p className="font-medium leading-snug">
                    <span className="uline">{undash(a.title)}</span>
                  </p>
                  {a.description && (
                    <p className="small mt-1 line-clamp-2 font-normal">{undash(a.description)}</p>
                  )}
                </div>
                <span className="flex shrink-0 items-center gap-4 pt-0.5">
                  <span className="row-meta max-sm:hidden">
                    {a.readMins ? `${a.readMins} min read` : "Article"}
                  </span>
                  <Arrow />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
