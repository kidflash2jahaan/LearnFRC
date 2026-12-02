-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260629171003) on 2026-12-01.

-- Where each user came from (Google, Reddit, Chief Delphi, Referral, Direct, ...).
-- Captured at signup from the first-touch referrer/UTM; null = unknown (pre-launch).
alter table public.profiles
  add column if not exists source text;
