import {
  DEFAULT_FILTERS,
  SORT_OPTIONS,
  activeFilterChips,
  buildQueryPlan,
  clearFilter,
  competitionRanks,
  isRankedSort,
  resetFilters,
  sortMetric,
  type RestaurantFilters,
} from './restaurantFilters';

describe('buildQueryPlan', () => {
  it('defaults to every restaurant, highest rated first', () => {
    expect(buildQueryPlan(DEFAULT_FILTERS)).toEqual({
      namePattern: null,
      city: null,
      atLeast: [],
      reviewedBy: 'anyone',
      order: [
        { column: 'avg_overall', ascending: false },
        { column: 'review_count', ascending: false },
        { column: 'name', ascending: true },
        { column: 'id', ascending: true },
      ],
    });
  });

  it('turns each filter into a condition', () => {
    const f: RestaurantFilters = {
      name: ' ladle ',
      city: 'Toronto',
      minOverall: 7,
      minFood: 8.5,
      minService: 0,
      minAtmosphere: 6,
      minReviews: 3,
      reviewedBy: 'me',
      sort: 'food',
    };
    const plan = buildQueryPlan(f);
    expect(plan.namePattern).toBe('%ladle%');
    expect(plan.city).toBe('Toronto');
    expect(plan.atLeast).toEqual([
      ['avg_overall', 7],
      ['avg_food', 8.5],
      ['avg_atmosphere', 6],
      ['review_count', 3],
    ]);
    expect(plan.reviewedBy).toBe('me');
    expect(plan.order[0]).toEqual({ column: 'avg_food', ascending: false });
  });

  it('always ends with a unique tie-breaker so pages are stable', () => {
    const sorts = SORT_OPTIONS.map((o) => o.value);
    for (const sort of sorts) {
      const order = buildQueryPlan({ ...DEFAULT_FILTERS, sort }).order;
      expect(order[order.length - 1]).toEqual({ column: 'id', ascending: true });
    }
  });
});

describe('filter chips', () => {
  it('has no chips for the defaults, even with a name search', () => {
    expect(activeFilterChips({ ...DEFAULT_FILTERS, name: 'pizza', sort: 'name' })).toEqual([]);
  });

  it('lists each active filter, and clearing one resets just that filter', () => {
    const f = { ...DEFAULT_FILTERS, city: 'Hamilton', minOverall: 8, minReviews: 2, reviewedBy: 'me' as const };
    expect(activeFilterChips(f).map((c) => c.label)).toEqual([
      'Hamilton',
      'Overall 8.0+',
      '2+ reviews',
      'Reviewed by me',
    ]);
    expect(clearFilter(f, 'minOverall')).toEqual({ ...f, minOverall: 0 });
    expect(clearFilter(f, 'reviewedBy').reviewedBy).toBe('anyone');
  });

  it('reset keeps the name search and the sort', () => {
    const f = { ...DEFAULT_FILTERS, name: 'taco', city: 'Kingston', sort: 'recent' as const };
    expect(resetFilters(f)).toEqual({ ...DEFAULT_FILTERS, name: 'taco', sort: 'recent' });
  });
});

describe('sortMetric', () => {
  it('shows the category score when sorting by a category', () => {
    expect(sortMetric('service')).toEqual({ column: 'avg_service', label: 'Service' });
    expect(sortMetric('rating_desc')).toBeNull();
  });
});

describe('ranks', () => {
  it('numbers only the score sorts', () => {
    expect(isRankedSort('rating_desc')).toBe(true);
    expect(isRankedSort('food')).toBe(true);
    expect(isRankedSort('rating_asc')).toBe(false);
    expect(isRankedSort('nearest')).toBe(false);
    expect(isRankedSort('name')).toBe(false);
  });

  it('gives equal scores the same place and skips ahead after them', () => {
    expect(competitionRanks([8.9, 8.4, 8.4, 7])).toEqual([1, 2, 2, 4]);
  });

  it('compares scores as shown, at one decimal', () => {
    expect(competitionRanks([8.44, 8.41, 8.3])).toEqual([1, 1, 3]);
  });

  it('copes with an empty list', () => {
    expect(competitionRanks([])).toEqual([]);
  });
});

describe('following filter', () => {
  it('becomes a removable chip and part of the plan', () => {
    const f = { ...DEFAULT_FILTERS, reviewedBy: 'following' as const };
    expect(activeFilterChips(f).map((c) => c.label)).toEqual(['Reviewed by people you follow']);
    expect(buildQueryPlan(f).reviewedBy).toBe('following');
  });
});
