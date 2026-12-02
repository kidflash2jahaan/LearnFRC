-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260723225839) on 2026-12-01.

-- Anonymous "guest" lesson progress, keyed to the first-party visitor id (lf_vid).
-- Lets people learn + pass quizzes without an account; migrated into a real
-- account on signup. RLS-locked to the service role (no public reads).
create table if not exists public.guest_progress (
  id bigint generated always as identity primary key,
  visitor text not null,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  quiz_passed boolean not null default false,
  completed_at timestamptz not null default now(),
  unique (visitor, lesson_id)
);
alter table public.guest_progress enable row level security;
create index if not exists guest_progress_visitor_idx on public.guest_progress (visitor);
create index if not exists guest_progress_lesson_idx on public.guest_progress (lesson_id);
create index if not exists guest_progress_created_idx on public.guest_progress (completed_at desc);

-- Admin stats: guest completions, distinct guest learners, recent activity.
create or replace function public.guest_progress_stats()
returns table(guest_completions bigint, guest_learners bigint, guest_completions_7d bigint, guest_learners_7d bigint)
language sql stable security definer set search_path = public as $$
  select
    count(*)::bigint,
    count(distinct visitor)::bigint,
    count(*) filter (where completed_at > now() - interval '7 days')::bigint,
    count(distinct visitor) filter (where completed_at > now() - interval '7 days')::bigint
  from public.guest_progress;
$$;
