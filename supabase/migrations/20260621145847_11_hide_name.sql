-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260621145847) on 2026-12-01.

alter table public.profiles
  add column if not exists hide_name boolean not null default false;
grant update (hide_name) on public.profiles to authenticated;
