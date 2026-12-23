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

## 2026-12-22

- **Database live, app not on phones yet: average Value on restaurant pages and the Top 10's number
  one** (user request 2026-12-22). JavaScript only on the app side; it reaches phones with the next
  app update. Not checked on a phone.
  **Database:** migration `20261222010000_value_averages` applied on 2026-12-22, after a rolled-back
  trial with the demo data and the smoke test; the smoke test passed again after it, and `db.ts`
  matches the live schema. `restaurant_stats`, the saved charts and `weekly_top_rated()` now carry
  the average of the reviews that rated Value.
  - The restaurant page's ratings card has a Value row, and its four rows are smaller (12 pt).
  - The number one's scores line ends with Value. It's a dash until the chart of Monday 2026-12-28,
    since this week's was already saved.
- **Database live, app not on phones yet: a Value score on reviews** (user request 2026-12-22).
  JavaScript only on the app side; it reaches phones with the next app update. Not checked on a phone.
  **Database:** migration `20261222000000_review_value` applied on 2026-12-22. Before that, it ran
  with the demo data and the smoke test in a rolled-back transaction (all checks passed); after it,
  the smoke test passed again on the live schema, and `db.ts` matches it. The 9 existing reviews
  have no Value.
  - Value is rated 0 to 10 like the other scores, and a new review needs it. A review from before can
    still be edited without one.
  - Review cards, compact and full, show the four category scores two by two, with a dash for Value
    when it wasn't rated.
  - The database lets Value be empty, since phones without the update still post reviews without it.
  - Not in the Restaurants filters and sorting, and it doesn't affect the Top 10 ranking.

## 2026-12-21

- **Database live, app not on phones yet: up to 10 photos on a review** (was 4; user request
  2026-12-21). JavaScript only on the app side; it reaches phones with the next app update, and until
  then the app still stops at 4. Not checked on a phone.
  **Database:** migration `20261221000000_ten_review_photos` applied on 2026-12-21. Before that, it
  ran with the demo data and the smoke test in a rolled-back transaction (all checks passed); after
  it, the smoke test passed again on the live schema. Each user can now upload 150 files in 24 hours
  (was 60): every photo is two files, so that is 7 reviews with 10 photos each.

## 2026-12-18

