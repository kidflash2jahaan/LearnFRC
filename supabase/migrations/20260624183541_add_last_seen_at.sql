-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260624183541) on 2026-12-01.

-- Presence heartbeat: updated by signed-in users every ~60s so the admin panel
-- can show who is currently online (active within the last few minutes).
alter table public.profiles
  add column if not exists last_seen_at timestamptz;
create index if not exists profiles_last_seen_at_idx on public.profiles(last_seen_at desc);
