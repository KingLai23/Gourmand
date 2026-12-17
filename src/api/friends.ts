import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { restaurantKeys } from '@/api/restaurants';
import { reviewKeys } from '@/api/reviews';
import { RARELY_CHANGES } from '@/api/staleTimes';
import { watchlistKeys } from '@/api/watchlist';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { PublicProfile } from '@/types/models';
import { summarizeFriendReviews, type FriendActivity } from '@/utils/friendActivity';
import { containsPattern } from '@/utils/search';

export type Friend = PublicProfile & { friendsSince: string };

/** Most people a username search returns. */
export const USER_SEARCH_LIMIT = 20;

export const friendKeys = {
  all: ['friends'] as const,
  list: (userId: string | undefined) => ['friends', 'list', userId] as const,
  search: (userId: string | undefined, query: string) => ['friends', 'search', userId, query] as const,
  mutual: (userId: string | undefined, other: string | undefined) => ['friends', 'mutual', userId, other] as const,
};

/**
 * Adding or removing a friend changes the friends list and the friends' reviews feed.
 * Returned from onSettled, so a mutation stays pending until the friends list has refreshed: an
 * Add button never flips back to "Add" (and can't be tapped twice) before it reads "Added".
 */
function invalidateAfterChange(queryClient: QueryClient) {
  const list = queryClient.invalidateQueries({ queryKey: friendKeys.all });
  queryClient.invalidateQueries({ queryKey: [...reviewKeys.all, 'friends'] });
  // Adding someone back (or removing them) decides whether you see each other's watchlists.
  queryClient.invalidateQueries({ queryKey: watchlistKeys.all });
  // Restaurant rows name the friends who've been, and can be filtered to them.
  queryClient.invalidateQueries({ queryKey: restaurantKeys.all });
  return list;
}

/** Sort people by username, ignoring case. */
export function byUsername<T extends { username: string }>(a: T, b: T) {
  return a.username.localeCompare(b.username, undefined, { sensitivity: 'base' });
}

/** The signed-in user's friends, A–Z. */
export function useFriends() {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: friendKeys.list(userId),
    enabled: !!userId,
    staleTime: RARELY_CHANGES,
    queryFn: async (): Promise<Friend[]> => {
      // Row-level security only returns the signed-in user's own list.
      const { data, error } = await supabase
        .from('friendships')
        .select('created_at, friend:profiles!friendships_friend_id_fkey(id, username, avatar_url, avatar_choice)')
        .eq('user_id', userId!)
        .limit(1000);
      if (error) throw error;
      return data
        .flatMap((row) => (row.friend ? [{ ...row.friend, friendsSince: row.created_at }] : []))
        .sort(byUsername);
    },
  });
}

/**
 * Whether the signed-in user and someone have added each other (undefined while loading). The
 * database only says yes between mutual friends, and only asks if you've added them yourself.
 */
export function useIsMutualFriend(userId: string | undefined) {
  const { session } = useAuth();
  const me = session?.user.id;
  return useQuery({
    queryKey: friendKeys.mutual(me, userId),
    enabled: !!me && !!userId && userId !== me,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('are_mutual_friends', { other: userId! });
      if (error) throw error;
      return data;
    },
  });
}

/** Whether someone is on the signed-in user's friends list (undefined while loading). */
export function useIsFriend(userId: string | undefined): boolean | undefined {
  const friends = useFriends();
  if (!friends.data || !userId) return undefined;
  return friends.data.some((f) => f.id === userId);
}

/** People whose username contains the query, A–Z, leaving out the signed-in user. */
export function useUserSearch(query: string) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const pattern = containsPattern(query);
  return useQuery({
    queryKey: friendKeys.search(userId, query.trim().toLowerCase()),
    enabled: !!userId && pattern !== null,
    queryFn: async (): Promise<PublicProfile[]> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, avatar_url, avatar_choice')
        .ilike('username', pattern!)
        .neq('id', userId!)
        .order('username')
        .limit(USER_SEARCH_LIMIT);
      if (error) throw error;
      return data;
    },
  });
}

export function useAddFriend() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (friendId: string) => {
      // user_id defaults to the signed-in user in the database.
      const { error } = await supabase.from('friendships').insert({ friend_id: friendId });
      // Already friends (say, added on another device) is fine.
      if (error && error.code !== '23505') {
        throw new Error(
          error.code === '23514' ? 'You can’t add yourself.' : 'Couldn’t add this friend. Please try again.',
        );
      }
    },
    onSettled: () => invalidateAfterChange(queryClient),
  });
}

export function useRemoveFriend() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  return useMutation({
    mutationFn: async (friendId: string) => {
      const { error } = await supabase
        .from('friendships')
        .delete()
        .eq('user_id', session?.user.id ?? '')
        .eq('friend_id', friendId);
      if (error) throw new Error('Couldn’t remove this friend. Please try again.');
    },
    onSettled: () => invalidateAfterChange(queryClient),
  });
}

/**
 * Each friend's review count and newest review (place and score), for the Friends tab. One
 * request: a friends list's reviews are a small set. Under the friends' reviews key, so adding a
 * friend or posting a review refreshes it.
 */
export function useFriendActivity() {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: [...reviewKeys.all, 'friends', 'activity', userId] as const,
    enabled: !!userId,
    queryFn: async (): Promise<Map<string, FriendActivity>> => {
      const { data, error } = await supabase
        .rpc('friend_reviews')
        .select('user_id, overall, created_at, restaurant:restaurants(id, name)')
        .order('created_at', { ascending: false })
        .limit(5000);
      if (error) throw error;
      return summarizeFriendReviews(data);
    },
  });
}
