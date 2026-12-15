-- Newsletter list: a way off it, and a record of what each address got
-- (2026-12-14).
--
-- unsubscribe_token: the secret in every list email's "take me off the list"
-- link (/unsubscribe/list, POST /api/newsletter/unsubscribe). Using it deletes
-- the row, so nothing about the address is kept after it leaves.
--
-- last_issue: the last list email this address was sent (POST
-- /api/newsletter/send stamps it after each send). A send that stops partway,
-- or runs into Resend's daily cap, picks up where it left off on the next run
-- instead of mailing anyone twice.
--
-- Additive only. The table had 0 rows when this ran, and the default fills
-- any row that exists.

alter table public.subscribers
  add column if not exists unsubscribe_token uuid not null default gen_random_uuid(),
  add column if not exists last_issue text;

create unique index if not exists subscribers_unsubscribe_token_key
  on public.subscribers (unsubscribe_token);
