-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260619174715) on 2026-12-01.

-- keep profiles.updated_at fresh
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- create a profile row when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, username, avatar_url, team_number)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    nullif(new.raw_user_meta_data->>'username',''),
    new.raw_user_meta_data->>'avatar_url',
    nullif(new.raw_user_meta_data->>'team_number','')::int
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- award XP on lesson completion
create or replace function public.handle_lesson_completed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set xp = xp + 10 where id = new.user_id;
  return new;
end;
$$;

create trigger on_lesson_completed
after insert on public.lesson_progress
for each row execute function public.handle_lesson_completed();

-- remove XP when a lesson is un-completed
create or replace function public.handle_lesson_uncompleted()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set xp = greatest(0, xp - 10) where id = old.user_id;
  return old;
end;
$$;

create trigger on_lesson_uncompleted
after delete on public.lesson_progress
for each row execute function public.handle_lesson_uncompleted();
