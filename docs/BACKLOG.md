# Backlog

All open work, in one list. The items come from a review of commit `7513c61` on 2026-12-14, and each
one was checked against the code. When a commit fixes an item, it also deletes the item here. Items
keep their numbers when others are removed, so "1.5" always means the same thing.

**Dashboard** means the problem can't be seen from the repo: someone with access to the Supabase,
Google Cloud or Expo account has to check the setting.

Sizes: **S** under an hour, **M** an afternoon, **L** more.

## 1. Security

- **1.1 The redirect allow-list lets a phishing link take over an account.** (Dashboard, High, S)
  The live project allows sign-in to return to `exp://**`, `exps://**` and `foodhallto://**`. An
  attacker can start a Google sign-in that returns to their own Expo tunnel
  (`exps://attacker.on.expo.app/...`), send that link to someone, and receive that person's sign-in
  code when they log in. PKCE doesn't prevent this, because the attacker started the flow and holds
  the verifier.
  What the app actually uses (`getAuthRedirectUrl` in `src/lib/auth.tsx`): installed apps, and iOS
  Expo Go on Wi-Fi, return to `foodhallto://auth/callback`; Expo Go in tunnel mode returns to
  `exps://<tunnel>.on.expo.app/--/auth/callback`; `exp://` is never used.
  Fix now: remove `exp://**` and narrow `foodhallto://**` to `foodhallto://auth/callback`. Fix fully:
  move Expo Go to a dev project (4.1) so the live project allows only `foodhallto://auth/callback`.
- **1.2 Email sign-up is probably enabled.** (Dashboard, Medium, S) The local config enables email
  sign-up with no confirmation, though the app only offers Google. If the live project matches,
  anyone can create an account with someone else's email address, and depending on how Supabase links
  identities, that may give them a way into the real person's account once they sign in with Google
  (account pre-hijacking). Fix: turn off Email in Authentication →
  Providers, and check that Phone and Anonymous are off too.
- **1.5 Google-side limits on the Places key.** (Dashboard, S) The `places` function has daily
  limits (docs/ARCHITECTURE.md). Still to do in Google Cloud: daily quotas on Places API (New) and a
  budget alert, a hard stop even if the function had a bug.
- **1.8 The session is stored unencrypted** in AsyncStorage. (Low, S) Android backup is off, so it
  only leaves the phone if the phone itself is compromised. Encrypting it with a key in
  `expo-secure-store` would close that too; optional.
- **1.9 Smaller findings.** (Info)
  - `visited_on` has no lower bound.
  - Usernames can look alike (`maya.eats` and `maya_eats`), and no names are reserved.
  - The `auth/callback` screen shows any `error_description` from a deep link as text.
  - Photo file names use `Math.random`. This is harmless today.
  - Photos whose review was deleted stay in Storage, readable by any signed-in user.
- **1.10 Other dashboard settings to check.** (Dashboard)
  - Supabase: the Site URL, refresh-token rotation, auth rate limits, and that anonymous sign-ins
    are off.
  - Google Cloud: the Places key is restricted to Places API (New) and has quotas.
  - Expo and Supabase accounts use two-factor sign-in. This matters because EAS updates aren't
    code-signed: anyone with the Expo account can ship code to every installed app.

Already correct, no action needed:
- Row-level security is on for every table, and signed-out users can read nothing.
- The views run with the caller's permissions (`security_invoker`). The one `security definer`
  function sets a fixed `search_path`.
- Follows and follow requests are private to the two people.
- Users can't post as someone else, edit or delete others' reviews, move a review to another
  restaurant, or attach someone else's photos.
- Photo uploads must use the app's file names, be at most 2 MB, and stay under 150 per user per day
  (migrations `photo_upload_rules` and `ten_review_photos`).
- Review ids and dates, and Google profile photos, are set only by the database
  (migration `lock_review_insert_and_avatar`). The only picture users can pick is one of the
  app's own, by name (migration `avatar_choice`).
- Only the server writes restaurants. The Edge Function checks the user before calling Google and
  validates every input.
- There are no secrets in the repo.
- Photos are re-encoded before upload, which removes location data (EXIF). Confirm this once by
  opening an uploaded file in an EXIF viewer.

