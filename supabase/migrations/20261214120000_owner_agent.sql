-- The owner's Hermes panel on learnfrc.com (2026-12-14).
--
-- The owner types a message in a panel only he can see. The site stores it
-- here (service role only). A bridge on his Raspberry Pi claims it, hands it to
-- Hermes (his always-on agent, the same one he texts), streams the reply back
-- into one agent row and posts status rows for pushes to main and the Vercel
-- deploy. Hermes commits and pushes to main itself: there is no preview or
-- approval step. The site never runs the agent and never holds its keys.
-- Nothing here is readable or writable by the anon or authenticated roles.
--
-- Leftovers from an earlier preview-and-approve design, kept so this file
-- matches what was applied: the branch and preview_url columns, the states
-- 'waiting_approval' and 'shipping', and the kind 'approve'. Nothing writes
-- them now, and the panel's API only reads kinds 'text' and 'cancel'.

create table if not exists public.agent_threads (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'New chat',
  -- Set by the bridge: the Hermes session that holds this chat's context
  -- (named for the earlier design). branch and preview_url are unused.
  claude_session_id text,
  branch text,
  preview_url text,
  state text not null default 'idle'
    check (state in ('idle', 'working', 'waiting_approval', 'shipping', 'error')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.agent_messages (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.agent_threads(id) on delete cascade,
  -- owner: typed in the panel. agent: Hermes's reply (streamed into body).
  -- status: an event from the bridge (meta.event pushed, deployed,
  -- deploy_failed, cancelled, approved).
  role text not null check (role in ('owner', 'agent', 'status')),
  -- For owner rows: a message ('text') or a press of Stop ('cancel').
  -- 'approve' is unused.
  kind text not null default 'text' check (kind in ('text', 'approve', 'cancel')),
  body text not null default '',
  -- The page the owner was on when they sent it.
  page_path text,
  status text not null default 'done' check (status in ('queued', 'running', 'done', 'failed')),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists agent_messages_thread_idx on public.agent_messages (thread_id, id);
create index if not exists agent_messages_queue_idx on public.agent_messages (id)
  where role = 'owner' and status = 'queued';

-- One row the bridge refreshes every 30 seconds, so the panel can say whether
-- the Pi is online.
create table if not exists public.agent_worker_heartbeat (
  id int primary key default 1 check (id = 1),
  seen_at timestamptz not null default now(),
  info jsonb not null default '{}'::jsonb
);

alter table public.agent_threads enable row level security;
alter table public.agent_messages enable row level security;
alter table public.agent_worker_heartbeat enable row level security;
revoke all on public.agent_threads, public.agent_messages, public.agent_worker_heartbeat from anon, authenticated;

-- The bridge takes the oldest queued owner message, one at a time. A stop
-- ('cancel') is handed out even while its chat is working, so it can interrupt.
create or replace function public.claim_agent_job()
returns setof public.agent_messages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id bigint;
begin
  select m.id into v_id
  from public.agent_messages m
  join public.agent_threads t on t.id = m.thread_id
  where m.role = 'owner' and m.status = 'queued'
    and (m.kind = 'cancel' or t.state not in ('working', 'shipping'))
  order by (m.kind = 'cancel') desc, m.id
  limit 1
  for update of m skip locked;

  if v_id is null then
    return;
  end if;

  update public.agent_messages set status = 'running', updated_at = now() where id = v_id;
  return query select * from public.agent_messages where id = v_id;
end;
$$;

revoke all on function public.claim_agent_job() from public, anon, authenticated;
grant execute on function public.claim_agent_job() to service_role;
