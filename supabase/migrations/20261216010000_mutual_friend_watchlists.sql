-- Mutual friends can see each other's watchlists (read only). Adding a friend is one way, with
-- nothing to accept, so a one-way add shows nothing: you only see the list of someone who has
-- added you back. Only you can still change your own list.

-- Helpers the API doesn't expose: Supabase serves only the public schema, so nothing here can be
-- called from the app. That matters: called directly, this would tell anyone whether a person
-- they added has added them back.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Whether the signed-in user and `other` have added each other. Friends lists are private, so
-- this reads them as the definer; it only ever answers about the caller's own pairing.
create function private.is_mutual_friend(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.friendships mine
    join public.friendships theirs
      on theirs.user_id = mine.friend_id and theirs.friend_id = mine.user_id
    where mine.user_id = (select auth.uid())
      and mine.friend_id = other
  );
$$;

revoke execute on function private.is_mutual_friend(uuid) from public, anon;
grant execute on function private.is_mutual_friend(uuid) to authenticated;

create policy "Mutual friends can read each other's watchlists"
  on public.watchlist for select to authenticated
  using (private.is_mutual_friend(user_id));

-- watchlist_reviews() already keeps to the caller's own list (w.user_id = auth.uid()), so Home's
-- "From your watchlist" doesn't pick up friends' places.
