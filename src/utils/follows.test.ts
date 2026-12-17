import { isMutual, relationshipWith, splitFollows, type FollowRow } from './follows';

const ME = 'me';
const person = (id: string) => ({ id, username: id, avatar_url: null, avatar_choice: null });

function row(follower: string, followee: string, status: 'pending' | 'accepted', created = '2026-12-10T10:00:00Z'): FollowRow {
  return {
    follower_id: follower,
    followee_id: followee,
    status,
    created_at: created,
    accepted_at: status === 'accepted' ? '2026-12-11T10:00:00Z' : null,
    follower: person(follower),
    followee: person(followee),
  };
}

describe('splitFollows', () => {
  const c = splitFollows(
    [
      row(ME, 'Bo', 'accepted'),
      row(ME, 'ana', 'accepted'),
      row('ana', ME, 'accepted'),
      row(ME, 'cy', 'pending', '2026-12-01T10:00:00Z'),
      row(ME, 'di', 'pending', '2026-12-05T10:00:00Z'),
      row('eve', ME, 'pending', '2026-12-02T10:00:00Z'),
      row('fay', ME, 'pending', '2026-12-09T10:00:00Z'),
      row('gus', ME, 'accepted'),
      // A follow between two other people never belongs in your lists.
      row('ana', 'Bo', 'accepted'),
    ],
    ME,
  );

  it('puts accepted follows in following and followers, A–Z ignoring case', () => {
    expect(c.following.map((p) => p.id)).toEqual(['ana', 'Bo']);
    expect(c.followers.map((p) => p.id)).toEqual(['ana', 'gus']);
  });

  it('puts pending follows in requests and sent, newest first', () => {
    expect(c.requests.map((p) => p.id)).toEqual(['fay', 'eve']);
    expect(c.sent.map((p) => p.id)).toEqual(['di', 'cy']);
  });

  it('dates accepted follows from when they were accepted, pending ones from the asking', () => {
    expect(c.following[0].since).toBe('2026-12-11T10:00:00Z');
    expect(c.sent[0].since).toBe('2026-12-05T10:00:00Z');
  });

  it('knows both directions with each person', () => {
    expect(relationshipWith(c, 'ana')).toEqual({ outgoing: 'accepted', incoming: 'accepted' });
    expect(relationshipWith(c, 'Bo')).toEqual({ outgoing: 'accepted', incoming: 'none' });
    expect(relationshipWith(c, 'eve')).toEqual({ outgoing: 'none', incoming: 'pending' });
    expect(relationshipWith(c, 'stranger')).toEqual({ outgoing: 'none', incoming: 'none' });
    expect(isMutual(relationshipWith(c, 'ana'))).toBe(true);
    expect(isMutual(relationshipWith(c, 'Bo'))).toBe(false);
  });

  it('skips a follow whose other person is missing', () => {
    expect(splitFollows([{ ...row(ME, 'x', 'accepted'), followee: null }], ME).following).toEqual([]);
  });
});
