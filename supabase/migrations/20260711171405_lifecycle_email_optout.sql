-- Copied word for word from production's migration history
-- (supabase_migrations.schema_migrations, version 20260711171405) on 2026-12-01.

-- Opt-out lifecycle email: everyone is "in" by default (email_opt_in = true);
-- unsubscribe sets it false. unsubscribe_token powers a no-login one-click
-- unsubscribe link (CAN-SPAM). last_lifecycle_email_at throttles sends per user.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_opt_in boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS unsubscribe_token uuid NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS last_lifecycle_email_at timestamptz;

CREATE INDEX IF NOT EXISTS profiles_unsubscribe_token_idx
  ON public.profiles (unsubscribe_token);

NOTIFY pgrst, 'reload schema';
