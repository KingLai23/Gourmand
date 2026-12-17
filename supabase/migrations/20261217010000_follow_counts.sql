-- How many followers and how many following anyone has, for profiles (user request 2026-12-17).
-- Follows stay private to the two people in them; this gives out only the two numbers, never who.
-- Accepted follows only: a pending request isn't a follower yet. Runs as the definer to count rows
-- the caller can't see; signed-in users only.

create function public.follow_counts(person uuid)
returns table (followers integer, following integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*)::integer from public.follows f where f.followee_id = person and f.status = 'accepted'),
    (select count(*)::integer from public.follows f where f.follower_id = person and f.status = 'accepted');
$$;

revoke execute on function public.follow_counts(uuid) from public, anon;
grant execute on function public.follow_counts(uuid) to authenticated;