## 2. Before a store release

- **2.1 In-app account deletion** (required by Apple guideline 5.1.1(v) and Google Play). (M) An
  Edge Function with the service role deletes the user's photo folder, then calls
  `auth.admin.deleteUser`. The profile, reviews and friendships are removed automatically through
  `on delete cascade`. Add a button under Settings → Account.
- **2.2 A privacy policy and terms**, hosted at a URL and linked from Settings and the sign-in
  screen. (M) They need to cover the Google account data we keep (name, email, picture), that reviews
  and photos are visible to every user, Supabase and Google as processors, and how long data is kept
  and how to delete it. Also location: asked for only while the app is open, used only to find nearby
  places, rounded to about 1 km and sent to Google through our server for that search, never stored;
  people who say no can still pick an area by hand. After that, fill in Google Play's Data safety form and Apple's privacy labels.
- **2.3 Report and block** for user content (Apple guideline 1.2). (L) Report a review or a user,
  block a user, a way for us to remove reported content, and a contact address.
- **2.4 Sign in with Apple** on iOS. Apple requires it when Google is the only sign-in option
  (guideline 4.8). (M)
- **2.5 Crash and error reporting**, for example Sentry (check the Expo docs for the current setup),
  and a root error boundary. Today a render error in production shows a blank screen and leaves no
  trace. (M)
- **2.6 Refetch when the connection returns and when the app comes to the foreground.** Connect React
  Query's `onlineManager` and `focusManager` to NetInfo and AppState. (S)
