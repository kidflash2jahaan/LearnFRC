-- Newsletter list: service role only (2026-12-14).
--
-- THE BUG
-- The signup form wrote with the visitor's anon client:
--   upsert({ email }, { onConflict: "email", ignoreDuplicates: true })
-- which PostgREST sends as INSERT ... ON CONFLICT (email) DO NOTHING. Under
-- RLS, Postgres has to be allowed to SELECT existing rows to check that
-- conflict, and this table only ever had an INSERT policy, so every signup
-- since June 2026 failed with 42501 ("new row violates row-level security
-- policy") and the table stayed at 0 rows. The same missing SELECT made
-- isEmailSubscribed() always count 0.
--
-- THE FIX
-- The server action (src/app/actions/subscribe.ts) now validates, rate-limits
-- and then writes with the service role (src/lib/newsletter.ts). Nothing else
-- needs the public roles here, so they lose access entirely: the old
-- `with check (true)` policy let anyone with the public anon key add any
-- address straight through /rest/v1, skipping the rate limits. RLS stays on,
-- with no policies, as a second layer if a grant ever comes back.

drop policy if exists "subscribers_insert" on public.subscribers;
revoke all on public.subscribers from anon, authenticated;
