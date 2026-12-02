-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260620194435) on 2026-12-01.

alter table public.modules
  add column if not exists is_prerequisite boolean not null default false;
