-- Club chat house rules: blocked messages and strikes. Like the other lounge tables,
-- RLS is on with no policies, so only the server (service role) can read or write it.
create table public.lounge_strikes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null check (category in ('hate', 'threat', 'sexual', 'drugs', 'scam', 'private')),
  room text not null,
  body text not null check (char_length(body) <= 500),
  created_at timestamptz not null default now()
);
create index lounge_strikes_user on public.lounge_strikes (user_id, created_at desc);
alter table public.lounge_strikes enable row level security;
