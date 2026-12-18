/**
 * Design tokens: a warm, playful food diary. Light mode is cream paper with tomato-red ink;
 * dark mode is the same page at night (near-black, cream text). Type: Fraunces italic for the
 * "gourmand." wordmark only; DM Sans for everything else, titles and scores included.
 */

export const palette = {
  orange: '#FF8000',
  green: '#00C030',
  blue: '#40BCF4',
  red: '#E5484D',
  amber: '#F5A524',
  lightGreen: '#7BD389',
} as const;

/** Default accent: tomato. Users can change it in Settings → Accent color. */
export const DEFAULT_ACCENT = '#D33C24';

/** Presets offered in Settings, named for the pantry. */
export const accentPresets: { name: string; hex: string }[] = [
  { name: 'Tomato', hex: DEFAULT_ACCENT },
  { name: 'Paprika', hex: '#D9622B' },
  { name: 'Saffron', hex: '#E9A81F' },
  { name: 'Sand', hex: '#C8B786' },
  { name: 'Pistachio', hex: '#93B84B' },
  { name: 'Basil', hex: '#3E8E47' },
  { name: 'Sea glass', hex: '#22918C' },
  { name: 'Blueberry', hex: '#4C5FD5' },
  { name: 'Ube', hex: '#7E5CC8' },
  { name: 'Fig', hex: '#8E4A6A' },
  { name: 'Radicchio', hex: '#B8215A' },
  { name: 'Dragonfruit', hex: '#E64A8B' },
];

export type ColorTokens = {
  background: string;
  surface: string; // cards, inputs
  surfaceRaised: string; // pressed / selected surfaces
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  onAccent: string;
  /** The accent adjusted to be readable as text, icons or outlines on the background. */
  accentText: string;
  danger: string;
  tabBar: string;
};

/** Fixed colors for the loading screen: always the dark page with cream text, whatever the theme. */
export const loadingColors = { background: '#141312', text: '#F6EFE6' } as const;

// Contrast (WCAG): text ≥13:1, textSecondary ≥6.2:1, textMuted ≥4.6:1 on every surface.
export const lightColors: ColorTokens = {
  background: '#F8EEE1', // cream
  surface: '#FFFAF2',
  surfaceRaised: '#F0E3D0',
  border: '#E8D9C4',
  text: '#221A15',
  textSecondary: '#5A4F46',
  textMuted: '#6E6359',
  accent: DEFAULT_ACCENT,
  onAccent: '#FFFFFF',
  accentText: DEFAULT_ACCENT,
  danger: '#C2373C',
  tabBar: '#FFFAF2',
};

// Contrast (WCAG): text ≥13:1, textSecondary ≥8:1, textMuted ≥5.1:1 on every surface.
export const darkColors: ColorTokens = {
  background: '#141312',
  surface: '#1E1C1A',
  surfaceRaised: '#2A2725',
  border: '#34302D',
  text: '#F6EFE6', // cream
  textSecondary: '#C8BFB4',
  textMuted: '#A0968B',
  accent: DEFAULT_ACCENT,
  onAccent: '#FFFFFF',
  accentText: DEFAULT_ACCENT,
  danger: palette.red,
  tabBar: '#1E1C1A',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

/**
 * Font families, loaded in the root layout. Custom fonts carry their weight in the family
 * name, so never combine these with fontWeight (Android would fake the weight, iOS can fall
 * back to the system font).
 */
export const fonts = {
  /** Fraunces ExtraBold Italic: the "gourmand." wordmark only. */
  wordmark: 'Fraunces_800ExtraBold_Italic',
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  /** Titles, headings and scores. */
  bold: 'DMSans_700Bold',
  /** Roboto Regular: Google's "Google Maps" attribution only, which Google requires in this font. */
  google: 'Roboto_400Regular',
} as const;

export const typography = {
  /** The "gourmand." wordmark. */
  wordmark: { fontFamily: fonts.wordmark, fontSize: 26, lineHeight: 32 },
  title: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 25, letterSpacing: -0.2 },
  /** Restaurant names on cards, and titles inside a section (empty states, dialogs). */
  subheading: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19 },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17 },
  /** Small capitals over a value, like "REVIEWS" under a count. */
  overline: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 13, letterSpacing: 1.1, textTransform: 'uppercase' as const },
};

export type TypographyVariant = keyof typeof typography;
