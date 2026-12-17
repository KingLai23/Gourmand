import type { PublicProfile } from '@/types/models';

function asRows(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (typeof data === 'object' && data !== null && Array.isArray((data as { pages?: unknown }).pages)) {
    return (data as { pages: unknown[] }).pages.flatMap((page) => (Array.isArray(page) ? page : []));
  }
  return [];
}

function isPublicProfile(value: unknown): value is PublicProfile {
  if (typeof value !== 'object' || value === null) return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === 'string' && typeof row.username === 'string' && 'avatar_url' in row;
}

/**
 * Finds user `id`'s name and picture in data another query already loaded: user search results,
 * follows (whose `follower` and `followee` are profiles), or reviews, whose `author` carries them
 * next to the review's `user_id`. The profile page shows them as placeholder data, so it appears
 * at once.
 */
export function findCachedProfile(data: unknown, id: string): PublicProfile | undefined {
  const asProfile = (row: PublicProfile): PublicProfile => ({
    id: row.id,
    username: row.username,
    avatar_url: row.avatar_url,
    avatar_choice: row.avatar_choice ?? null,
  });
  for (const row of asRows(data)) {
    if (isPublicProfile(row) && row.id === id) return asProfile(row);
    if (typeof row !== 'object' || row === null) continue;
    const { follower, followee } = row as { follower?: unknown; followee?: unknown };
    for (const p of [follower, followee]) if (isPublicProfile(p) && p.id === id) return asProfile(p);
    const { user_id: userId, author } = row as { user_id?: unknown; author?: unknown };
    if (userId === id && typeof author === 'object' && author !== null) {
      const {
        username,
        avatar_url: avatarUrl,
        avatar_choice: avatarChoice,
      } = author as { username?: unknown; avatar_url?: unknown; avatar_choice?: unknown };
      if (typeof username === 'string') {
        return {
          id,
          username,
          avatar_url: typeof avatarUrl === 'string' ? avatarUrl : null,
          avatar_choice: typeof avatarChoice === 'string' ? avatarChoice : null,
        };
      }
    }
  }
  return undefined;
}
