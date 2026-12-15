import { findCachedRestaurant, hasStats } from './cachedRestaurant';

const statsRow = {
  id: 'r1',
  name: 'Lazeez Shawarma',
  address: '2900 Steeles Ave E',
  city: 'Markham',
  lat: 43.8,
  lng: -79.3,
  google_place_id: 'g1',
  avg_overall: 8.1,
  avg_food: 8,
  avg_service: 7.5,
  avg_atmosphere: 7,
  review_count: 2,
  cover_photo_path: null,
  last_reviewed_at: '2026-12-14T00:00:00Z',
};
const restaurantRow = {
  id: 'r2',
  name: 'Pizzeria Libretto',
  address: '221 Ossington Ave',
  city: 'Toronto',
  lat: 43.6,
  lng: -79.4,
  google_place_id: 'g2',
  created_at: '2026-12-13T00:00:00Z',
};

describe('findCachedRestaurant', () => {
  it('finds a row in a plain list, such as Top rated or search results', () => {
    expect(findCachedRestaurant([restaurantRow, statsRow], 'r1')).toBe(statsRow);
  });

  it('finds a row in the pages of an infinite list', () => {
    expect(findCachedRestaurant({ pages: [[restaurantRow], [statsRow]], pageParams: [0, 1] }, 'r1')).toBe(statsRow);
  });

  it('finds the restaurant a review carries', () => {
    const reviews = [{ id: 'rev1', overall: 7, restaurant: restaurantRow }];
    expect(findCachedRestaurant(reviews, 'r2')).toBe(restaurantRow);
  });

  it('ignores other data that happens to share the id', () => {
    const profiles = [{ id: 'r1', username: 'someone' }];
    const partialRestaurant = [{ id: 'r1', name: 'Lazeez', city: 'Markham' }]; // feeds load only these
    expect(findCachedRestaurant(profiles, 'r1')).toBeUndefined();
    expect(findCachedRestaurant(partialRestaurant, 'r1')).toBeUndefined();
    expect(findCachedRestaurant(3, 'r1')).toBeUndefined();
    expect(findCachedRestaurant(undefined, 'r1')).toBeUndefined();
  });

  it('tells a stats row from a plain restaurant row', () => {
    expect(hasStats(statsRow)).toBe(true);
    expect(hasStats(restaurantRow)).toBe(false);
  });
});
