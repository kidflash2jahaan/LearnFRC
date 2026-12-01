-- Reconstructed from production (2026-12-01). The two ban lists the report
-- desk writes to (src/lib/app/admin-reports.ts and accounts.ts). Production
-- got them by hand before the sign-up hook migration that reads them. RLS on
-- and no policies: only the service-role client touches them.
create table if not exists public.banned_emails (
  email text primary key,
  reason text,
  banned_ip text,
  created_at timestamptz not null default now()
);
alter table public.banned_emails enable row level security;

create table if not exists public.banned_ips (
  ip text primary key,
  reason text,
  created_at timestamptz not null default now()
);
alter table public.banned_ips enable row level security;
