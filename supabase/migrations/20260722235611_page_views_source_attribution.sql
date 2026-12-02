-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260722235611) on 2026-12-01.

-- First-touch acquisition source per pageview (from the lf_src cookie, read
-- server-side by the beacon route). Historical seeded rows stay null.
alter table public.page_views add column if not exists source text;
create index if not exists page_views_source_idx on public.page_views (source) where source is not null;

-- Where UNIQUE VISITORS came from: one source per visitor (their first), with an
-- all-time count and a "still active in the last 7 days" count.
create or replace function public.visitor_sources()
returns table(source text, all_time bigint, last_7d bigint)
language sql stable security definer set search_path = public as $$
  with per_visitor as (
    select distinct on (visitor) visitor, source
    from page_views
    where visitor is not null and source is not null
    order by visitor, created_at asc
  ),
  recent as (
    select distinct visitor from page_views
    where visitor is not null and created_at > now() - interval '7 days'
  )
  select pv.source,
         count(*)::bigint,
         count(*) filter (where pv.visitor in (select visitor from recent))::bigint
  from per_visitor pv
  group by pv.source
  order by 2 desc;
$$;
