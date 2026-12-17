import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { restaurantKeys } from '@/api/restaurants';
import { reviewKeys } from '@/api/reviews';
import { watchlistKeys } from '@/api/watchlist';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { PublicProfile } from '@/types/models';
import { summarizeActivity, type ReviewActivity } from '@/utils/followActivity';
import { relationshipWith, splitFollows, type Connections, type FollowRow, type Relationship } from '@/utils/follows';
import { containsPattern } from '@/utils/search';

/** Most people a username search returns. */
export const USER_SEARCH_LIMIT = 20;

/**
 * How often the tab bar refetches the follows while the app is open, so a new request to follow
 * you shows up (and the Followers tab's badge appears) without a pull to refresh.
 */
const FOLLOWS_POLL = 60_000;

export const followKeys = {
  all: ['follows'] as const,
  list: (userId: string | undefined) => ['follows', 'list', userId] as const,
  search: (userId: string | undefined, query: string) => ['follows', 'search', userId, query] as const,
  counts: (userId: string | undefined) => ['follows', 'counts', userId] as const,
};

/** How many people follow someone, and how many they follow (accepted follows only). */
export type FollowCounts = { followers: number; following: number };

const PERSON = 'id, username, avatar_url, avatar_choice';

/**
 * A follow changing changes the lists, the following feed, whose watchlists you can see (people who
 * follow each other) and the restaurant rows (which name the people you follow who've been).
 * Returned from onSettled, so a mutation stays pending until the lists have refreshed: a button
 * never flips back to "Follow" (and can't be tapped twice) before it reads "Requested".
 */
function invalidateAfterChange(queryClient: QueryClient) {
  const lists = queryClient.invalidateQueries({ queryKey: followKeys.all });
  queryClient.invalidateQueries({ queryKey: [...reviewKeys.all, 'following'] });
  queryClient.invalidateQueries({ queryKey: watchlistKeys.all });
  queryClient.invalidateQueries({ queryKey: restaurantKeys.all });
  return lists;
}

/**
 * Every follow the signed-in user is part of, sorted into following, followers, requests to you and
 * requests you've sent. Row-level security returns only follows you're part of. The cache keeps the
 * rows as they came (with both people's profiles), so a profile opened from here shows at once.
 * `poll` refetches every minute; only the tab bar asks, so there's one timer however many rows read
 * the follows.
 */
export function useConnections({ poll = false }: { poll?: boolean } = {}) {
  const { session } = useAuth();
  const me = session?.user.id;
  const select = useCallback((rows: FollowRow[]): Connections => splitFollows(rows, me ?? ''), [me]);
  return useQuery({
    queryKey: followKeys.list(me),
    enabled: !!me,
    refetchInterval: poll ? FOLLOWS_POLL : false,
    queryFn: async (): Promise<FollowRow[]> => {
      const { data, error } = await supabase
        .from('follows')
        .select(
          'follower_id, followee_id, status, created_at, accepted_at, follower:profiles!follows_follower_id_fkey(id, username, avatar_url, avatar_choice), followee:profiles!follows_followee_id_fkey(id, username, avatar_url, avatar_choice)',
        )
        .or(`follower_id.eq.${me},followee_id.eq.${me}`)
        .limit(2000);
      if (error) throw error;
      return data;
    },
    select,
  });
}

/** You and someone, both ways (undefined while loading). */
export function useRelationship(userId: string | undefined): Relationship | undefined {
  const connections = useConnections();
  if (!connections.data || !userId) return undefined;
  return relationshipWith(connections.data, userId);
}

/**
 * Anyone's follower and following counts (undefined while loading). Your own come from your follows,
 * already loaded and current the moment you accept or unfollow someone; anyone else's from
 * `follow_counts()`, which gives out the numbers but never who. Under followKeys, so following
 * someone refreshes their counts.
 */
