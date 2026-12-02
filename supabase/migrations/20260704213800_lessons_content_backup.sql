-- Reconstructed from production (2026-12-01). This table was made by hand,
-- outside any migration, and the next migration locks it down. Structure
-- only: the real table holds a snapshot of lesson text from before the
-- accuracy pass, and a fresh database doesn't need it.
create table if not exists public.lessons_content_backup (
  id uuid,
  title text,
  summary text,
  content text
);
