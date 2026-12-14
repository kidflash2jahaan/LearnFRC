-- Hardening after the quiz check review (2026-12-13).
--
-- 1. Close the direct writes. Any signed-in account could INSERT its own
--    lesson_progress rows (and so collect XP from the on_lesson_completed
--    trigger) or its own user_achievements rows straight through the REST API,
--    skipping the quiz check, the wait and every rate limit. Both the website
--    and the app write these tables with the service role only
--    (recordCompletion, migrateGuestProgress, awardAchievements), so the
--    policies and grants go. Deleting your own lesson_progress row (marking a
--    lesson not done) stays.
drop policy if exists lp_insert_own on public.lesson_progress;
revoke insert, update on public.lesson_progress from anon, authenticated;

drop policy if exists ua_insert_own on public.user_achievements;
revoke insert, update, delete on public.user_achievements from anon, authenticated;

-- 2. A wait guests can't dodge by minting new visitor ids. Each check from a
--    signed-out reader also records `net`, a salted hash of the network address
--    (never the address itself). Three misses in a row on the same lesson from
--    one network, with no pass in between and within 15 minutes, start a wait for
--    every guest on that network: 10 seconds, then 20, then 30. A classroom of
--    real learners passes often enough that it rarely builds up.
alter table public.quiz_checks add column if not exists net text;
create index if not exists quiz_checks_net_lesson_idx
  on public.quiz_checks (net, lesson_id, created_at desc) where user_id is null and net is not null;

drop function if exists public.grade_quiz_check(uuid, uuid, text, int[], text);

create or replace function public.grade_quiz_check(
  p_lesson uuid,
  p_user uuid,
  p_visitor text,
  p_answers int[],
  p_source text,
  p_net text default null
)
returns table (status text, correct int, total int, retry_after int, explanations jsonb)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_quiz jsonb;
  v_total int;
  v_correct int := 0;
  v_misses int := 0;
  v_last_at timestamptz;
  v_net_misses int := 0;
  v_net_last_at timestamptz;
  v_row record;
  v_wait int := 0;
  v_left numeric := 0;
  v_passed boolean;
  i int;
begin
  if p_user is null and (p_visitor is null or p_visitor = '') then
    raise exception 'grade_quiz_check needs a user or a visitor';
  end if;

  select l.quiz into v_quiz from public.lessons l where l.id = p_lesson;
  if not found then
    return query select 'not_found'::text, 0, 0, 0, null::jsonb;
    return;
  end if;

  v_total := case when jsonb_typeof(v_quiz) = 'array' then jsonb_array_length(v_quiz) else 0 end;
  if v_total = 0 then
    return query select 'no_quiz'::text, 0, 0, 0, null::jsonb;
    return;
  end if;

  if p_answers is null
     or coalesce(array_length(p_answers, 1), 0) <> v_total
     or exists (select 1 from unnest(p_answers) a where a is null or a < 0 or a > 31) then
    return query select 'invalid'::text, 0, v_total, 0, null::jsonb;
    return;
  end if;

  -- One check at a time per person per lesson, and per guest network per lesson.
  perform pg_advisory_xact_lock(
    hashtextextended(coalesce('u:' || p_user::text, 'v:' || p_visitor) || ':' || p_lesson::text, 0)
  );
  if p_user is null and p_net is not null then
    perform pg_advisory_xact_lock(hashtextextended('n:' || p_net || ':' || p_lesson::text, 0));
  end if;

  -- Misses in a row since the last pass, for this person (newest first).
  for v_row in
    select q.passed, q.created_at
    from public.quiz_checks q
    where q.lesson_id = p_lesson
      and (
        (p_user is not null and q.user_id = p_user)
        or (p_user is null and q.user_id is null and q.visitor = p_visitor)
      )
    order by q.created_at desc
    limit 10
  loop
    exit when v_row.passed;
    if v_last_at is null then v_last_at := v_row.created_at; end if;
    v_misses := v_misses + 1;
  end loop;

  if v_misses > 0 then
    v_wait := least(30, 10 * v_misses);
    v_left := v_wait - extract(epoch from (clock_timestamp() - v_last_at));
  end if;

  -- Guests: misses in a row from this network on this lesson in the last 15 minutes.
  if p_user is null and p_net is not null then
    for v_row in
      select q.passed, q.created_at
      from public.quiz_checks q
      where q.lesson_id = p_lesson
        and q.user_id is null
        and q.net = p_net
        and q.created_at > clock_timestamp() - interval '15 minutes'
      order by q.created_at desc
      limit 10
    loop
      exit when v_row.passed;
      if v_net_last_at is null then v_net_last_at := v_row.created_at; end if;
      v_net_misses := v_net_misses + 1;
    end loop;
    if v_net_misses >= 3 then
      v_left := greatest(
        v_left,
        least(30, 10 * (v_net_misses - 2)) - extract(epoch from (clock_timestamp() - v_net_last_at))
      );
    end if;
  end if;

  if v_left > 0 then
    return query select 'wait'::text, 0, v_total, greatest(1, ceil(v_left)::int), null::jsonb;
    return;
  end if;

  for i in 0 .. v_total - 1 loop
    if p_answers[i + 1] is not null
       and (v_quiz -> i ->> 'answer') ~ '^[0-9]+$'
       and p_answers[i + 1] = (v_quiz -> i ->> 'answer')::int then
      v_correct := v_correct + 1;
    end if;
  end loop;
  v_passed := v_correct = v_total;

  insert into public.quiz_checks (lesson_id, user_id, visitor, net, answers, correct, total, passed, source, created_at)
  values (
    p_lesson,
    p_user,
    case when p_user is null then p_visitor else null end,
    case when p_user is null then left(p_net, 64) else null end,
    p_answers::smallint[],
    v_correct,
    v_total,
    v_passed,
    left(coalesce(p_source, 'unknown'), 32),
    clock_timestamp()
  );

  if v_passed then
    return query select
      'passed'::text,
      v_correct,
      v_total,
      0,
      (select coalesce(jsonb_agg(coalesce(e ->> 'explanation', '') order by n), '[]'::jsonb)
         from jsonb_array_elements(v_quiz) with ordinality as t(e, n));
  else
    return query select
      'missed'::text,
      v_correct,
      v_total,
      greatest(
        least(30, 10 * (v_misses + 1)),
        case when p_user is null and p_net is not null and v_net_misses + 1 >= 3
             then least(30, 10 * (v_net_misses + 1 - 2)) else 0 end
      ),
      null::jsonb;
  end if;
end;
$$;

revoke all on function public.grade_quiz_check(uuid, uuid, text, int[], text, text) from public, anon, authenticated;
grant execute on function public.grade_quiz_check(uuid, uuid, text, int[], text, text) to service_role;

-- 3. Keep the log 90 days. Called from the daily /api/snapshot cron.
create or replace function public.prune_quiz_checks()
returns int
language sql
security definer
set search_path = public
as $$
  with gone as (
    delete from public.quiz_checks where created_at < now() - interval '90 days' returning 1
  )
  select count(*)::int from gone;
$$;

revoke all on function public.prune_quiz_checks() from public, anon, authenticated;
grant execute on function public.prune_quiz_checks() to service_role;
