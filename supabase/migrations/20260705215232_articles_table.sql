-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260705215232) on 2026-12-01.

-- Articles move from code (blog-data.ts) into the DB so they can be edited like
-- lessons. Public read (RLS) so the anon/cached client can serve them for SEO;
-- writes only via service role. Same fields as the old Article type.
create table public.articles (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  description text not null,
  keywords jsonb not null default '[]',
  date text not null,
  read_mins integer not null default 5,
  content text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.articles enable row level security;
create policy articles_public_read on public.articles for select using (true);

-- Extend the edits system to cover articles too.
alter table public.content_edits drop constraint content_edits_content_type_check;
alter table public.content_edits add constraint content_edits_content_type_check
  check (content_type in ('lesson','article'));
alter table public.content_edits alter column lesson_id drop not null;
alter table public.content_edits add column article_id uuid references public.articles(id) on delete cascade;
