-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260620174632) on 2026-12-01.

-- C1: guard the team_number cast so a bad value can't abort auth.users insert
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, username, avatar_url, team_number)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    nullif(new.raw_user_meta_data->>'username',''),
    new.raw_user_meta_data->>'avatar_url',
    case
      when new.raw_user_meta_data->>'team_number' ~ '^[0-9]{1,5}$'
      then (new.raw_user_meta_data->>'team_number')::int
      else null
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- H1: prevent users from writing xp (or other protected columns) directly.
-- xp is only ever changed by the SECURITY DEFINER completion triggers.
revoke update on public.profiles from anon, authenticated;
grant update (full_name, username, avatar_url, team_number, bio, role, updated_at)
  on public.profiles to authenticated;
alter table public.profiles add constraint profiles_xp_nonneg check (xp >= 0);
