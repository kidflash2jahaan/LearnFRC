-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260622231413) on 2026-12-01.

-- Replace manual teams (create/join-code/owner) with auto-grouping by profiles.team_number.
drop table if exists public.team_memberships cascade;
drop table if exists public.teams cascade;
drop function if exists public.create_team(text, int);
drop function if exists public.join_team(text);
drop function if exists public.regenerate_join_code(uuid);
drop function if exists public.is_team_member(uuid);
drop function if exists public.is_team_owner(uuid);
