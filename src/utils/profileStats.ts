type ReviewLike = {
  overall: number;
  created_at: string;
  restaurant: { name: string; city: string | null } | null;
};

export type ProfileStats = {
  reviewCount: number;
  /** Average of your overall scores, one decimal; null with no reviews. */
  averageOverall: number | null;
  /** City you've reviewed the most places in (ties: the one reviewed most recently). */
  topCity: string | null;
  topCityCount: number;
};

export function profileStats(reviews: readonly ReviewLike[]): ProfileStats {
  if (reviews.length === 0) {
    return { reviewCount: 0, averageOverall: null, topCity: null, topCityCount: 0 };
  }
  const sum = reviews.reduce((s, r) => s + r.overall, 0);
  const average = Math.round((sum / reviews.length + Number.EPSILON) * 10) / 10;

  const cities = new Map<string, { count: number; latest: string }>();
  for (const r of reviews) {
    const city = r.restaurant?.city?.trim();
    if (!city) continue;
    const entry = cities.get(city) ?? { count: 0, latest: '' };
    entry.count += 1;
    if (r.created_at > entry.latest) entry.latest = r.created_at;
    cities.set(city, entry);
  }
  let topCity: string | null = null;
  let best = { count: 0, latest: '' };
  for (const [city, entry] of cities) {
    if (entry.count > best.count || (entry.count === best.count && entry.latest > best.latest)) {
      topCity = city;
      best = entry;
    }
  }
  return { reviewCount: reviews.length, averageOverall: average, topCity, topCityCount: best.count };
}

type SearchableReview = {
  body: string | null;
  restaurant: { name: string; city: string | null } | null;
};

/** Lowercase and strip accents, so "creme" finds "Crème". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Reviews whose restaurant name, city or text contain every word of the query
 * (ignoring case and accents). A blank query returns them all.
 */
export function searchMyReviews<T extends SearchableReview>(reviews: readonly T[], query: string): T[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...reviews];
  return reviews.filter((r) => {
    const haystack = fold([r.restaurant?.name, r.restaurant?.city, r.body].filter(Boolean).join(' '));
    return words.every((w) => haystack.includes(w));
  });
}
