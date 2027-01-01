-- Bookings on AstrologyBird (closed loop): clients book and pay a reader here, the session
-- happens here (written reading or video room), and the reader is paid through Stripe Connect
-- only after the session. Readers join free and give up a fee per booking they accept
-- (BOOKING_FEE_PERCENT, at least BOOKING_FEE_MIN_CENTS). Only the server reads or writes
-- these tables (RLS on, no policies).

-- Readers get paid through a Stripe Express account; their own booking link is no longer used.
alter table public.readers add column if not exists stripe_account_id text unique;
alter table public.readers add column if not exists payouts_ready boolean not null default false;
alter table public.readers add column if not exists country text not null default 'NL' check (country ~ '^[A-Z]{2}$');
alter table public.readers add column if not exists agreed_terms_at timestamptz;

create table if not exists public.reader_offers (
  id uuid primary key default gen_random_uuid(),
  reader_id uuid not null references public.readers (id) on delete cascade,
  kind text not null check (kind in ('written', 'live')),
  title text not null check (char_length(title) between 2 and 80),
  description text check (char_length(description) <= 400),
  minutes smallint check (minutes is null or minutes between 10 and 180),
  price_cents integer not null check (price_cents between 1000 and 50000),
  active boolean not null default true,
  position smallint not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists reader_offers_reader on public.reader_offers (reader_id, position);
alter table public.reader_offers enable row level security;

--   pending_payment : checkout open
--   requested       : paid, waiting for the reader to accept (48 hours)
--   accepted        : reader said yes (fee fixed now); live sessions have scheduled_at
--   delivered       : written reading sent, or live session marked done; client has 48 hours to flag a problem
--   completed       : reader paid (transfer made)
--   issue           : client flagged a problem; AstrologyBird decides (refund or pay the reader)
--   declined / expired / canceled / refunded : money back to the client (or never paid)
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  reader_id uuid not null references public.readers (id) on delete restrict,
  offer_id uuid references public.reader_offers (id) on delete set null,
  client_id uuid not null references auth.users (id) on delete restrict,
  client_name text not null check (char_length(client_name) between 1 and 40),
  kind text not null check (kind in ('written', 'live')),
  title text not null,
  minutes smallint,
  price_cents integer not null,
  fee_cents integer,
  status text not null default 'pending_payment' check (status in (
    'pending_payment', 'requested', 'accepted', 'delivered', 'completed', 'issue',
    'declined', 'expired', 'canceled', 'refunded')),
  question text check (char_length(question) <= 1500),
  preferred_times text check (char_length(preferred_times) <= 300),
  scheduled_at timestamptz,
  reading text check (char_length(reading) <= 12000),
  issue_note text check (char_length(issue_note) <= 1000),
  checkout_session_id text unique,
  payment_intent_id text,
  charge_id text,
  transfer_id text,
  refund_id text,
  video_room text,
  requested_at timestamptz,
  accepted_at timestamptz,
  delivered_at timestamptz,
  completed_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists bookings_reader on public.bookings (reader_id, created_at desc);
create index if not exists bookings_client on public.bookings (client_id, created_at desc);
create index if not exists bookings_open on public.bookings (status) where status in ('requested', 'accepted', 'delivered');
alter table public.bookings enable row level security;

create table if not exists public.booking_messages (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings (id) on delete cascade,
  sender text not null check (sender in ('client', 'reader', 'system')),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists booking_messages_booking on public.booking_messages (booking_id, id);
alter table public.booking_messages enable row level security;

-- DAC7: what AstrologyBird must report once a year about each reader. Filled in by the reader
-- before they can accept a booking. Private side only (no policies).
alter table public.reader_private add column if not exists legal_name text check (char_length(legal_name) <= 120);
alter table public.reader_private add column if not exists address text check (char_length(address) <= 300);
alter table public.reader_private add column if not exists birth_date date;
alter table public.reader_private add column if not exists tin text check (char_length(tin) <= 40);
alter table public.reader_private add column if not exists tin_country text check (tin_country ~ '^[A-Z]{2}$');
alter table public.reader_private add column if not exists vat_id text check (char_length(vat_id) <= 30);
alter table public.reader_private add column if not exists business_number text check (char_length(business_number) <= 30);
alter table public.reader_private add column if not exists iban text check (char_length(iban) <= 40);
alter table public.reader_private add column if not exists tax_saved_at timestamptz;
