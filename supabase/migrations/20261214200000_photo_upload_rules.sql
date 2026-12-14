-- Tighten what can be uploaded to the review-photos bucket.
--
-- Until now the upload rule only checked that a file went into the uploader's own folder. Any
-- signed-in user could upload any number of 5 MB files, under any name, and every signed-in user
-- could read them, which made the bucket free file hosting and let one account fill the project's
-- storage.
--
-- Uploads must now:
--   * be named the way the app names photos, "<user id>/<random id>.jpg" (the same check
--     review_photo_paths_ok applies to reviews.photo_paths, so both use one definition);
--   * be at most 2 MB (the app uploads JPEGs at most 1600 px on the longest side, typically
--     300-600 KB);
--   * keep each user under 60 uploads in 24 hours (15 reviews with 4 photos each).
-- Existing files are not affected.

update storage.buckets set file_size_limit = 2097152 where id = 'review-photos';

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
    ) < 60
  );
