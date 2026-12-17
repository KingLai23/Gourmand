---
name: Gourmand
description: A warm, playful food diary. Cream paper, tomato-red ink, scores stuck on like stickers.
colors:
  light-background: "#F8EEE1"
  light-surface: "#FFFAF2"
  light-surface-raised: "#F0E3D0"
  light-border: "#E8D9C4"
  light-text: "#221A15"
  light-text-secondary: "#5A4F46"
  light-text-muted: "#6E6359"
  dark-background: "#141312"
  dark-surface: "#1E1C1A"
  dark-surface-raised: "#2A2725"
  dark-border: "#34302D"
  dark-text: "#F6EFE6"
  dark-text-secondary: "#C8BFB4"
  dark-text-muted: "#A0968B"
  accent-default: "#D33C24"
  on-accent: "#FFFFFF"
  danger-dark: "#E5484D"
  danger-light: "#C2373C"
  rating-skip: "#E5484D"
  rating-fine: "#F5A524"
  rating-solid: "#7BD389"
  rating-legendary: "#00C030"
typography:
  wordmark:
    fontFamily: "Fraunces"
    fontSize: "26px"
    fontWeight: 800
    fontStyle: italic
    lineHeight: "32px"
  title:
    fontFamily: "DM Sans"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: "32px"
  heading:
    fontFamily: "DM Sans"
    fontSize: "19px"
    fontWeight: 700
    lineHeight: "25px"
  subheading:
    fontFamily: "DM Sans"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: "21px"
  body:
    fontFamily: "DM Sans"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: "22px"
  label:
    fontFamily: "DM Sans"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: "19px"
  caption:
    fontFamily: "DM Sans"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "17px"
  overline:
    fontFamily: "DM Sans"
    fontSize: "10px"
    fontWeight: 600
    lineHeight: "13px"
    letterSpacing: "1.1px"
rounded:
  sm: "6px"
  md: "12px"
  lg: "20px"
  xl: "28px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
---

# Gourmand design system

## Overview

A food diary kept on cream paper. Light mode is the page by day. Dark mode is the same page at night: near-black, with cream text. The user supplied the mockups on 2026-12-14 (light and dark Settings and You pages) and asked for the look across the whole app.

Two details carry the look (the type is deliberately plain; see Typography):

- **Stickers.** Score badges, filled buttons and swatches sit on a darker bottom edge. Badges are turned a few degrees, like a sticker slapped on.
- **Tickets.** The stats card on profiles is cut like a ticket, with dashed tear lines and a notch on each side.

## Colors

- **Accent.** Use `accent` for filled controls and `accentText` for accent text, icons and outlines. `accentText` is adjusted to 4.5:1 against the background.
  - The default is Tomato `#D33C24`. It is a touch deeper than the mockup's `#E0442B` so that white button text passes 4.5:1.
  - Presets are named for the pantry: Tomato, Paprika, Saffron, Sand, Pistachio, Basil, Sea glass, Blueberry, Ube, Fig, Radicchio and Dragonfruit. "Mix your own" opens the color wheel, whose hex field is the latest choice: "Use this color" applies what it holds, typed or from the wheel, and is disabled with "That isn’t a color code. Use one like #D33C24." while the code is invalid (shown once a whole code is typed or the field is left).
  - An old saved brass default (`#C9A45C`) is read as the new default.
- **Scores never follow the accent.** `RATING_BANDS` in `src/utils/rating.ts` is the single source for badge colors, bar colors, the band names on review cards, and the Score colors legend in Settings:

  | Range | Band | Meaning | Color |
  |---|---|---|---|
  | 8.5+ | Legendary | Tell everyone | green |
  | 7–8.4 | Solid pick | Would return | light green |
  | 5–6.9 | It's fine | If nearby | amber |
  | under 5 | Skip it | You've been warned | red |

  Badge text is always dark ink (`#17110F`).

## Typography

