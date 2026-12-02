-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260619184736) on 2026-12-01.

-- Optional per-lesson quiz. Array of { question, options[], answer (index), explanation? }.
-- Empty array = no quiz (lesson completes with a simple button).
alter table public.lessons
  add column quiz jsonb not null default '[]'::jsonb;
