-- Stop solving a quiz by changing one answer at a time (2026-12-15).
--
-- A miss used to always say how many answers were right, and the wait capped at
-- 30 seconds, so a quiz could be solved by changing one answer per check and
-- watching the count (one account did 17 checks in 10 minutes on one lesson).
-- Now:
--   - the first two misses in a row still say how many were right; from the
--     third on, `correct` comes back null and the count is left out;
--   - the wait after each miss in a row is 10 s, 20 s, 2 min, 5 min, then
--     15 min for every miss after that;
--   - a streak is misses with no pass between them in the last 24 hours, so
--     coming back the next day starts fresh;
--   - guests: three misses in a row from one network on one lesson within an
--     hour also hide the count, so a new visitor id doesn't bring it back
--     within the hour. The network wait itself is unchanged (five misses in a
--     row within 10 minutes, 10 then 20 seconds), so a classroom behind one
--     address isn't made to wait. That's a trade: a guest who keeps minting
--     new visitor ids skips the long waits and sees a count twice an hour.
--   - signing in no longer deletes a guest's check log; migrate-guest moves
--     it to the account with its network hash (src/lib/app/guest.ts), so it
--     keeps counting for the account and the network. The network scan below
--     therefore reads every row with that hash, not just guest rows, and gets
--     an index to match.
-- quiz_checks still logs the real count.

create index if not exists quiz_checks_net_any_lesson_idx
  on public.quiz_checks (net, lesson_id, created_at desc)
  where net is not null;
drop index if exists public.quiz_checks_net_lesson_idx;

create or replace function public.quiz_miss_wait(p_misses int)
returns int
language sql
immutable
set search_path = public
as $$
  select case
    when p_misses <= 0 then 0
    when p_misses = 1 then 10
    when p_misses = 2 then 20
    when p_misses = 3 then 120
    when p_misses = 4 then 300
    else 900
  end;
$$;

revoke all on function public.quiz_miss_wait(int) from public, anon, authenticated;
grant execute on function public.quiz_miss_wait(int) to service_role;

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
  v_net_streak int := 0;
  v_row record;
  v_left numeric := 0;
  v_passed boolean;
  v_hide boolean;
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

  perform pg_advisory_xact_lock(
    hashtextextended(coalesce('u:' || p_user::text, 'v:' || p_visitor) || ':' || p_lesson::text, 0)
  );
  if p_user is null and p_net is not null then
    perform pg_advisory_xact_lock(hashtextextended('n:' || p_net || ':' || p_lesson::text, 0));
  end if;

  -- This person's misses in a row on this lesson in the last 24 hours.
  for v_row in
    select q.passed, q.created_at
    from public.quiz_checks q
    where q.lesson_id = p_lesson
      and q.created_at > clock_timestamp() - interval '24 hours'
      and (
        (p_user is not null and q.user_id = p_user)
        or (p_user is null and q.user_id is null and q.visitor = p_visitor)
      )
    order by q.created_at desc
    limit 12
  loop
    exit when v_row.passed;
    if v_last_at is null then v_last_at := v_row.created_at; end if;
    v_misses := v_misses + 1;
  end loop;

  if v_misses > 0 then
    v_left := public.quiz_miss_wait(v_misses) - extract(epoch from (clock_timestamp() - v_last_at));
  end if;

  -- Guests on one network: misses in a row in the last hour (for hiding the
  -- count), and the ones in the last 10 minutes (for the network wait). Newest
  -- first, so the last-10-minutes rows are the leading ones.
  if p_user is null and p_net is not null then
    for v_row in
      select q.passed, q.created_at
      from public.quiz_checks q
      where q.lesson_id = p_lesson
        and q.net = p_net
        and q.created_at > clock_timestamp() - interval '60 minutes'
      order by q.created_at desc
      limit 12
    loop
      exit when v_row.passed;
      v_net_streak := v_net_streak + 1;
      if v_row.created_at > clock_timestamp() - interval '10 minutes' then
        if v_net_last_at is null then v_net_last_at := v_row.created_at; end if;
        v_net_misses := v_net_misses + 1;
      end if;
    end loop;
    if v_net_misses >= 5 then
      v_left := greatest(
        v_left,
        least(20, 10 * (v_net_misses - 4)) - extract(epoch from (clock_timestamp() - v_net_last_at))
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
    -- This miss is number v_misses + 1 in a row (v_net_streak + 1 on the network).
    v_hide := v_misses + 1 >= 3
      or (p_user is null and p_net is not null and v_net_streak + 1 >= 3);
    return query select
      'missed'::text,
      case when v_hide then null::int else v_correct end,
      v_total,
      greatest(
        public.quiz_miss_wait(v_misses + 1),
        case when p_user is null and p_net is not null and v_net_misses + 1 >= 5
             then least(20, 10 * (v_net_misses + 1 - 4)) else 0 end
      ),
      null::jsonb;
  end if;
end;
$$;

revoke all on function public.grade_quiz_check(uuid, uuid, text, int[], text, text) from public, anon, authenticated;
grant execute on function public.grade_quiz_check(uuid, uuid, text, int[], text, text) to service_role;
