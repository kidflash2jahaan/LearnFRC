-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260722225005) on 2026-12-01.

-- Site-wide pageview log (all pages), distinct from the article-only article_views.
create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  path text not null,
  visitor text,                         -- first-party random id (cookie) for unique-visitor counts
  created_at timestamptz not null default now()
);

-- RLS on, no public policies: only the service-role client (beacon route + admin) touches it.
alter table public.page_views enable row level security;

create index if not exists page_views_created_idx on public.page_views (created_at desc);
create index if not exists page_views_path_idx     on public.page_views (path);
create index if not exists page_views_visitor_idx  on public.page_views (visitor) where visitor is not null;

-- Seed with REAL history: every past blog pageview from article_views, timestamps preserved.
-- (No visitor id existed historically, so those seed rows are anonymous.)
insert into public.page_views (path, created_at)
select '/blog/' || slug, created_at
from public.article_views;

select
  (select count(*) from public.page_views) as seeded_views,
  (select to_char(min(created_at),'YYYY-MM-DD') from public.page_views) as earliest;
