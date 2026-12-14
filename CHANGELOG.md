# Changelog

What has gone live, and where. Git history records what changed in the code. This file records what
actually reached the live database, the Supabase dashboard, or people's phones, since a commit alone
doesn't ship anything. Newest first. Changes made before 2026-12-14 are only in the git history.

Where a change can go live:
- **Database:** a migration applied with `npm run db:push`.
- **Edge Function:** deployed with `supabase functions deploy`.
- **App update:** shipped to installed apps with `npm run update:preview`.
- **App build:** a new build with `npm run build:android` (needed for native changes).
- **Dashboard:** a setting changed by hand in Supabase, Google Cloud or Expo.

## 2026-12-14

- **Database:** photo uploads are now limited. A file must be named the way the app names
  photos, be at most 2 MB (was 5 MB), and each user can upload at most 60 in 24 hours. Before, any
  signed-in user could upload unlimited files of any kind into their own folder. Existing photos
  were not affected. Migration `20261214200000_photo_upload_rules`.
- **Database:** reviews' ids and dates are now always set by the database. Before, someone using a
  modified app could choose them, and a review dated in the future would stay at the top of every
  feed. Migration `20261214170000_lock_review_insert_and_avatar`.
- **Database:** profile pictures can no longer be changed by users. The picture comes from the
  Google account at first sign-in and must be a Google profile photo, so a picture can't point at
  someone else's server to log viewers' IP addresses. Same migration. No profile was changed by it.
- No app update was needed for any of these: the app already works within the new rules.
