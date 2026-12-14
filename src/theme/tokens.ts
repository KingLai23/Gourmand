/**
 * Design tokens: "dining room at night". Dark mode is a candlelit room (espresso walls,
 * linen text, a brass accent); light mode is the same room by day (linen and warm white).
 * Type: Gloock for the "Gourmand" wordmark only, like a restaurant's sign; Jost for everything
 * else, like the lettering on a café menu.
 */

export const palette = {
  orange: '#FF8000',
  green: '#00C030',
  blue: '#40BCF4',
  red: '#E5484D',
  amber: '#F5A524',
  lightGreen: '#7BD389',
} as const;

/** Default accent: brass. Users can change it in Settings → Accent color. */
export const DEFAULT_ACCENT = '#C9A45C';

/** Matte presets offered in Settings. */
export const accentPresets: { name: string; hex: string }[] = [
  { name: 'Brass', hex: '#C9A45C' },
  { name: 'Teal', hex: '#56A9A1' },
  { name: 'Sage', hex: '#8DA47E' },
  { name: 'Olive', hex: '#8A8D4F' },
  { name: 'Mustard', hex: '#D4A84B' },
  { name: 'Terracotta', hex: '#C47A5A' },
  { name: 'Brick', hex: '#A4534A' },
  { name: 'Dusty rose', hex: '#C08497' },
  { name: 'Mauve', hex: '#9C7A97' },
  { name: 'Lavender', hex: '#9A8FBF' },
  { name: 'Dusty blue', hex: '#6B8CAE' },
  { name: 'Slate', hex: '#708090' },
  { name: 'Sand', hex: '#C2B280' },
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

/** Fixed colors for the loading screen: always dark with white text, whatever the theme. */
export const loadingColors = { background: '#17110F', text: '#F3EBDD' } as const;

// Contrast (WCAG): text ≥13:1, textSecondary ≥6.7:1, textMuted ≥4.6:1 on every surface.
export const lightColors: ColorTokens = {
  background: '#F5EFE6', // linen
  surface: '#FFFCF7',
  surfaceRaised: '#EAE1D4',
  border: '#DDD2C2',
  text: '#1F1714',
  textSecondary: '#57483F',
  textMuted: '#6F6055',
  accent: DEFAULT_ACCENT,
  onAccent: '#17110F',
  accentText: DEFAULT_ACCENT,
  danger: '#C2373C',
  tabBar: '#FFFCF7',
};

// Contrast (WCAG): text ≥12:1, textSecondary ≥8.5:1, textMuted ≥5.2:1 on every surface.
export const darkColors: ColorTokens = {
  background: '#17110F', // espresso
  surface: '#211916',
  surfaceRaised: '#2D231F',
  border: '#3A2E28',
  text: '#F3EBDD', // linen
  textSecondary: '#CDBFAE',
  textMuted: '#A69585',
  accent: DEFAULT_ACCENT,
  onAccent: '#17110F',
  accentText: DEFAULT_ACCENT,
  danger: palette.red,
  tabBar: '#17110F',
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
  lg: 16,
  pill: 999,
} as const;

/**
 * Font families, loaded in the root layout. Custom fonts carry their weight in the family
 * name, so never combine these with fontWeight (Android would fake the weight, iOS can fall
 * back to the system font).
 */
export const fonts = {
  /** Gloock: the "Gourmand" wordmark only. Has one weight. */
  display: 'Gloock_400Regular',
  regular: 'Jost_400Regular',
  medium: 'Jost_500Medium',
  semibold: 'Jost_600SemiBold',
} as const;

export const typography = {
  /** The "Gourmand" wordmark. */
  wordmark: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32 },
  title: { fontFamily: fonts.semibold, fontSize: 28, lineHeight: 36 },
  heading: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 27 },
  /** Titles inside a section (empty states, dialogs): a step below a section heading. */
  subheading: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 23 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  label: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
};

export type TypographyVariant = keyof typeof typography;
