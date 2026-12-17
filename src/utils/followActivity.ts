/** What someone you follow has been eating: how many reviews, and their newest one. */
export type ReviewActivity = {
  count: number;
  latest: { restaurantId: string; restaurantName: string; score: number; createdAt: string } | null;
};

export type ActivityReviewRow = {
  user_id: string;
  overall: number;
  created_at: string;
  restaurant: { id: string; name: string } | null;
};

/** Each person's review count and newest review, from their reviews in any order. */
export function summarizeActivity(rows: ActivityReviewRow[]): Map<string, ReviewActivity> {
  const byPerson = new Map<string, ReviewActivity>();
  for (const r of rows) {
    const a = byPerson.get(r.user_id) ?? { count: 0, latest: null };
    a.count += 1;
    if (r.restaurant && (!a.latest || r.created_at > a.latest.createdAt)) {
      a.latest = {
        restaurantId: r.restaurant.id,
        restaurantName: r.restaurant.name,
        score: r.overall,
        createdAt: r.created_at,
      };
    }
    byPerson.set(r.user_id, a);
  }
  return byPerson;
}

/**
 * People with the most recent review first; people who haven't reviewed anything follow, A–Z
 * (the lists already come A–Z, and the sort is stable).
 */
export function byLatestActivity<T extends { id: string }>(
  people: T[],
  activity: Map<string, ReviewActivity> | undefined,
): T[] {
  if (!activity) return people;
  const latest = (f: T) => activity.get(f.id)?.latest?.createdAt ?? '';
  return [...people].sort((a, b) => (latest(a) === latest(b) ? 0 : latest(a) < latest(b) ? 1 : -1));
}

/** The people whose username contains the query, ignoring case. */
export function matchUsername<T extends { username: string }>(people: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  return q ? people.filter((p) => p.username.toLowerCase().includes(q)) : people;
}
