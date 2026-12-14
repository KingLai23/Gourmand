-- Photos people take and attach to their reviews (up to 4 per review).
--
-- Files live in the private Storage bucket "review-photos" at "<user id>/<random id>.jpg".
-- Each review keeps the list of its files in reviews.photo_paths, in display order.
-- Only signed-in users can see photos; each user can upload to and delete from their own folder only.

-- ─────────────────────────────────────────────────────────────
-- Reviews: photo list
-- ─────────────────────────────────────────────────────────────

-- True when every path is in the owner's folder, looks like an app-made file name, and none repeat.
create function public.review_photo_paths_ok(paths text[], owner uuid)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    bool_and(p ~ ('^' || owner::text || '/[A-Za-z0-9_-]{8,64}\.jpg$'))
      and count(*) = count(distinct p),
    true)
  from unnest(paths) as p
$$;

alter table public.reviews
  add column photo_paths text[] not null default '{}',
  add constraint reviews_photo_limit check (cardinality(photo_paths) <= 4),
  add constraint reviews_photo_paths_owned check (public.review_photo_paths_ok(photo_paths, user_id));

-- Users may change the photo list on their own reviews (row policies already limit them to their own).
grant update (photo_paths) on public.reviews to authenticated;

-- ─────────────────────────────────────────────────────────────
-- restaurant_stats: add a cover photo (first photo of the newest review that has photos)
-- ─────────────────────────────────────────────────────────────
create or replace view public.restaurant_stats
with (security_invoker = true)
as
select
  r.id,
  r.google_place_id,
  r.name,
  r.address,
  r.city,
  r.lat,
  r.lng,
  round(avg(v.overall), 1)::float8    as avg_overall,
  round(avg(v.food), 1)::float8       as avg_food,
  round(avg(v.service), 1)::float8    as avg_service,
  round(avg(v.atmosphere), 1)::float8 as avg_atmosphere,
  count(*)::int                       as review_count,
  max(v.created_at)                   as last_reviewed_at,
  (array_agg(v.photo_paths[1] order by v.created_at desc)
     filter (where cardinality(v.photo_paths) > 0))[1] as cover_photo_path
from public.restaurants r
join public.reviews v on v.restaurant_id = r.id
group by r.id;

-- ─────────────────────────────────────────────────────────────
-- Storage bucket and its rules
-- ─────────────────────────────────────────────────────────────
-- Private (no public links), 5 MB per file, JPEG only. The app shrinks photos to ~300 KB first.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-photos', 'review-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

create policy "Review photos: signed-in users can view"
  on storage.objects for select to authenticated
  using (bucket_id = 'review-photos');

create policy "Review photos: upload to your own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'review-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Review photos: delete your own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'review-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
-- No update policy: photos are never overwritten, only added or deleted.
