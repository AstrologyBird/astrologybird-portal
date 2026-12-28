-- The 11pm Room: chat between members, with reports, blocks and a free-time allowance.
-- Every table has Row Level Security on and NO policies: the browser cannot read or
-- write them. All access goes through the portal's API routes with the service role,
-- which hide birth data, filter blocked people and enforce the free minutes.

create table public.lounge_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  handle text not null check (handle ~ '^[A-Za-z0-9_.-]{3,20}$'),
  sign text check (sign in ('aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces')),
  rules_accepted_at timestamptz not null default now(),
  -- Free accounts: seconds spent in the room. free_period is the day the count
  -- belongs to when the allowance resets daily (LOUNGE_FREE_RESET=daily).
  free_seconds_used int not null default 0,
  free_period date,
  last_seen_at timestamptz,
  last_room text,
  -- Set by hand in Supabase to keep someone out of the room.
  banned_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index lounge_members_handle_lower on public.lounge_members (lower(handle));
create index lounge_members_last_seen on public.lounge_members (last_seen_at desc);
alter table public.lounge_members enable row level security;

create table public.lounge_messages (
  id bigint generated always as identity primary key,
  room text not null check (room ~ '^[a-z]{2,20}$'),
  author_id uuid not null references public.lounge_members (user_id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  -- Set when the author deletes it, when 3 people report it, or by hand.
  hidden_at timestamptz,
  hidden_reason text check (hidden_reason in ('author', 'reports', 'moderator'))
);
create index lounge_messages_room_id on public.lounge_messages (room, id desc);
create index lounge_messages_author_created on public.lounge_messages (author_id, created_at desc);
alter table public.lounge_messages enable row level security;

create table public.lounge_reports (
  message_id bigint not null references public.lounge_messages (id) on delete cascade,
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reason text not null check (reason in ('harassment', 'sexual', 'spam', 'scam', 'minor', 'selfharm', 'other')),
  created_at timestamptz not null default now(),
  primary key (message_id, reporter_id)
);
alter table public.lounge_reports enable row level security;

create table public.lounge_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index lounge_blocks_blocked on public.lounge_blocks (blocked_id);
alter table public.lounge_blocks enable row level security;
