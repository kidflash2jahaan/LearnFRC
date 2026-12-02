-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260705200616) on 2026-12-01.

-- Audit log of every automatic moderation decision, so the admin can see (and
-- reverse) what the AI moderator did. Service-role only.
create table public.moderation_log (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('edit','submission')),
  ref_id uuid,
  title text,
  decision text not null check (decision in ('approved','rejected','edited_and_approved')),
  reason text,
  sources jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index moderation_log_created_idx on public.moderation_log (created_at desc);
alter table public.moderation_log enable row level security;

-- Simple runtime kill switch the moderator checks before acting.
create table public.app_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_config enable row level security;
insert into public.app_config (key, value) values ('moderation_enabled', 'true'::jsonb)
  on conflict (key) do nothing;
