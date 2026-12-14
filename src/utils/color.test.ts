import { contrastRatio, ensureContrast, normalizeHex, readableTextOn, relativeLuminance } from './color';

describe('normalizeHex', () => {
  it('accepts 3- and 6-digit hex with or without #', () => {
    expect(normalizeHex('#56a9a1')).toBe('#56A9A1');
    expect(normalizeHex('56a9a1')).toBe('#56A9A1');
    expect(normalizeHex('#abc')).toBe('#AABBCC');
  });

  it('rejects anything else', () => {
    expect(normalizeHex('')).toBeNull();
    expect(normalizeHex('#12345')).toBeNull();
    expect(normalizeHex('zzzzzz')).toBeNull();
    expect(normalizeHex('red')).toBeNull();
  });
});

describe('contrast', () => {
  it('is 21:1 for black on white', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
  });

  it('picks dark text on light accents and white text on dark accents', () => {
    expect(readableTextOn('#56A9A1')).toBe('#17110F');
    expect(readableTextOn('#F5E6C8')).toBe('#17110F');
    expect(readableTextOn('#2F3E46')).toBe('#FFFFFF');
  });
});

describe('ensureContrast', () => {
  const light = '#F7F7F5';
  const dark = '#14181C';

  it('darkens Sand just enough to read on the light background', () => {
    const out = ensureContrast('#C2B280', light);
    expect(contrastRatio(out, light)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(out, light)).toBeLessThan(4.8); // only as dark as needed
    expect(relativeLuminance(out)).toBeLessThan(relativeLuminance('#C2B280'));
  });

  it('leaves colors that already pass unchanged', () => {
    expect(ensureContrast('#C2B280', dark)).toBe('#C2B280');
    expect(ensureContrast('#1f4e8c', light)).toBe('#1F4E8C');
  });

  it('lightens a dark accent on the dark background', () => {
    const out = ensureContrast('#3A2A6B', dark);
    expect(contrastRatio(out, dark)).toBeGreaterThanOrEqual(4.5);
    expect(relativeLuminance(out)).toBeGreaterThan(relativeLuminance('#3A2A6B'));
  });
});
