-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260619174700) on 2026-12-01.

-- Profiles (extends auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  full_name text,
  avatar_url text,
  team_number integer,
  bio text,
  role text not null default 'student' check (role in ('student','mentor','alum','coach','other')),
  xp integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Departments (FRC branches)
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  tagline text,
  description text,
  difficulty text,
  estimated_hours numeric,
  what_youll_learn jsonb not null default '[]'::jsonb,
  prerequisites jsonb not null default '[]'::jsonb,
  tools jsonb not null default '[]'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  accent text not null default 'blue',
  icon text not null default 'BookOpen',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- Modules
create table public.modules (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete cascade,
  slug text not null,
  title text not null,
  overview text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (department_id, slug)
);

-- Lessons
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules(id) on delete cascade,
  slug text not null,
  title text not null,
  summary text,
  content text not null default '',
  key_takeaways jsonb not null default '[]'::jsonb,
  resources jsonb not null default '[]'::jsonb,
  estimated_minutes integer not null default 10,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (module_id, slug)
);

-- Lesson completion progress
create table public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);

-- Bookmarks
create table public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);

-- Achievement catalog
create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null,
  icon text not null default 'Award',
  criteria jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0
);

-- Earned achievements
create table public.user_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  earned_at timestamptz not null default now(),
  unique (user_id, achievement_id)
);

create index idx_modules_department on public.modules (department_id);
create index idx_lessons_module on public.lessons (module_id);
create index idx_lesson_progress_user on public.lesson_progress (user_id);
create index idx_lesson_progress_lesson on public.lesson_progress (lesson_id);
create index idx_bookmarks_user on public.bookmarks (user_id);
create index idx_user_achievements_user on public.user_achievements (user_id);
