-- Reconstructed from production (2026-12-01). The IP an account signed up
-- from, used by the ban tools (src/lib/app/admin-reports.ts) and the progress
-- scan. Production got this column by hand. No API role can read it: profiles
-- only grants column-level access, and this column isn't in that list.
alter table public.profiles add column if not exists signup_ip text;
