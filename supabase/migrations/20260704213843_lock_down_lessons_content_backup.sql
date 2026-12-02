-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260704213843) on 2026-12-01.

-- Stray backup table was left exposed to the public anon/authenticated roles
-- (RLS off, direct grants present) so it was readable AND writable via the REST
-- API. Content isn't sensitive, but a public-writable table is a real gap.
-- Lock it to service_role only: revoke API-role grants and enable RLS with no
-- policies (so PostgREST won't expose it and only the service key can touch it).
revoke all on public.lessons_content_backup from anon, authenticated;
alter table public.lessons_content_backup enable row level security;
comment on table public.lessons_content_backup is 'Pre-accuracy-pass snapshot of lesson content. Service-role only; not API-exposed.';
