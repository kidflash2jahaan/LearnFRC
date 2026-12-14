-- Server-side quiz grading with a logged, rate-limited check.
--
-- Every "Check my answers" (website, app, and any completion that carries
-- answers) goes through grade_quiz_check(). It grades against lessons.quiz,
-- logs the attempt in quiz_checks, and refuses a new check while the wait
-- after a miss is still running. The lock makes the wait hold even when many
-- requests arrive at once, so a script can't fire every answer combination in
-- parallel before the first miss is logged.
--
-- The wait after a miss is 10 seconds, then 20, then 30 (the cap) for each
-- further miss in a row. A pass resets it.

create table if not exists public.quiz_checks (
  id bigint generated always as identity primary key,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  visitor text,
  answers smallint[] not null,
  correct smallint not null,
  total smallint not null,
  passed boolean not null,
  source text not null,
  created_at timestamptz not null default now(),
  constraint quiz_checks_identity check (user_id is not null or (visitor is not null and visitor <> ''))
);

create index if not exists quiz_checks_user_lesson_idx
  on public.quiz_checks (user_id, lesson_id, created_at desc) where user_id is not null;
create index if not exists quiz_checks_visitor_lesson_idx
  on public.quiz_checks (visitor, lesson_id, created_at desc) where user_id is null;
create index if not exists quiz_checks_created_idx on public.quiz_checks (created_at desc);

-- Service role only: no policies, and no grants to the public roles.
alter table public.quiz_checks enable row level security;
revoke all on public.quiz_checks from anon, authenticated;

create or replace function public.grade_quiz_check(
  p_lesson uuid,
  p_user uuid,
  p_visitor text,
  p_answers int[],
  p_source text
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
  v_row record;
  v_wait int;
  v_elapsed numeric;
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

  -- One check at a time per person per lesson.
  perform pg_advisory_xact_lock(
    hashtextextended(coalesce('u:' || p_user::text, 'v:' || p_visitor) || ':' || p_lesson::text, 0)
  );

  -- Misses in a row since the last pass (the newest first).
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
    v_elapsed := extract(epoch from (clock_timestamp() - v_last_at));
    if v_elapsed < v_wait then
      return query select 'wait'::text, 0, v_total, greatest(1, ceil(v_wait - v_elapsed)::int), null::jsonb;
      return;
    end if;
  end if;

  for i in 0 .. v_total - 1 loop
    if p_answers[i + 1] is not null
       and (v_quiz -> i ->> 'answer') ~ '^[0-9]+$'
       and p_answers[i + 1] = (v_quiz -> i ->> 'answer')::int then
      v_correct := v_correct + 1;
    end if;
  end loop;
  v_passed := v_correct = v_total;

  insert into public.quiz_checks (lesson_id, user_id, visitor, answers, correct, total, passed, source, created_at)
  values (
    p_lesson,
    p_user,
    case when p_user is null then p_visitor else null end,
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
    return query select 'missed'::text, v_correct, v_total, least(30, 10 * (v_misses + 1)), null::jsonb;
  end if;
end;
$$;

revoke all on function public.grade_quiz_check(uuid, uuid, text, int[], text) from public, anon, authenticated;
grant execute on function public.grade_quiz_check(uuid, uuid, text, int[], text) to service_role;
