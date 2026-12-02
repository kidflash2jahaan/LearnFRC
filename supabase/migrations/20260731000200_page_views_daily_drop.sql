-- Reconstructed (2026-12-01). The next migration changes what
-- page_views_daily returns (it adds a visitors column), and Postgres can't
-- change a function's return type in place. Production had the old version
-- dropped by hand first, so this does the same.
drop function if exists public.page_views_daily(integer);
