import { palette } from '@/theme/tokens';

import {
  RATING_BANDS,
  formatRating,
  normalizeRating,
  parseRatingInput,
  ratingColor,
  ratingHistogram,
  ratingLabel,
} from './rating';

describe('normalizeRating', () => {
  it('rounds to one decimal', () => {
    expect(normalizeRating(8.25)).toBe(8.3);
    expect(normalizeRating(8.24)).toBe(8.2);
    expect(normalizeRating(7)).toBe(7);
  });

  it('clamps to 0–10', () => {
    expect(normalizeRating(-1)).toBe(0);
    expect(normalizeRating(10.5)).toBe(10);
  });

  it('treats non-finite input as 0', () => {
    expect(normalizeRating(NaN)).toBe(0);
    expect(normalizeRating(Infinity)).toBe(0);
  });
});

describe('formatRating', () => {
  it('always shows one decimal', () => {
    expect(formatRating(8)).toBe('8.0');
    expect(formatRating(8.33)).toBe('8.3');
    expect(formatRating(10)).toBe('10.0');
  });

  it('shows a dash for missing values', () => {
    expect(formatRating(null)).toBe('–');
    expect(formatRating(undefined)).toBe('–');
  });
});

describe('parseRatingInput', () => {
  it('parses dot and comma decimals', () => {
    expect(parseRatingInput('8.3')).toBe(8.3);
    expect(parseRatingInput('8,3')).toBe(8.3);
    expect(parseRatingInput(' 9 ')).toBe(9);
  });

  it('normalizes out-of-range and extra precision', () => {
    expect(parseRatingInput('12')).toBe(10);
    expect(parseRatingInput('7.45')).toBe(7.5);
  });

  it('rejects non-numbers', () => {
    expect(parseRatingInput('')).toBeNull();
    expect(parseRatingInput('.')).toBeNull();
    expect(parseRatingInput('abc')).toBeNull();
    expect(parseRatingInput('-3')).toBeNull();
    expect(parseRatingInput('1.2.3')).toBeNull();
  });
});

describe('ratingColor', () => {
  it('maps bands to colors', () => {
    expect(ratingColor(4.9)).toBe(palette.red);
    expect(ratingColor(5)).toBe(palette.amber);
    expect(ratingColor(7)).toBe(palette.lightGreen);
    expect(ratingColor(8.5)).toBe(palette.green);
  });
});

describe('ratingLabel', () => {
  it('names the band a score falls in', () => {
    expect(ratingLabel(9.2)).toBe('Legendary');
    expect(ratingLabel(8.5)).toBe('Legendary');
    expect(ratingLabel(8.4)).toBe('Solid pick');
    expect(ratingLabel(5)).toBe('It’s fine');
    expect(ratingLabel(0)).toBe('Skip it');
  });

  it('lists the bands highest first, ending at 0', () => {
    const mins = RATING_BANDS.map((b) => b.min);
    expect(mins).toEqual([...mins].sort((a, b) => b - a));
    expect(mins[mins.length - 1]).toBe(0);
  });
});

describe('ratingHistogram', () => {
  it('puts each score in its whole-number band, with 10 in the top band', () => {
    expect(ratingHistogram([0, 0.9, 7.2, 7.95, 8.94, 9.0, 10, 10])).toEqual([2, 0, 0, 0, 0, 0, 0, 1, 2, 3]); // 7.95 rounds to 8.0;
  });

  it('is all zeros when there are no scores, and skips bad values', () => {
    expect(ratingHistogram([])).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(ratingHistogram([NaN, Infinity]).reduce((a, b) => a + b, 0)).toBe(0);
  });
});
