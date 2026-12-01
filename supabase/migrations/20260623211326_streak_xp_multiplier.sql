-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260623211326) on 2026-12-01.

-- Lesson XP now scales with the user's current daily streak: base 10 XP plus
-- 1 per streak-day, capped at 20 XP per lesson (max 2x). Keeps it modest.
create or replace function public.handle_lesson_completed()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_streak int;
begin
  -- Count consecutive days (ending today) with at least one completion.
  with days as (
    select distinct completed_at::date as d
    from public.lesson_progress
    where user_id = new.user_id
  ),
  ranked as (
    select d, row_number() over (order by d desc) as rn from days
  )
  select count(*) into v_streak
  from ranked
  where d = current_date - (rn - 1)::int;

  update public.profiles
    set xp = xp + (10 + least(10, greatest(0, coalesce(v_streak, 1) - 1)))
    where id = new.user_id;
  return new;
end;
$function$;
