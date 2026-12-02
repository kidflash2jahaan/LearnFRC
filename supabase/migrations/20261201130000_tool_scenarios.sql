-- Saved calculator scenarios: the "Save scenario" button on the six /tools
-- calculators. One row is one named set of inputs for one calculator, owned
-- by one account and private to it.
--
-- The rules (tool slugs, name length, the inputs' shape and size, the cap of
-- 25 per calculator, the rate limit) live in src/lib/app/tool-scenario-rules.ts
-- and src/lib/app/tool-scenarios.ts, which read and write as the signed-in
-- user. The checks and the cap trigger below are the backstop for anything
-- that reaches the table some other way.
--
-- Additive only: one new table, one trigger function.

create table if not exists public.tool_scenarios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tool text not null check (
    tool in (
      'frc-tipping-calculator',
      'frc-gear-ratio-calculator',
      'frc-budget-calculator',
      'frc-current-budget',
      'frc-wire-gauge-calculator',
      'frc-deflection-calculator'
    )
  ),
  name text not null check (char_length(name) between 1 and 60),
  inputs jsonb not null check (
    jsonb_typeof(inputs) = 'object' and pg_column_size(inputs) <= 8192
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.tool_scenarios is 'Named sets of calculator inputs saved from /tools. Owner-only under RLS. At most 25 per account per calculator (tool_scenarios_cap).';

-- The list a calculator shows: one account, one tool, newest first.
create index if not exists tool_scenarios_user_tool_created_idx
  on public.tool_scenarios (user_id, tool, created_at desc);

alter table public.tool_scenarios enable row level security;

-- Signed-in people work on their own rows through the API; nobody else
-- touches the table. No TRUNCATE, REFERENCES or TRIGGER for either role.
revoke all on table public.tool_scenarios from anon, authenticated;
grant select, insert, update, delete on table public.tool_scenarios to authenticated;

drop policy if exists tool_scenarios_select_own on public.tool_scenarios;
create policy tool_scenarios_select_own on public.tool_scenarios
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists tool_scenarios_insert_own on public.tool_scenarios;
create policy tool_scenarios_insert_own on public.tool_scenarios
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists tool_scenarios_update_own on public.tool_scenarios;
create policy tool_scenarios_update_own on public.tool_scenarios
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists tool_scenarios_delete_own on public.tool_scenarios;
create policy tool_scenarios_delete_own on public.tool_scenarios
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- updated_at follows renames (public.set_updated_at is the profiles one).
drop trigger if exists tool_scenarios_set_updated_at on public.tool_scenarios;
create trigger tool_scenarios_set_updated_at
  before update on public.tool_scenarios
  for each row execute function public.set_updated_at();

-- The cap: 25 per account per calculator, the same number as
-- MAX_SCENARIOS_PER_TOOL. The advisory lock makes two saves at once count one
-- after the other, so they can't both squeeze in at 24. Runs as the caller, so
-- under RLS it counts the caller's own rows, which are the only ones it may add to.
create or replace function public.tool_scenarios_cap()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  n integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text || ':' || new.tool, 0));
  select count(*) into n
    from public.tool_scenarios
   where user_id = new.user_id
     and tool = new.tool
     and id <> new.id;
  if n >= 25 then
    raise exception 'tool_scenarios_cap'
      using errcode = 'P0001',
            hint = 'At most 25 saved scenarios per calculator.';
  end if;
  return new;
end;
$$;

revoke all on function public.tool_scenarios_cap() from public, anon, authenticated;

drop trigger if exists tool_scenarios_cap on public.tool_scenarios;
create trigger tool_scenarios_cap
  before insert or update of user_id, tool on public.tool_scenarios
  for each row execute function public.tool_scenarios_cap();
