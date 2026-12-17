import { findCachedProfile } from './cachedProfile';

const ID = 'u1';

describe('findCachedProfile', () => {
  it('finds a person in search results', () => {
    const results = [
      { id: 'u0', username: 'other', avatar_url: null, avatar_choice: null },
      {
        id: ID,
        username: 'KingLai23',
        avatar_url: 'https://lh3.googleusercontent.com/a/x',
        avatar_choice: 'dumpling',
      },
    ];
    expect(findCachedProfile(results, ID)).toEqual({
      id: ID,
      username: 'KingLai23',
      avatar_url: 'https://lh3.googleusercontent.com/a/x',
      avatar_choice: 'dumpling',
    });
  });

  it('finds either person in a follow', () => {
    const person = (id: string) => ({ id, username: `name-${id}`, avatar_url: null, avatar_choice: null });
    const follows = [
      { follower_id: 'u0', followee_id: 'me', status: 'accepted', follower: person('u0'), followee: person('me') },
      { follower_id: 'me', followee_id: ID, status: 'pending', follower: person('me'), followee: person(ID) },
    ];
    expect(findCachedProfile(follows, ID)?.username).toBe(`name-${ID}`);
    expect(findCachedProfile(follows, 'u0')?.username).toBe('name-u0');
  });

  it('finds the author of a review, in a list or in infinite pages', () => {
    const review = {
      id: 'rev1',
      user_id: ID,
      overall: 8,
      author: { username: 'KingLai23', avatar_url: null, avatar_choice: 'pizza' },
    };
    expect(findCachedProfile([review], ID)).toEqual({
      id: ID,
      username: 'KingLai23',
      avatar_url: null,
      avatar_choice: 'pizza',
    });
    expect(findCachedProfile({ pages: [[], [review]], pageParams: [0, 1] }, ID)?.username).toBe('KingLai23');
  });

  it('treats a missing avatar_choice as none', () => {
    const review = { id: 'rev1', user_id: ID, author: { username: 'KingLai23', avatar_url: null } };
    expect(findCachedProfile([review], ID)?.avatar_choice).toBeNull();
  });

  it('ignores reviews by someone else and rows without a username', () => {
    const othersReview = { id: 'rev2', user_id: 'u9', author: { username: 'someone', avatar_url: null } };
    const restaurant = { id: ID, name: 'Lazeez', google_place_id: 'g1' };
    const reviewWithoutAuthor = { id: 'rev3', user_id: ID, overall: 7 };
    expect(findCachedProfile([othersReview, restaurant, reviewWithoutAuthor], ID)).toBeUndefined();
    expect(findCachedProfile(null, ID)).toBeUndefined();
  });
});
