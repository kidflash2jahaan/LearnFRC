-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260620064019) on 2026-12-01.

create table public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  created_at timestamptz not null default now()
);

alter table public.subscribers enable row level security;

-- Anyone may subscribe (insert). No select policy → list is not publicly readable
-- (only the service role can read it).
create policy "subscribers_insert" on public.subscribers
  for insert with check (true);
