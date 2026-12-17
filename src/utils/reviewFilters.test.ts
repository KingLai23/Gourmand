import { DEFAULT_REVIEW_FILTERS, applyReviewFilters, filterRestaurantReviews, isFiltering } from './reviewFilters';

const r = (
  id: string,
  user_id: string,
  overall: number,
  created_at: string,
  extra: { body?: string; photos?: number; username?: string; visited_on?: string } = {},
) => ({
  id,
  user_id,
  overall,
  created_at,
  visited_on: extra.visited_on ?? created_at,
  body: extra.body ?? null,
  photo_paths: Array.from({ length: extra.photos ?? 0 }, (_, i) => `p${i}`),
  author: { username: extra.username ?? user_id },
});

const reviews = [
  r('a', 'me', 6.0, '2026-12-01', { body: 'Solid dumplings' }),
  r('b', 'priya', 9.2, '2026-12-03', { body: 'Amazing crème brûlée', photos: 2 }),
  r('c', 'theo', 4.5, '2026-12-02', { body: 'Slow service' }),
  r('d', 'sam', 8.0, '2026-12-04', { photos: 1, username: 'samantha' }),
];
const ctx = { myId: 'me', followingIds: new Set(['priya', 'theo']) };
const ids = (list: { id: string }[]) => list.map((x) => x.id);

describe('filterRestaurantReviews', () => {
  it('puts your review first, then newest', () => {
    expect(ids(filterRestaurantReviews(reviews, DEFAULT_REVIEW_FILTERS, ctx))).toEqual(['a', 'd', 'b', 'c']);
  });

  it('sorts strictly by score for highest and lowest, your review included', () => {
    expect(
      ids(filterRestaurantReviews(reviews, { ...DEFAULT_REVIEW_FILTERS, sort: 'highest' }, ctx)),
    ).toEqual(['b', 'd', 'a', 'c']);
    // Two reviews, one yours (the case that looked broken): the sorts must differ.
    const two = [reviews[0], reviews[1]];
    expect(ids(filterRestaurantReviews(two, { ...DEFAULT_REVIEW_FILTERS, sort: 'highest' }, ctx))).toEqual(['b', 'a']);
    expect(ids(filterRestaurantReviews(two, { ...DEFAULT_REVIEW_FILTERS, sort: 'lowest' }, ctx))).toEqual(['a', 'b']);
    expect(
      ids(
        filterRestaurantReviews(
          reviews,
          { ...DEFAULT_REVIEW_FILTERS, sort: 'lowest' },
          { followingIds: new Set() },
        ),
      ),
    ).toEqual(['c', 'a', 'd', 'b']);
  });

  it('filters to people you follow, photos and high scores', () => {
    expect(
      ids(filterRestaurantReviews(reviews, { ...DEFAULT_REVIEW_FILTERS, followingOnly: true }, ctx)),
    ).toEqual(['b', 'c']);
    expect(
      ids(filterRestaurantReviews(reviews, { ...DEFAULT_REVIEW_FILTERS, withPhotos: true }, ctx)),
    ).toEqual(['d', 'b']);
    expect(ids(filterRestaurantReviews(reviews, { ...DEFAULT_REVIEW_FILTERS, minOverall: 8 }, ctx))).toEqual([
      'd',
      'b',
    ]);
  });

  it('searches text and usernames, ignoring case and accents', () => {
    expect(ids(filterRestaurantReviews(reviews, { ...DEFAULT_REVIEW_FILTERS, query: 'CREME' }, ctx))).toEqual(
      ['b'],
    );
    expect(ids(filterRestaurantReviews(reviews, { ...DEFAULT_REVIEW_FILTERS, query: 'saman' }, ctx))).toEqual(
      ['d'],
    );
    expect(
      ids(filterRestaurantReviews(reviews, { ...DEFAULT_REVIEW_FILTERS, query: 'slow pizza' }, ctx)),
    ).toEqual([]);
  });

  it('knows when a filter is on', () => {
    expect(isFiltering(DEFAULT_REVIEW_FILTERS)).toBe(false);
    expect(isFiltering({ ...DEFAULT_REVIEW_FILTERS, sort: 'lowest' })).toBe(false);
    expect(isFiltering({ ...DEFAULT_REVIEW_FILTERS, query: '  ' })).toBe(false);
    expect(isFiltering({ ...DEFAULT_REVIEW_FILTERS, withPhotos: true })).toBe(true);
  });
});

describe('applyReviewFilters', () => {
  it('orders newest by visit date, then by when the review was written', () => {
    const list = [
      r('old-visit', 'me', 7, '2026-12-14T10:00', { visited_on: '2026-11-20' }),
      r('new-visit', 'me', 7, '2026-12-14T09:00', { visited_on: '2026-12-11' }),
      r('same-day-later', 'me', 7, '2026-12-14T11:00', { visited_on: '2026-12-11' }),
    ];
    expect(ids(applyReviewFilters(list, DEFAULT_REVIEW_FILTERS))).toEqual(['same-day-later', 'new-visit', 'old-visit']);
  });

  it('combines photo and score filters with the sort (the You page path)', () => {
    const f = { ...DEFAULT_REVIEW_FILTERS, withPhotos: true, minOverall: 8, sort: 'lowest' as const };
    expect(ids(applyReviewFilters(reviews, f))).toEqual(['d', 'b']);
  });
});
