-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260705015542) on 2026-12-01.

-- Community "suggest an edit" system (GitHub-PR-style) for lesson content.
-- Logged-in users submit a proposed new version; an admin accepts (applies to
-- lessons.content) or rejects. original_content is snapshotted at submit time
-- so the admin sees a true diff and can spot if the lesson changed since.
create table public.content_edits (
  id uuid primary key default gen_random_uuid(),
  content_type text not null default 'lesson' check (content_type in ('lesson')),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  editor_id uuid not null references auth.users(id) on delete cascade,
  original_content text not null,
  proposed_content text not null,
  note text,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);
create index content_edits_status_idx on public.content_edits (status, created_at desc);
create index content_edits_editor_idx on public.content_edits (editor_id);

alter table public.content_edits enable row level security;

-- A signed-in user may submit a pending edit attributed to themselves.
create policy content_edits_insert_own on public.content_edits
  for insert to authenticated
  with check (auth.uid() = editor_id and status = 'pending');

-- Users can see the status of their own submissions. Admins read everything
-- through the service-role client (admin is email-based, not a DB role), and
-- accept/reject also runs service-role, so no user UPDATE/DELETE policy exists.
create policy content_edits_select_own on public.content_edits
  for select to authenticated
  using (auth.uid() = editor_id);
