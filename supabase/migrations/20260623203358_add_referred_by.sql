-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260623203358) on 2026-12-01.

-- Track who referred each user (for the referral/recruiter program).
alter table public.profiles
  add column if not exists referred_by uuid references auth.users(id) on delete set null;
create index if not exists profiles_referred_by_idx on public.profiles(referred_by);
