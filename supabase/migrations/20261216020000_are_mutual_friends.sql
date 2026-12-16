-- Whether the signed-in user and `other` have added each other, for a friend's profile: it shows
-- their watchlist, or "hasn't added any places yet" when it's empty, only between mutual friends.
-- It answers only about someone you've added (otherwise false), so it reveals no more than that
-- profile does: a mutual friend's non-empty watchlist already shows that they added you back.
-- Runs as the caller; the private helper reads the two friend lists.
create function public.are_mutual_friends(other uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.is_mutual_friend(other);
$$;

revoke execute on function public.are_mutual_friends(uuid) from public, anon;
grant execute on function public.are_mutual_friends(uuid) to authenticated;
