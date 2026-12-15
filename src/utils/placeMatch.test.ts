import { combinePlaceResults, matchesPlaceName } from './placeMatch';

const here = { lat: 43.8, lng: -79.35 };

describe('matchesPlaceName', () => {
  it('ignores case, accents, spaces and punctuation', () => {
    expect(matchesPlaceName('bb.q Chicken', 'bbq')).toBe(true);
    expect(matchesPlaceName('bb.q Chicken', 'BB.Q')).toBe(true);
    expect(matchesPlaceName('Café Landwer', 'cafe land')).toBe(true);
    expect(matchesPlaceName('Fresh Burger Woodbine & Steeles', 'fresh burger')).toBe(true);
  });

  it('needs at least two letters or digits, and the whole query', () => {
    expect(matchesPlaceName('bb.q Chicken', 'b')).toBe(false);
    expect(matchesPlaceName('bb.q Chicken', '..')).toBe(false);
    expect(matchesPlaceName('Pizza Pizza', 'pizza hut')).toBe(false);
  });
});

describe('combinePlaceResults', () => {
  const nearby = [
    { placeId: 'near-bbq', name: 'bb.q Chicken', address: 'Don Mills Rd', lat: 43.801, lng: -79.35 },
    { placeId: 'near-other', name: 'Sushi Place', address: 'Steeles Ave', lat: 43.802, lng: -79.35 },
  ];
  const suggestions = [
    { placeId: 'far', name: 'bb.q Chicken', secondary: 'Oakville', distanceMeters: 49_000 },
    { placeId: 'mid', name: 'bb.q Chicken', secondary: 'Markham', distanceMeters: 4_900 },
    { placeId: 'near-bbq', name: 'bb.q Chicken', secondary: 'Don Mills Rd', distanceMeters: 110 },
    { placeId: 'unknown', name: 'bb.q Chicken', secondary: 'Somewhere', distanceMeters: null },
  ];

  it('puts matching nearby places first, then Google’s suggestions nearest first, without repeats', () => {
    const rows = combinePlaceResults('bb.q', nearby, suggestions, here);
    expect(rows.map((r) => r.placeId)).toEqual(['near-bbq', 'mid', 'far', 'unknown']);
    expect(rows[0].distanceMeters).toBeGreaterThan(0);
    expect(rows[0].distanceMeters).toBeLessThan(200);
  });

  it('leaves out nearby places that don’t match the search', () => {
    expect(combinePlaceResults('bb.q', nearby, [], here).map((r) => r.placeId)).toEqual(['near-bbq']);
  });

  it('works without an area: no distances, Google’s order kept', () => {
    const rows = combinePlaceResults('bb.q', [], suggestions.map((s) => ({ ...s, distanceMeters: null })), null);
    expect(rows.map((r) => r.placeId)).toEqual(['far', 'mid', 'near-bbq', 'unknown']);
    expect(rows.every((r) => r.distanceMeters === null)).toBe(true);
  });
});
