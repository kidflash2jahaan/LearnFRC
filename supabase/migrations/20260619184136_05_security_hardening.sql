-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260619184136) on 2026-12-01.

-- Pin search_path on the remaining trigger function
alter function public.set_updated_at() set search_path = public;

-- Trigger functions should never be callable directly via the REST RPC API.
-- (Triggers still fire normally — these grants only affect direct invocation.)
revoke execute on function public.set_updated_at() from anon, authenticated, public;
revoke execute on function public.handle_new_user() from anon, authenticated, public;
revoke execute on function public.handle_lesson_completed() from anon, authenticated, public;
revoke execute on function public.handle_lesson_uncompleted() from anon, authenticated, public;
