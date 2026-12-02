-- Students confirm a parent or guardian knows, instead of giving their email
-- (decided Dec 1).
--
-- WHAT CHANGES. A student 13 to 17 no longer gives a parent or guardian's
-- email to join live classes. On /classes/ready, after the age question, they
-- tick one box ("My parent or guardian knows I'm taking live LearnFRC
-- classes, and that every class is recorded and reviewed."). Ticking it is a
-- class_consents row of the new kind 'parent_attestation': who, when, the
-- wording's version (PARENT_ATTESTATION_VERSION in src/lib/classes/notice.ts),
-- the HMAC of their IP (the same ip_hash every classes table keeps) and their
-- user agent. class_id is null: it isn't about one class.
--
-- Teachers are unchanged: scheduling and teaching still need a parent's OK by
-- email (class_parent_consents, status 'agreed'). The rule is
-- parentStanding in src/lib/classes/eligibility-rules.ts.
--
-- REVOKING. LearnFRC staff can revoke an attestation from /admin/classes,
-- like a parent OK: revoked_at and revoked_by are set, and the student can't
-- join again (eligibility answers parent_declined) or tick the box again. A
-- parent OK by email still counts for them.
--
-- THE CHAT. is_class_member() counts a student whose attestation stands the
-- same as one with a parent's OK, and mirrors the rule: a parent's OK always
-- counts; otherwise a revoked attestation, or a parent who said no (or whose
-- OK staff withdrew) as their latest answer, keeps them out.
--
-- RLS. class_consents keeps RLS on with no policies and no grants to anon or
-- authenticated (restated below): only the service role reads or writes it.
--
-- RE-RUNNABLE: every statement checks or replaces.

-- 1. The new kind.
alter table public.class_consents drop constraint if exists class_consents_kind_check;
alter table public.class_consents
  add constraint class_consents_kind_check
  check (kind in ('recording_notice', 'teacher_code', 'parent_attestation'));

-- 2. Revoking (attestations only).
alter table public.class_consents add column if not exists revoked_at timestamptz;
alter table public.class_consents
  add column if not exists revoked_by uuid references auth.users(id) on delete set null;

alter table public.class_consents drop constraint if exists class_consents_revoked_kind_check;
alter table public.class_consents
  add constraint class_consents_revoked_kind_check
  check ((revoked_at is null and revoked_by is null) or kind = 'parent_attestation');

-- 3. At most one standing attestation per account, so a double submit can't
-- leave two.
create unique index if not exists class_consents_one_attestation_idx
  on public.class_consents (user_id)
  where kind = 'parent_attestation' and revoked_at is null;

-- 4. Locked down, as before.
alter table public.class_consents enable row level security;
revoke all on table public.class_consents from anon, authenticated;

-- 5. The chat's read policy.
create or replace function public.is_class_member(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.class_participants p
    where p.class_id = p_class_id
      and p.user_id = (select auth.uid())
      and p.revoked_at is null
      and (
        p.role <> 'student'
        or (
          exists (
            select 1 from public.class_enrollments e
            where e.class_id = p.class_id
              and e.user_id = p.user_id
              and e.status = 'enrolled'
          )
          and (
            exists (
              select 1 from public.class_parent_consents c
              where c.student_id = p.user_id
                and c.status = 'agreed'
            )
            or (
              exists (
                select 1 from public.class_consents a
                where a.user_id = p.user_id
                  and a.kind = 'parent_attestation'
                  and a.revoked_at is null
              )
              and not exists (
                select 1 from public.class_consents a
                where a.user_id = p.user_id
                  and a.kind = 'parent_attestation'
                  and a.revoked_at is not null
              )
              and coalesce((
                select c.status from public.class_parent_consents c
                where c.student_id = p.user_id
                order by c.sent_at desc
                limit 1
              ), '') not in ('declined', 'revoked')
            )
          )
        )
      )
  );
$$;

revoke all on function public.is_class_member(uuid) from public, anon;
grant execute on function public.is_class_member(uuid) to authenticated;
