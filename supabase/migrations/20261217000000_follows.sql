-- Follows replace friends (user request 2026-12-17). You ask to follow someone and they accept,
-- or decline; it works the same the other way round. Following someone puts their reviews in your
-- feeds; people who follow each other see each other's watchlists.
--
-- A follow is one row, from follower to followee, 'pending' until the followee accepts it. Both
-- people can see the row; nobody else can. Profiles and reviews were already readable by everyone
-- signed in, so a follow reveals nothing new about anyone else.

create table public.follows (
  follower_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  followee_id  uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending',
  created_at   timestamptz not null default now(),
  accepted_at  timestamptz,
  primary key (follower_id, followee_id),
  constraint follows_not_self check (follower_id <> followee_id),
  constraint follows_status check (status in ('pending', 'accepted')),
  constraint follows_accepted_at check ((status = 'accepted') = (accepted_at is not null))
);

create index follows_followee_id_idx on public.follows (followee_id);

-- Asking names only the person: follower_id, status and the dates come from the defaults, so nobody
-- can ask on someone else's behalf, or skip the asking. Accepting changes only the status (the
-- trigger below stamps accepted_at). Declining, cancelling, unfollowing and removing a follower
-- all delete the row.
revoke all on public.follows from anon;
revoke insert, update on public.follows from authenticated;
grant insert (followee_id) on public.follows to authenticated;
grant update (status) on public.follows to authenticated;

alter table public.follows enable row level security;

create policy "People can see the follows they're part of"
  on public.follows for select to authenticated
  using ((select auth.uid()) in (follower_id, followee_id));

create policy "People can ask to follow someone"
  on public.follows for insert to authenticated
  with check ((select auth.uid()) = follower_id and status = 'pending');

create policy "People can accept requests to follow them"
  on public.follows for update to authenticated
  using ((select auth.uid()) = followee_id and status = 'pending')
  with check ((select auth.uid()) = followee_id and status = 'accepted');

-- The follower unfollows or cancels; the followee declines or removes a follower.
create policy "Either person can end a follow"
  on public.follows for delete to authenticated
  using ((select auth.uid()) in (follower_id, followee_id));

create function public.follows_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'accepted' and old.status <> 'accepted' then
    new.accepted_at := now();
  end if;
  return new;
end;
$$;

create trigger follows_accepted_at
  before update on public.follows
  for each row execute function public.follows_before_update();

revoke execute on function public.follows_before_update() from public, anon, authenticated;

-- Carry the friends over. Two people who had added each other already agreed both ways, so both
-- follows are accepted. A one-way add was never agreed to, so it becomes a request to accept.
insert into public.follows (follower_id, followee_id, status, created_at, accepted_at)
select f.user_id,
       f.friend_id,
       case when back.user_id is null then 'pending' else 'accepted' end,
       f.created_at,
       case when back.user_id is null then null else greatest(f.created_at, back.created_at) end
from public.friendships f
left join public.friendships back
  on back.user_id = f.friend_id and back.friend_id = f.user_id;

-- Reviews by the people the signed-in user follows (accepted follows only). Returns review rows,
-- so the app can embed the author and restaurant and sort and limit as with the reviews table.
-- Runs as the caller (security invoker): the caller can see their own follows, and row-level
-- security still applies to the reviews.
create function public.following_reviews()
returns setof public.reviews
language sql
stable
set search_path = ''
as $$
  select r.*
  from public.reviews r
  join public.follows f on f.followee_id = r.user_id
  where f.follower_id = (select auth.uid())
    and f.status = 'accepted';
$$;

revoke execute on function public.following_reviews() from public, anon;
grant execute on function public.following_reviews() to authenticated;

-- Whether the signed-in user and `other` follow each other (both follows accepted). In the private
-- schema, which the API doesn't serve: the app works this out from the follows it can see.
create function private.is_mutual_follow(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.follows mine
    join public.follows theirs
      on theirs.follower_id = mine.followee_id and theirs.followee_id = mine.follower_id
    where mine.follower_id = (select auth.uid())
      and mine.followee_id = other
      and mine.status = 'accepted'
      and theirs.status = 'accepted'
  );
$$;

revoke execute on function private.is_mutual_follow(uuid) from public, anon;
grant execute on function private.is_mutual_follow(uuid) to authenticated;

-- Watchlists: now readable by people who follow each other, in place of mutual friends.
drop policy "Mutual friends can read each other's watchlists" on public.watchlist;

create policy "People who follow each other can read each other's watchlists"
  on public.watchlist for select to authenticated
  using (private.is_mutual_follow(user_id));

-- The friends machinery goes.
drop function public.are_mutual_friends(uuid);
drop function private.is_mutual_friend(uuid);
drop function public.friend_reviews();
drop table public.friendships;
