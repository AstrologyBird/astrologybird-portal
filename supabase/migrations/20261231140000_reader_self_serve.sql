-- Readers set up their own profile right after applying; AstrologyBird only clicks OK.
--   draft    : the reader is still filling in the profile (private edit link)
--   review   : sent for review, waiting for AstrologyBird's OK
--   listed   : approved, visible at app.astrologybird.com/readers/<slug>
--   paused   : taken offline
--   declined : not a match (the reader got a kind e-mail)

alter table public.readers alter column booking_url drop not null;
alter table public.readers drop constraint if exists readers_status_check;
alter table public.readers add constraint readers_status_check
  check (status in ('draft', 'review', 'listed', 'paused', 'declined'));
alter table public.readers add column if not exists submitted_at timestamptz;
alter table public.readers add column if not exists reviewed_at timestamptz;
alter table public.readers add column if not exists updated_at timestamptz not null default now();

-- Private side of a reader: never readable from the browser (RLS on, no policies).
create table if not exists public.reader_private (
  reader_id uuid primary key references public.readers (id) on delete cascade,
  application_id bigint references public.reader_applications (id) on delete set null,
  email text not null check (char_length(email) between 3 and 200),
  edit_token_hash text not null unique
);
alter table public.reader_private enable row level security;

-- Profile photos (public, uploaded by the server only).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reader-photos', 'reader-photos', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
