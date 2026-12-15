import "server-only";
import { unstable_cache } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * When each article was last really edited, by slug.
 *
 * `articles.updated_at` (migration 20261214150000) moves only when the text,
 * title, description or keywords change, and was backfilled from the content
 * backups and the corrections log. The sitemap's lastmod and each article's
 * JSON-LD dateModified read it from here.
 *
 * Its own small cached read rather than a column on getArticles, so the
 * article list type stays as it is. Same tags as getArticles, so a content
 * revalidation refreshes both. If the column can't be read for any reason,
 * the map is empty and callers fall back to the publish date.
 */

// slug to ISO timestamp
export const getArticleUpdatedAt = unstable_cache(
  async (): Promise<Record<string, string>> => {
    try {
      const { data, error } = await createPublicClient()
        .from("articles")
        .select("slug, updated_at");
      if (error || !data) return {};
      const out: Record<string, string> = {};
      for (const row of data as { slug: string; updated_at: string | null }[]) {
        if (row.slug && row.updated_at) out[row.slug] = row.updated_at;
      }
      return out;
    } catch {
      return {};
    }
  },
  ["articles-updated-at"],
  { revalidate: 86400, tags: ["catalog", "articles"] }
);

// publish date at noon, the old stand-in for a modified date
export function publishedAt(date: string): Date {
  return new Date(`${date}T12:00:00`);
}

// the later of the publish date and the last real edit
export function articleModified(date: string, updatedAt?: string | null): Date {
  const published = publishedAt(date);
  if (!updatedAt) return published;
  const updated = new Date(updatedAt);
  if (Number.isNaN(updated.getTime())) return published;
  return updated.getTime() > published.getTime() ? updated : published;
}
