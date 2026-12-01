-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260623210834) on 2026-12-01.

-- Tracks whether a referred user's verification has already paid out XP to the
-- referrer, so the reward is granted exactly once (and only after verification).
alter table public.profiles
  add column if not exists referral_rewarded boolean not null default false;
