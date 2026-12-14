---
name: Gourmand
description: Dining room at night. A restaurant-review app that reads like a good menu after dark.
colors:
  dark-background: "#17110F"
  dark-surface: "#211916"
  dark-surface-raised: "#2D231F"
  dark-border: "#3A2E28"
  dark-text: "#F3EBDD"
  dark-text-secondary: "#CDBFAE"
  dark-text-muted: "#A69585"
  light-background: "#F5EFE6"
  light-surface: "#FFFCF7"
  light-surface-raised: "#EAE1D4"
  light-border: "#DDD2C2"
  light-text: "#1F1714"
  light-text-secondary: "#57483F"
  light-text-muted: "#6F6055"
  accent-default: "#C9A45C"
  on-accent: "#17110F"
  danger-dark: "#E5484D"
  danger-light: "#C2373C"
  rating-low: "#E5484D"
  rating-mid: "#F5A524"
  rating-good: "#7BD389"
  rating-great: "#00C030"
typography:
  wordmark:
    fontFamily: "Gloock"
    fontSize: "26px"
    fontWeight: 400
    lineHeight: "32px"
  title:
    fontFamily: "Jost"
    fontSize: "28px"
    fontWeight: 600
    lineHeight: "36px"
  heading:
    fontFamily: "Jost"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: "27px"
  subheading:
    fontFamily: "Jost"
    fontSize: "17px"
    fontWeight: 500
    lineHeight: "23px"
  body:
    fontFamily: "Jost"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "23px"
  label:
    fontFamily: "Jost"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: "20px"
  caption:
    fontFamily: "Jost"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "18px"
rounded:
  sm: "6px"
  md: "12px"
  lg: "16px"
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

Source of truth in code: `src/theme/tokens.ts` (colors, `fonts`, `typography`, spacing, radius) and `src/theme/ThemeProvider.tsx` (accent handling).

## Overview

A restaurant after dark: espresso walls, linen tablecloths, brass fittings, and a menu you read by candlelight. Dark mode is the room at night; light mode is the same room by day. The signature is the **menu**: Home's top-rated list is set like a printed menu, with a number, the name, a dotted leader and the score where the price would be.

## Colors

- **Strategy: restrained.** Warm neutrals tinted from the room, plus one accent (brass by default). The accent marks actions, selection, ranks and links. Users can change it in Settings, so nothing may depend on it being brass.
- Use `accent` for filled controls and `accentText` for accent-colored text, icons and outlines. `accentText` is the accent adjusted to 4.5:1 against the background, so brass reads darker in light mode.
- Text roles: `text` for primary, `textSecondary` for supporting, `textMuted` for metadata. All three pass 4.5:1 on background, surface and surfaceRaised in both themes.
- Scores use the rating scale (red, amber, light green, green). As text, pass them through `ensureContrast` against the background. As a badge fill, put dark text (`on-accent`) on top.

## Typography

- **Gloock** is for the "Gourmand" logo only: the wordmark on Home, sign-in and the loading screen, and the "G" in the app icon. The user decided this on 2026-12-14. Never use it for titles, headings, scores or anything else.
- **Jost** carries everything else: 400 for body and captions, 500 for labels and subheadings, 600 for titles, headings, scores and counters.
- Every text style sets a line height that suits its size. When a component overrides `fontSize` on `AppText`, it must override `lineHeight` too, or the variant's line height clips the text (this clipped the large rating badge).
- Custom fonts carry their weight in the family name (`fonts.medium`, …). Never add `fontWeight` to them.
- Only these files load, one import per weight in `src/app/_layout.tsx`: Gloock 400 and Jost 400, 500 and 600.

## Layout

- Screens are padded with `spacing.lg`. Sections sit `spacing.xl` apart, and a heading sits `spacing.md` above its content (the `Section` component), so each heading clearly belongs to what follows.
- Sideways rows (Home's review rows) bleed to the screen edges.

## Elevation & Depth

Flat. Surfaces are separated by tone (`surface`, `surfaceRaised`) and hairline borders, not shadows. The only shadow is on the username-edit dialog.

## Shapes

Cards use `radius.md` (12). Search fields and the round "+" button use `pill`. Rating badges use `sm`. Avatars are circles.

## Components

- `TopRatedMenu`: the menu list (rank in the accent, name, text-dot leader, score in Jost 600 colored by rating).
- `ReviewCard`: full or `compact`. Compact cards lead with the review's first photo as a 120 px banner.
- `Section`, `EmptyState`, `RatingBadge`, `SearchBar` (pill), `PersonRow`, `Avatar`, `ProfileStats`.
- Icons: Ionicons outline only. App icon and splash: a brass ring with a Gloock "G" on espresso, and the Gloock wordmark (generated from the bundled font file).

## Do's and Don'ts

- Do keep scores the most legible thing on any screen.
- Do use people's own photos for imagery. Without a photo, show a monogram in Jost 600 on `surfaceRaised`.
- Don't use gradients, glass, glow, emoji or Unicode glyphs as decoration or icons.
- Don't draw the dotted leader with a dotted border (Android can't draw one side); use the text-dot leader.
- Don't introduce a third typeface.
