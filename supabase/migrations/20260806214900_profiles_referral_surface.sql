-- Reconstructed (2026-12-01). The surface that earned a referral sign-up (the
-- ?via= on a referral link). Production got this column by hand; the next
-- migration's function reads it.
alter table public.profiles add column if not exists referral_surface text;

comment on column public.profiles.referral_surface is 'Which share surface produced this referral signup (lesson-milestone, certificate, dashboard, leaderboard). Set from the ?via= param alongside ?ref=. Null for non-referral signups.';
