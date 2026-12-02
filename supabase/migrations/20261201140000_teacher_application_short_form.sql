-- Teacher applications, the short form (Dec 1, form_version 3). The form no
-- longer asks "What you personally worked on" (experience) or for a class
-- plan (sample_plan), so those two stop being NOT NULL: a short-form row
-- leaves them null. Older rows keep every answer they have.
--
-- Nothing is dropped, renamed or retyped. topics stays NOT NULL (the short
-- form fills it with the idea the applicant explains) and topic_ids keeps its
-- '{}' default. RLS doesn't change: teacher_applications is service role
-- only (20261109120000_live_classes.sql). Re-runnable.

alter table public.teacher_applications
  alter column experience drop not null,
  alter column sample_plan drop not null;
