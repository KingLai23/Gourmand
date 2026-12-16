-- Home's "From your watchlist" now shows your own reviews of the places on your watchlist too
-- (user request 2026-12-15), alongside everyone else's. Still only the signed-in user's own
-- list: a mutual friend's watchlist, which you can now read, never feeds this. Same signature, so
-- the existing grants (signed-in users only) carry over.
create or replace function public.watchlist_reviews()
returns setof public.reviews
language sql
stable
set search_path = ''
as $$
  select r.*
  from public.reviews r
  join public.watchlist w on w.restaurant_id = r.restaurant_id
  where w.user_id = (select auth.uid());
$$;