- **Not on phones yet: Christmas theme** (user requests 2026-12-18; `main` at `393b313`).
  JavaScript and pictures only, so it reaches phones with the next app update, and it still runs in
  Expo Go. Not checked on a phone. To come out around mid-February 2027.
  - On by default. Settings > Appearance has a "Christmas theme" switch; its row stays snowy even
    when the theme is off, as a sneak peek.
  - Snow falls over the tabs and Settings, under the tab bar. None with Reduce Motion.
  - Boxes get snow piled on their corners: review cards (Home, your profile and other people's),
    the Top 10, the watchlist, Restaurants rows, the Followers and Following lists, follow requests
    and the profile summary.
  - About one box in three wears a steady string of lights along its top edge instead: red, green,
    gold and blue bulbs, fewer of them and unevenly spaced.
  - About one box in six has a snowman (scarf in your accent colour) or a reindeer standing on top.
  - Each box's snow, lights or friend stays the same every visit, and none of it moves the layout.
  - The Settings switch is now drawn by the app, so it sits centred in its row.
- **Database live, app not on phones yet: guest mode** (user request 2026-12-18; `main` at
  `61568ee`). JavaScript only on the app side; it reaches phones with the next app update. Not
  checked on a phone.
  **Database:** migration `20261218000000_guest_read` applied on 2026-12-18. Before that, it ran
  with the demo data and the smoke test in a rolled-back transaction (all checks passed); after it,
  the smoke test passed again on the live schema, and `db.ts` came out unchanged. Signed-out
  visitors can now read profiles (username, picture, when they joined), restaurants, reviews, the
  weekly Top 10 and review photos, through the app or with its public key. They still can't write
  anything or see follows and watchlists. The app on phones still asks everyone to sign in until the
  next app update.
  - "Continue without an account" under the Google button opens the app read only, and the app
    remembers it until you sign in.
  - Without an account the tab bar is Home and Restaurants, with no Review button. Settings and a
    Sign in button sit at the top right of both, and Settings keeps light / dark and the accent
    colour. Every Sign in opens the sign-in screen.
  - Guests see the Top 10, Recently reviewed, restaurants, restaurant pages, profiles and photos.
    Anything that needs an account or follows is left out: the watchlist and "From people you
    follow" feeds, review and watch buttons, follow buttons and counts, the Reviewed by filter, and
    map search through Google (places nobody has reviewed, typed areas).
  - Filters' Cancel on iOS now has room around the word inside its glass button, like Done on Find
    people.

## 2026-12-17

- **Not on phones yet: Followers tab touch-ups** (user requests 2026-12-17; `main` at `cd12f77`).
  JavaScript only and no database change; it reaches phones with the next app update. Not checked
  on a phone.
  - Requests to you and requests you sent sit at the top, each folded in its own box; open, the
    people are inside that box, and past three there's "Show N more". Under them are only your
    Following and Followers lists.
  - With no follows at all, you still get the Following / Followers switch, each list with its own
    empty message.
  - The request count on the tab bar sits on the corner of the Followers icon.
  - Buttons keep their width while they load, and the follow button on a profile is the same width
    whether it says Follow, Requested or Following.

- **Not on phones yet: sliding switches and top fades** (user requests 2026-12-17; `main` at
  `f2b9aef`). JavaScript only and no database change; it reaches phones with the next app update. Not
  checked on a phone.
  - Switches such as Following / Followers, the Filters options and Appearance in Settings slide
    their highlight to the option you tap, like the tab bar, and jump straight there with Reduce
    Motion on.
  - Someone's profile and a restaurant's page fade their content out under the header as you
    scroll, like the tabs, instead of cutting it off.

- **Database live, app not on phones yet: follows replace friends** (user request 2026-12-17;
  `main` at `f7e73dd`). JavaScript only on the app side; it reaches phones with the next app
  update. Not checked on a phone.
  **Database:** migration `20261217000000_follows` applied on 2026-12-17. Before that, it ran with
  the demo data and the smoke test in a rolled-back transaction (all checks passed); after it, the
  smoke test passed again on the live schema and `db.ts` was regenerated. The one mutual friendship
  became two accepted follows. The migration dropped `friendships`, `friend_reviews()` and
  `are_mutual_friends()`, so the app on phones has a broken Friends tab and an empty "From your
  friends" until the next app update. The smoke test's Places global-limit checks now count today's
  real calls, so they also pass on the live database.
  - You ask to follow someone and they accept or decline; the same the other way. Following
    someone (once accepted) puts their reviews in "From people you follow" on Home, on restaurant
    rows and in the Following filters. People who follow each other see each other's watchlists.
  - The Friends tab is now **Followers**: requests to follow you at the top (Accept / ✕), then
    Following (each row says whether they follow you back) and Followers (with Follow back). Your
    unanswered requests were under Following at first; see the touch-ups above. Hold someone to unfollow or remove them.
    The tab shows how many requests are waiting.
  - Profiles: Follow / Requested / Following, a "Follows you" tag, and Accept / Decline when they've
    asked to follow you. Add friend is now Find people.
  - Polish: the Following / Followers switch shows each count in its own pill; a sent request is taken back with the same round ✕ as Decline; Find
    people closes with Done at the top right (it had Cancel, though nothing is left to cancel).
  - Follow requests start folded into one row (the newest askers' pictures, "maya and 4 others"
    and the count); tap it to open them (user request 2026-12-17). The tab badge still counts them.
  - Both lists can be searched by username whenever they have anyone in them (it used to wait
    for 8 people); on Following the search also narrows your waiting requests (user request
    2026-12-17).
  - Profile header: beside the picture only the name, the follower and following counts and
    "Regular since", made smaller so they're exactly the picture's height (user requests
    2026-12-17). The follow button and "Follows you" / "You follow each other" sit in a row under
    it; Following and Requested open a sheet to unfollow or take the request back.
  - Existing friends carry over: two people who had added each other follow each other; a one-way
    add becomes a request for the other person to accept.
  - Profiles show how many followers and following someone has. On You, each count opens that
    list on the Followers tab. **Database:** migration `20261217010000_follow_counts` (function
    `follow_counts(person)`: the two numbers for anyone, accepted follows only, never who) applied
    on 2026-12-17, after a rolled-back run with the demo data and the smoke test; the smoke test
    passed again on the live schema and `db.ts` was regenerated.
  - Database: table `follows` (pending until the followee accepts; only the two people can see
    it), `following_reviews()`, and `private.is_mutual_follow()` for the watchlist rule.

- **Not on phones yet: Add to watchlist polish** (`main` at `0e22f59`). JavaScript only and no database
  change; it reaches phones with the next app build. Not checked on a phone.
  - Done at the top right closes the screen. Places in search results and the Nearby list show
    their Gourmand score, and the place you tap shows its own spinner. While your list is full,
    the places you could add are faded and the map card says "List full".
  - A failed add or remove opens a dialog naming the place. Places in "Added" show their city.
  - The review form's restaurant picker shares these rows, so it shows scores and larger names too.
- **Not on phones yet: Friends tab polish** (`main` at `5eb9afd`). JavaScript only and no database change
  (activity comes from the existing `friend_reviews()` function); it reaches phones with the next
  app build. Not checked on a phone.
  - Friends are sorted by who reviewed most recently, and each row shows their latest place with
    its score sticker, how long ago, and how many reviews they've written. Hold a friend to view
    their profile or remove them. From 8 friends there's a search box.
  - Add friend: tap someone to see their profile before adding; Add no longer flips back to "Add"
    for a moment after a tap, is easier to hit, and screen readers can reach it. iOS has Cancel.
  - Both screens load with placeholder rows and fail with Try again; a failed refresh says so.
- **Not on phones yet: Restaurants tab polish** (`main` at `1fe163d`). JavaScript only and no database
  change (the Friends filter uses the existing `friend_reviews()` function), but like the entries
  below it reaches phones with the next app build. Not checked on a phone.
  - On score sorts the list is a chart: each place has its number, with ties sharing one. Scores
    are bigger, tilted stickers. Rows show which friends have been (or that you have), carry a
    bookmark for places on your watchlist, and drop the arrow. Screen readers now hear the score.
  - The sort is a pill beside the count ("24 restaurants", now exact) that opens a Sort sheet. New
    sort: Nearest, from your location or an area you type, within 50 km. The Filters sheet loses
    its sort and gains "Reviewed by: Friends"; its minimum scores show as stickers (the old
    coloured text was too faint), "No matches" can't be applied, and iOS has Cancel.
  - The header scrolls away with the list. Active filters are one sideways row of chips. Loading
    shows placeholder rows; a failed next page or refresh says so with Try again; a search with
    no results says only reviewed places are listed and offers Clear search.
- **Not on phones yet: writing a review from the tab bar, and Home polish** (`main` at `ef664bc`).
  The code is JavaScript only, but it sits on top of the watchlist changes, which need a new app
  build (`npm run build:android`) because of `expo-blur`. So it reaches phones with that build, not
  with an app update to the installed one (runtime `64a8671e`). Not checked on a phone.
  - A raised "+" Review sticker in the middle of the tab bar opens the review form from any tab.
    Home's "+" beside the search bar is gone. The tab bar has five evenly spaced slots and is
    wider (366 pt on a 390 pt phone); the selected tab's highlight keeps its width.
  - Before anyone has reviewed anything, Home shows one "Start your food diary" card with a
    "Write your first review" button, in place of an empty Top 10 and an empty feed.
  - From your friends now comes before Recently reviewed, and an empty Recently reviewed is hidden.
  - Sections show grey placeholder cards while they load. When Home can't load at all, it shows one
    error with one Try again, not one per section. A friends list that fails to load shows an
    error instead of the "Find friends" prompt.
  - Top 10: the number one's card keeps only "On the map" (tapping the card opens the place), and
    See all is an accent-coloured link like the other sections'.
  - Search bars and the buttons beside them are 44 pt tall, the watchlist's place chips are
    taller, and both search bars say "Search restaurants".
- **Not on phones yet: restaurant page and Settings polish** (`main` at `eccf50c`). JavaScript only,
  but like the entry above it reaches phones with the next app build. Not checked on a phone.
  - Restaurant page: a place that couldn't load (offline) says so, with Try again and Go back,
    instead of "Restaurant not found" with a database message. A place with no photo shows its
    letter tile at the top. The name appears in the top bar once you scroll. The big score shows
    its band name ("Solid pick"). Reviews load with placeholder cards, failures have Try again,
    and a place with no reviews offers "Write the first review".
  - Review lists on restaurant pages, You and other people's profiles show the search, chips and
    sort only from 6 reviews.
  - Settings: on the colour wheel, "Use this color" applies the hex code you typed (before, it
    could apply the previous colour) and explains an invalid code. The version moves to the
    footer, "Settings" appears in the top bar once you scroll, the Light/Dark/System buttons are
    easier to tap, and the score legend's meanings wrap instead of being cut off.
- **Not on phones yet: You and friend profile polish** (`main` at `5668469`). JavaScript only,
  but like the entries above it reaches phones with the next app build. Not checked on a phone.
  - You and friend profiles share one header: picture, name and a "Regular since" pill. A friend's
    name appears in the top bar once you scroll.
  - A friend profile that can't load (offline) says so, with Try again and Go back, instead of
    "Couldn't find this person" with a database message. On You, a failed load has Try again.
  - Grey placeholders instead of spinners while the header, reviews and watchlist load. Failed
    reviews and watchlist loads have a Try again button.
  - You no longer shows your email (it's in Settings) or a "+ New" button beside My reviews (the
    tab bar's Review does that).
  - If you've added someone who hasn't added you back, their profile says their watchlist shows
    once they do. A friend with no reviews: "When {name} reviews a place, it shows up here."

## 2026-12-16

- **Database:** six more profile pictures: `croissant`, `taco`, `donut`, `ramen`, `icecream` and
  `lemon` join the 8 allowed by the `profiles.avatar_choice` check, 14 in all. Nothing else changes;
  nobody can upload a picture. Migration `20261216040000_more_avatars`. Checked on the live
  database: the check lists all 14 names.
- **Not on phones yet: the watchlist and app polish** (branch `watchlist`, merged to `main` at
  `663ce80`). It adds `expo-blur`, a native module, so it needs a new app build
  (`npm run build:android`); an app update alone won't reach the installed build (runtime
  `64a8671e`). Not checked on a phone.
  - A watchlist of up to 10 places on You, added from search or the map (opening with the map
    closed), or with Watch on a restaurant page; tapping an added place again in the search removes it.
    Home's "From your watchlist" shows every review of them, yours included. Links to it glide You
    to the section.
  - Mutual friends' watchlists on their profiles, view only, or "hasn't added any places yet".
  - Settings moves off the tab bar to a gear on You (replacing the light/dark toggle). The tab bar
    has labels, a tinted capsule that slides between tabs, and a blurred tray.
  - A fade at the top of scrolling screens; the Map button is an on/off toggle; the "Search near"
    sheet no longer clips and can be swiped closed; the review picker opens with the map closed.
  - On the review form, even spacing in the rating cards and the visit date as a quiet row
    ("Today", "Yesterday"), with a calendar sheet on iOS.
  - Six more profile pictures (live in the database above); the picker keeps its size and scrolls.

## 2026-12-15

- **Database:** the watchlist. New table `watchlist` (up to 10 places per person, enforced by a
  trigger; you can read, add and remove only your own rows) and function `watchlist_reviews()`,
  for Home. Migration `20261216000000_watchlist`. Checked on the live database: row security on,
  signed-out users can't read it or call the function, and signed-in users can add only a
  restaurant id.
- **Database:** mutual friends can read each other's watchlists. A new rule on `watchlist` uses
  `private.is_mutual_friend()`, in a schema the app's API doesn't serve. Migration
  `20261216010000_mutual_friend_watchlists`. Checked on the live database and through the API:
  signed-out users can't call the helper, and the API refuses the `private` schema.
- **Database:** function `are_mutual_friends(other)`, so a friend's profile can say their
  watchlist is empty only when you've added each other. Signed-in users only. Migration
  `20261216020000_are_mutual_friends`. Checked through the API: refused when signed out.
- **Database:** `watchlist_reviews()` now includes your own reviews of the places on your
  watchlist; still only your own list. Migration `20261216030000_watchlist_reviews_include_own`.
  Checked on the live database.
- **App update (Android):** update group `84bfcde8` on the `preview` channel, for runtime `64a8671e`,
  from `main` at `c41f0c6`. On the Home and Restaurants maps, pins that would overlap become one
  group sticker with a count (and the best score, when any place inside is reviewed). Tapping it
  zooms in to about two blocks; places in one building fan out in a ring instead. Checked in Expo
  Go on Android in dark mode along Yonge St at North York Centre.
- **App update (Android):** update group `940a3351` on the `preview` channel, for runtime `64a8671e`,
  from `main` at `969717a`. On the Home and Restaurants maps each search spreads up to 20 unreviewed
  places, best known first, across the area on screen (using the `places` function deployed below),
  and pins from earlier searches stay. One pill under the top row shows "Search this area",
  searching, a retry when a search fails, or the daily limit. The dark map shows buildings and
  streets more clearly. Checked in Expo Go on Android in light and dark: two searches at North York
  Centre gave 36 unreviewed places along Yonge St.
- **Edge Function:** `places` deployed from branch `map-unreviewed-places` (before it was merged).
  `nearby` now also takes `radius` (200 m to 3 km, default 1.5 km) and `rank` (`distance`, the
  default, or `popularity`). Requests without them get the same answer as before, so installed apps
  and the review picker are unchanged; the map in the next app update asks for the area on screen
  ranked by popularity.
- **Storage:** added small copies (`<id>_sm.jpg`, 800 px, JPEG quality 75, made with Pillow) for three
  photos uploaded before small copies existed: both Pizzeria Libretto photos and the AiTaiker one
  (56–85 KB each, beside originals of 378–495 KB). Uploaded with `supabase storage cp --remote`;
  nothing existing was changed. The Lazeez Shawarma photo was left without one on purpose, to compare
  in the app. To undo, delete those three `_sm.jpg` files; the cards fall back to the full photos.
- **App update (Android):** update group `c8817c8b` on the `preview` channel, for runtime `64a8671e`,
  from `main` at `5900f6a`. Each new review photo is also stored as an 800 px small copy
  (`<id>_sm.jpg`), which review cards, Top 10 cards, restaurant cards, photo strips and the picker
  load instead of the full photo; older photos, which have none, still load in full. Checked in Expo
  Go on Android: one review with two photos made small copies of 76 KB and 50 KB, beside full photos
  of 226 KB and 132 KB.
- **App update (Android):** update group `1a534578` on the `preview` channel, for runtime `64a8671e`,
  from `main` at `f4b3fa1`. The map stays open after the Filters sheet and between tabs; the map
  icon beside the search bars (Home, Restaurants, the review picker) is now a pill labelled Map or
  List; and in light mode the Android map has a warm style to match the app. Checked in Expo Go on
  Android.
- **App update (Android):** update group `73de43fa` on the `preview` channel, for runtime `64a8671e`,
  from `main` at `e30723e`. It brings the smaller Top 10 header below; a Filters sheet that counts
  matching restaurants once the filters have been still for 150 ms, instead of on every 0.5 slider
  step; and a restaurant's ratings spread built from every review, not only the newest 100 listed.
  The last two were checked in Expo Go on Android.
- **A smaller Top 10 header** (branch `top10-header`, merged to `main`; on Android phones since app
  update `73de43fa`). On
  Home, the "Top 10" tile is now a 64 pt square with its text centred both ways, beside "Top rated
  this week" with the chart's dates under it (such as "Dec 14 – 20") and See all on the right. The
  "Weekly chart" label, the new-entries count and the Top 10 map button are gone, and so is the
  map showing only the Top 10; Home's other map button still shows every reviewed place.
  Not yet checked on a phone.
- **App update (Android):** update group `e95b2c81` on the `preview` channel, for runtime `64a8671e`,
  from `main` at `6aa5688`. It brings the restaurant search changes below to the form (nearby
  matches first, nearest first, distances, "Use my location"), the profile pictures, the slimmer tab
  bar and tidier Home, and the simpler review previews.
- **Edge Function:** `places` keeps restaurant search local and food-only. With a known area it
  only returns places within 50 km, with their distance; it drops non-food suggestions such as
  supermarkets; it saves a chosen place only if Google lists it as a food or drink place; and it no
  longer retries autocomplete without the food filter. Deployed with the code of `main` at `6aa5688`;
  see docs/ARCHITECTURE.md.

## 2026-12-14

- **App update (Android):** update group `6f338b07` on the `preview` channel, for runtime `64a8671e`,
  from `main` at `62548e5`. It replaces every system popup with the app's own dialogs and the "Add a
  photo" sheet (reviewed on iPhone by KingLai23).
- **Simpler review previews on Home** (branch `simpler-review-previews`, merged to `main`; on
  Android phones since app update `e95b2c81`). In Recently reviewed and From your friends, each card now shows the photo with the
  overall score on its corner, then the restaurant name on its own line (no "You" tag; your own
  reviews keep their accent outline), who reviewed it, the city and visit date, and the Food,
  Service and Atmosphere scores. The review text is gone. JavaScript only, so an app update brings
  it; not yet checked on a phone.
- **Database:** profile pictures people can pick. New column `profiles.avatar_choice`, which holds
  one of the app's 8 food characters (`tomato`, `dumpling`, `avocado`, `onigiri`, `egg`, `pizza`,
  `mushroom`, `boba`) or null for the Google photo; a check constraint rejects anything else.
  Signed-in users may update it on their own profile; `avatar_url` is still not editable, so nobody
  can upload a picture. Migration `20261215010000_avatar_choice`. Checked on the live database: the
  column, the allowed names and the privileges are as intended. Apps already installed don't use it,
  so nothing changed for them.
