-- ============================================================================
-- GUEST CONVERSIONS: how many guests became accounts, and what they brought.
--
-- 400 guests hold 1,722 lesson completions, and until now nothing recorded
-- the moment one of them signed up and carried their lessons over:
-- migrateGuestProgress (src/lib/app/guest.ts) deletes the guest rows once
-- they're in the account, so the only trace of a conversion was a burst of
-- lesson_progress rows with old dates. This table keeps one row per migration
-- that found guest lessons, written by that function for the website and the
-- app alike.
--
-- NO VISITOR ID, ON PURPOSE. A row is (account, counts, when), never the
-- anonymous lf_vid the lessons were saved under. Keeping that id next to the
-- account would be the join funnel_events rule 3 forbids: it would tie the
-- account to every visitor-keyed funnel_events row (and the old page_views
-- rows) from before signup. Counting conversions doesn't need it.
--
-- An earlier draft of this file had a `visitor` column and was applied to the
-- live database on 2026-12-14 while the table was still empty. The drops at
-- the bottom take it back out, so running this file again converges.
--
-- Locks, the same as the other guest tables:
--   - service role only: RLS on with no policies, every grant revoked
--   - user_id cascades from auth.users, so deleting an account deletes its rows
--
-- One row per migration: a second pass (lessons re-saved after the first one
-- missed them) adds a second row, so sum the counts.
--
-- Useful reads:
--   conversions per week
--     select date_trunc('week', converted_at), count(distinct user_id)
--     from guest_conversions group by 1 order by 1;
--   brand-new accounts vs existing ones signing in on a guest browser
--     select (p.created_at > c.converted_at - interval '1 hour') as new_account,
--            count(*), sum(c.lessons_moved)
--     from guest_conversions c join profiles p on p.id = c.user_id group by 1;
-- ============================================================================

create table if not exists public.guest_conversions (
  id            bigint generated always as identity primary key,
  user_id       uuid        not null references auth.users(id) on delete cascade,
  -- Distinct lessons the server held for the guest when it migrated.
  guest_lessons integer     not null default 0,
  -- lesson_progress rows this migration inserted. Lower than guest_lessons
  -- when the account already had some of those lessons.
  lessons_moved integer     not null default 0,
  converted_at  timestamptz not null default now(),

  constraint guest_conversions_counts_chk
    check (guest_lessons >= 0 and lessons_moved >= 0)
);

create index if not exists guest_conversions_user_idx
  on public.guest_conversions (user_id);
create index if not exists guest_conversions_converted_idx
  on public.guest_conversions (converted_at desc);

-- The first draft's visitor column (its index and length check go with it).
drop index if exists public.guest_conversions_visitor_idx;
alter table public.guest_conversions drop column if exists visitor;

comment on table public.guest_conversions is
  'One row per guest-to-account migration: account, lessons found and moved, when. Never the anonymous visitor id. Service role only; cascades with the account.';

alter table public.guest_conversions enable row level security;
revoke all on public.guest_conversions from anon, authenticated;
