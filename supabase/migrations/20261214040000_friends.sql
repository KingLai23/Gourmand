-- Friends: you add people to your friends list, one way (like following; no requests to accept).
-- Only you can see or change your own list. Profiles and reviews were already readable by everyone
-- signed in, so a friends list reveals nothing new about anyone else.

create table public.friendships (
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  friend_id   uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, friend_id),
  constraint friendships_not_self check (user_id <> friend_id)
);

create index friendships_friend_id_idx on public.friendships (friend_id);

revoke all on public.friendships from anon;
revoke update on public.friendships from authenticated;

alter table public.friendships enable row level security;

create policy "Users can read their own friends list"
  on public.friendships for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add friends to their own list"
  on public.friendships for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can remove friends from their own list"
  on public.friendships for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Reviews written by the signed-in user's friends. Returns review rows, so the app can embed
-- the author and restaurant and sort and limit as with the reviews table.
-- Runs as the caller (security invoker), so row-level security still applies.
create function public.friend_reviews()
returns setof public.reviews
language sql
stable
set search_path = ''
as $$
  select r.*
  from public.reviews r
  join public.friendships f on f.friend_id = r.user_id
  where f.user_id = (select auth.uid());
$$;

revoke execute on function public.friend_reviews() from public, anon;
grant execute on function public.friend_reviews() to authenticated;
