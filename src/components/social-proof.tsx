import { unstable_cache } from "next/cache";
import { getSocialProofStats as fetchSocialProofStats } from "@/lib/social-proof-stats";
import { LiveStats } from "@/components/live-stat";
import { TEAM_QUOTES } from "@/lib/team-quotes";
import { cn } from "@/lib/utils";

// 24 hours, matching CATALOG_TTL in src/lib/queries.ts. This is deliberately
// NOT shorter than the rest of the home page's data.
//
// Next takes the MINIMUM revalidate across everything a page reads, so this
// constant sets how often the whole home page regenerates. At 3600 it silently
// dragged the site's highest-traffic page from a daily rebuild to an hourly
// one, undoing a decision an earlier commit made on purpose and wrote down
// (CATALOG_TTL was raised from 1h to 24h precisely to stop hourly ISR writes
// and DB refetches for content that barely changes).
//
// These three counters do not need to be fresher than that. Going from 346
// learners to 347 is not worth rebuilding the home page 24 times a day, and
// nothing here is time-sensitive. If a number ever must update immediately,
// revalidate the "social-proof" tag from /api/revalidate instead of lowering
// this.
const SOCIAL_PROOF_TTL = 86400;

/**
 * Cached wrapper for the home page's static render. The query itself lives in
 * src/lib/social-proof-stats.ts so /api/stats can call it live and the two can
 * never drift into reporting different figures for the same three labels.
 */
const getSocialProofStats = unstable_cache(
  fetchSocialProofStats,
  ["home-social-proof"],
  { revalidate: SOCIAL_PROOF_TTL, tags: ["social-proof"] }
);

/**
 * Home page social proof, in the account section: one plain sentence of
 * counts read out of the database (LiveStats keeps it current after paint),
 * and any real team quote once one has arrived.
 *
 * The site names only team 5835 now (docs/DESIGN.md), so the LISTED_TEAMS
 * line no longer renders here; src/lib/team-quotes.ts still holds the list.
 * Quotes render only when TEAM_QUOTES has entries. Read that file before
 * adding anything to it.
 */
export async function SocialProof({ className }: { className?: string }) {
  // Never let a stats read take the home page down, and never render a zero:
  // "0 learners" would be worse than showing no numbers at all.
  const stats = await getSocialProofStats().catch(() => null);
  const showStats = stats !== null && stats.learners > 0;

  if (!showStats && TEAM_QUOTES.length === 0) return null;

  return (
    <div className={cn("grid gap-4", className)}>
      {showStats ? <LiveStats initial={stats} /> : null}

      {/* Quotes render only when a real one has arrived. Nothing here is ever
          written by me or by an AI. See src/lib/team-quotes.ts. */}
      {TEAM_QUOTES.length > 0 ? (
        <ul className="grid max-w-[64ch] gap-3">
          {TEAM_QUOTES.map((q) => (
            <li key={q.team}>
              <figure className="well">
                <blockquote className="text-pretty text-[17px] leading-relaxed text-[var(--text)]">
                  {q.quote}
                </blockquote>
                <figcaption className="label mt-2.5">{q.attribution}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
