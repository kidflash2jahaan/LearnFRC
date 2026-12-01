-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260705193015) on 2026-12-01.

-- Community "propose a new lesson" system. Logged-in users submit a new lesson
-- (into an existing module or a proposed new module); the admin accepts (which
-- creates the real module/lesson) or rejects. Mirrors content_edits.
create table public.content_submissions (
  id uuid primary key default gen_random_uuid(),
  submitter_id uuid not null references auth.users(id) on delete cascade,
  department_id uuid not null references public.departments(id) on delete cascade,
  module_id uuid references public.modules(id) on delete set null,
  new_module_title text,
  title text not null,
  summary text,
  content text not null,
  note text,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_lesson_id uuid references public.lessons(id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);
create index content_submissions_status_idx on public.content_submissions (status, created_at desc);
alter table public.content_submissions enable row level security;

create policy content_submissions_insert_own on public.content_submissions
  for insert to authenticated
  with check (auth.uid() = submitter_id and status = 'pending');
create policy content_submissions_select_own on public.content_submissions
  for select to authenticated
  using (auth.uid() = submitter_id);
