-- Reconstructed from production (2026-12-01). The daily snapshot and monthly
-- traffic ledger that /api/snapshot writes and the admin dashboard reads
-- (src/app/api/snapshot/route.ts, src/lib/admin.ts). Production got these
-- tables by hand, so no earlier migration has them. Structure only, no rows.
-- RLS on with no policies: only the service-role client touches them.

create table if not exists public.stats_snapshots (
  id bigserial primary key,
  captured_on date not null unique,
  traffic jsonb not null,
  database_counts jsonb not null,
  captured_at timestamptz not null default now()
);
alter table public.stats_snapshots enable row level security;
comment on table public.stats_snapshots is 'Point-in-time record of every headline number, traffic and database, taken daily by /api/snapshot. Exists so a figure cited somewhere permanent stays verifiable years later.';

create table if not exists public.traffic_months (
  month date primary key,
  visitors integer not null,
  pageviews integer not null,
  is_final boolean not null default false,
  captured_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.traffic_months enable row level security;
comment on table public.traffic_months is 'Permanent monthly traffic ledger. Vercel Web Analytics on Pro only serves the latest 366 days, so each month is banked here once and never expires. All-time traffic is the SUM of these rows, which is why it can never shrink. is_final marks a month that has closed and whose numbers can no longer change.';

create table if not exists public.traffic_breakdowns (
  month date not null,
  dimension text not null,
  value text not null,
  visitors integer not null,
  pageviews integer not null,
  is_final boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (month, dimension, value)
);
alter table public.traffic_breakdowns enable row level security;
comment on table public.traffic_breakdowns is 'Per-month split of traffic by referrer, country, device, browser, os, route and path. Banked once per closed month because Vercel only serves 366 days. Visitors are NOT additive across values of a dimension: one person arriving via Google once and directly once appears in BOTH rows. Only traffic_months.visitors may be summed, and only across months.';

create table if not exists public.traffic_month_checks (
  month date not null,
  dimension text not null,
  period_pageviews integer not null,
  summed_pageviews integer not null,
  delta integer not null,
  checked_at timestamptz not null default now(),
  primary key (month, dimension)
);
alter table public.traffic_month_checks enable row level security;
comment on table public.traffic_month_checks is 'Reconciliation record: the authoritative period total against the sum of the banked breakdown rows. Keeps the gap visible instead of letting a silent shortfall look like data.';
