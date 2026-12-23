# Gourmand

An app for logging, rating and sharing the restaurants you eat at, scored from 0 to 10. Built with Expo (React Native) and Supabase, for Android and iOS, and runs in Expo Go.

**What it does**

- **Sign in with Google.** Each user gets a profile with a username they can change.
- **Reviews:** an overall score plus food, service, atmosphere and value (0.0–10.0, one decimal), up to 500 characters of text, the visit date, and up to 10 photos (camera or library). One review per person per restaurant; edit or delete it any time.
- **Home:** Top Rated posters, then the latest reviews of the places on your watchlist, from everyone and from the people you follow (each a row that scrolls sideways), and search. The **+** button writes a review.
- **Restaurant pages:** average scores, the spread of ratings, everyone's reviews and photos, and a link to Maps.
- **Restaurants tab:** every reviewed place, sorted by rating, with filters for name, city, minimum scores, number of reviews and "reviewed by me", plus other sort orders.
- **You:** your stats (reviews, average score, top city), your watchlist and all your reviews.
- **Watchlist:** up to 10 restaurants you want to try. Add them from You (search or the map, as when picking a place for a review) or with **Watch** on a restaurant page; to remove one, hold it on You, or tap it again (or its ✕) when adding. Their reviews, yours included, show on Home. Only you and the people you follow each other with can see your watchlist; it shows on your profile for them.
- **Followers:** ask to follow someone and they accept or decline, and the same the other way. The Followers tab has requests to follow you (Accept / ✕), the people you follow (each says whether they follow you back, with your unanswered requests under them) and the people who follow you (Follow back). Find people by username with **Find people**, or tap a reviewer's name or picture to open their profile and follow them there. Only the two people can see a follow.
- **Settings** (the gear at the top of You): light / dark / system appearance, any accent color, and sign out.

## Run the app

```
npm install
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iPhone).

**Google sign-in in Expo Go needs tunnel mode:** run `npm run start:tunnel` (or `npx expo start --tunnel`) instead. Without it, the app's return address contains your PC's IP address (`exp://192.168.x.x:8081/…`). Supabase won't redirect to IP addresses, so after picking a Google account you'd land on a dead `localhost:3000` page. Tunnel mode serves the app from a hostname (`…on.expo.app`), over HTTPS, so the return address is `exps://…on.expo.app/--/auth/callback`. Supabase's **Redirect URLs** therefore need `exps://**` as well as `exp://**` and `foodhallto://**`. Standalone builds use `foodhallto://` and don't need the tunnel.

> **Windows:** if PowerShell says "running scripts is disabled", run this once:
> `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`,
> or use `npx.cmd` / `npm.cmd` in place of `npx` / `npm`.

## Set up the database (Supabase)