- **Fraunces 800 Italic** is for the "gourmand." wordmark only (lowercase, the full stop in `accentText`). The user asked on 2026-12-14, after trying the mockup serif, that every title, heading, restaurant name and score use the plain straight font.
- **DM Sans** carries everything else: 700 for titles, headings and scores; 600 for restaurant names, buttons, chips and overlines; 500 for labels; 400 for body.
- **Sizes stay compact.** The user found the mockup sizes too big: titles 26, headings 19, names 16, restaurant page name 22, profile names 21. Search bars, and the round buttons beside them (+, Map, filters), are 44 px tall (48 with hit slop), chips and the sort control 34 px, buttons 46 px (compact 36 px).
- **Loading.** Only these files load, one import per weight, in `src/app/_layout.tsx`: Fraunces 800 Italic and DM Sans 400, 500, 600 and 700.
- **Font rules.** Never set `fontWeight` with a custom family. When overriding `fontSize` on AppText, set `lineHeight` too.

## Layout

- **Screens.** Every tab opens with `TopBar`: the wordmark, plus an optional control on the right (the gear on You, which opens Settings). Screens are padded with `spacing.lg`, and Settings sections sit `spacing.xxl` apart. Home's sections (Top 10, From your watchlist, From people you follow, Recently reviewed: people you follow first, user decision 2026-12-17) sit 40 apart, with no dividers, because they're full rows of cards; the top bar and search sit `spacing.xl` above the Top 10, so they read as one opening block. Headings stay `spacing.md` above their content. While a section loads it shows grey stand-ins the size of its cards (`ChartSkeleton`, `ReviewRowSkeleton`, breathing slowly, or holding still with Reduce Motion), so the page doesn't jump. An empty Recently reviewed is left out. If both the chart and Recently reviewed fail to load, Home shows one "Couldn’t load this" with one Try again for the page, not one per section. Before anyone has reviewed anything (no chart and no reviews), a `FirstReview` card replaces the Top 10: three example stickers fanned at different tilts (hidden from screen readers), "Start your food diary", a line on the scores, and "Write your first review".
- **Tab bar.** `FloatingTabBar` is a frosted rounded tray floating low over the page, so content scrolls behind it (modelled on a reference screenshot the user shared on 2026-12-15, then reworked after an Impeccable critique the same day). On iOS 26+ it is Liquid Glass (`expo-glass-effect`). Elsewhere it is a real blur (`expo-blur`) under the tray color at 72%: native on older iOS; on Android 12+ a RenderNode blur of the current tab screen, which the tabs layout wraps in a `BlurTargetView` through `screenLayout` (`TabBlurTargets`); older Android gets the tray at 96%, so photos never show through the names. The tray is 58 tall and, on a 390 pt phone, 366 wide (user requests 2026-12-17): the width the four tabs had (a tray with 40 pt of page each side, at most 360 wide) plus 58 for Review, never closer than 12 pt to the screen edges. Inside it the five slots, Review included, are equal (71.6 pt each), so the icons are evenly spaced. The capsule keeps the old four-tab width (75.5 pt), a couple of points wider than a slot: centred on its tab, overlapping its neighbours slightly, clear of their icons, and never closer than 4 pt to the tray's ends. It sits low but clear of the system's swipe-home area: on iPhone up to 8 pt into the bottom safe area (above the home indicator itself), on Android fully above the gesture strip or button bar. Four tabs (Home, Restaurants, You, Followers; Friends until 2026-12-17), with Review in the middle as a fifth slot (user decision 2026-12-17, chosen over a floating button on Home): Home, Restaurants, Review, You, Followers. A tab can carry a count (`tabBarBadge`; Followers shows the requests waiting for you): an accent pill (17 tall, bold 10, "9+" past 9) on the icon's top right, ringed 1.5 in the tray colour, and the tab reads out "Followers, 2 follow requests". Review is not a tab. It opens the new-review modal over the current tab, so the capsule never moves to it. Its round accent sticker (44 pt, the darker bottom edge of a filled control, pressing down into it, a white "+") sits in a 3 pt ring of the chosen tab's capsule tint (the accent mixed into `tabBar`, 16% light / 28% dark; user choice 2026-12-17, as the page and tray colours both read as a black outline in dark mode), with a light shadow; it rises 16 pt above the tray; "Review" under it is in `accentText`, semibold, level with the other names. Because the tray clips its contents for the blur, the sticker is drawn over the tray, lined up with the slot; the slot is what screen readers find ("Write a review"), and the sticker is hidden from them. Settings opens from the gear on You. Each tab is an Ionicon over its name in 8 pt (medium; semibold and full `text` color when chosen, `textMuted` otherwise; it shrinks to at most 85% rather than cut a name short). Icons are outline when idle and filled when chosen, and each is sized so it draws 19 pt tall, because Ionicons glyphs fill very different shares of their font size (people 69%, restaurant 96%); the shares in `FloatingTabBar` were measured from the font. The chosen tab sits in a capsule tinted with the accent (16% over the tray in light mode, 28% in dark), with the icon in `accentText`. The capsule covers the whole tab, icon and name (user decision 2026-12-15, replacing a brief icon-only capsule), so it sits 4 pt in from the tray edge all the way round with concentric corners (radius 25 inside the tray's 29); names are 8 pt so "Restaurants" fits inside it. The capsule slides to a newly chosen tab (300 ms, cubic ease-out, so even a one-tab hop reads as a slide; instant with Reduce Motion). The whole tab is the touch target. Tapping the tab you're on scrolls its screen back to the top (`useScrollToTop` on each tab's scroll view, and in `Screen`). Tab screens pad their scroll content with `useTabBarInset()`, which follows the tray's height, the sticker's rise and the bottom gap. It is a custom JS tab bar (`expo-router/js-tabs`), and it hides while the Android keyboard is open.
- **Top fade.** On every tab (and any scrolling `Screen`), content fades into the page over the top 20 pt instead of being cut off at the edge (`ScrollFade` with `useScrollFade`, a CSS `linear-gradient` from the page color). It only appears once the list has scrolled, fading in over the first 20 pt, so nothing is washed out at rest.

## Elevation & Depth

- **Filled controls** get a darker bottom edge (`deepen()` in `src/utils/color.ts`) and press down into it.
- **Soft shadows** are used only on the tab bar, photo prints, the username dialog, `ConfirmDialog` and `ActionSheet`, and controls floating over a map (place cards, the locate button), which need lifting off a busy street map.
- **Everything else is flat:** surfaces are told apart by tone and 1 px borders.

## Shapes

- Cards: `radius.xl` (28); review cards and the stats ticket `radius.lg` (20).
- Rows and inputs: `radius.lg` (20).
- Buttons, chips, segmented controls and search fields: `pill`.
- Review photos: framed prints, alternately turned ±2°.

## Components

- `RatingBadge`: the tilted score sticker; `showLabel` adds the band name.
- `ReviewCard`: serif name, pin with city and visit date, the badge, three score bars (Food, Service, Atmosphere), the text, then the photo prints. The `compact` variant (Home's Recently reviewed and From people you follow rows) always leads with a 120 px banner: the first photo, or the restaurant's monogram on `surfaceRaised` when there's none, so every card in a row lines up. The overall score sits on the banner's top-right corner (a tilted `ml` sticker, 20 pt, between `md` and `lg`; no band name), like the Top 10's cards. Under it, one block: the restaurant name alone on one line (no "You" tag; your own cards keep the accent outline), the author, then city and visit date. Then the three score bars. It shows no review text (user decision, 2026-12-14).
- `PhotoCover`: a place's photo, or its monogram tile when there's no photo or it won't load. Shared by `WeeklyChart`, compact `ReviewCard`s and `RestaurantHero`.
- **Restaurant page** (`restaurant/[id]`, after an Impeccable critique on 2026-12-17): `RestaurantHero` is the newest review photo (220 tall), or the monogram tile 140 tall when nobody has posted one; a photo that won't load becomes the monogram at 220, so nothing moves, and the cover known from the list holds the photo's place until the reviews arrive. The name is a header for screen readers, and once it scrolls under the navigation bar it appears there as the title. The `RatingBreakdown` sticker shows its band name. The search, chips and sort appear only from 6 reviews (`REVIEW_FILTERS_FROM`), here and on review lists elsewhere (My reviews on You, Reviews on other people's profiles); shorter lists show just the reviews. With no reviews, the empty message carries "Write the first review" and the button row keeps only Watch. Loading reviews shows `ReviewListSkeleton`; failures use the shared `LoadError` ("Couldn’t load the reviews" / "the scores", Try again), and a place that couldn't load says so with Try again and Go back, apart from "Restaurant not found" (no such row; never the database's own message).
- **Restaurants tab** (after an Impeccable critique on 2026-12-17): the whole header (top bar, "Restaurants", the search row, active filters, the count and sort) scrolls with the list, as on Home; on the map it stays put. The search row is the search bar, the Filters button (44 round, accent icon; while filters are on, filled with the accent and showing how many, "Filters, 2 on") and Map. Active filters are a sideways row of `FilterChip`s, `removable` (filled, with a ✕), ending in Clear all. Under them, the exact count ("24 restaurants", from the same count as the Filters sheet) and, on the right, the sort pill (34 tall, swap icon, the short sort name, a chevron), which opens an `ActionSheet` "Sort by" with the current sort checked: Top rated, Best food, Best service, Best atmosphere, Nearest, Most reviewed, Recently reviewed, Name (A–Z), Lowest rated. The Filters sheet has no sort: City, Minimum scores (the value is a `sm` sticker, as band colours are too light for text), Number of reviews, and Reviewed by (Anyone / Following / Me, user decision 2026-12-17; Friends before follows); its Show button says "No matches" and is disabled when nothing matches, and on iOS the sheet has Cancel. Reset, Clear all and Clear filters all keep the search and the sort.
  - **Rows** (`RestaurantCard`, user decision 2026-12-17: "ranked chart"): on the score sorts (Top rated and the three categories) each row starts with its place in the chart, bold 19, with equal scores sharing a place (8.9, 8.4, 8.4, 7.0 → 1, 2, 2, 4), so See all from Home's Top 10 lands on the same chart carried on. Then a 56 cover (photo or monogram) with the accent watchlist bookmark poking out of its corner, as on map pins; the name, then distance (on Nearest), city and review count; then who you know has been: up to three avatars of people you follow (18, ringed in `surface`) and "ana and 2 others" / "You, ana and 1 other", or an accent check and "You’ve been". The score is a tilted `md` sticker on the right (with the category's name under it on a category sort). No chevron. The row reads out its place, name, city, score and band, distance, reviews, who's been, and the watchlist.
  - **Nearest** measures from the shared map area: choosing it with none asks for the location, as Near me does, and the area chips show under the sort so you can type an area instead. It lists reviewed places within 50 km, closest first ("12 restaurants within 50 km").
  - **States:** loading is `RestaurantListSkeleton` (six rows, with rank stand-ins on score sorts); a failed load is `LoadError` ("Couldn’t load restaurants"); a failed next page ends the list with "Couldn’t load more restaurants" and Try again; a failed pull-to-refresh keeps the list with a note above it ("Couldn’t refresh. This is the list from before.", Try again). Empty: "No matches" (Clear filters), a search with no results ("No places match “x”", only places with a review show up here, Clear search), Nearest without an area ("Closest to where?") or with nothing in reach ("Nothing reviewed nearby"), and before any reviews "No restaurants yet" with Write a review. While a new filter loads, the old rows fade to half, not the header.
- **Followers tab** (follows replaced friends on 2026-12-17, user request; the rows keep the Friends tab's Impeccable polish from the same day): "Followers" with a Find button (except when you have no follows or requests at all, where the empty message's Find people is the one button). Then, when anyone has asked to follow you, "Follow requests" with an accent count pill, newest first, each a `PersonRow` ("Asked 3 days ago") with `RequestActions`: an accent Accept pill and a `RoundIconButton` ✕ (Decline). Then a `SegmentedControl`, Following / Followers, each with its count in a small pill (Impeccable polish 2026-12-17: the counts had run into the labels as "Following 5"), then a search bar for the list shown whenever it has anyone in it (user request 2026-12-17; it used to wait for 8 people), which on Following also narrows "Waiting for them to accept"; no match says "You don’t follow anyone called “x”" or "No follower called “x”" and offers "Search everyone" (pointing below when a waiting request matches). No caption under the switch: a line summing up who follows back ("3 of 5 follow you back") was removed the same day (user feedback: it read oddly, and each row already says it). **Following**: `FollowRow`s, most recently active first, then people who haven't reviewed anything, A–Z: the picture (48), the username (semibold 16) with a tag beside it, "Follows you" (filled `surfaceRaised`, `accentText`) or "Not following you" (hairline outline, `textMuted`), so the two read apart at a glance, then their newest review as a `sm` score sticker beside the place's name and "3 days ago · 12 reviews", or "No reviews yet". Under the list, "Waiting for them to accept": your unanswered requests as `PersonRow`s ("Asked 3 days ago") with a `RoundIconButton` ✕ to take one back (no confirm; you can ask again), the same control as Decline; an outlined "Cancel" pill read as a form button. **Followers**: `PersonRow`s with `FollowAction`: an accent Follow back pill, or a muted "Requested" (clock) or "Following" (check) state. Hold (or the screen reader's "More") opens an `ActionSheet`: View profile, then Unfollow or Remove follower, each confirmed ("To follow them again, you'd ask again" / "They won't be told"). Empty: Following with requests out, "No one has accepted yet"; with none, "You're not following anyone yet" and Find people; Followers, "No followers yet". Loading is `PersonListSkeleton` (held until the activity is in); failures are `LoadError`; a failed pull-to-refresh keeps the lists with a note.
- **Find people** (modal; Add friend until 2026-12-17): Done at the top right on both platforms, as on Add to watchlist (Impeccable polish 2026-12-17: following takes effect as you tap, so there was nothing to Cancel). Both modals use `DoneHeaderButton`: on iOS a native bar button (`unstable_headerRightItems`), because iOS 26 wraps header buttons in a Liquid Glass capsule and only a native item gets its padding (a custom text view sat flush against the capsule, user report 2026-12-17); on Android, accent semibold 17 text padded to 44 tall. Tapping a result opens their profile, so you can see whose reviews you'd follow; `FollowAction` is a separate button (`PersonRow` makes the person and its accessory two buttons, so screen readers reach both): Follow (Follow back when they follow you), 36 tall and 44 to touch, staying pending until the follows have refreshed so it goes straight to "Requested". Searching shows placeholder rows; a failed search is `LoadError`; no results says usernames are one word.
- `ProfileStats`: the ticket.
- **Profiles** (You and `user/[id]`, after an Impeccable critique on 2026-12-17): both open with `ProfileHeader`, the picture (64) in a ring, the name (bold 21), a "Regular since Dec 2026" pill, and an action under it. Your own ring is dashed accent with a pencil badge (tap to change the picture), and your name has a 26 round pencil badge to match; someone else's ring is a plain `border` line and the action is the follow button. Beside the picture there are only the name (bold 21/27), the counts ("12 followers · 8 following": medium 13/17, numbers semibold in `text` with tabular figures, words in `textSecondary`, a dash while loading; user request 2026-12-17) and "Regular since Dec 2026", 6 apart: 27 + 17 + 20 + 12 = 76 pt, the ringed picture's height exactly (user request 2026-12-17; Impeccable typeset pass the same day put the counts and the pill on one smaller metadata step, below the name, and turned off Android's font padding on these lines so the column measures what the sizes say). On You each count links to that list on the Followers tab (44 to touch through hit slop); on someone else's profile they're plain text, as their lists are private. The action and any more facts get their own row under the header (`spacing.md` below it): the follow button, then, centred on it, how you're connected. Facts are `ProfileTag`s (20 tall, `surfaceRaised`, a 12 icon, medium 11/14); the connection's icon is in `accentText`: "Follows you" (people) or "You follow each other" (two-way arrow; named outright because it's what shows you each other's watchlists). The follow button: Follow / Follow back (primary, person-add); Requested (clock) and Following (check) are secondary with a trailing chevron and open an `ActionSheet` ("You follow ana": Unfollow; "You asked to follow ana": Take back request) with a line on what it means, so a tap never undoes a follow by itself (Impeccable polish 2026-12-17: "Follows you" was a smaller tag hanging off the button, a third pill style in the column, and "Following ✓" looked like an inert state). When they've asked to follow you, a card under the header says "{name} wants to follow you" with `RequestActions`. While loading, the header is grey stand-ins; a cached stand-in with no date keeps an empty pill so nothing moves. Your email isn't on You (it's in Settings → Account), and My reviews has no "+ New" (the tab bar's Review sticker does that). Reviews load as `ReviewListSkeleton` and fail with `LoadError`. Someone else's profile says "Couldn’t load this profile" (Try again, Go back) when offline and "Couldn’t find this person" only when nobody has that id; their name appears in the top bar once the header scrolls under it. Someone with no reviews: "When {name} reviews a place, it shows up here."
- `ScoreLegend`: built from `RATING_BANDS`. Meanings wrap rather than cut off with larger text.
- **Settings** (after an Impeccable critique on 2026-12-17): the title has no version beside it; the version ends the footer line ("gourmand. — made with extra garlic sauce · v1.0.0"). Once the big title scrolls under the top bar, "Settings" appears there (`Screen`'s `onScrollY`), as on restaurant pages.
- `AccentPreview`: a button, a chosen filter and a place tag drawn in the current accent, beside a fixed score. It is for looking only and can't be tapped.
- `DashedLine`: drawn from segments, because dashed single-side borders are unreliable.
- `ConfirmDialog`: every question and message that used to be a system alert (discard or delete a review, sign out, unfollow, remove a follower, errors). A card like the username dialog, with Cancel as a `secondary` pill and the action as `primary` or `danger`; messages that only need acknowledging have a single OK. In dark mode the card is `surfaceRaised`, because `surface` barely shows against the dimmed screen. Screens open it with the `useDialog()` hook, which also keeps it inside screens shown as modals, as iOS requires.
- `Avatar`: round. The chosen food character (`avatar_choice`) wins, then the Google photo, then the username's initial on the accent.
- **Profile pictures** (`assets/avatars/*.svg`, listed in `src/utils/avatars.ts`): 8 food characters, Tomato, Dumpling, Avocado, Onigiri, Fried egg, Pizza, Mushroom and Bubble tea, each on its own bright background. They share one face (ink eyes with a white glint, rosy cheeks, a small smile) and a 3 px ink (`#2B1D17`) outline, like the score stickers. Drawn on a 120 square that `Avatar` clips to a circle, so keep each character inside the circle. Shown as SVGs through expo-image, which draws them natively, so new ones need no new build. Plain shapes only (paths, circles, ellipses, `transform`), no filters, masks or CSS, so Android's SVG renderer draws them the same. A new one also needs its name added to the database's check constraint.
- `AvatarPicker`: tapping your picture on You (its ring has a pencil badge) opens a dialog card in `ConfirmDialog`'s colors: a three-across grid of your Google photo (or initial) then the 14 characters, three rows tall (the card's size from when there were 8) and scrolling to the other two, the scroll bar flashing as it opens (user decision 2026-12-16), the chosen one ringed in `accentText`, and Cancel / Save.
- `WatchlistShelf` (You, above My reviews): "Watchlist" with "N of 10" and an Add link, a caption, then a sideways row of 128 px cards like the Top 10's (`PhotoCover`, the average score sticker, or a "No reviews yet" tag for an unreviewed place; name and city). Tap opens the place; hold opens an `ActionSheet` to open or remove it. On the profile of someone you follow each other with, `PersonWatchlist` shows the same row of cards, view only (no Add, no hold), under "Watchlist" with a place count, and, when their list is empty, a compact dashed row ("{name} hasn't added any places yet", outline bookmark, no button). When only one of you follows the other, a compact row with a lock says what would show it: "Shows once {name} follows you back", "Follow {name} back to see their watchlist" or "Shows once {name} accepts your request". For anyone else, nothing at all. Your own list loads as `WatchlistSkeleton` (three 128 px cards) and a failed load is a compact row with Try again. Links to your watchlist (Home's Watchlist action, the full-list dialog, Manage) open You and, after a 250 ms pause so you see it travel, glide (`useScrollGlide`: ease-in-out, 450–900 ms by distance; stops when you touch the page; instant with Reduce Motion) until the section sits in the middle of the area above the tab bar. Your own list, when empty, is one compact dashed row (user request 2026-12-15: the earlier centred card was too tall): a bookmark chip, "Keep a list of places to try" over a one-line caption, and a compact Add button.
- **Visit date (review form):** a quiet 44 pt row above Post, not a control: "Visited on" in secondary 14 pt, then the day in accent 14 pt with a chevron ("Today", "Yesterday", "Sat, Dec 12"; the year only for earlier years). Tapping opens Android's calendar dialog, or on iOS a bottom card (as ActionSheet) with the inline calendar and Done; Apple's compact date button isn't used because it can't be restyled (user decision 2026-12-16).
- **Watchlist elsewhere:** the `watchlist/add` modal reuses `PlacesAutocomplete` with "Add" in place of "Choose", opening like the review picker on the search with the map closed, an accent "On your list" pill (check and name in `onAccent`) on places already added, which a tap takes back off the list, a dark "N of 10" pill, a notice card when the list is full ("Manage" goes to You), and an "Added" card listing every place added during the visit, newest first, with its city, each with a round ✕ that takes it off again. After an Impeccable critique on 2026-12-17: Done sits at the top right (both platforms), since you add several and then leave; a failed add or remove opens a dialog naming the place ("Couldn’t add Pai"), not a red line under the search; the place being added or removed shows a spinner in its own row; while the list is full the places you could add are faded (45%) and the map card's button reads "List full"; the count pill reads "Loading your watchlist" to screen readers until it knows. Suggestions when you aren't typing, and an Undo for the one-tap remove, were considered and declined (user decision, same day). Restaurant pages put a Watch / Watching pill (bookmark icon, accent outline when watching) beside the review button. It is always as wide as "Watching" (an invisible copy sizes it), so neither button shifts when it toggles. Home's "From your watchlist" sits under the Top 10 as a row of compact `ReviewCard`s; with no reviews yet it is a card naming the places as chips (36 tall, 6 of hit slop above and below, rows 12 apart).
- `ActionSheet`: a choice between a few actions ("Add a photo": take one or pick from the library; a watchlist place: open or remove). A floating card near the bottom, in `ConfirmDialog`'s colors, with an icon chip per option and a Cancel pill. For a choice of one (the Restaurants sort), the current option has an accent check and reads as selected; options scroll when there are more than fit. The app uses no system alerts any more.
- `Button` `danger`: the label picks light or dark ink, whichever reads better on the red, instead of `onAccent`.
- `WeeklyChart`: Home's weekly Top 10. A 64 px "Top 10" tile, the letters centred on their ink both ways, in the accent (with the darker bottom edge of a filled control) beside "Top rated this week" over the week's dates ("Dec 14 – 20", from `week_start`; "Updated Mondays" before the first chart), and "See all" on the right (opens Restaurants), an `accentText` link like the other sections' links (user decisions 2026-12-17: the link style replaced a dark pill; the words stayed "See all"). There is no Top 10 map (removed 2026-12-15, to match the watchlist mockups). The number one gets a spotlight card: in dark mode `surfaceRaised`; in light mode `surface` tinted 12% with the accent and a 1.5 pt edge tinted 35%, so it belongs with the Top 10 tile and the "1" chip (until 2026-12-17 it was ink-dark, the one near-black surface on the cream page; a plain raised cream was tried and got lost among the beige cards), with its cover photo, a large badge with the band name, "#1 this week" and its run on top, and one outlined "On the map" button when the place has a location (the card itself opens the place; "See the place" was removed 2026-12-17). Numbers 2 to 10 follow in a sideways row of cards: cover, rank chip, a movement tag (green caret up, red caret down, "NEW" in the accent, a dash for no change) and a small badge. Places with no photo show their monogram.
- **Maps** (`src/components/map/`, react-native-maps: Apple Maps on iOS, Google Maps on Android):
  - `ThemedMap`: the map in app colours. On Android it has a warm style in both themes: in light mode parchment land, cream roads, tan highways and muted parks and water, so cards and score pins stand out; in dark mode a warm near-black with lighter buildings, lighter streets and lighter highways again, so blocks read as in light mode. iOS uses Apple Maps, which can't be restyled and follows the scheme. Business pins are hidden so only ours show. Includes the blue dot and a round locate button.
  - `ScoreMarker`: the pin is a small score sticker with a tail, in the band colour with dark ink, untilted. Selected pins grow and get a name tag. Google places nobody has reviewed show a fork icon on `surface`. Places on your watchlist carry a badge on the sticker's top-right corner, half poking out: a 17 px disc in the accent with a bookmark in `onAccent`, ringed in the accent deepened 30% and thicker underneath (the sticker edge; user and KingLai23 decision 2026-12-16, replacing a black ring); in dark mode the ring is the accent lightened 35%, because a darker one vanishes on the dark map. A watched place nobody has reviewed also gets an `accentText` outline on its sticker, so pin and badge read as one mark. It never changes the score's band colour. Watched pins draw above unwatched ones, and a group holding a watched place carries the same badge.
  - `PinLayer`: the pins on every map (Home, Restaurants, the restaurant map, the review picker), so grouping, fanning out and the watchlist badge look and behave the same everywhere; screens only describe their pins. Pins a selected sticker would cover shrink to 12 px dots in their band colour, in place (as Google and Apple Maps do), instead of hiding behind it or moving; a dot is still tappable and grows back once nothing is selected or the map zooms them apart.
  - `RestaurantsMap`: Home (one card for the tapped pin) and Restaurants (a snapping row of cards for the places in view). A count pill in the top left doubles as the retry button. Unreviewed places nearby (Google nearby search) show as plain fork pins under the score pins, with a "Review it" card. The count pill sits level with the locate button. Under them, one pill handles unreviewed places: "Search this area" after the map moves, then "Searching this area…", "Couldn’t search here · Try again" (red outline), or "Daily search limit reached" (grey). Each search spreads 20 places, best known first, across the area on screen, and pins from earlier searches stay. Unreviewed pins are hidden while searching by name or filtering. Pins that would overlap at the current zoom merge into a group sticker (`GroupMarker`): the score sticker shape with a second sticker peeking out behind, holding the count and, when any place inside is reviewed, the best score in its band colour. Tapping a group zooms in to about two blocks; places in one building, which zooming can't split, fan out in a small ring instead. The selected pin is never grouped. Watched places nobody has reviewed show without a search. "Search this area" only appears where no search from the last hour covers the view, and each map reopens where it was left, with its last search, unless the area has changed.
  - `AreaChips` ("Near me" / "Area or address") and `AreaSheet` ("Search near"): one shared area for every map, with recent typed areas saved. The sheet hangs from just below the status bar to the bottom of the screen, so its title, close button and search box stay put whatever the keyboard does; only the results list shrinks or scrolls. It closes with the ✕, a tap on the strip above it, or by dragging anything above the results list (the list itself scrolls) down past 120 pt or with a quick flick; a shorter drag springs back.
  - `MapToggleButton`: the list/map switch beside a search bar, a 42 px pill (the search bar's height) that always reads "Map" with the map icon. It is a toggle: filled with the accent while the map shows, plain (accent icon on the surface) on the list. Each screen remembers which it shows for the app session (`useMapView`).
  - Restaurant map (`src/app/restaurant-map/[id].tsx`): tapping the address on a restaurant page opens Gourmand's map, centred on that place with its name tag, and other reviewed places around it. A floating card has the address (tap to copy), Copy address and Directions (the phone's maps app), and under them a quiet accent "Explore nearby" link (compass icon) that closes the page and its map and opens the Restaurants map centred on the place: this map shows one place, browsing happens on the main map. The restaurant page also has a round copy button next to the address, and a long press on the address copies it. Copying gives a success haptic and the button shows a check for two seconds.
  - The review picker (`PlacesAutocomplete`) opens on the search with the map closed (user decision 2026-12-15); the Map toggle puts a 260 px map under the search bar, then a "Nearby" list. Tapping a pin shows a "Choose" card; tapping a row picks it straight away. Rows (search results and Nearby) show the place's name in semibold 16 and, when someone has reviewed it, its `sm` score sticker, so you choose with Gourmand's scores in view; the tapped row shows a spinner where its distance was, rather than one spinner under the search.
- Also: `Wordmark`, `TopBar`, `FloatingTabBar`, `ColorSwatch` (circle and name), `SegmentedControl` (pill track, optional icons and counts; segments 34 tall with 5 of hit slop above and below, so 44 to touch; a count is a 20 tall pill, bold 11 with tabular figures, in `surface` on the track and the label's colour washed 22% into the accent on the chosen segment), `PillButton` (36 tall accent pill for a row's main action: Follow, Accept), `PillStatus` (a muted state in a button's place: Following, Requested), `RoundIconButton` (36 round outlined icon button for a row's secondary action: Decline, take back a request), `FilterChip`, `SearchBar`, `Button` (primary, secondary, danger, quietDanger, compact).
- Icons: Ionicons.
- The app icon and splash still use the earlier brass "G" design. Changing them needs a new native build.

## Do's and Don'ts

- Do keep scores the most legible thing on any screen.
- Do use people's own photos for reviews. Profile pictures are a Google photo or one of the app's 14 food characters; people can't upload one. Without either, show a monogram: an Avatar initial in DM Sans bold on the accent, or a restaurant monogram in `accentText`.
- Don't let anything about scores depend on the accent color.
- Don't use gradients, glow, emoji or Unicode glyphs as decoration or icons. Glass is for the tab bar only.
- Don't add a third typeface.
