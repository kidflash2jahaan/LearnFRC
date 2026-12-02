-- Reconstructed from production (2026-12-01). The "checked against primary
-- sources" record on each lesson. Production got these columns by hand, before
-- lessons.youtube_id. The site no longer shows the mark, but the columns are
-- still there and the app's catalog reads may name them.
alter table public.lessons
  add column if not exists verified_at timestamptz,
  add column if not exists verified_by text,
  add column if not exists verified_note text,
  add column if not exists verified_sources text[];

create index if not exists lessons_verified_at_idx
  on public.lessons (verified_at) where verified_at is not null;

comment on column public.lessons.verified_at is 'When a human last checked this lesson line by line against primary sources. NULL means not yet checked, which is the honest default and must never be presented as checked.';
comment on column public.lessons.verified_by is 'Who did the check, as a display name. Free text rather than a user id because community verifiers may not hold accounts, and because the name is the point: an unattributed claim is not a check.';
comment on column public.lessons.verified_note is 'Optional one line on what was corrected, so the badge is falsifiable rather than decorative.';
comment on column public.lessons.verified_sources is 'The primary sources actually consulted for THIS lesson during the check.';
