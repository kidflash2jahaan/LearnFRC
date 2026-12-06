-- Class reminder emails: 24 hours and 1 hour before a scheduled class starts,
-- to every enrolled student and to the teacher (classes-design.md 6.9, step 0
-- of the sweep). src/lib/classes/reminders.ts sends them from the 5-minute
-- sweep, and src/lib/classes/reminder-rules.ts decides which are due.
--
-- ONE ROW PER REMINDER, CLAIMED BEFORE IT'S SENT. The sweep inserts the row
-- first (insert ... on conflict do nothing returning) and sends only when the
-- insert went in, so two overlapping sweeps can never both send one. The row
-- is 'sending' from the claim until Resend answers, then 'sent' or 'failed'.
-- A failed one is claimed again on a later sweep (status and attempts must
-- still match what the sweep read, so only one sweep wins), up to 5 attempts,
-- and only while that reminder is still due. A 'sent' row is never touched
-- again.
--
-- KEYED ON THE SCHEDULED START. The key is (class, person, kind, starts_at),
-- so a class moved to a new time gets fresh reminders for the new time, and
-- rows for the old time can't hold them back.
--
-- WHO READS IT. Only the sweep, with the service role. RLS on with no
-- policies and `revoke all` from anon and authenticated, like every other
-- class table (20261109120000_live_classes.sql). No email address is stored.
--
-- ADDITIVE AND RE-RUNNABLE: a new table, guarded with if not exists. Rows go
-- with their class or their account (on delete cascade).

create table if not exists public.class_reminders (
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('24h', '1h')),
  -- The class's starts_at when the reminder was claimed.
  starts_at timestamptz not null,
  role text not null check (role in ('student', 'teacher')),
  status text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  attempts smallint not null default 1 check (attempts >= 1),
  claimed_at timestamptz not null default now(),
  sent_at timestamptz,
  last_error text,
  primary key (class_id, user_id, kind, starts_at)
);

create index if not exists class_reminders_user_idx on public.class_reminders (user_id);

alter table public.class_reminders enable row level security;
revoke all on table public.class_reminders from anon, authenticated;
