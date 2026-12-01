-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260622173512) on 2026-12-01.

-- Lock the new SECURITY DEFINER functions to signed-in users only.
revoke execute on function public.create_team(text, int) from anon, public;
revoke execute on function public.join_team(text) from anon, public;
revoke execute on function public.regenerate_join_code(uuid) from anon, public;
revoke execute on function public.is_team_member(uuid) from anon, public;
revoke execute on function public.is_team_owner(uuid) from anon, public;

-- Re-grant to authenticated (the two predicates are also needed by RLS policies).
grant execute on function public.create_team(text, int) to authenticated;
grant execute on function public.join_team(text) to authenticated;
grant execute on function public.regenerate_join_code(uuid) to authenticated;
grant execute on function public.is_team_member(uuid) to authenticated;
grant execute on function public.is_team_owner(uuid) to authenticated;
