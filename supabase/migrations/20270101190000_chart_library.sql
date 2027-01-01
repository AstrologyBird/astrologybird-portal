-- Chart library: a reader's (or member's) own collection of charts, like a chart file in
-- astrology software. Builds on public.people, so RLS stays "owner only": nobody else,
-- AstrologyBird's admin pages included, reads these birth data from the browser.

alter table public.people
  add column if not exists kind text not null default 'person' check (kind in ('person', 'event')),
  add column if not exists tags text[] not null default '{}' check (cardinality(tags) <= 12),
  add column if not exists notes text check (char_length(notes) <= 4000),
  add column if not exists rodden text check (rodden in ('AA', 'A', 'B', 'C', 'DD', 'X')),
  add column if not exists sun_sign text check (char_length(sun_sign) <= 12),
  add column if not exists moon_sign text check (char_length(moon_sign) <= 12),
  add column if not exists asc_sign text check (char_length(asc_sign) <= 12),
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists people_touch on public.people;
create trigger people_touch before update on public.people for each row execute function public.touch_updated_at();

-- How many charts an account may keep: 50 on a free account, 5000 for readers and members.
create or replace function public.people_limit_for(uid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select case
    when exists (
      select 1 from public.memberships m
      where m.user_id = uid and m.status in ('active', 'trialing')
        and (m.current_period_end is null or m.current_period_end > now())
    ) then 5000
    when exists (
      select 1 from public.reader_private rp
      join public.readers r on r.id = rp.reader_id
      join auth.users u on lower(u.email) = lower(rp.email)
      where u.id = uid and r.status <> 'declined'
    ) then 5000
    else 50
  end;
$$;
revoke execute on function public.people_limit_for(uuid) from public, anon, authenticated;

create or replace function public.limit_people() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.people where owner_id = new.owner_id) >= public.people_limit_for(new.owner_id) then
    raise exception 'people limit reached';
  end if;
  return new;
end;
$$;
revoke execute on function public.limit_people() from public, anon, authenticated;

-- The browser may ask its own limit only.
create or replace function public.my_people_limit() returns integer
language sql stable security definer set search_path = '' as $$
  select public.people_limit_for((select auth.uid()));
$$;
revoke execute on function public.my_people_limit() from public, anon;
grant execute on function public.my_people_limit() to authenticated;

create index if not exists people_owner_name_idx on public.people (owner_id, name);
