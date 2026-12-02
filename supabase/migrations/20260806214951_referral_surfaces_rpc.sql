-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260806214951) on 2026-12-01.

-- Referral signups grouped by the surface that earned them (the `?via=` param
-- on a referral link). One row per surface; `surface` is NULL for referrals
-- created before attribution shipped, which the admin UI labels "before
-- tracking" rather than dropping — dropping them would understate the real
-- referral total (which must reconcile with count(referred_by)).
create or replace function public.referral_surfaces()
returns table(surface text, signups bigint, signups_7d bigint)
language sql
stable security definer
set search_path to 'public'
as $function$
  select
    nullif(trim(referral_surface), '') as surface,
    count(*)::bigint as signups,
    count(*) filter (where created_at > now() - interval '7 days')::bigint as signups_7d
  from profiles
  where referred_by is not null
  group by 1
  order by 2 desc;
$function$;

-- Admin-only aggregate: unlike the other reporting RPCs this exposes the
-- referral graph's shape, so it is not left executable by PUBLIC. Only the
-- service-role client (src/lib/admin.ts) ever calls it.
revoke execute on function public.referral_surfaces() from public;
grant execute on function public.referral_surfaces() to service_role;
