-- Sessions in person: the offer shows a town, the exact meeting place is only shared with the
-- client once the reader accepts.
alter table public.reader_offers drop constraint if exists reader_offers_kind_check;
alter table public.reader_offers add constraint reader_offers_kind_check check (kind in ('written', 'live', 'in_person'));
alter table public.reader_offers add column if not exists place text;

alter table public.bookings drop constraint if exists bookings_kind_check;
alter table public.bookings add constraint bookings_kind_check check (kind in ('written', 'live', 'in_person'));
alter table public.bookings add column if not exists place text;
alter table public.bookings add column if not exists meeting_address text;