- **2.7 Developer accounts:** Apple ($99 a year) and Google Play ($25 once).
- **2.8 We store Google's names and addresses, which Google's terms forbid.** Decided 2026-12-18: keep
  it as is for launch, with the backup plan below ready. Revisit if Google writes to us, cuts the key
  off, or Gourmand grows or earns money.
  - The rule: Google Maps Platform Terms 3.2.3(a) "pre-fetch, index, store, reshare, or rehost Google
    Maps Content" and "copy and save business names, addresses, or user reviews"; 3.2.3(b) no caching
    except as the Service Specific Terms allow, which is only the place ID (forever) and lat/lng (30
    days). The `places` function's `details` saves Google's name, address, city and location into
    `restaurants` for good. The phones' 1-hour in-memory nearby results and Google rating
    (`useGoogleRating`) are the same question on a small scale; nothing is shared between people.
  - If Google cut the key off: everything that asks Google stops (choosing a place for a review, the
    maps' area and address search, Search this area, the rating chip falls back to its link). Everything
    already in our database keeps working, map pins included. The Android map tiles use a separate
    Maps SDK key, which may or may not go with it.
  - Backup plan: search and save places from OpenStreetMap data, keep the Google map, and keep the
    rating chip live (it saves nothing). Showing our own data on a Google map is fine; the terms only
    restrict Google content on non-Google maps (3.2.3(e)). Checked 2026-12-18:
    - OSM's Geocoding guideline: individual results "may be stored and used together with other
      proprietary or third party data without having a share-alike impact", provided they aren't a
      systematic copy of a city's places or a general-purpose geodatabase. Credit is required
      ("© OpenStreetMap contributors", and say the data is under the ODbL), e.g. in Settings and on the map.
    - Not the public Nominatim server: it forbids autocomplete ("strictly forbidden and will get you
      banned") and allows 1 request a second. Photon's public server (komoot) is fair-use with no
      guarantees: fine to try, not to depend on.
    - A hosted OSM search: LocationIQ lets paying customers keep results "as long as you're a customer"
      (free accounts only 48 hours), free plan 5,000 requests a day; Geoapify's free plan is 3,000 a day
      with Geoapify and OSM credit required, but its terms say nothing about storing results; Foursquare
      (not OSM) needs "Powered by Foursquare" wherever its data shows, storage rules in its usage
      guidelines. Still to read before choosing: LocationIQ's terms, Geoapify's API docs, Foursquare's
      usage and autocomplete terms.
    - The work (M to L): the `places` function's autocomplete, nearby, details and locate move to the
      new provider; `google_place_id` becomes a provider-neutral id (existing rows keep theirs);
      attribution in Settings and on the maps; the rating chip finds the Google place ID by name and
      position when a place has none. Expect weaker coverage than Google for new or small places.
  - Also in 3.2.3(d)(iii): no use of the services "in a listings or directory service". Gourmand is a
    diary, not a directory, but it is worth keeping in mind as the restaurant lists grow.
- **2.9 iPhone maps show Google content on Apple Maps, which Google's terms forbid.** (M, needs a build)
  `ThemedMap` sets no `provider`, so react-native-maps uses Apple Maps on iOS (`app.json` has only
  `androidGoogleMapsApiKey`). Terms 3.2.3(e): no Google Maps services "with or near a non-Google Map",
  e.g. "display or use Places content on a non-Google Map": the nearby places and Google-sourced names
  on the iPhone maps are that. Fix before the App Store: `provider={PROVIDER_GOOGLE}` on iOS, a Maps
  SDK for iOS key restricted to the bundle id (`iosGoogleMapsApiKey` in the react-native-maps plugin),
  and a new build; the dark and light map styles then apply on iOS too. Check in the SDK 58 docs
  whether Expo Go on iOS can show it or only a build can.

## 3. Bugs

- **3.3** Rating colours (`ratingColor`, from `RATING_BANDS`) are used as text without
  `ensureContrast` in `RatingInput`. Amber and light green on the light theme's
  background are well below 4.5:1. (S)
- **3.5** The "Reviewed by me" and "Reviewed by people you follow" filters put every matching restaurant id into one `.in('id', …)` query
  and repeats it for every page and count. Past a few hundred reviews the URL gets too long and the
  request fails. Use a join or an RPC instead. (M)

## 4. Development workflow

- **4.1 A separate dev Supabase project.** (M) Today development and every `db:` script use the live
  database. The smoke test (`db:test`) also needs the demo data from `seed.sql`, which the live
  database no longer has, so it can only be run there in a transaction that loads the seed and rolls
  everything back. A free second project (or `supabase start` locally, which needs Docker) for Expo Go
  and testing would leave the live project to installed apps only. This also fully fixes 1.1.
- **4.3 Branches and pull requests** between the two of us, instead of both pushing to `main`.
  (A decision, not a task.)
- **4.4 A component gallery for development** (`src/app/dev/`, only when `__DEV__`). (M) It shows every
  component in each state (loading, empty, error, long text, each rating band, light and dark, several
  accents) with sample data and no sign-in, so a UI change can be checked in one place.
- **4.5 Screenshots of the app taken automatically**, by running it on Expo web with Playwright at
  phone size. (L) The web version needs work first: `VisitDatePicker` opens the Android picker on
  every platform except iOS, and photo upload uses the `File` class from `expo-file-system`.
- **4.7** Saved-setting keys still start with `foodie.` (`ThemeProvider`). Renaming them needs code
  that moves the old values over, or users lose their theme. Cosmetic. (S)

## 5. Performance

- **5.1 Small copies and the upload limit.** (S) New photos get an 800 px small copy for cards and
  strips (`smallPhotoPath`), and these count toward the bucket's 150 uploads a day per user, halving it
  to about 75 photos. If that ever bites, exclude `_sm.jpg` files from the count in the upload policy
  (a migration). Older photos were given small copies by hand on 2026-12-15 (see CHANGELOG), except
  one left full size on purpose for comparison: the Lazeez Shawarma photo (`…/4a2a5488-….jpg`). To
  add its copy, download it with `supabase storage cp --remote --experimental`, shrink it to fit
  800 px at JPEG quality 75, and upload it as `<id>_sm.jpg` (writes to live Storage, so ask first).
- **5.2 `PhotoViewer` renders every photo at once** inside a ScrollView. The restaurant page can pass
  it up to 400. Render only the visible ones (FlatList or a pager). (S)
- **5.3 Long lists render every row.** (M) The You tab and user profiles (up to 1000 reviews) and the
  restaurant page (100) build every `ReviewCard` inside a ScrollView. Use FlatList and pagination.
- **5.8 Later, at scale:** `restaurant_stats` groups the whole `reviews` table on every query. A
  materialized view or stored counters would fix that. Not needed yet. (L)

## 6. Code health

- **6.1 Duplicated code:** a local `Section` component in both `filters.tsx` and `ReviewForm.tsx`; a
  local `Chip` in `filters.tsx` that duplicates `FilterChip`; `(tabs)/profile.tsx` and `user/[id].tsx`
  are about 70% the same (extract a shared `ProfileReviews`); and the pull-to-refresh state logic is
  copied into 6 screens.
- **6.2 Hard-coded colours** instead of tokens: the dark badge ink `#17110F` in `RatingBadge` and
  `ScoreLegend`; `#FFFFFF` and `rgba(…)` overlays in `PhotoViewer`, `RestaurantHero` and `PhotoPicker`;
  and the dimmed backdrop in `UsernameEditor` and `ConfirmDialog`. An `ink`, `overlay` and `onPhoto`
  token set would cover them.
- **6.3 Raw sizes** instead of the type and spacing scale: raw spacing values in several screens;
  11 px text, below the smallest style, in `restaurants.tsx`, `ColorSwatch` and `ReviewCard`; and
  TextInputs that set `fontSize` without `lineHeight` (`RatingInput`, `SearchBar`, `UsernameEditor`,
  `accent-picker`).
- **6.4 Missing tests:** hooks, auth, and all components and screens have no tests. (`reviewPhotos`
  uploads, including the clean-up when one fails, are covered.)

## 7. Ideas

- **7.1 "Searching near" chip in the review form.** The restaurant search already uses the area
  picked on the form's map, but that's hidden until you open the map. A chip above the search box
  ("Searching near: Near me ▾") would show the area and change it in place: your location or a typed
  address or neighbourhood. Design for KingLai23.
- **7.2 "You're at a restaurant: review it?"** When the app opens, look up the nearest food place
  (one `nearby` call, which has a daily limit) and offer to start a review there. Works with the
  location permission the app already asks for, only while the app is open. Doing it with the app
  closed would need "always" location access, which the stores review closely; avoid unless it's
  clearly worth it.
- **7.3 Nearest branch of a chain, and more than five results.** (M) Google's autocomplete returns
  at most five suggestions, chosen by relevance across the 50 km area, and the nearby matches only
  reach 1.5 km. So for a chain the branch you'd expect can be missing: searching "bb.q chicken" near
  Steeles listed branches 4.9 to 49 km away but not the one 4.2 km away. Apps like Google Maps always
  show the nearest branch first, so people will expect it. Fix: a "Not listed? Show more nearby" row
  at the end of the list that runs a Text Search (New) for the typed name, ranked by distance, up to
  20 places in a scrollable list. It is a pricier call than autocomplete (Pro), so only on tap, with
  its own daily limit in `DAILY_LIMITS` / `GLOBAL_DAILY_LIMITS`.
- **7.4 Distances are straight lines.** (S to M) Every "350 m away" in the app, including Google's own
  search distances, is as the crow flies, so a place across a highway looks close but is a long walk
  or drive. Cheapest: label it ("350 m straight line"). Real distance: Routes API Compute Routes
  (basic tier, 10,000 free a month, then $5 per 1,000), asked only for the card someone taps, through
  the `places` function with its own daily limit; needs the Routes API enabled on the Google Cloud
  project. Part of the map redesign in the maps and navigation UX brief for KingLai23.
- **7.5 A shared cache for nearby searches.** (M) Today each phone keeps its own results for an
  hour, so friends exploring the same area each use searches (30 a day each, 150 for everyone).
  Saving each search's results on the server, by area, for about a week would make repeat searches
  of popular areas free for everyone. First check Google's Places terms on what may be stored and
  for how long (place IDs can be kept; coordinates, names and addresses have limits); it may have to
  store only IDs and positions. Worth it once daily usage gets near the limits.
  The phone-side half, decided together with it: keep each phone's nearby results across app
  restarts (React Query's persister on AsyncStorage, JS-only, works in Expo Go) for as long as the
  terms allow, ideally the whole day, so a day of looking for spots never repeats a search. The
  data is a few KB per search.
- **7.6 The tapped pin doesn't always come to the front on Android.** (S) A neighbouring pin can
  cover its name tag, even though `ScoreMarker` gives the selected pin the highest `zIndex`. Rarer
  since pins are grouped (the selected pin is never grouped), but still possible.
