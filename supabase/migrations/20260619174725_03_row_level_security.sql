-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260619174725) on 2026-12-01.

alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.bookmarks enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;

-- Public content is readable by everyone (incl. anon)
create policy "departments_read" on public.departments for select using (true);
create policy "modules_read" on public.modules for select using (true);
create policy "lessons_read" on public.lessons for select using (true);
create policy "achievements_read" on public.achievements for select using (true);

-- Profiles: world-readable (leaderboard / public profile), writable only by owner
create policy "profiles_read" on public.profiles for select using (true);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Lesson progress: private to the owner
create policy "lp_select_own" on public.lesson_progress for select using (auth.uid() = user_id);
create policy "lp_insert_own" on public.lesson_progress for insert with check (auth.uid() = user_id);
create policy "lp_delete_own" on public.lesson_progress for delete using (auth.uid() = user_id);

-- Bookmarks: private to the owner
create policy "bm_select_own" on public.bookmarks for select using (auth.uid() = user_id);
create policy "bm_insert_own" on public.bookmarks for insert with check (auth.uid() = user_id);
create policy "bm_delete_own" on public.bookmarks for delete using (auth.uid() = user_id);

-- Earned achievements: world-readable (shown on profiles), insertable by owner
create policy "ua_select" on public.user_achievements for select using (true);
create policy "ua_insert_own" on public.user_achievements for insert with check (auth.uid() = user_id);
