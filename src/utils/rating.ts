import { palette } from '@/theme/tokens';

export const RATING_MIN = 0;
export const RATING_MAX = 10;
export const RATING_STEP = 0.1;

/** Clamp to 0–10 and round to one decimal (8.25 → 8.3). Non-finite input becomes 0. */
export function normalizeRating(value: number): number {
  if (!Number.isFinite(value)) return RATING_MIN;
  const clamped = Math.min(RATING_MAX, Math.max(RATING_MIN, value));
  // Add EPSILON so binary float values like 8.25 round up as people expect.
  return Math.round((clamped + Number.EPSILON) * 10) / 10;
}

/** Display a rating with exactly one decimal: 8 → "8.0". */
export function formatRating(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '–';
  return normalizeRating(value).toFixed(1);
}

/**
 * Parse what the user typed into a rating field. Accepts "8", "8.3", "8,3".
 * Returns null when the text is not a number; otherwise the normalized rating.
 */
export function parseRatingInput(text: string): number | null {
  const cleaned = text.trim().replace(',', '.');
  if (cleaned === '' || !/^\d*\.?\d*$/.test(cleaned) || cleaned === '.') return null;
  return normalizeRating(Number(cleaned));
}

/**
 * The score bands, highest first. They color every badge and bar, name the score on review
 * cards, and make up the legend in Settings. They never follow the accent: an 8.5 always looks
 * like an 8.5.
 */
export const RATING_BANDS: readonly {
  min: number;
  color: string;
  name: string;
  meaning: string;
}[] = [
  { min: 8.5, color: palette.green, name: 'Legendary', meaning: 'Tell everyone' },
  { min: 7, color: palette.lightGreen, name: 'Solid pick', meaning: 'Would return' },
  { min: 5, color: palette.amber, name: 'It’s fine', meaning: 'If nearby' },
  { min: 0, color: palette.red, name: 'Skip it', meaning: 'You’ve been warned' },
];

function bandFor(value: number) {
  return RATING_BANDS.find((b) => value >= b.min) ?? RATING_BANDS[RATING_BANDS.length - 1];
}

/** Badge color: <5 red, 5–7 amber, 7–8.5 light green, ≥8.5 green. */
export function ratingColor(value: number): string {
  return bandFor(value).color;
}

/** The band's name for a score: 8.6 → "Legendary", 4.2 → "Skip it". */
export function ratingLabel(value: number): string {
  return bandFor(value).name;
}

/**
 * How many scores fall in each whole-number band: index 0 is 0.0–0.9, …, index 9 is 9.0–10.0
 * (a perfect 10 joins the top band). Used for the ratings spread on a restaurant page.
 */
export function ratingHistogram(values: readonly number[]): number[] {
  const bands = Array.from({ length: 10 }, () => 0);
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    const band = Math.min(9, Math.max(0, Math.floor(normalizeRating(v))));
    bands[band] += 1;
  }
  return bands;
}
