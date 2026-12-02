-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260704033907) on 2026-12-01.

-- SECURITY FIX: the profiles_update_own RLS policy had no column restriction,
-- so any authenticated user could PATCH their own xp / role / referred_by /
-- source directly via the REST API. Postgres RLS cannot restrict columns, so
-- enforce it with column-level UPDATE privileges. The SECURITY DEFINER trigger
-- handle_lesson_completed (runs as owner) and service_role are unaffected, so
-- normal XP accrual and the referral +25 still work.
revoke update on public.profiles from authenticated, anon;

grant update (full_name, bio, username, team_number, role, avatar_url, hide_name)
  on public.profiles to authenticated;

-- keep service_role fully privileged (referral reward, admin ops)
grant update on public.profiles to service_role;
