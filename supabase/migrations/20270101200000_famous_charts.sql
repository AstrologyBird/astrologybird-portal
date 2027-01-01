-- Famous charts in the chart library: a ready-made collection (first: famous women in history)
-- that a reader adds with one click and removes again with one click. They are ordinary rows in
-- the reader's own people table (owner-only RLS), marked with the collection they came from,
-- and they don't count towards the chart limit.

alter table public.people
  add column if not exists collection text check (collection in ('famous-women')),
  add column if not exists collection_key text check (char_length(collection_key) <= 60);

create unique index if not exists people_owner_collection_key on public.people (owner_id, collection_key) where collection_key is not null;

create or replace function public.limit_people() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.collection is not null then
    if (select count(*) from public.people where owner_id = new.owner_id and collection is not null) >= 500 then
      raise exception 'people limit reached';
    end if;
    return new;
  end if;
  if (select count(*) from public.people where owner_id = new.owner_id and collection is null) >= public.people_limit_for(new.owner_id) then
    raise exception 'people limit reached';
  end if;
  return new;
end;
$$;
revoke execute on function public.limit_people() from public, anon, authenticated;
