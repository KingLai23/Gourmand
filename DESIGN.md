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
  - Presets are named for the pantry: Tomato, Paprika, Saffron, Sand, Pistachio, Basil, Sea glass, Blueberry, Ube, Fig, Radicchio and Dragonfruit. "Mix your own" opens the color wheel.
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
- **Sizes stay compact.** The user found the mockup sizes too big: titles 26, headings 19, names 16, restaurant page name 22, profile names 21. Search bars are 42 px tall, chips and the sort control 34 px, buttons 46 px (compact 36 px).
- **Loading.** Only these files load, one import per weight, in `src/app/_layout.tsx`: Fraunces 800 Italic and DM Sans 400, 500, 600 and 700.
- **Font rules.** Never set `fontWeight` with a custom family. When overriding `fontSize` on AppText, set `lineHeight` too.

## Layout

- **Screens.** Every tab opens with `TopBar`: the wordmark, plus an optional control on the right (the version chip on Settings, the light/dark toggle on You). Screens are padded with `spacing.lg`, and Settings sections sit `spacing.xxl` apart. Home's sections (Top 10, Recently reviewed, From your friends) sit 40 apart, with no dividers, because they're full rows of cards; the top bar and search sit `spacing.xl` above the Top 10, so they read as one opening block. Headings stay `spacing.md` above their content.
- **Tab bar.** `FloatingTabBar` is a rounded tray floating over the page, so content scrolls behind it. On iOS 26+ it is Liquid Glass (`expo-glass-effect`); elsewhere it is the tray color at 88% opacity. The tray is 56 tall and only as wide as its tabs (60 each, so 308 for five), centred rather than edge to edge, and the tabs are icons only (Ionicons at 23, outline when idle, filled when chosen; user decision 2026-12-14). Each tab still has its name as its accessibility label, and holding a tab shows its name in an inverted-ink bubble above it (at the system text size; letting go doesn't switch tabs). The current tab sits in a 52×40 accent capsule, concentric with the tray; the whole tab stays the touch target. Tapping the tab you're on scrolls its screen back to the top (`useScrollToTop` on each tab's scroll view, and in `Screen`). Tab screens pad their scroll content with `useTabBarInset()`. It is a custom JS tab bar (`expo-router/js-tabs`), and it hides while the Android keyboard is open.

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
- `ReviewCard`: serif name, pin with city and visit date, the badge, three score bars (Food, Service, Atmosphere), the text, then the photo prints. The `compact` variant (Home's Recently reviewed and From your friends rows) always leads with a 120 px banner: the first photo, or the restaurant's monogram on `surfaceRaised` when there's none, so every card in a row lines up. The overall score sits on the banner's top-right corner (a tilted `ml` sticker, 20 pt, between `md` and `lg`; no band name), like the Top 10's cards. Under it, one block: the restaurant name alone on one line (no "You" tag; your own cards keep the accent outline), the author, then city and visit date. Then the three score bars. It shows no review text (user decision, 2026-12-14).
- `PhotoCover`: a place's photo, or its monogram tile when there's no photo or it won't load. Shared by `WeeklyChart` and compact `ReviewCard`s.
- `ProfileStats`: the ticket.
- `ScoreLegend`: built from `RATING_BANDS`.
- `AccentPreview`: a button, a chosen filter and a place tag drawn in the current accent, beside a fixed score. It is for looking only and can't be tapped.
- `DashedLine`: drawn from segments, because dashed single-side borders are unreliable.
- `ConfirmDialog`: every question and message that used to be a system alert (discard or delete a review, sign out, remove a friend, errors). A card like the username dialog, with Cancel as a `secondary` pill and the action as `primary` or `danger`; messages that only need acknowledging have a single OK. In dark mode the card is `surfaceRaised`, because `surface` barely shows against the dimmed screen. Screens open it with the `useDialog()` hook, which also keeps it inside screens shown as modals, as iOS requires.
- `Avatar`: round. The chosen food character (`avatar_choice`) wins, then the Google photo, then the username's initial on the accent.
- **Profile pictures** (`assets/avatars/*.svg`, listed in `src/utils/avatars.ts`): 8 food characters, Tomato, Dumpling, Avocado, Onigiri, Fried egg, Pizza, Mushroom and Bubble tea, each on its own bright background. They share one face (ink eyes with a white glint, rosy cheeks, a small smile) and a 3 px ink (`#2B1D17`) outline, like the score stickers. Drawn on a 120 square that `Avatar` clips to a circle, so keep each character inside the circle. Shown as SVGs through expo-image, which draws them natively, so new ones need no new build. Plain shapes only (paths, circles, ellipses, `transform`), no filters, masks or CSS, so Android's SVG renderer draws them the same. A new one also needs its name added to the database's check constraint.
- `AvatarPicker`: tapping your picture on You (its ring has a pencil badge) opens a dialog card in `ConfirmDialog`'s colors: a 3×3 grid of your Google photo (or initial) then the 8 characters, the chosen one ringed in `accentText`, and Cancel / Save.
- `ActionSheet`: a choice between a few actions ("Add a photo": take one or pick from the library). A floating card near the bottom, in `ConfirmDialog`'s colors, with an icon chip per option and a Cancel pill. The app uses no system alerts any more.
- `Button` `danger`: the label picks light or dark ink, whichever reads better on the red, instead of `onAccent`.
- `WeeklyChart`: Home's weekly Top 10. A 64 px "Top 10" tile, the letters centred on their ink both ways, in the accent (with the darker bottom edge of a filled control) beside "Top rated this week" over the week's dates ("Dec 14 – 20", from `week_start`; "Updated Mondays" before the first chart), and "See all" on the right. There is no Top 10 map (removed 2026-12-15, to match the watchlist mockups). The number one gets a spotlight card: ink-dark in light mode, `surfaceRaised` in dark mode, with its cover photo, a large badge with the band name, "#1 this week" and its run on top, and "See the place" / "On the map". Numbers 2 to 10 follow in a sideways row of cards: cover, rank chip, a movement tag (green caret up, red caret down, "NEW" in the accent, a dash for no change) and a small badge. Places with no photo show their monogram.
- **Maps** (`src/components/map/`, react-native-maps: Apple Maps on iOS, Google Maps on Android):
  - `ThemedMap`: the map in app colours. On Android it has a warm style in both themes: in light mode parchment land, cream roads, tan highways and muted parks and water, so cards and score pins stand out; in dark mode a warm near-black with lighter buildings, lighter streets and lighter highways again, so blocks read as in light mode. iOS uses Apple Maps, which can't be restyled and follows the scheme. Business pins are hidden so only ours show. Includes the blue dot and a round locate button.
  - `ScoreMarker`: the pin is a small score sticker with a tail, in the band colour with dark ink, untilted. Selected pins grow and get a name tag. Google places nobody has reviewed show a fork icon on `surface`.
  - `RestaurantsMap`: Home (one card for the tapped pin) and Restaurants (a snapping row of cards for the places in view). A count pill in the top left doubles as the retry button. Unreviewed places nearby (Google nearby search) show as plain fork pins under the score pins, with a "Review it" card. The count pill sits level with the locate button. Under them, one pill handles unreviewed places: "Search this area" after the map moves, then "Searching this area…", "Couldn’t search here · Try again" (red outline), or "Daily search limit reached" (grey). Each search spreads 20 places, best known first, across the area on screen, and pins from earlier searches stay. Unreviewed pins are hidden while searching by name or filtering. Pins that would overlap at the current zoom merge into a group sticker (`GroupMarker`): the score sticker shape with a second sticker peeking out behind, holding the count and, when any place inside is reviewed, the best score in its band colour. Tapping a group zooms in to about two blocks; places in one building, which zooming can't split, fan out in a small ring instead. The selected pin is never grouped.
  - `AreaChips` ("Near me" / "Area or address") and `AreaSheet` ("Search near"): one shared area for every map, with recent typed areas saved.
  - `MapToggleButton`: the list/map switch beside a search bar, a 42 px pill (the search bar's height) labelled "Map" on the list and "List" on the map, with an accent icon. Each screen remembers which it shows for the app session (`useMapView`).
  - Restaurant map (`src/app/restaurant-map/[id].tsx`): tapping the address on a restaurant page opens Gourmand's map, centred on that place with its name tag, and other reviewed places around it. A floating card has the address (tap to copy), Copy address and Directions (the phone's maps app). The restaurant page also has a round copy button next to the address, and a long press on the address copies it. Copying gives a success haptic and the button shows a check for two seconds.
  - The review picker (`PlacesAutocomplete`) puts a 260 px map under the search bar, then a "Nearby" list. Tapping a pin shows a "Choose" card; tapping a row picks it straight away.
- Also: `Wordmark`, `TopBar`, `FloatingTabBar`, `ColorSwatch` (circle and name), `SegmentedControl` (pill track, optional icons), `FilterChip`, `SearchBar`, `Button` (primary, secondary, danger, quietDanger, compact).
- Icons: Ionicons.
- The app icon and splash still use the earlier brass "G" design. Changing them needs a new native build.

## Do's and Don'ts

- Do keep scores the most legible thing on any screen.
- Do use people's own photos for reviews. Profile pictures are a Google photo or one of the app's 8 food characters; people can't upload one. Without either, show a monogram: an Avatar initial in DM Sans bold on the accent, or a restaurant monogram in `accentText`.
- Don't let anything about scores depend on the accent color.
- Don't use gradients, glow, emoji or Unicode glyphs as decoration or icons. Glass is for the tab bar only.
- Don't add a third typeface.
