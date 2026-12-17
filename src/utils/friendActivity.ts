/** What a friend has been eating: how many reviews, and their newest one. */
export type FriendActivity = {
  count: number;
  latest: { restaurantId: string; restaurantName: string; score: number; createdAt: string } | null;
};

export type FriendReviewRow = {
  user_id: string;
  overall: number;
  created_at: string;
  restaurant: { id: string; name: string } | null;
};

/** Each friend's review count and newest review, from their reviews in any order. */
export function summarizeFriendReviews(rows: FriendReviewRow[]): Map<string, FriendActivity> {
  const byFriend = new Map<string, FriendActivity>();
  for (const r of rows) {
    const a = byFriend.get(r.user_id) ?? { count: 0, latest: null };
    a.count += 1;
    if (r.restaurant && (!a.latest || r.created_at > a.latest.createdAt)) {
      a.latest = {
        restaurantId: r.restaurant.id,
        restaurantName: r.restaurant.name,
        score: r.overall,
        createdAt: r.created_at,
      };
    }
    byFriend.set(r.user_id, a);
  }
  return byFriend;
}

/**
 * Friends with the most recent review first; people who haven't reviewed anything follow, A–Z
 * (the friends list already comes A–Z, and the sort is stable).
 */
export function byLatestActivity<T extends { id: string }>(
  friends: T[],
  activity: Map<string, FriendActivity> | undefined,
): T[] {
  if (!activity) return friends;
  const latest = (f: T) => activity.get(f.id)?.latest?.createdAt ?? '';
  return [...friends].sort((a, b) => (latest(a) === latest(b) ? 0 : latest(a) < latest(b) ? 1 : -1));
}

/** The friends whose username contains the query, ignoring case. */
export function matchFriends<T extends { username: string }>(friends: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  return q ? friends.filter((f) => f.username.toLowerCase().includes(q)) : friends;
}
