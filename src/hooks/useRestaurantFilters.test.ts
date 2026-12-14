import { DEFAULT_FILTERS } from '@/utils/restaurantFilters';

import { getRestaurantFilters, resetRestaurantFilters, setRestaurantFilters } from './useRestaurantFilters';

describe('restaurant filters store', () => {
  afterEach(() => resetRestaurantFilters());

  it('keeps changes until reset', () => {
    setRestaurantFilters((f) => ({ ...f, city: 'Markham', minOverall: 7, reviewedBy: 'me' }));
    expect(getRestaurantFilters()).toMatchObject({ city: 'Markham', minOverall: 7, reviewedBy: 'me' });
  });

  it('goes back to the defaults on reset, as on sign-out', () => {
    setRestaurantFilters((f) => ({ ...f, name: 'pizza', city: 'Toronto', reviewedBy: 'me' }));
    resetRestaurantFilters();
    expect(getRestaurantFilters()).toEqual(DEFAULT_FILTERS);
  });
});
