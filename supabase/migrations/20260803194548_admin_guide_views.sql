-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260803194548) on 2026-12-01.

-- Per-department guide analytics: every pageview under /guides/<slug>/...
-- counts toward that department (dept page + all its lessons), so lesson
-- completers are naturally included. "viewers" = distinct anonymous visitor ids.
create or replace view public.admin_guide_views as
select
  split_part(path, '/', 3) as slug,
  count(*)::bigint as views,
  count(distinct visitor)::bigint as viewers,
  (count(*) filter (where created_at > now() - interval '7 days'))::bigint as views_7d
from public.page_views
where path like '/guides/%' and split_part(path, '/', 3) <> ''
group by 1;

-- Overall rollup (distinct people can't be summed across departments).
create or replace view public.admin_guide_views_summary as
select
  count(*)::bigint as views,
  count(distinct visitor)::bigint as viewers
from public.page_views
where path like '/guides/%';

-- Admin-only data: the service-role client reads these; keep app roles out.
revoke all on public.admin_guide_views from anon, authenticated;
revoke all on public.admin_guide_views_summary from anon, authenticated;
