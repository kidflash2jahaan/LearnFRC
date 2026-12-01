-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260722225104) on 2026-12-01.

-- Total / windowed pageviews + unique visitors, one cheap call.
create or replace function public.page_view_summary()
returns table(total bigint, views_7d bigint, views_30d bigint, visitors bigint, visitors_30d bigint)
language sql stable security definer set search_path = public as $$
  select
    count(*)::bigint,
    count(*) filter (where created_at > now() - interval '7 days')::bigint,
    count(*) filter (where created_at > now() - interval '30 days')::bigint,
    count(distinct visitor)::bigint,
    count(distinct visitor) filter (where created_at > now() - interval '30 days')::bigint
  from page_views;
$$;

-- Daily pageview counts for the growth chart.
create or replace function public.page_views_daily(days int default 30)
returns table(day date, views bigint)
language sql stable security definer set search_path = public as $$
  select created_at::date as day, count(*)::bigint
  from page_views
  where created_at >= (now() - make_interval(days => days))::date
  group by 1 order by 1;
$$;

-- Top pages by all-time views (+ trailing 7d), for the traffic widget.
create or replace function public.top_pages(lim int default 12)
returns table(path text, views bigint, views_7d bigint)
language sql stable security definer set search_path = public as $$
  select path,
    count(*)::bigint,
    count(*) filter (where created_at > now() - interval '7 days')::bigint
  from page_views
  group by path order by count(*) desc limit lim;
$$;

-- Most-completed lessons, for the engagement widget.
create or replace function public.top_lessons(lim int default 10)
returns table(lesson_id uuid, slug text, title text, completions bigint)
language sql stable security definer set search_path = public as $$
  select l.id, l.slug, l.title, count(lp.*)::bigint
  from lesson_progress lp join lessons l on l.id = lp.lesson_id
  group by l.id, l.slug, l.title order by count(lp.*) desc limit lim;
$$;
