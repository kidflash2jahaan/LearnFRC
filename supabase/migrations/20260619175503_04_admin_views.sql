-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260619175503) on 2026-12-01.

-- Aggregate views for the admin dashboard.
-- These run with definer rights (cross-user aggregates) so they are
-- explicitly revoked from anon/authenticated and only read via the
-- service-role client after a server-side admin email check.

create view public.admin_department_stats as
select
  d.id,
  d.slug,
  d.name,
  d.sort_order,
  count(distinct l.id) as lesson_count,
  count(lp.id) as completions,
  count(distinct lp.user_id) as learners
from public.departments d
left join public.modules m on m.department_id = d.id
left join public.lessons l on l.module_id = m.id
left join public.lesson_progress lp on lp.lesson_id = l.id
group by d.id;

create view public.admin_daily_signups as
select date_trunc('day', created_at)::date as day, count(*)::int as count
from public.profiles
group by 1 order by 1;

create view public.admin_daily_completions as
select date_trunc('day', completed_at)::date as day, count(*)::int as count
from public.lesson_progress
group by 1 order by 1;

revoke all on public.admin_department_stats from anon, authenticated;
revoke all on public.admin_daily_signups from anon, authenticated;
revoke all on public.admin_daily_completions from anon, authenticated;

grant select on public.admin_department_stats to service_role;
grant select on public.admin_daily_signups to service_role;
grant select on public.admin_daily_completions to service_role;
