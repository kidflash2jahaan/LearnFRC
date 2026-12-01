-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260703191926) on 2026-12-01.

create table if not exists public.article_views (
  id bigint generated always as identity primary key,
  slug text not null,
  created_at timestamptz not null default now()
);
create index if not exists article_views_slug_idx on public.article_views (slug);
create index if not exists article_views_created_at_idx on public.article_views (created_at);
-- RLS on with no policies: only the service-role key (which bypasses RLS) can
-- read or write; the public API route inserts via the server-side admin client.
alter table public.article_views enable row level security;
