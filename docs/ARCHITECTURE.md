# Gourmand architecture

How the app is put together, for anyone about to change it. The product is in PRODUCT.md, the look in
DESIGN.md, setup and the database rules in README.md. Written 2026-12-14 from the code at `7513c61`;
cite symbols, not line numbers, and update this file when the structure changes.

## Stack

Expo SDK 58 (React Native 0.88, React 19.3, React Compiler on), Expo Router (typed routes), TanStack
React Query for all server data, Supabase (Postgres + RLS, Auth with Google, Storage, one Edge Function).
No global state library: server state lives in React Query, and the few client settings (theme, accent)
live in `ThemeProvider` backed by AsyncStorage.

## Startup (`src/app/_layout.tsx`)

1. The native splash stays up while Gloock 400 and Jost 400/500/600 load.
2. `QueryClientProvider` (defaults: `staleTime` 30 s, `retry` 1) → `AuthProvider` → `AppThemeProvider`.
3. The saved session, the guest choice and theme settings load from AsyncStorage in parallel;
   `LoadingScreen` until all are ready.
4. `Stack.Protected` splits the routes. Signed in or a guest (`useAuth().guest`, "Continue without an
   account", 2026-12-18): the tabs, restaurant and user pages, Settings, filters and the accent picker.
   Inside that, signed in only: review/new, review/[id]/edit, watchlist/add and find-people. Not signed
   in: sign-in, which a guest can also open from Sign in. In the tabs, `Tabs.Protected` keeps You and
   Followers to signed-in people, and `FloatingTabBar` leaves out the Review sticker without a session.
   Guest reads work because the anon role can select profiles, restaurants, reviews, the stats views,
   `weekly_top_rated()` and review photos (`20261218000000_guest_read.sql`); everything else stays
   authenticated-only, and the `places` function still needs a signed-in token.

## Screens

| Route | Shows | Data (hooks) | Main components |
|---|---|---|---|
| `(tabs)/index` Home | Wordmark, search, Map; weekly Top 10 (or a map of every reviewed place), From your watchlist (hidden while the list is empty), From people you follow, Recently reviewed (hidden while empty); before any reviews exist, a first-review card in place of the chart | `useWeeklyChart`, `useWatchlist`, `useWatchlistReviews`, `useRecentReviews`, `useFollowingReviews`, `useConnections`, `useRestaurantSearch` | `WeeklyChart`, `ReviewCard compact`, `Skeleton`, `RestaurantCard`, `Section`, `SearchBar` |
| `(tabs)/restaurants` | Paged, filtered list of reviewed places, ranked on score sorts, with who has been; sort pill and sheet; Nearest (within 50 km of the map area); map view | `useRestaurantList` (infinite, 25/page), `useNearestRestaurants`, `useRestaurantCount`, `usePlacePeople`, `useWatchlist` | `RestaurantCard`, `SearchBar`, `FilterChip`, `ActionSheet`, `AreaChips`, `LoadError`, `Skeleton` |
| `(tabs)/profile` (You) | Avatar (tap to change), username, stats, watchlist (hold a place to remove it), my reviews | `useMyProfile`, `useMyReviews`, `useUpdateAvatarChoice`, `useWatchlist`, `useRemoveFromWatchlist` | `ProfileHeader`, `AvatarPicker`, `UsernameEditor`, `ProfileStats`, `WatchlistShelf`, `ReviewFilterControls`, `ReviewCard`, `LoadError` |
| `(tabs)/followers` | Requests to follow you (accept / decline); Following (most recently active first, each with whether they follow you back, their latest review and count; your unanswered requests under them, with Cancel) and Followers (Follow back); search from 8; hold to view, unfollow or remove | `useConnections`, `useFollowingActivity`, `useUnfollow`, `useRemoveFollower`, `useAcceptFollower` | `FollowRow`, `PersonRow`, `FollowAction`, `RequestActions`, `SegmentedControl`, `ActionSheet`, `SearchBar`, `LoadError`, `Skeleton` |
| `settings` (from the gear on You, or beside a guest's Sign in) | Appearance, accent colour, sign out (a guest: Sign in, which opens `sign-in`) | `useTheme`, `useAuth` | `SegmentedControl`, `ColorSwatch` |
| `restaurant/[id]` | Hero photo (or monogram), address → Maps, rating spread, Watch / Watching, reviews (filters from 6); name in the header once scrolled | `useRestaurant`, `useRestaurantStats`, `useRestaurantReviews`, `useIsWatching`, `useAddToWatchlist`/`useRemoveFromWatchlist` | `RestaurantHero`, `RatingBreakdown`, `ReviewCard`, `LoadError`, `Skeleton` |
| `user/[id]` | Someone's profile, Follow / Requested / Following and a "Follows you" tag, Accept / Decline when they've asked to follow you, their watchlist if you follow each other (view only, an empty one says so; a one-way follow says why it's hidden; hidden otherwise); name in the header once scrolled; offline vs not found | `useProfile`, `useUserReviews`, `useUserWatchlist`, `useRelationship`, `useFollow`/`useUnfollow` | `ProfileHeader`, `ProfileStats`, `PersonWatchlist`, `RequestActions`, `ReviewCard`, `LoadError` |
| `review/new` (modal) | Review form; warns if you already reviewed the place | `useRestaurant`, `useMyReviewFor`, `useCreateReview` | `ReviewForm` (`PlacesAutocomplete`, `RatingInput`, `PhotoPicker`, `VisitDatePicker`) |
| `review/[id]/edit` (modal) | Edit or delete a review | `useReview`, `useUpdateReview`, `useDeleteReview` | `ReviewForm` |
| `filters` (modal) | City, minimum scores, review count, reviewed by (anyone / following / me); the sort is on the tab | `useRestaurantCount`, `useReviewedCities` | `SegmentedControl`, Slider, `RatingBadge` |
| `accent-picker` (modal) | Colour wheel + hex | none | `reanimated-color-picker` |
| `find-people` (modal) | Username search (`q` starts it); a result opens the profile; Follow asks to follow | `useUserSearch`, `useFollow` | `SearchBar`, `PersonRow`, `LoadError`, `Skeleton` |
| `watchlist/add` (modal) | Add places to your watchlist: the review form's search and map; stays open to add several and lists them, each with ✕; tapping a place already on the list takes it off; says when it's full (places faded, "List full"); rows show Gourmand scores; Done closes it | `useWatchlist`, `useAddToWatchlist`, `useRemoveFromWatchlist` | `PlacesAutocomplete` |
| `sign-in` | Wordmark, tagline, Google button, "Continue without an account" | `useAuth` | `Button` |
| `auth/callback` | Finishes the OAuth code exchange when Android delivers it as a deep link | `exchangeAuthCode` | none |

Several screens keep small private components inside the screen file (`Discover`, `FollowButton`,
`AddButton`, `WatchButton`, `WatchlistReviews`, a local `Section` and `Chip` in `filters.tsx`). Search the screen file when a component
isn't in `src/components/`.

## Data layer (`src/api/`)

Every server read is a React Query hook. Keys:

| Key prefix | Hooks | Source |
|---|---|---|
| `['reviews', …]` | `useReview`, `useMyReviewFor`, `useRecentReviews`, `useFollowingReviews`, `useWatchlistReviews`, `useUserReviews`/`useMyReviews`, `useRestaurantReviews` | `reviews` (+ author and restaurant embeds); RPCs `following_reviews()`, `watchlist_reviews()` |
| `['restaurants', …]` | `useRestaurant`, `useRestaurantStats`, `useWeeklyChart`, `useRestaurantSearch`, `useRestaurantList`, `useRestaurantCount`, `useReviewedCities` | `restaurants`; views `restaurant_stats`, `reviewed_cities`; RPC `weekly_top_rated()` |
| `['profile', uid]` | `useProfile`, `useMyProfile` | `profiles` |
| `['follows', …]` | `useConnections` (every follow you're part of, split into following, followers, requests and sent; the tab bar polls it every minute), `useFollowCounts` (yours from `useConnections`, anyone else's from `follow_counts()`), `useRelationship`, `useFollowingIds`, `useUserSearch`; mutations `useFollow`, `useUnfollow`, `useAcceptFollower`, `useRemoveFollower` | `follows` + `profiles` |
| `['watchlist', …]` | `useWatchlist`, `useUserWatchlist` (someone you follow each other with), `useIsWatching`; mutations `useAddToWatchlist`, `useRemoveFromWatchlist` | `watchlist` + `restaurants` + `restaurant_stats` |
| `['places', …]` | `usePlaceSearch`; mutation `useSelectPlace` | Edge Function `places` |

Invalidation: any review write invalidates all of `['reviews']`, `['restaurants']` and `['watchlist']` (its cards show scores); watchlist changes invalidate `['watchlist']` and `['reviews','watchlist']`; follow changes also invalidate `['watchlist']` (they decide whose lists you can see) and `['restaurants']`; a username change
invalidates `['reviews']`; follow changes invalidate `['follows']` and `['reviews','following']`; sign-out
clears the whole cache.

**Restaurants are written only by the server.** The app never inserts into `restaurants`: choosing a
place calls the `places` function's `details` action, which fetches it from Google and upserts it with
the service role. So names and addresses always come from Google. It saves only places Google lists
as food or drink places (`isFoodPlace`: `food` or a type from Google's "Food and Drink" list
anywhere in the place's types); anything else, such as a house or a school, gets "That place isn't a
restaurant, café, bar or other food place." (422). Autocomplete asks Google for food places only and
doesn't retry without that filter, so a rejected filter shows up as an error instead of a second
billed call.

**Restaurant search stays local.** Google's autocomplete returns at most five suggestions, ranked by
how well the name matches, and a location *bias* only nudges them, so same-named places anywhere
could take the slots. When the review form knows an area (your location, or an area picked on its
map), the function asks Google with a `locationRestriction` circle of 50 km (`SEARCH_RADIUS_M`,
Google's maximum) and an `origin`, so only places in that area come back, each with its distance.
The map's own area search keeps a 5 km bias instead, since it is how you jump somewhere else.
Google's food filter (`includedPrimaryTypes`) only checks a place's primary type, and its broad
"food" type also covers supermarkets, so the function drops suggestions whose types aren't on the
food list (`parseAutocomplete`'s `foodOnly`).

The form then builds its list with `combinePlaceResults` (`src/utils/placeMatch.ts`): places from the
map's nearby search (within 1.5 km of the area, loaded once per area, also while the map is closed)
whose names match what was typed come first, then Google's suggestions, each group nearest first and
without repeats. For a chain, Google's five slots may all go to other branches; the nearby search
puts the one round the corner back on top at no extra cost. The form asks for the location once when
the map opens or a search starts and keeps the answer even if the map closes; without an area it
says so and offers "Use my location".

The Home and Restaurants maps (`RestaurantsMap`) show unreviewed places from the same `nearby`
action, asked differently: the radius covers the area on screen (`searchRadiusFor`, 200 m to 3 km)
and Google ranks by popularity, so the 20 results spread across the view instead of bunching round
its centre. The map searches once when it opens on an area, then only when "Search this area" is
tapped. Pins from every search this phone still holds stay on the map (`useFoundNearbyPlaces`).
The pill under the top row shows the search's state: searching, failed with a retry, or the daily
limit reached (`isLimitError`, an HTTP 429).

Every map is built the same way: `ThemedMap` is the only component that creates a map, and it
shares what it shows (region, size, a way to move it, taps on the map) through `useMapViewport`.
Screens describe their pins (`LayerPin`: position, score, selected, name tag, watched, what a tap
does) and hand them to `PinLayer`, which draws them with the same behaviour everywhere: the Home and
Restaurants maps (`RestaurantsMap`), the restaurant map (`restaurant-map/[id]`) and the review
picker (`PlacesAutocomplete`). Whether a place is watched comes from `useWatchedIds`.

Pins that would sit within 40 screen points of each other are drawn as one group
(`groupPins` in `src/utils/pinGroups.ts`, recomputed whenever the map stops moving), led by the
best-scored member. Tapping a group zooms to fit it; a group whose places are all within 25 m
(`isStacked`) fans out round its spot instead (`fanOut`), and stays open until the zoom changes or
the map is tapped. Pins a selected pin would cover (`coveredBy`) are drawn as dots in place.
The restaurant map's "Explore nearby" sets the map area to the place (without adding it to recent
areas), switches Restaurants to its map, and `router.dismissTo('/restaurants')`.

## Database (`supabase/migrations/`)

Tables `profiles`, `restaurants`, `reviews`, `follows` (follower → followee, `pending` until the followee accepts, which stamps `accepted_at`; readable only by the two people; the follower can only ask, the followee can only accept, and either can delete), `watchlist` (up to 10 places each, enforced by the trigger `watchlist_limit`; readable by its owner and the people they follow each other with through `private.is_mutual_follow()`, a security-definer helper in the `private` schema, which the API doesn't serve), the saved weekly charts
`top_rated_weeks` and `top_rated_entries` (no direct access), and `places_usage` (the places
function's daily counts, no access from the app; see "Limits on Google Places calls"); views `restaurant_stats` and
`reviewed_cities` (both `security_invoker`); RPCs `following_reviews()` (reviews by the people you follow, accepted only), `follow_counts(person)` (anyone's follower and following counts, accepted only; security definer, the numbers but never who), `watchlist_reviews()` (every review of your own watchlist's places, yours included) and `weekly_top_rated()` (security
definer: it saves any missing chart weeks, then returns this week's chart with last week's places);
trigger `handle_new_user` makes a profile on first sign-in, copying the Google photo into `avatar_url`. `profiles.avatar_choice` names one of the app's own pictures (`src/utils/avatars.ts`, art in `assets/avatars/`) or is null for the Google photo; a check constraint allows only those names. Access is enforced by RLS plus column-level grants; README.md "Who can do
what" is the intended policy and `supabase/tests/smoke_test.sql` (`npm run db:test`) proves most of it.
After a schema change: `npm run db:types` regenerates `src/types/db.ts`; `src/types/models.ts` holds
short names.

## Limits on Google Places calls

This is the canonical description of the limits. The numbers live in `DAILY_LIMITS` and
`GLOBAL_DAILY_LIMITS` in `supabase/functions/places/lib.ts`; change them there and here together, then
redeploy the function. Migration `20261215000000_places_usage` holds the counting
(`20261218010000_places_rating` adds `rating` to the actions it accepts).

Every call the `places` Edge Function makes to Google costs money, and anyone with a Google account
can sign in, so the function limits calls per day (a calendar day in Toronto time) before it asks
Google. A refused call never reaches Google and costs nothing.

| Action | Used for | Per user per day | All users per day |
|---|---|---|---|
| `autocomplete` | Typing in "Where did you eat?" or the map's area search | 100 | 300 |
| `details` | Choosing a restaurant (also saves it) | 20 | 150, shared with `locate` |
| `locate` | Choosing an area or address on the map | 20 | (shared with `details`) |
| `nearby` | Restaurants near a point on the map | 30 | 150 |
| `rating` | The Google chip on a restaurant page (`GoogleMapsChip`) | 10 | 32 |

- **What one call is:** one request to Google, counted once whatever it returns. One `nearby`
  call is one search and brings back up to 20 places, so 30 a day is 30 searches (up to about 600
  places), not 30 restaurants.
- **What the app reuses:** each phone keeps a nearby search's results for an hour (matched to
  the centre rounded to about 100 m and the radius to 100 m), so searching the same spot again in
  that time costs nothing. The map doesn't offer "Search this area" over a view an earlier search
  still covers (`isSearched`), and each map reopens where it was left with its last search. Nothing is kept once the app closes, and nothing is shared between
  people: two people searching the same street each use a search. A shared cache is backlog 7.5.
- **Per user** stops one person or script from hammering the function. Normal use is far below:
  one place search is a handful of autocompletes, one review one `details`.
- **All users together** stops many accounts adding up. It is set per kind of Google charge (`details`
  and `locate` are both Place Details), so that a 31-day month at the limits stays inside Google's free
  monthly allowance for each (in 2026: 10,000 autocomplete requests, 5,000 Place Details at the Pro
  rate, which asking for a place's name puts every lookup in, 5,000 Nearby Search, 1,000 Place Details
  at the Enterprise rate, which asking for a rating puts `rating` in; check Google's price list before
  raising a limit). A test in `lib.test.ts` checks this.
- **How it's counted:** before calling Google the function calls `take_places_call()` with the
  service role. It counts the call only if both limits allow it, one caller at a time so calls at the
  same moment can't both slip under a limit, and answers `ok`, `user_limit` or `global_limit`. Refused
  calls aren't counted. If the check itself fails, the function refuses too (503) rather than call
  Google unchecked.
- **What users see:** a refused call answers 429 with "You've reached today's limit for restaurant
  searches. Try again tomorrow." (or, at the global limit, that search is resting for today), which
  the app shows where the results would be. `rating` is the exception: refused, it answers no rating
  (200), and the chip stays a plain "Google Maps" link, so nobody sees a limit for it.
- **The rating is never stored.** Google's terms allow keeping only the place ID, so each phone asks
  when a restaurant page opens and keeps the answer in memory for an hour (`useGoogleRating`).
  Signed-out visitors don't ask (the function needs an account) and see the plain link.
- `places_usage` keeps one row per user, day and action; rows older than a week are deleted as new
  calls come in. The app can neither read the table nor call `take_places_call()`.
- A separate hard stop on Google's side, daily quotas on the key in Google Cloud, is backlog 1.5.

## Auth (`src/lib/auth.tsx`, `src/utils/authUrl.ts`)

Google via Supabase OAuth with PKCE. `signInWithGoogle` opens an auth session in the in-app browser;
the code comes back either as the browser result or (on Android) as a deep link to `auth/callback`, and
`exchangeAuthCode` makes sure each code is exchanged once. `getAuthRedirectUrl` handles the Expo Go
cases: tunnel host (`exps://…`), the IP-address dead end, and the iOS fallback to the app's own scheme
`foodhallto://`. Expo Go on Android can report itself as a bare app (`Constants.executionEnvironment`),
and then `Linking.createURL` returns `foodhallto://…`, which Android opens in an installed build instead
of Expo Go. So whenever the code comes from a dev server (`Constants.expoGoConfig` is set) and a tunnel
host is known, the tunnel address is used.

## Theme (`src/theme/`)

`tokens.ts` holds the palette, `lightColors`/`darkColors`, `spacing`, `radius`, `fonts`, `typography`
(seven variants) and the accent presets. `ThemeProvider` resolves light/dark/system and overrides three
colours from the user's accent: `accent`, `onAccent` (readable text on it) and `accentText` (accent
adjusted to 4.5:1 on the background). Use `AppText` with a `variant` and a `color` token rather than
raw styles. The design rules live in DESIGN.md.

## Photos (`src/lib/reviewPhotos.ts`)

Pick (`expo-image-picker`) → shrink to ≤1600 px JPEG with `expo-image-manipulator` (which also drops
EXIF/GPS) → upload on submit to the private `review-photos` bucket at `<uid>/<uuid>.jpg` (rolled back if
any upload fails) → the review row stores `photo_paths`. Display goes through `reviewPhotoSource`: the
authenticated storage URL with the session token in headers and a stable `cacheKey`, rendered by
`ReviewPhoto` (expo-image, kept in memory and on disk). There are no signed URLs.

Each new photo also gets a small copy, at most 800 px on each side (`PHOTO_SMALL_EDGE`), stored next to
it as `<uid>/<uuid>_sm.jpg` (`smallPhotoPath`); the name passes the same upload rule, so no Storage rule
changed. Small copies upload after every full photo has, best effort: a failed one never fails the
review. Cards, Top 10 cards, review banners on Home, photo strips and the photo picker pass `small`;
full-width photos (the restaurant page's hero, the Top 10 spotlight) and the photo viewer load the full
file. When a small copy is missing (photos from before 2026-12-15), `ReviewPhoto` falls back to the full
photo. Deleting a photo deletes its small copy too. Small copies count toward the bucket's 150 uploads a
day per user, so a user can now add about 30 photos a day.

## Tests

Pure helpers in `src/utils/*.test.ts`, one error mapper in `src/api/profiles.test.ts`, the Edge
Function's `lib.test.ts`, and the SQL smoke test. Hooks, components and screens are untested
(`@testing-library/react-native` isn't installed).
