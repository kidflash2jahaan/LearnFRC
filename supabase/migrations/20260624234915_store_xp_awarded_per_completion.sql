-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260624234915) on 2026-12-01.

-- Record the XP actually granted for each lesson completion so the weekly
-- leaderboard can sum real earned XP (with the streak multiplier) instead of
-- naively doing lessons*10. Existing rows default to 10 (the historical flat
-- rate before the multiplier launched), which is accurate for them.
alter table public.lesson_progress
  add column if not exists xp_awarded int not null default 10;

-- Completion trigger: compute the streak-scaled award, apply it to the user's
-- cumulative XP AND stamp it on the row.
create or replace function public.handle_lesson_completed()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_streak int;
  v_award int;
begin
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

  v_award := 10 + least(10, greatest(0, coalesce(v_streak, 1) - 1));

  update public.profiles set xp = xp + v_award where id = new.user_id;
  update public.lesson_progress set xp_awarded = v_award
    where user_id = new.user_id and lesson_id = new.lesson_id;
  return new;
end;
$function$;

-- Uncomplete trigger: subtract exactly what was awarded (not a flat 10), so XP
-- stays consistent if a multiplier-boosted lesson is un-completed.
create or replace function public.handle_lesson_uncompleted()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  update public.profiles
    set xp = greatest(0, xp - coalesce(old.xp_awarded, 10))
    where id = old.user_id;
  return old;
end;
$function$;
