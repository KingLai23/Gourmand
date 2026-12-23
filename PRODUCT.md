# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

People who eat out and want to remember and share where they've been: the owner and their friends, on iPhone and Android. They log a meal soon after visiting (often at the table or on the way home), browse what's good nearby, and see what their friends think.

## Product Purpose

Gourmand is a diary of the restaurants you eat at, shared with friends. You rate a place from 0 to 10 (one decimal) for overall, food, service, atmosphere and value, write up to 500 characters, and add up to 10 photos. Success is a personal, trustworthy record of places that's quick to add to and fun to browse with friends.

## Positioning

Ratings are precise (one decimal, four categories) and come from people you choose to follow, not anonymous crowds or paid listings. Photos come only from reviewers, never from Google.

## Operating Context

Phones, one-handed, often in dim restaurants or on the street. Expo Go during development; Supabase backend; Google sign-in.

## Capabilities and Constraints

- Tabs: Home, Restaurants, You, Followers, with a "+" Review sticker in the middle of the tab bar that opens the review form (not a tab). Settings opens from the gear at the top of You (user decision 2026-12-15), not from the tab bar.
- Home: this week's Top 10 (a weekly chart with movement since last week, the number one in a spotlight), From your watchlist, From people you follow, Recently reviewed (people you follow first, user decision 2026-12-17); search; a map of reviewed places. The "+" Review sticker in the middle of the tab bar writes a review from any tab (user decision 2026-12-17), so Home has no "+" of its own.
- Maps (Home, Restaurants, and picking the restaurant for a review) can centre on your location or an address you type.
- Restaurants: every place with at least one review, sorted by rating (or by food, service, atmosphere, distance, reviews, recency, name), with filters, including only places the people you follow or you have reviewed (user decision 2026-12-17).
- Follows replace friends (user request 2026-12-17): you ask to follow someone and they accept or decline, and the same the other way. Only the two people can see a follow or a request. Following someone (accepted) puts their reviews in your feeds.
- A watchlist of up to 10 places you want to try, on You; their reviews, yours included (user decision 2026-12-15), show on Home. A watchlist is visible only to its owner and the people they follow each other with (user decision 2026-12-15, carried over to follows 2026-12-17), on the owner's profile, view only.
- One review per person per restaurant; everyone signed in sees all reviews.
- Settings: light, dark or system appearance, and a user-chosen accent color (default tomato), a live preview of the accent, and a legend of the score colors.
- Without an account (user request 2026-12-18): "Continue without an account" under the Google button looks around read-only. The tab bar is just Home and Restaurants (no Review sticker); Settings (appearance, accent, sign in) and a Sign in button sit at the top right of both. Guests see the Top 10, Recently reviewed, restaurants, restaurant pages, profiles and review photos; nothing that needs an account or follows shows (watchlist and following feeds, follow buttons and counts, review and watch buttons, Following / Me filters, Google search for unreviewed places or typed areas). The choice is remembered on the phone; signing in or out ends it.
- Must keep running in Expo Go: only libraries Expo Go bundles, plus pure-JS packages and font assets.

## Brand Commitments

- Name: Gourmand (renamed from Foodie). Tagline on sign-in: "Fattu Gattu Mattu".
- The look follows the user's mockups from 2026-12-14: cream paper and tomato red, a floating glass tab bar, Fraunces italic for the "gourmand." wordmark only, and DM Sans for everything else, titles and scores included (user decision, same day). See DESIGN.md.
- The user can change the accent color; the design must work with any accent.

## Evidence on Hand

The live database was cleared on 2026-12-14 (no demo data, no reviews yet); real content is whatever people review from now on, plus their own photos. `supabase/seed.sql` can add fictional demo data to a local or test database. No testimonials, press or business figures exist; don't invent any.

## Product Principles

1. Logging a meal should take under a minute.
2. Scores are the star: make them easy to read at a glance.
3. Photos are people's own; never fill gaps with stock or Google imagery.
4. Feel like being at a restaurant, not using a database.

## Accessibility & Inclusion

Text meets WCAG 4.5:1 in both themes. Tap targets are 44 pt (iOS) / 48 dp (Android). The app supports VoiceOver/TalkBack labels and system text scaling.
