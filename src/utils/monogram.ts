/** First letters of up to two words: "The Copper Ladle" → "CL" (a leading article is skipped). */
export function monogram(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const meaningful =
    words.length > 1 ? words.filter((w) => !/^(the|la|le|el|les|los)$/i.test(w)) : words;
  const picked = (meaningful.length ? meaningful : words).slice(0, 2);
  return picked.map((w) => w.charAt(0).toUpperCase()).join('') || '?';
}
