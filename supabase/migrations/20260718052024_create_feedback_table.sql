-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260718052024) on 2026-12-01.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  page text,
  from_email text,
  user_id uuid references auth.users(id) on delete set null,
  status text not null default 'open',
  reply_body text,
  replied_at timestamptz,
  created_at timestamptz not null default now()
);

-- RLS on, deliberately with NO policies: the feedback inbox is admin-only, so
-- all reads/writes go through the service-role client (which bypasses RLS).
-- anon / authenticated users can never see or query other people's feedback.
alter table public.feedback enable row level security;

create index if not exists feedback_created_idx on public.feedback (created_at desc);
create index if not exists feedback_status_idx on public.feedback (status, created_at desc);
