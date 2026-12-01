-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260703192753) on 2026-12-01.

-- Aggregated article-view counts for the admin panel.
-- Returns one row per distinct slug with all-time and trailing-7-day totals,
-- computed in SQL so the admin request never fetches raw rows (egress-safe).
create or replace function public.article_view_counts()
returns table (slug text, views bigint, views_7d bigint)
language sql
stable
security definer
set search_path = public
as $$
  select
    av.slug,
    count(*)::bigint as views,
    count(*) filter (where av.created_at >= now() - interval '7 days')::bigint as views_7d
  from public.article_views av
  group by av.slug
$$;

-- Lock it down: only the service-role client (used by the admin server code) may
-- execute it. Anonymous/authenticated web clients must not read view analytics.
revoke execute on function public.article_view_counts() from public, anon, authenticated;
grant execute on function public.article_view_counts() to service_role;