- **Choosing a profile picture** (branch `profile-pictures`, merged to `main`; on Android phones
  since app update `e95b2c81`, checked in Expo Go on a Pixel 7).
  Tap your picture on You to pick one of 8 food
  characters, or keep your Google photo. Needs the database change above, which is live. JavaScript
  only (the pictures are SVGs drawn by expo-image), so an app update brings it.
- **A slimmer tab bar and tidier Home** (branch `tab-bar-and-home-cards`, merged to `main`; on
  Android phones since app update `e95b2c81`). JavaScript only, so an app update (`npm run update:preview`) brings it; not yet checked
  on a phone. What it changes:
  - **Tab bar:** icons only, a little thinner, and only as wide as its tabs instead of edge to edge.
    The current tab sits in a small accent capsule. Holding a tab shows its name above it, and
    tapping the tab you're on scrolls back to the top.
  - **Review previews on Home** (Recently reviewed, From your friends): the text stops after two
    lines, smaller and in a softer gray, and a review with no photo shows the restaurant's initials
    in its place, like the Top 10, so the cards line up.
  - **Home spacing:** more room between the Top 10 and the two review rows, and no line between the
    review rows.
- **Edge Function:** `places` now enforces the daily limits on Google calls (100 autocomplete,
  20 details, 20 locate and 30 nearby per user; 300 autocomplete, 150 Place Details and 150 nearby
  for everyone together), from branch `places-limits` at `0593506`. A refused call answers "You've
  reached today's limit…" and never reaches Google. Checked that it starts and refuses signed-out
  calls; the limit itself is still to be tried on a phone with a temporarily low limit. See
  docs/ARCHITECTURE.md, "Limits on Google Places calls".