### 1. Create the project
1. Sign up at [supabase.com](https://supabase.com) (free) and create a new project. Save the database password somewhere safe; you won't need to share it.
2. Go to **Project Settings → API Keys**. Copy the **Project URL** and the **publishable** key (or the legacy **anon** key; either works).
3. Copy `.env.example` to `.env.local` and paste them in:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://abcdefghijklmnop.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
   ```
   These two values are public (they ship inside the app). **Never** put the `service_role` / secret key in this file.

### 2. Create the tables
From the project folder:

```
npx supabase login                         # opens your browser once
npx supabase link --project-ref abcdefghijklmnop   # the ID in your Project URL
npm run db:push                            # creates the tables, views and security rules
npm run db:seed                            # optional: 10 demo restaurants, 18 demo reviews
npm run db:test                            # checks the security rules; ends with ALL CHECKS PASSED
```

No CLI? Paste `supabase/migrations/*_init.sql`, then `supabase/seed.sql`, then `supabase/tests/smoke_test.sql` into the dashboard's **SQL Editor** and run each one.

The demo data is made up (the restaurants are fictional). Remove it any time with `npm run db:remove-demo`.

After changing the schema, refresh the app's TypeScript types with `npm run db:types`.

## Restaurant search (Google Places)

The review form searches Google Places through the `places` Edge Function (`supabase/functions/places/`). The Google key lives only in Supabase, never in the app. The function also saves the chosen restaurant, so names and addresses always come from Google.

1. In Google Cloud (same project as sign-in), make sure a **billing account** is linked. Google's free monthly allowance for each kind of call covers personal use.
2. **APIs & Services → Library**: enable **Places API (New)**.
3. **APIs & Services → Credentials → Create credentials → API key**. Edit the key: under **API restrictions**, choose **Restrict key** and tick only **Places API (New)**. Leave application restrictions at **None**, because Supabase's servers call it.
4. Store it in Supabase (in your own terminal; don't paste the key anywhere else):
   ```
   npx supabase secrets set GOOGLE_PLACES_KEY=your-key-here
   ```

Redeploy the function after changing it:

```
npx supabase functions deploy places --use-api --no-verify-jwt
```

`--no-verify-jwt` is intentional: the function checks the signed-in user itself, which works with Supabase's new signing keys.

The function limits how many Google calls each user, and all users together, can make per day, so the bill stays inside Google's free allowance. The limits and how they're counted are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#limits-on-google-places-calls).

## What's in the database

| Object | What it holds |
|---|---|
| `profiles` | One row per user, created automatically on first sign-in. Username: 3–20 letters, digits, `_` or `.`, unique ignoring case. |
| `restaurants` | One row per Google Place. Written only by the server (the `places` Edge Function), so names and addresses come from Google. |
| `reviews` | Overall, food, service, atmosphere and value scores (0.0–10.0, one decimal; value is null on reviews from before 2026-12-22), up to 500 characters of text, the visit date and up to 10 photo paths. One review per user per restaurant. |
| `restaurant_stats` (view) | Average scores, review counts and a cover photo (first photo of the newest review that has one). Only restaurants with at least one review appear. |
| Storage bucket `review-photos` | Review photos, private to signed-in users. Each user uploads to their own folder (`<user id>/…jpg`). Photos are shrunk to 1600 px JPEG on the phone first, which also removes location data. |
| `reviewed_cities` (view) | Cities with reviewed restaurants, for the location filter. |
| `places_usage` | How many Google Places calls each user made per day, for the `places` function's daily limits. Only the function reads and writes it. |
| `top_rated_weeks`, `top_rated_entries` | The weekly Top 10 on Home: one saved chart per week (top 100), ranked on the reviews written before that Monday 00:00 Toronto time, so it stays the same all week. Read only through `weekly_top_rated()`, which also saves any missing weeks; no scheduled job is needed. |

**Who can do what**

- Anyone, signed in or not, can read every profile (username, picture, when they joined), restaurant and review, review photos, and this week's Top 10 (guest mode, 2026-12-18). Signed-out visitors can't write anything, and can't see follows or watchlists.
- Signed-in users can also see follows and watchlists as below, and search Google for places.
- Users can only change their own username, their own profile picture (one of the app's 14, or back to their Google photo; nothing can be uploaded) and their own reviews, and can't move a review to another restaurant.
- Users can only upload photos to, and delete photos from, their own folder, and a review can only list its author's photos.
- Users can only change their own watchlist, which holds at most 10 places. They can see their own and those of people they follow each other with; a one-way follow or a pending request shows nothing.
- Nobody can add restaurants directly from the app, and the server only saves places Google lists as food or drink places.
- Nobody can read or change the saved weekly charts directly; the app reads this week's chart through `weekly_top_rated()`.
- Nobody can read or change the Google Places call counts; only the `places` function uses them.

## Android app and updates

The installable Android app (APK) is built in the cloud with EAS. It doesn't need your PC or the dev server.

```bash
npm run build:android                     # new APK; the download link appears on expo.dev when it's done
npm run update:preview -- "What changed"   # send code-only changes to installed apps
```

- **Updates** (EAS Update) cover anything in `src/`: screens, styles, fixes. Installed apps download them when opened and use them from the next launch, so close and reopen the app twice to see one.
- **A new build** is needed for native changes: a new library with native code, an Expo SDK upgrade, or icon, splash and permission changes in `app.json`. The runtime version uses the `fingerprint` policy, so an update never reaches a build it doesn't fit; if an update doesn't show up, that build needs replacing.
- Supabase's public URL and key come from the EAS `preview` environment (`npx eas-cli env:list --environment preview`), not from `.env.local`.

## Project layout

```
src/app/          Screens (Expo Router): (tabs)/ Home, Restaurants, You (profile.tsx), Followers; settings.tsx
src/components/   Shared UI
src/theme/        Light/dark tokens, accent color, ThemeProvider
src/api/          Data hooks (React Query): reviews, restaurants, profiles, places
src/hooks/        Small shared hooks (debounce, Restaurants filters)
src/lib/          Supabase client, Google sign-in, review photo upload
src/types/        Database types (db.ts is generated; models.ts has short names)
src/utils/        Pure helpers with tests: ratings, colors, validation, filters, dates, photos
supabase/         Migrations, seed data, smoke test, Edge Functions
```

## Checks

```
npm run typecheck
npm run lint
npm test
npm run db:test     # database smoke test against the live project (rolled back)
```
