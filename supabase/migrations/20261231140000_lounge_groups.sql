-- The 11pm Club, part 3: subgroups.
-- * Sky groups: one per placement (e.g. Venus in Scorpio). Nobody joins them: you are in the
--   ones that match the placements you chose to show. They are only listed once at least
--   two people share that placement, so there are no empty rooms.
-- * Circles: small groups a member makes and invites people to (up to 12). Invite only,
--   so they never sit empty in a public list.
-- Like the other lounge_* tables: RLS on, no policies; only server routes read or write.

create table public.lounge_groups (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 3 and 40),
  created_by uuid not null references public.lounge_members (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index lounge_groups_created_by on public.lounge_groups (created_by, created_at desc);
alter table public.lounge_groups enable row level security;

create table public.lounge_group_members (
  group_id bigint not null references public.lounge_groups (id) on delete cascade,
  user_id uuid not null references public.lounge_members (user_id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'joined')),
  invited_by uuid,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  primary key (group_id, user_id)
);
create index lounge_group_members_user on public.lounge_group_members (user_id);
alter table public.lounge_group_members enable row level security;

alter table public.lounge_messages add column group_id bigint references public.lounge_groups (id) on delete cascade;
-- Sky group key: point-sign, e.g. venus-scorpio or northNode-leo.
alter table public.lounge_messages add column sky text check (sky ~ '^[a-zA-Z]{2,12}-[a-z]{3,11}$');
alter table public.lounge_messages drop constraint lounge_messages_dm_room;
alter table public.lounge_messages add constraint lounge_messages_target check (
  (room = 'dm') = (dm_id is not null) and (room = 'group') = (group_id is not null) and (room = 'sky') = (sky is not null)
);
create index lounge_messages_group_id on public.lounge_messages (group_id, id desc) where group_id is not null;
create index lounge_messages_sky on public.lounge_messages (sky, id desc) where sky is not null;
create index lounge_members_placements on public.lounge_members using gin (placements jsonb_path_ops);
