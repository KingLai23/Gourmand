-- Watchlist: up to 10 restaurants each person wants to try. Home shows the latest reviews of them.
-- Only you can see or change your own list. Restaurants and reviews were already readable by
-- everyone signed in, so a watchlist reveals nothing new about anyone else.

create table public.watchlist (
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  restaurant_id  uuid not null references public.restaurants (id) on delete cascade,
  created_at     timestamptz not null default now(),
  primary key (user_id, restaurant_id)
);

create index watchlist_restaurant_id_idx on public.watchlist (restaurant_id);

-- Signed-in users add a place by naming only the restaurant: user_id and created_at come from the
-- defaults, so nobody can add to someone else's list or backdate an entry. No updates: a place is
-- added or removed, nothing else.
revoke all on public.watchlist from anon;
revoke insert, update on public.watchlist from authenticated;
grant insert (restaurant_id) on public.watchlist to authenticated;

alter table public.watchlist enable row level security;

create policy "Users can read their own watchlist"
  on public.watchlist for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add to their own watchlist"
  on public.watchlist for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can remove from their own watchlist"
  on public.watchlist for delete to authenticated
  using ((select auth.uid()) = user_id);

-- At most 10 places per person. The lock makes two adds at once (say, from two phones) wait for
-- each other, so they can't both see 9 and end at 11. Raises check_violation, which the app reads
-- as "your watchlist is full". Must match WATCHLIST_LIMIT in src/api/watchlist.ts.
create function public.watchlist_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('watchlist:' || new.user_id::text, 0));
  if (select count(*) from public.watchlist where user_id = new.user_id) >= 10 then
    raise exception 'A watchlist holds up to 10 restaurants.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger watchlist_limit
  before insert on public.watchlist
  for each row execute function public.watchlist_before_insert();

revoke execute on function public.watchlist_before_insert() from public, anon, authenticated;

-- Other people's reviews of the places on the signed-in user's watchlist (your own reviews of
-- them are left out). Returns review rows, so the app can embed the author and restaurant and sort
-- and limit as with the reviews table. Runs as the caller, so row-level security still applies.
create function public.watchlist_reviews()
returns setof public.reviews
language sql
stable
set search_path = ''
as $$
  select r.*
  from public.reviews r
  join public.watchlist w on w.restaurant_id = r.restaurant_id
  where w.user_id = (select auth.uid())
    and r.user_id <> (select auth.uid());
$$;

revoke execute on function public.watchlist_reviews() from public, anon;
grant execute on function public.watchlist_reviews() to authenticated;