- **Database:** daily limits for the `places` function's calls to Google. New table `places_usage`
  (calls per user, day and action; no access from the app) and function `take_places_call()`, which
  counts a call only if the user's and all users' daily limits allow it. Migration
  `20261215000000_places_usage`. The `places` function uses it from the deploy above.
- **App update (Android):** update group `caf5d029` on the `preview` channel, for runtime `64a8671e`
  (the build below), from `main` at `96728be`. It brings the weekly Top 10 to phones, opens the
  restaurant page at once from the list it was tapped in, opens a profile at once with the name and
  picture already loaded, and refetches friends, profiles and cities less often. Confirmed on a
  Pixel 7, which also confirms that app updates reach builds made after the move to
  `kinglai23s-team`.
- **App build (Android):** a new preview APK, build `81de69c2`, runtime `64a8671e`. It is the first
  build since the project moved to `kinglai23s-team`, so the APKs before it receive no more updates;
  install this one over them. It adds the native parts made since the last build: `expo-crypto` for
  sign-in, the maps with `expo-location` and `expo-clipboard`, Android backups turned off, the round
  "G" on the Android splash instead of the clipped wordmark, and three unused packages removed. Its
  JavaScript is `main` as of the friend-button and photo-upload fixes, so the weekly Top 10 below
  and the later speed fixes reach it as app updates. Checked on a Pixel 7: splash, Google sign-in,
  maps and the location prompt.
