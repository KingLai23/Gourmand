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

- **Edge Function:** `places` can now find restaurants near a point and look up an address
  or area, for the new maps. New actions `nearby` (Google nearby search, about 1.5 km around a
  point) and `locate` (an address's name and position); `autocomplete` can prefer results near a
  point and can search addresses as well as restaurants. The old actions work as before, so apps
  already installed were not affected.
- **Not on phones yet: maps** (branch `feature/map-picker`, merged to `main`). It adds
  react-native-maps, expo-location and expo-clipboard, which are native code. That means a new
  Android build, which in turn needs a Google Maps Android API key in `app.json`. It already
  works in Expo Go. What it adds:
  - **Home and Restaurants:** a list/map button next to the search bar. Reviewed places show as score
    pins in the score colours. Unreviewed places nearby show as plain pins with a "Review it" card
    that starts a review with the place filled in. They're hidden while searching by name or
    filtering, and "Search this area" loads more after the map moves. Restaurants keeps its filters
    on the map and shows the places in view as a row of cards.
  - **Where the map looks:** "Near me" (asks for location once, while the app is open) or "Area or
    address", a sheet where you type part of an address, street or neighbourhood. Recent areas are
    saved, and every map shares the chosen area.
  - **Writing a review:** the restaurant picker has a map and a "Nearby" list under the search bar.
    Tap a row to pick it, or tap a pin and then "Choose". Search results favour places near you.
  - **Restaurant page:** tapping the address opens Gourmand's own map, centred on the restaurant,
    with Copy address and Directions (the phone's maps app). A copy button sits next to the
    address, and a long press on the address also copies it.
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
