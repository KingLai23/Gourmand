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
- **1.5 The `places` function has no rate limit.** (Medium, M) Any signed-in user can call
  autocomplete and details in a loop, and Google bills every call. Fix: a per-user limit in the
  function (answer 429 when exceeded); daily quotas and a budget alert in Google Cloud (Dashboard);
  and stop retrying without the type filter when Google answers 400.
- **1.6 `details` saves any Google place, not only places that serve food.** (Low-Medium, S)
  Someone could "review" a home address or a school. Fix: add `types` to `DETAILS_FIELD_MASK` and
  reject places that aren't food places before saving. Check first whether the extra field moves the
  request into a more expensive Places pricing tier.
- **1.7 The photo upload rule only checks the folder.** (Low-Medium, S) A user can upload any number
  of 5 MB files, under any name, into their own folder, and every signed-in user can read them. Fix:
  require the same file-name pattern as `review_photo_paths_ok` in the Storage INSERT policy, and
  consider a cap per user.
- **1.8 The session is stored unencrypted, and Android backup is on.** (Low, S) Set
  `"android": {"allowBackup": false}` in `app.json` (needs a new build). Encrypting the session with
  a key in `expo-secure-store` is optional.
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
- Friends lists are private.
- Users can't post as someone else, edit or delete others' reviews, move a review to another
  restaurant, or attach someone else's photos.
- Review ids and dates, and profile pictures, are set only by the database
  (migration `lock_review_insert_and_avatar`).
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
  and how to delete it. After that, fill in Google Play's Data safety form and Apple's privacy labels.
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

## 3. Bugs

- **3.1** Settings: the accent "Reset" button's accessibility label says "Sand", but the default
  accent is Brass. (S)
- **3.2** The `danger` variant of `Button` uses `onAccent`, which is computed from the user's accent,
  as its text colour. With some accents, "Delete review" fails the contrast check. (S)
- **3.3** Rating colours are used as text without `ensureContrast` in `RatingInput` and `filters.tsx`.
  Amber and light green on the light theme's background are well below the 4.5:1 contrast DESIGN.md
  requires. (S)
- **3.4** `user/[id]`: if `useFriends` fails, the Add friend button spins forever, because
  `isFriend` stays `undefined`. (S)
- **3.5** The "Reviewed by me" filter puts every reviewed restaurant id into one `.in('id', …)` query
  and repeats it for every page and count. Past a few hundred reviews the URL gets too long and the
  request fails. Use a join or an RPC instead. (M)
- **3.6** Restaurant page: the review count comes from the stats view, but the score histogram uses
  only the first 100 reviews loaded, so the two disagree past 100 reviews. (S)
- **3.7** `ReviewForm` doesn't warn before discarding: swiping the screen down loses a filled-in
  review. (S)
- **3.8** `useRestaurantFilters` keeps the filters in a module-level store, so they survive sign-out
  and carry over to the next user. (S)
- **3.9** The error states on the profile and user screens say "Pull down to try again" but have no
  retry button. (S)

## 4. Development workflow

- **4.1 A separate dev Supabase project.** (M) Today development and every `db:` script use the live
  database. The smoke test (`db:test`) also needs the demo data from `seed.sql`, which the live
  database no longer has, so it can only be run there in a transaction that loads the seed and rolls
  everything back. A free second project (or `supabase start` locally, which needs Docker) for Expo Go
  and testing would leave the live project to installed apps only. This also fully fixes 1.1.
- **4.2 CI:** a GitHub Action that runs typecheck, lint and tests on every push and pull request. (S)
- **4.3 Branches and pull requests** between the two of us, instead of both pushing to `main`.
  (A decision, not a task.)
- **4.4 A component gallery for development** (`src/app/dev/`, only when `__DEV__`). (M) It shows every
  component in each state (loading, empty, error, long text, each rating band, light and dark, several
  accents) with sample data and no sign-in, so a UI change can be checked in one place.
- **4.5 Screenshots of the app taken automatically**, by running it on Expo web with Playwright at
  phone size. (L) The web version needs work first: `NativeTabs` may not render on web,
  `VisitDatePicker` opens the Android picker on every platform except iOS, photo upload uses the
  `File` class from `expo-file-system`, and `Alert.alert` appears to do nothing on web.
- **4.6 Unused native packages:** `expo-glass-effect`, `@expo/ui`, `expo-symbols` and `expo-device`
  are never imported. Removing them changes the native fingerprint, so it needs a new build. (S)
- **4.7** Saved-setting keys still start with `foodie.` (`ThemeProvider`). Renaming them needs code
  that moves the old values over, or users lose their theme. Cosmetic. (S)

## 5. Performance

- **5.1 Full-size photos are downloaded for small thumbnails.** (M) The roughly 1600 px JPEG is
  loaded for 48 px thumbnails, 76 px strips and 120 px banners. Upload a small thumbnail next to each
  photo (or use Supabase image transforms, which need a paid plan), and give `expo-image`
  `cachePolicy: 'memory-disk'` and a placeholder.
- **5.2 `PhotoViewer` renders every photo at once** inside a ScrollView. The restaurant page can pass
  it up to 400. Render only the visible ones (FlatList or a pager). (S)
- **5.3 Long lists render every row.** (M) The You tab and user profiles (up to 1000 reviews) and the
  restaurant page (100) build every `ReviewCard` inside a ScrollView. Use FlatList and pagination.
- **5.4 The restaurant page waits for three requests.** The `RestaurantStats` row the user tapped is
  already cached; pass it as `placeholderData` so the page appears immediately. (S)
- **5.5 The filter sliders** send a count query at every 0.5 step while dragging. Debounce them. (S)
- **5.6 Photos are resized and uploaded one at a time.** Running them with `Promise.all` makes posting
  a review with 4 photos noticeably faster. (S)
- **5.7** Every query uses a 30-second `staleTime`. Friends, profiles and cities change rarely and
  could use several minutes. (S)
- **5.8 Later, at scale:** `restaurant_stats` groups the whole `reviews` table on every query. A
  materialized view or stored counters would fix that. Not needed yet. (L)

## 6. Code health

- **6.1 Duplicated code:** a local `Section` component in both `filters.tsx` and `ReviewForm.tsx`; a
  local `Chip` in `filters.tsx` that duplicates `FilterChip`; `(tabs)/profile.tsx` and `user/[id].tsx`
  are about 70% the same (extract a shared `ProfileReviews`); and the pull-to-refresh state logic is
  copied into 6 screens.
- **6.2 Hard-coded colours** instead of tokens: `#17110F` in `RatingBadge`, and `#FFFFFF` and `rgba(…)`
  overlays in `PhotoViewer`, `RestaurantHero`, `PhotoPicker` and `UsernameEditor`. An `overlay` /
  `onPhoto` token pair would cover them.
- **6.3 Raw sizes** instead of the type and spacing scale: raw spacing values in several screens;
  font sizes off the scale in `restaurants.tsx` (11) and `TopRatedMenu`; TextInputs that set
  `fontSize` without `lineHeight` (`RatingInput`, `SearchBar`, `UsernameEditor`, `accent-picker`);
  and the wordmark drawn at three different sizes (26, 34, 36).
- **6.4 Missing tests:** hooks, `reviewPhotos` (including the rollback when an upload fails), auth,
  and all components and screens have no tests.
