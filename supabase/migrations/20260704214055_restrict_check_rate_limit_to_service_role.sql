-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260704214055) on 2026-12-01.

-- check_rate_limit is a SECURITY DEFINER function that mutates the shared
-- rate_limit_hits table. It was callable directly by anon/authenticated via
-- /rest/v1/rpc/check_rate_limit, letting anyone poke the limiter's state.
-- Rate limiting is now enforced server-side through the service-role client,
-- so restrict EXECUTE to service_role only.
revoke execute on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
