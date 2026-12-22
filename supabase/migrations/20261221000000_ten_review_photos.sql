-- Reviews can have up to 10 photos (was 4).
alter table public.reviews drop constraint reviews_photo_limit;
alter table public.reviews
  add constraint reviews_photo_limit check (cardinality(photo_paths) <= 10);

-- Each photo is two uploads (the full photo and its small copy), so the old limit of 60 uploads in
-- 24 hours would be used up by 3 full reviews. It is now 150: 7 reviews with 10 photos each.
-- Everything else in the rule is unchanged from 20261214200000_photo_upload_rules.sql.
drop policy "Review photos: upload to your own folder" on storage.objects;

create policy "Review photos: upload to your own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'review-photos'
    -- The folder check also fails when there is no user id; review_photo_paths_ok alone would not.
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.review_photo_paths_ok(array[name], (select auth.uid()))
    and (
      select count(*)
      from storage.objects o
      where o.bucket_id = 'review-photos'
        and o.name like (select auth.uid())::text || '/%'
        and o.created_at > now() - interval '24 hours'
    ) < 150
  );
