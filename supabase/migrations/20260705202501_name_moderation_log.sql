-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260705202501) on 2026-12-01.

-- Audit log for automatic username/full-name changes. Stores the OLD values so
-- a false positive can be reverted. Service-role only.
create table public.name_moderation_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  old_username text,
  new_username text,
  old_full_name text,
  new_full_name text,
  reason text,
  created_at timestamptz not null default now()
);
create index name_moderation_log_created_idx on public.name_moderation_log (created_at desc);
alter table public.name_moderation_log enable row level security;
