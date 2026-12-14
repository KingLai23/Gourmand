/** Normalize "#abc", "abc", "#AABBCC" → "#AABBCC". Returns null if not a valid 3- or 6-digit hex. */
export function normalizeHex(input: string): string | null {
  const raw = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return ('#' + raw.split('').map((c) => c + c).join('')).toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return ('#' + raw).toUpperCase();
  return null;
}

function channelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance of a hex color (0 = black, 1 = white). */
export function relativeLuminance(hex: string): number {
  const h = normalizeHex(hex) ?? '#000000';
  const r = parseInt(h.slice(1, 3), 16);
  const g = parseInt(h.slice(3, 5), 16);
  const b = parseInt(h.slice(5, 7), 16);
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Pick whichever of light or dark text reads better on the given background. */
export function readableTextOn(bg: string, light = '#FFFFFF', dark = '#17110F'): string {
  return contrastRatio(bg, light) >= contrastRatio(bg, dark) ? light : dark;
}

function toRgb(hex: string): [number, number, number] {
  const h = normalizeHex(hex) ?? '#000000';
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}

function toHex([r, g, b]: [number, number, number]): string {
  return '#' + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/**
 * The same hue, darkened (on light backgrounds) or lightened (on dark ones) just enough to reach
 * `minRatio` contrast against `bg`. Colors that already pass come back unchanged.
 * 4.5 is the WCAG minimum for normal-size text.
 */
export function ensureContrast(fg: string, bg: string, minRatio = 4.5): string {
  const start = normalizeHex(fg) ?? '#000000';
  if (contrastRatio(start, bg) >= minRatio) return start;
  const target: [number, number, number] = relativeLuminance(bg) > 0.5 ? [0, 0, 0] : [255, 255, 255];
  const from = toRgb(start);
  for (let step = 1; step <= 100; step++) {
    const t = step / 100;
    const mixed = toHex([0, 1, 2].map((i) => from[i] + (target[i] - from[i]) * t) as [number, number, number]);
    if (contrastRatio(mixed, bg) >= minRatio) return mixed;
  }
  return toHex(target);
}

/** Mix two colors: t = 0 gives `a`, t = 1 gives `b`. */
export function mixColors(a: string, b: string, t: number): string {
  const x = toRgb(a);
  const y = toRgb(b);
  return toHex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as [number, number, number]);
}

/** A darker shade of a color, for the raised edge under buttons and badges. */
export function deepen(hex: string, amount = 0.25): string {
  return mixColors(hex, '#000000', amount);
}
