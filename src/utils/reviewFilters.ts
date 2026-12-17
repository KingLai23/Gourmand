export type RestaurantReviewSort = 'newest' | 'highest' | 'lowest';

export type RestaurantReviewFilters = {
  /** Words to find in the review text or the reviewer's username. */
  query: string;
  sort: RestaurantReviewSort;
  /** Only reviews by people you follow. */
  followingOnly: boolean;
  /** Only reviews with at least one photo. */
  withPhotos: boolean;
  /** Only reviews whose overall score is at least this. */
  minOverall: number | null;
};

export const DEFAULT_REVIEW_FILTERS: RestaurantReviewFilters = {
  query: '',
  sort: 'newest',
  followingOnly: false,
  withPhotos: false,
  minOverall: null,
};

/** Score the "8+" chip filters on. */
export const HIGH_SCORE = 8;

/**
 * Search, filter chips and sort only help once there's a list to search, so lists of reviews show
 * them from this many reviews (restaurant pages, You, other people's profiles). Below it, just the
 * reviews.
 */
export const REVIEW_FILTERS_FROM = 6;

type FilterableReview = {
  user_id: string;
  overall: number;
  created_at: string;
  visited_on: string | null;
  body: string | null;
  photo_paths: string[];
  author: { username: string } | null;
};

/** Lowercase and strip accents, so "creme" finds "Crème". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

type ScoredReview = {
  overall: number;
  created_at: string;
  visited_on: string | null;
  photo_paths: string[];
};

/** Newer first, comparing ISO date strings; a missing value sorts last. */
function desc(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? 1 : -1;
}

/** Keep reviews that pass the photo and score filters, then sort them. Returns a new array. */
export function applyReviewFilters<T extends ScoredReview>(
  reviews: readonly T[],
  f: RestaurantReviewFilters,
): T[] {
  const kept = reviews.filter(
    (r) =>
      !(f.withPhotos && r.photo_paths.length === 0) && !(f.minOverall != null && r.overall < f.minOverall),
  );
  // Newest = most recently visited (the date each card shows), then most recently written.
  const newest = (a: T, b: T) => desc(a.visited_on, b.visited_on) || desc(a.created_at, b.created_at);
  const order =
    f.sort === 'highest'
      ? (a: T, b: T) => b.overall - a.overall || newest(a, b)
      : f.sort === 'lowest'
        ? (a: T, b: T) => a.overall - b.overall || newest(a, b)
        : newest;
  return kept.sort(order);
}

/** Whether any filter (not the sort) is narrowing the list. */
export function isFiltering(f: RestaurantReviewFilters): boolean {
  return f.query.trim() !== '' || f.followingOnly || f.withPhotos || f.minOverall != null;
}

/**
 * A restaurant's reviews, filtered and sorted. Under the default "Newest" sort your own review,
 * when it passes the filters, comes first so you can find it. "Highest" and "Lowest" sort strictly
 * by score, yours included; pinning it there made the sort look broken on short lists.
 */
export function filterRestaurantReviews<T extends FilterableReview>(
  reviews: readonly T[],
  f: RestaurantReviewFilters,
  ctx: { myId?: string; followingIds: ReadonlySet<string> },
): T[] {
  const words = fold(f.query).split(/\s+/).filter(Boolean);
  const matched = reviews.filter((r) => {
    if (f.followingOnly && !ctx.followingIds.has(r.user_id)) return false;
    const haystack = fold(`${r.body ?? ''} ${r.author?.username ?? ''}`);
    return words.every((w) => haystack.includes(w));
  });
  const sorted = applyReviewFilters(matched, f);
  if (f.sort !== 'newest') return sorted;
  const mineIndex = ctx.myId ? sorted.findIndex((r) => r.user_id === ctx.myId) : -1;
  if (mineIndex > 0) sorted.unshift(...sorted.splice(mineIndex, 1));
  return sorted;
}
