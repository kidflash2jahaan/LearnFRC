-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260620191147) on 2026-12-01.

create table if not exists public.rate_limit_hits (
  id bigint generated always as identity primary key,
  bucket text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_limit_hits_bucket_time_idx
  on public.rate_limit_hits (bucket, created_at);
alter table public.rate_limit_hits enable row level security;
-- No policies: only the SECURITY DEFINER function (or service role) may touch it.

create or replace function public.check_rate_limit(
  p_bucket text, p_max int, p_window_seconds int
) returns boolean
language plpgsql security definer set search_path = public as $$
declare cnt int;
begin
  delete from public.rate_limit_hits where created_at < now() - interval '1 day';
  select count(*) into cnt from public.rate_limit_hits
    where bucket = p_bucket
      and created_at > now() - make_interval(secs => p_window_seconds);
  if cnt >= p_max then return false; end if;
  insert into public.rate_limit_hits (bucket) values (p_bucket);
  return true;
end;
$$;
grant execute on function public.check_rate_limit(text, int, int) to anon, authenticated;