- **Database:** the weekly Top 10 for Home. New tables `top_rated_weeks` and `top_rated_entries`
  hold one saved chart per week, ranked on the reviews written before that Monday 00:00 Toronto
  time. The app reads it through the new `weekly_top_rated()` function, which also saves each new
  week on the first read after Monday, so no scheduled job is needed. The app can't read or write
  the tables directly. Migration `20261214220000_weekly_top_rated`. Apps already installed don't
  use it yet, so nothing changed for them.
- **Database, one-off:** every review so far was written on Monday 2026-12-14, after the week's
  cutoff, so this week's chart came out empty. It was retaken by hand from all reviews written up
  to 19:45 Toronto time (4 places) and stays fixed until 2026-12-21. Charts from that Monday on
  follow the normal rule.
- **The weekly Top 10 on Home** (branch `feature/weekly-top-10`, merged to `main`; on Android phones
  since the app update above). It replaces the Top rated list: a "Top 10" cover beside "Top rated this
  week", the number one in a spotlight card with its run on top, numbers 2 to 10 in a sideways row
  with how each moved since last week, and a map button that shows just the Top 10. It needs the
  database change above: an app on this code without it shows "Couldn't load this".

- **Edge Function:** `places` can now find restaurants near a point and look up an address
  or area, for the new maps. New actions `nearby` (Google nearby search, about 1.5 km around a
  point) and `locate` (an address's name and position); `autocomplete` can prefer results near a
  point and can search addresses as well as restaurants. The old actions work as before, so apps
  already installed were not affected.
- **Maps** (branch `feature/map-picker`, merged to `main`; on Android phones since build
  `81de69c2`). It adds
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
