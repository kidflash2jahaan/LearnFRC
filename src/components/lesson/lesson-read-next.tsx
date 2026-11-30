import Link from "next/link";
import { getLessonBridge } from "@/lib/lesson-bridge";
import { Arrow } from "@/components/ui/icons";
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
 * HOW IT IS DRAWN: rows, the same as every other scanned list on the page,
 * with the read time beside each title.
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
    <section aria-labelledby="read-next-title" className="mt-14">
      <h2 id="read-next-title" className="h3">
        Articles that go further on this
      </h2>
      <p className="small mt-2 text-[15px]">
        The lesson gets you through the topic. These go wider on it, and each
        reads in one sitting.
      </p>

      <ul className="rows mt-4">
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
    </section>
  );
}
