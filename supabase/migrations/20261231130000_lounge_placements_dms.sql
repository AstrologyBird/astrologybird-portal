-- The 11pm Club, part 2: placements on the club profile and private 1:1 chats.
-- Like the other lounge_* tables: RLS on, no policies; only server routes (secret key) read or write.

-- Placements someone chose to show, e.g. [{"p":"venus","s":"libra"},{"p":"moon","s":"pisces"}].
-- Always the person's own choice: together, several placements can narrow down a birthday.
alter table public.lounge_members
  add column placements jsonb not null default '[]'::jsonb
  check (jsonb_typeof(placements) = 'array' and jsonb_array_length(placements) <= 12);
update public.lounge_members
  set placements = jsonb_build_array(jsonb_build_object('p', 'sun', 's', sign))
  where sign is not null;

-- A private chat between two members. One asks, the other accepts first.
-- a_id < b_id so each pair has one row; declined rows stay so the same person can't keep asking.
create table public.lounge_dms (
  id bigint generated always as identity primary key,
  a_id uuid not null references public.lounge_members (user_id) on delete cascade,
  b_id uuid not null references public.lounge_members (user_id) on delete cascade,
  requested_by uuid not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  last_at timestamptz,
  last_by uuid,
  a_read_at timestamptz,
  b_read_at timestamptz,
  check (a_id < b_id),
  check (requested_by in (a_id, b_id)),
  unique (a_id, b_id)
);
create index lounge_dms_b on public.lounge_dms (b_id);
create index lounge_dms_requested_by_created on public.lounge_dms (requested_by, created_at desc);
alter table public.lounge_dms enable row level security;

-- Private messages live in lounge_messages with room 'dm', so delete, report,
-- the rate limit and the house-rules check work the same way everywhere.
alter table public.lounge_messages add column dm_id bigint references public.lounge_dms (id) on delete cascade;
alter table public.lounge_messages add constraint lounge_messages_dm_room check ((room = 'dm') = (dm_id is not null));
create index lounge_messages_dm_id on public.lounge_messages (dm_id, id desc) where dm_id is not null;
