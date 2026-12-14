export type RestaurantReviewSort = 'newest' | 'highest' | 'lowest';

export type RestaurantReviewFilters = {
  /** Words to find in the review text or the reviewer's username. */
  query: string;
  sort: RestaurantReviewSort;
  /** Only reviews by people on your friends list. */
  friendsOnly: boolean;
  /** Only reviews with at least one photo. */
  withPhotos: boolean;
  /** Only reviews whose overall score is at least this. */
  minOverall: number | null;
};

export const DEFAULT_REVIEW_FILTERS: RestaurantReviewFilters = {
  query: '',
  sort: 'newest',
  friendsOnly: false,
  withPhotos: false,
  minOverall: null,
};

/** Score the "8+" chip filters on. */
export const HIGH_SCORE = 8;

type FilterableReview = {
  user_id: string;
  overall: number;
  created_at: string;
  body: string | null;
  photo_paths: string[];
  author: { username: string } | null;
};

/** Lowercase and strip accents, so "creme" finds "Crème". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

type ScoredReview = { overall: number; created_at: string; photo_paths: string[] };

/** Keep reviews that pass the photo and score filters, then sort them. Returns a new array. */
export function applyReviewFilters<T extends ScoredReview>(
  reviews: readonly T[],
  f: RestaurantReviewFilters,
): T[] {
  const kept = reviews.filter(
    (r) =>
      !(f.withPhotos && r.photo_paths.length === 0) && !(f.minOverall != null && r.overall < f.minOverall),
  );
  const newest = (a: T, b: T) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0);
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
  return f.query.trim() !== '' || f.friendsOnly || f.withPhotos || f.minOverall != null;
}

/**
 * A restaurant's reviews, filtered and sorted. Your own review, when it passes the
 * filters, always comes first so you can find it.
 */
export function filterRestaurantReviews<T extends FilterableReview>(
  reviews: readonly T[],
  f: RestaurantReviewFilters,
  ctx: { myId?: string; friendIds: ReadonlySet<string> },
): T[] {
  const words = fold(f.query).split(/\s+/).filter(Boolean);
  const matched = reviews.filter((r) => {
    if (f.friendsOnly && !ctx.friendIds.has(r.user_id)) return false;
    const haystack = fold(`${r.body ?? ''} ${r.author?.username ?? ''}`);
    return words.every((w) => haystack.includes(w));
  });
  const sorted = applyReviewFilters(matched, f);
  const mineIndex = ctx.myId ? sorted.findIndex((r) => r.user_id === ctx.myId) : -1;
  if (mineIndex > 0) sorted.unshift(...sorted.splice(mineIndex, 1));
  return sorted;
}
