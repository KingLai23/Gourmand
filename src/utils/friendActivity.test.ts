import { byLatestActivity, matchFriends, summarizeFriendReviews } from './friendActivity';

const row = (user_id: string, created_at: string, name = 'Pai', overall = 8.4) => ({
  user_id,
  overall,
  created_at,
  restaurant: { id: `${name}-id`, name },
});

describe('summarizeFriendReviews', () => {
  it('counts each friend’s reviews and keeps their newest', () => {
    const map = summarizeFriendReviews([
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
    const map = summarizeFriendReviews([{ ...row('ana', '2026-12-10T10:00:00Z'), restaurant: null }]);
    expect(map.get('ana')).toEqual({ count: 1, latest: null });
  });
});

describe('byLatestActivity', () => {
  const friends = [{ id: 'ana' }, { id: 'bo' }, { id: 'cy' }, { id: 'di' }];
  it('puts the most recently active first and the rest after, in their order', () => {
    const activity = summarizeFriendReviews([row('cy', '2026-12-15T10:00:00Z'), row('bo', '2026-12-01T10:00:00Z')]);
    expect(byLatestActivity(friends, activity).map((f) => f.id)).toEqual(['cy', 'bo', 'ana', 'di']);
  });

  it('keeps the list as it is until activity loads', () => {
    expect(byLatestActivity(friends, undefined)).toBe(friends);
  });
});

describe('matchFriends', () => {
  it('matches part of a username, ignoring case and spaces', () => {
    const friends = [{ username: 'AnaEats' }, { username: 'bo' }];
    expect(matchFriends(friends, ' eat ')).toEqual([{ username: 'AnaEats' }]);
    expect(matchFriends(friends, '')).toBe(friends);
  });
});
