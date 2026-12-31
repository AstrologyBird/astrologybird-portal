-- The 11pm Club, part 4: a mail when someone writes to you privately (on by default, can be turned off).
alter table public.lounge_members add column dm_email boolean not null default true;
alter table public.lounge_members add column dm_mailed_at timestamptz;
