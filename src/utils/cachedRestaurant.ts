import type { Restaurant, RestaurantStats } from '@/types/models';

/** A restaurant row as some query already loaded it: a `restaurants` row or a `restaurant_stats` row. */
export type CachedRestaurant = Partial<Restaurant & RestaurantStats> &
  Pick<Restaurant, 'id' | 'name' | 'address' | 'city' | 'lat' | 'lng' | 'google_place_id'>;

function isRestaurantRow(value: unknown, id: string): value is CachedRestaurant {
  if (typeof value !== 'object' || value === null) return false;
  const row = value as Record<string, unknown>;
  // `google_place_id` is only on restaurant rows, which keeps profiles and reviews from matching.
  return row.id === id && typeof row.name === 'string' && 'google_place_id' in row;
}

/**
 * Finds the restaurant `id` in data another query already loaded: a list of rows, the pages of an
 * infinite list, or reviews that carry their `restaurant`. The restaurant page shows it as
 * placeholder data, so it appears at once instead of waiting for its own request.
 */
export function findCachedRestaurant(data: unknown, id: string): CachedRestaurant | undefined {
  const rows: unknown[] = Array.isArray(data)
    ? data
    : typeof data === 'object' && data !== null && Array.isArray((data as { pages?: unknown }).pages)
      ? (data as { pages: unknown[] }).pages.flatMap((page) => (Array.isArray(page) ? page : []))
      : [];
  for (const row of rows) {
    if (isRestaurantRow(row, id)) return row;
    const nested = typeof row === 'object' && row !== null ? (row as { restaurant?: unknown }).restaurant : undefined;
    if (isRestaurantRow(nested, id)) return nested;
  }
  return undefined;
}

/** True when the cached row carries a restaurant's review averages, i.e. it is a `restaurant_stats` row. */
export function hasStats(row: CachedRestaurant): row is CachedRestaurant & RestaurantStats {
  return typeof row.review_count === 'number' && 'avg_overall' in row;
}
