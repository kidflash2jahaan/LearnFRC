-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260731000301) on 2026-12-01.

-- Align page_views_daily to return EXACTLY `days` calendar buckets
-- (today back through today-(days-1)), matching the admin.ts day loop so the
-- oldest bucket is no longer silently dropped. Per-day distinct visitors remain
-- a legitimate daily SERIES for the chart line (never summed for a headline).
CREATE OR REPLACE FUNCTION public.page_views_daily(days integer DEFAULT 30)
 RETURNS TABLE(day date, views bigint, visitors bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select created_at::date as day,
         count(*)::bigint,
         count(distinct visitor)::bigint
  from page_views
  where created_at >= (now() - make_interval(days => days - 1))::date
  group by 1 order by 1;
$function$;

-- Visitor acquisition sources, fixed on two axes:
-- (1) all_time now reconciles to the unique-visitor headline: every distinct
--     visitor is bucketed by first-touch source, with null/blank source folded
--     into 'Unknown / Direct'. sum(all_time) == count(distinct visitor) == the
--     "Unique visitors" KPI (629), so the pie totals to the headline.
-- (2) last_7d now means NEWLY ACQUIRED in the last 7 days (first page_view
--     within the window) — a true acquisition metric that matches the Users
--     "7 days" bucket (signup date), instead of the old "active this week,
--     attributed to a months-old first touch".
CREATE OR REPLACE FUNCTION public.visitor_sources()
 RETURNS TABLE(source text, all_time bigint, last_7d bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with per_visitor as (
    select distinct on (visitor)
      visitor,
      coalesce(nullif(trim(source), ''), 'Unknown / Direct') as source,
      created_at as first_seen
    from page_views
    where visitor is not null
    order by visitor, created_at asc
  )
  select
    source,
    count(*)::bigint as all_time,
    count(*) filter (where first_seen > now() - interval '7 days')::bigint as last_7d
  from per_visitor
  group by source
  order by 2 desc;
$function$;
