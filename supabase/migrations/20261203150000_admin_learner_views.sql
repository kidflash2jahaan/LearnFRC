-- Learner counts for the admin panel. Additive: no existing view changes.
--
-- A LEARNER is a distinct person who completed at least one lesson in the
-- period: a signed-in account (lesson_progress.user_id) or a guest with no
-- account (guest_progress.visitor, the first-party visitor id). The app's
-- completions land in the same two tables, so they count too.
--
-- One person is never both at once: migrating a guest into an account copies
-- the rows into lesson_progress with their original completed_at and deletes
-- the guest rows. Days are UTC, the same axis the growth chart uses.

-- Distinct learners per UTC day, split into accounts and guests.
create or replace view public.admin_daily_learners as
select
  day,
  count(*)::int as count,
  (count(*) filter (where kind = 'account'))::int as accounts,
  (count(*) filter (where kind = 'guest'))::int as guests
from (
  select distinct (completed_at at time zone 'utc')::date as day, 'account'::text as kind, user_id::text as who
  from public.lesson_progress
  union all
  select distinct (completed_at at time zone 'utc')::date, 'guest'::text, visitor
  from public.guest_progress
) t
group by day
order by day;

-- Window totals, counted as distinct people over the window (never a sum of
-- the daily rows). Returning = learned on 2 or more UTC days in the last 30.
create or replace view public.admin_learner_summary as
with acts as (
  select 'account'::text as kind, user_id::text as who, completed_at
  from public.lesson_progress
  union all
  select 'guest'::text, visitor, completed_at
  from public.guest_progress
),
recent as (
  select kind, who, count(distinct (completed_at at time zone 'utc')::date) as days
  from acts
  where completed_at > now() - interval '30 days'
  group by kind, who
),
ever as (
  select distinct kind, who from acts
)
select
  (select count(*) from ever)::int as learners_all,
  (select count(*) from ever where kind = 'account')::int as accounts_all,
  (select count(*) from ever where kind = 'guest')::int as guests_all,
  (select count(*) from recent)::int as learners_30d,
  (select count(*) from recent where kind = 'account')::int as accounts_30d,
  (select count(*) from recent where kind = 'guest')::int as guests_30d,
  (select count(*) from (
    select distinct kind, who from acts where completed_at > now() - interval '7 days'
  ) w)::int as learners_7d,
  (select count(*) from recent where days >= 2)::int as returning_30d;

-- Admin-only data: the service-role client reads these after a server-side
-- admin check; keep app roles out.
revoke all on public.admin_daily_learners from anon, authenticated;
revoke all on public.admin_learner_summary from anon, authenticated;

grant select on public.admin_daily_learners to service_role;
grant select on public.admin_learner_summary to service_role;