export function useFollowCounts(userId: string | undefined): FollowCounts | undefined {
  const { session } = useAuth();
  const me = session?.user.id;
  const mine = !!userId && userId === me;
  const connections = useConnections();
  const theirs = useQuery({
    queryKey: followKeys.counts(userId),
    enabled: !!userId && !!me && !mine,
    queryFn: async (): Promise<FollowCounts> => {
      const { data, error } = await supabase.rpc('follow_counts', { person: userId! }).single();
      if (error) throw error;
      return data;
    },
  });
  if (!mine) return theirs.data;
  const c = connections.data;
  return c ? { followers: c.followers.length, following: c.following.length } : undefined;
}

/** The ids of the people you follow (accepted), for filtering reviews to them. */
export function useFollowingIds(): ReadonlySet<string> {
  const { data } = useConnections();
  return useMemo(() => new Set((data?.following ?? []).map((p) => p.id)), [data]);
}

/** People whose username contains the query, A–Z, leaving out the signed-in user. */
export function useUserSearch(query: string) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const pattern = containsPattern(query);
  return useQuery({
    queryKey: followKeys.search(userId, query.trim().toLowerCase()),
    enabled: !!userId && pattern !== null,
    queryFn: async (): Promise<PublicProfile[]> => {
      const { data, error } = await supabase
        .from('profiles')
        .select(PERSON)
        .ilike('username', pattern!)
        .neq('id', userId!)
        .order('username')
        .limit(USER_SEARCH_LIMIT);
      if (error) throw error;
      return data;
    },
  });
}

/** Ask to follow someone. They see the request and accept or decline it. */
export function useFollow() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      // follower_id defaults to the signed-in user, and status to pending, in the database.
      const { error } = await supabase.from('follows').insert({ followee_id: userId });
      // Already asked (say, on another device) is fine.
      if (error && error.code !== '23505') {
        throw new Error(
          error.code === '23514' ? 'You can’t follow yourself.' : 'Couldn’t send the request. Please try again.',
        );
      }
    },
    onSettled: () => invalidateAfterChange(queryClient),
  });
}

/** Stop following someone, or take back a request they haven't answered. */
export function useUnfollow() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('follower_id', session?.user.id ?? '')
        .eq('followee_id', userId);
      if (error) throw new Error('Couldn’t do that. Please try again.');
    },
    onSettled: () => invalidateAfterChange(queryClient),
  });
}

/** Accept someone's request to follow you. */
export function useAcceptFollower() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  return useMutation({
    mutationFn: async (userId: string) => {
      // The database stamps accepted_at.
      const { data, error } = await supabase
        .from('follows')
        .update({ status: 'accepted' })
        .eq('follower_id', userId)
        .eq('followee_id', session?.user.id ?? '')
        .select('follower_id');
      if (error) throw new Error('Couldn’t accept the request. Please try again.');
      if (data.length === 0) throw new Error('They’ve taken back their request.');
    },
    onSettled: () => invalidateAfterChange(queryClient),
  });
}

/** Turn down someone's request to follow you, or stop them following you. */
export function useRemoveFollower() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('follower_id', userId)
        .eq('followee_id', session?.user.id ?? '');
      if (error) throw new Error('Couldn’t do that. Please try again.');
    },
    onSettled: () => invalidateAfterChange(queryClient),
  });
}

/**
 * Each person you follow's review count and newest review (place and score), for the Followers
 * tab. One request: the reviews of the people you follow are a small set. Under the following
 * feed's key, so following someone or posting a review refreshes it.
 */
export function useFollowingActivity() {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: [...reviewKeys.all, 'following', 'activity', userId] as const,
    enabled: !!userId,
    queryFn: async (): Promise<Map<string, ReviewActivity>> => {
      const { data, error } = await supabase
        .rpc('following_reviews')
        .select('user_id, overall, created_at, restaurant:restaurants(id, name)')
        .order('created_at', { ascending: false })
        .limit(5000);
      if (error) throw error;
      return summarizeActivity(data);
    },
  });
}
