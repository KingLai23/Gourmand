import type { PublicProfile } from '@/types/models';

/** Where a follow stands in one direction: not asked, asked and waiting, or accepted. */
export type FollowState = 'none' | 'pending' | 'accepted';

/** A follow the signed-in user is part of, with both people's profiles embedded. */
export type FollowRow = {
  follower_id: string;
  followee_id: string;
  status: string;
  created_at: string;
  accepted_at: string | null;
  follower: PublicProfile | null;
  followee: PublicProfile | null;
};

/** Someone at the other end of a follow, and when it was asked for (pending) or accepted. */
export type FollowPerson = PublicProfile & { since: string };

/** Both directions between the signed-in user and one other person. */
export type Relationship = {
  /** Whether you follow them. */
  outgoing: FollowState;
  /** Whether they follow you. */
  incoming: FollowState;
};

export type Connections = {
  /** People you follow (accepted), A–Z. */
  following: FollowPerson[];
  /** People who follow you (accepted), A–Z. */
  followers: FollowPerson[];
  /** People asking to follow you, newest first. */
  requests: FollowPerson[];
  /** People you've asked to follow, waiting for them, newest first. */
  sent: FollowPerson[];
  /** Each other person's relationship with you, by their id. */
  byId: ReadonlyMap<string, Relationship>;
};

const NONE: Relationship = { outgoing: 'none', incoming: 'none' };

/** Sort people by username, ignoring case. */
export function byUsername<T extends { username: string }>(a: T, b: T) {
  return a.username.localeCompare(b.username, undefined, { sensitivity: 'base' });
}

const newestFirst = (a: FollowPerson, b: FollowPerson) => (a.since === b.since ? 0 : a.since < b.since ? 1 : -1);

const asState = (status: string): FollowState => (status === 'accepted' ? 'accepted' : 'pending');

/** Sorts the follows `me` is part of into the four lists, and each person's relationship. */
export function splitFollows(rows: readonly FollowRow[], me: string): Connections {
  const following: FollowPerson[] = [];
  const followers: FollowPerson[] = [];
  const requests: FollowPerson[] = [];
  const sent: FollowPerson[] = [];
  const byId = new Map<string, Relationship>();
  for (const row of rows) {
    const mine = row.follower_id === me;
    if (!mine && row.followee_id !== me) continue;
    const other = mine ? row.followee : row.follower;
    if (!other) continue;
    const state = asState(row.status);
    const person: FollowPerson = { ...other, since: (state === 'accepted' && row.accepted_at) || row.created_at };
    const rel = { ...(byId.get(other.id) ?? NONE) };
    if (mine) {
      rel.outgoing = state;
      (state === 'accepted' ? following : sent).push(person);
    } else {
      rel.incoming = state;
      (state === 'accepted' ? followers : requests).push(person);
    }
    byId.set(other.id, rel);
  }
  return {
    following: following.sort(byUsername),
    followers: followers.sort(byUsername),
    requests: requests.sort(newestFirst),
    sent: sent.sort(newestFirst),
    byId,
  };
}

/** Your relationship with someone (nothing either way when there's no follow). */
export function relationshipWith(connections: Connections, userId: string): Relationship {
  return connections.byId.get(userId) ?? NONE;
}

/** Whether you follow each other: what lets you see each other's watchlists. */
export function isMutual(rel: Relationship): boolean {
  return rel.outgoing === 'accepted' && rel.incoming === 'accepted';
}
