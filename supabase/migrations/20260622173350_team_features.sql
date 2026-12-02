-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260622173350) on 2026-12-01.

-- Teams: a mentor-managed group for an FRC team, joined via a short code.
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  team_number integer,
  join_code text not null unique,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.team_memberships (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','mentor','member')),
  joined_at timestamptz not null default now(),
  unique (user_id)
);
create index if not exists team_memberships_team_id_idx on public.team_memberships(team_id);

alter table public.teams enable row level security;
alter table public.team_memberships enable row level security;

-- Helper predicates as SECURITY DEFINER to avoid mutual RLS recursion between
-- teams <-> team_memberships.
create or replace function public.is_team_member(p_team uuid)
returns boolean language sql security definer set search_path = public, pg_temp stable as $$
  select exists (select 1 from public.team_memberships where team_id = p_team and user_id = auth.uid());
$$;

create or replace function public.is_team_owner(p_team uuid)
returns boolean language sql security definer set search_path = public, pg_temp stable as $$
  select exists (select 1 from public.teams where id = p_team and owner_id = auth.uid());
$$;

-- RLS: a user sees teams they own or belong to.
create policy teams_select on public.teams for select
  using (owner_id = auth.uid() or public.is_team_member(id));
create policy teams_update_owner on public.teams for update
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy teams_delete_owner on public.teams for delete
  using (owner_id = auth.uid());

-- RLS: a user sees their own membership; an owner sees the full roster of their team.
create policy tm_select on public.team_memberships for select
  using (user_id = auth.uid() or public.is_team_owner(team_id));
create policy tm_delete on public.team_memberships for delete
  using (user_id = auth.uid() or public.is_team_owner(team_id));

-- Create a team (owner = caller) + owner membership. One team per user.
create or replace function public.create_team(p_name text, p_team_number int default null)
returns public.teams language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_team public.teams;
  v_try int := 0;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Team name is required'; end if;
  if exists (select 1 from public.team_memberships where user_id = v_uid) then
    raise exception 'You are already in a team. Leave it before creating a new one.';
  end if;
  loop
    v_try := v_try + 1;
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    begin
      insert into public.teams(name, team_number, join_code, owner_id)
      values (trim(p_name), p_team_number, v_code, v_uid)
      returning * into v_team;
      exit;
    exception when unique_violation then
      if v_try > 8 then raise; end if;
    end;
  end loop;
  insert into public.team_memberships(team_id, user_id, role) values (v_team.id, v_uid, 'owner');
  return v_team;
end; $$;

-- Join a team by code. Works for existing users (keeps their account + progress).
create or replace function public.join_team(p_code text)
returns public.teams language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_team public.teams;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select * into v_team from public.teams where upper(join_code) = upper(trim(p_code));
  if v_team.id is null then raise exception 'Invalid join code'; end if;
  if exists (select 1 from public.team_memberships where user_id = v_uid and team_id = v_team.id) then
    return v_team;
  end if;
  if exists (select 1 from public.team_memberships where user_id = v_uid) then
    raise exception 'You are already in a team. Leave it first to switch.';
  end if;
  insert into public.team_memberships(team_id, user_id, role) values (v_team.id, v_uid, 'member');
  return v_team;
end; $$;

-- Owner can rotate the join code.
create or replace function public.regenerate_join_code(p_team uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_code text; v_try int := 0;
begin
  if not exists (select 1 from public.teams where id = p_team and owner_id = v_uid) then
    raise exception 'Not allowed';
  end if;
  loop
    v_try := v_try + 1;
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    begin
      update public.teams set join_code = v_code where id = p_team;
      exit;
    exception when unique_violation then if v_try > 8 then raise; end if;
    end;
  end loop;
  return v_code;
end; $$;

grant select on public.teams to authenticated;
grant update, delete on public.teams to authenticated;
grant select, delete on public.team_memberships to authenticated;
grant execute on function public.create_team(text, int) to authenticated;
grant execute on function public.join_team(text) to authenticated;
grant execute on function public.regenerate_join_code(uuid) to authenticated;
