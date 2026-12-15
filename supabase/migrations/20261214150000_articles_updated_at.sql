-- Articles get a real modified date (2026-12-14).
--
-- The sitemap and each article's JSON-LD used the publish date (`date`) as the
-- modified date, so 52 articles corrected in December still told Google they
-- hadn't changed since summer. This adds `updated_at`, backfills it from what's
-- on record, and keeps it current with a trigger.
--
-- Additive only: nothing is renamed or removed, and the app's reads of
-- `articles` don't change.

alter table public.articles
  add column if not exists updated_at timestamptz;

-- Backfill: the newest of
--   1. its publish date (noon Pacific), or when the row was created if the
--      date can't be read (created_at alone is when it was loaded into the
--      table, not an edit, so it isn't used otherwise),
--   2. the two content backups from Aug 3 and Aug 6, when the live text no
--      longer matches the backup (so the row was edited after it),
--   3. the newest "corrected" entry for the article in the public corrections
--      log (src/lib/corrections.ts), at noon Pacific on the day it was logged.

-- Part 2's backup tables were one-off copies made in production, and no
-- migration creates them. Read them only where they exist, so a fresh
-- database (supabase db reset, a preview branch) runs this file cleanly.
-- PL/pgSQL looks a table up when the statement runs, so a skipped branch
-- never touches a missing one.
create temp table article_backup_edits (id uuid not null, at timestamptz not null);

do $$
begin
  if to_regclass('public.articles_content_backup_seo') is not null then
    insert into article_backup_edits (id, at)
    select b.id, max(b.backed_up_at)
    from public.articles_content_backup_seo b
    join public.articles a on a.id = b.id
    where b.content is distinct from a.content
    group by b.id;
  end if;

  if to_regclass('public.articles_faq_backup_20260806') is not null then
    insert into article_backup_edits (id, at)
    select b.id, max(b.backed_up_at)
    from public.articles_faq_backup_20260806 b
    join public.articles a on a.id = b.id
    where b.content is distinct from a.content
    group by b.id;
  end if;
end
$$;

with log(slug, day) as (
  values
    ('frc-2027-biocore', date '2026-12-09'),
    ('frc-2027-season-calendar', date '2026-12-09'),
    ('frc-advantagescope-guide', date '2026-12-09'),
    ('frc-awards-explained', date '2026-12-08'),
    ('frc-brownout', date '2026-12-06'),
    ('frc-build-season-timeline', date '2026-12-09'),
    ('frc-can-bus', date '2026-12-09'),
    ('frc-code-structure-best-practices', date '2026-12-09'),
    ('frc-control-system-explained', date '2026-12-09'),
    ('frc-ctre-phoenix-ecosystem', date '2026-12-06'),
    ('frc-dashboards-shuffleboard-elastic', date '2026-12-06'),
    ('frc-elevator-arm-design-guide', date '2026-12-09'),
    ('frc-grants', date '2026-12-09'),
    ('frc-impact-award-executive-summary-worksheet', date '2026-12-08'),
    ('frc-inspection-checklist-guide', date '2026-12-09'),
    ('frc-java-vs-python-vs-cpp', date '2026-12-06'),
    ('frc-kit-of-parts-explained', date '2026-12-06'),
    ('frc-led-lights', date '2026-12-08'),
    ('frc-mentor-guide', date '2026-12-09'),
    ('frc-no-robot-code-driver-station-troubleshooting', date '2026-12-06'),
    ('frc-offseason-events', date '2026-12-09'),
    ('frc-offseason-guide', date '2026-12-09'),
    ('frc-onshape-tutorial', date '2026-12-09'),
    ('frc-pdh-power-distribution-hub', date '2026-12-09'),
    ('frc-pit-checklist-competition-packing-list', date '2026-12-06'),
    ('frc-pneumatics-guide', date '2026-12-09'),
    ('frc-preseason-training-plan', date '2026-12-09'),
    ('frc-programming-tutorial', date '2026-12-06'),
    ('frc-radio-networking-guide', date '2026-12-06'),
    ('frc-rev-robotics-ecosystem', date '2026-12-09'),
    ('frc-roborio-guide', date '2026-12-09'),
    ('frc-robot-rules-size-weight', date '2026-12-09'),
    ('frc-scholarships', date '2026-12-09'),
    ('frc-scouting-sheet-template', date '2026-12-09'),
    ('frc-sensors-guide', date '2026-12-06'),
    ('frc-shop-safety-ppe', date '2026-12-08'),
    ('frc-software-tools', date '2026-12-09'),
    ('frc-status-lights-and-error-codes', date '2026-12-09'),
    ('frc-swerve-module-offsets-calibration', date '2026-12-09'),
    ('frc-systemcore', date '2026-12-09'),
    ('frc-team-budget-worksheet', date '2026-12-09'),
    ('frc-team-structure', date '2026-12-09'),
    ('frc-vs-ftc-vs-vex', date '2026-12-09'),
    ('frc-world-championship-explained', date '2026-11-30'),
    ('frc-wpilib-deploy-troubleshooting', date '2026-12-09'),
    ('frc-wpilib-installation-guide', date '2026-12-06'),
    ('how-to-start-an-frc-team', date '2026-12-09'),
    ('how-to-win-the-impact-award', date '2026-12-08'),
    ('how-to-wire-an-frc-robot', date '2026-12-06'),
    ('joining-your-first-frc-team', date '2026-12-09'),
    ('what-happens-at-frc-kickoff', date '2026-12-09'),
    ('what-is-frc', date '2026-12-09')
),
logged as (
  select slug, max(day) as day from log group by slug
),
backups as (
  select id, max(at) as at from article_backup_edits group by id
)
update public.articles a
set updated_at = greatest(
  case
    when a.date ~ '^\d{4}-\d{2}-\d{2}$'
      then (a.date::date + time '12:00') at time zone 'America/Los_Angeles'
    else a.created_at
  end,
  backups.at,
  (logged.day + time '12:00') at time zone 'America/Los_Angeles'
)
from public.articles a2
left join backups on backups.id = a2.id
left join logged on logged.slug = a2.slug
where a2.id = a.id
  and a.updated_at is null;

drop table article_backup_edits;

alter table public.articles
  alter column updated_at set default now(),
  alter column updated_at set not null;

-- Moves only when what a reader sees changes: the text, title, description or
-- keywords. A sort_order or read_mins tweak isn't an edit. Setting updated_at
-- by hand (a correction to the stamp itself) is kept.
create or replace function public.articles_touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (new.content, new.title, new.description, new.keywords)
     is distinct from (old.content, old.title, old.description, old.keywords)
     and new.updated_at is not distinct from old.updated_at then
    new.updated_at = now();
  end if;
  return new;
end;
$$;

drop trigger if exists articles_touch_updated_at on public.articles;
create trigger articles_touch_updated_at
  before update on public.articles
  for each row execute function public.articles_touch_updated_at();
