import { byLatestActivity, matchUsername, summarizeActivity } from './followActivity';

const row = (user_id: string, created_at: string, name = 'Pai', overall = 8.4) => ({
  user_id,
  overall,
  created_at,
  restaurant: { id: `${name}-id`, name },
});

describe('summarizeActivity', () => {
  it('counts each person’s reviews and keeps their newest', () => {
    const map = summarizeActivity([
      row('ana', '2026-12-10T10:00:00Z', 'Pai'),
      row('ana', '2026-12-15T10:00:00Z', 'Banh Mi Boys', 7.1),
      row('bo', '2026-12-01T10:00:00Z'),
    ]);
    expect(map.get('ana')).toEqual({
      count: 2,
      latest: { restaurantId: 'Banh Mi Boys-id', restaurantName: 'Banh Mi Boys', score: 7.1, createdAt: '2026-12-15T10:00:00Z' },
    });
    expect(map.get('bo')?.count).toBe(1);
    expect(map.get('cy')).toBeUndefined();
  });

  it('still counts a review whose restaurant is missing', () => {
    const map = summarizeActivity([{ ...row('ana', '2026-12-10T10:00:00Z'), restaurant: null }]);
    expect(map.get('ana')).toEqual({ count: 1, latest: null });
  });
});

describe('byLatestActivity', () => {
  const people = [{ id: 'ana' }, { id: 'bo' }, { id: 'cy' }, { id: 'di' }];
  it('puts the most recently active first and the rest after, in their order', () => {
    const activity = summarizeActivity([row('cy', '2026-12-15T10:00:00Z'), row('bo', '2026-12-01T10:00:00Z')]);
    expect(byLatestActivity(people, activity).map((f) => f.id)).toEqual(['cy', 'bo', 'ana', 'di']);
  });

  it('keeps the list as it is until activity loads', () => {
    expect(byLatestActivity(people, undefined)).toBe(people);
  });
});

describe('matchUsername', () => {
  it('matches part of a username, ignoring case and spaces', () => {
    const people = [{ username: 'AnaEats' }, { username: 'bo' }];
    expect(matchUsername(people, ' eat ')).toEqual([{ username: 'AnaEats' }]);
    expect(matchUsername(people, '')).toBe(people);
  });
});
