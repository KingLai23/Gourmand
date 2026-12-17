import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { reviewKeys, type FeedReview } from '@/api/reviews';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Restaurant, RestaurantStats } from '@/types/models';

/** Most places on a watchlist. The database enforces the same (20261216000000_watchlist). */
export const WATCHLIST_LIMIT = 10;

export const WATCHLIST_FULL_MESSAGE = 'Your watchlist is full. Remove a place to add another.';

/** A place on the signed-in user's watchlist, with its Gourmand scores when it has been reviewed. */
export type WatchedPlace = {
  restaurant: Pick<Restaurant, 'id' | 'name' | 'city' | 'google_place_id' | 'address' | 'lat' | 'lng'>;
  stats: Pick<RestaurantStats, 'avg_overall' | 'cover_photo_path' | 'review_count'> | null;
  addedAt: string;
};

export const watchlistKeys = {
  all: ['watchlist'] as const,
  list: (userId: string | undefined) => ['watchlist', 'list', userId] as const,
};

/** Adding or removing a place changes the list and Home's reviews of it. */
// Returned from onSettled, so a mutation stays pending until the list has refreshed: a place
// never shows as still on (or still off) the list after a change, and can't be tapped twice.
function invalidateAfterChange(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: watchlistKeys.all }),
    queryClient.invalidateQueries({ queryKey: [...reviewKeys.all, 'watchlist'] }),
  ]);
}

/**
 * One person's watchlist, most recently added first. Row-level security returns your own list and
 * the lists of people you follow each other with; anyone else's comes back empty. Filtering by
 * user_id keeps a list to its owner now that other people's rows can be readable.
 */
async function fetchWatchlist(userId: string): Promise<WatchedPlace[]> {
  const { data, error } = await supabase
    .from('watchlist')
    .select('created_at, restaurant:restaurants(id, name, city, google_place_id, address, lat, lng)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(WATCHLIST_LIMIT);
  if (error) throw error;
  const rows = data.flatMap((row) => (row.restaurant ? [{ ...row, restaurant: row.restaurant }] : []));
  if (rows.length === 0) return [];

  // The scores, in a second query rather than embedded: restaurant_stats is a view.
  // It only has reviewed places, so `stats` stays null for a place nobody has reviewed yet.
  const { data: scores, error: scoresError } = await supabase
    .from('restaurant_stats')
    .select('id, avg_overall, cover_photo_path, review_count')
    .in(
      'id',
      rows.map((r) => r.restaurant.id),
    );
  if (scoresError) throw scoresError;
  const byId = new Map(scores.map((s) => [s.id, s]));
  return rows.map((r) => ({
    restaurant: r.restaurant,
    stats: byId.get(r.restaurant.id) ?? null,
    addedAt: r.created_at,
  }));
}

/** The signed-in user's watchlist, most recently added first. */
export function useWatchlist() {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: watchlistKeys.list(userId),
    enabled: !!userId,
    queryFn: () => fetchWatchlist(userId!),
  });
}

/**
 * Someone else's watchlist: their places if you follow each other, otherwise empty (the database
 * decides). Pass `enabled: false` to skip asking when you already know you don't.
 */
export function useUserWatchlist(userId: string | undefined, enabled = true) {
  const { session } = useAuth();
  return useQuery({
    queryKey: watchlistKeys.list(userId),
    enabled: enabled && !!userId && !!session,
    queryFn: () => fetchWatchlist(userId!),
  });
}

/**
 * Every id a watched place goes by, for marking it wherever it shows up: Gourmand's restaurant id
 * and, when it has one, its Google place id (what maps know unreviewed places by).
 */
export function useWatchedIds(): Set<string> {
  const { data } = useWatchlist();
  return useMemo(
    () =>
      new Set(
        (data ?? []).flatMap(({ restaurant: r }) => (r.google_place_id ? [r.id, r.google_place_id] : [r.id])),
      ),
    [data],
  );
}

/** Whether a restaurant is on the signed-in user's watchlist (undefined while loading). */
export function useIsWatching(restaurantId: string | undefined): boolean | undefined {
  const watchlist = useWatchlist();
  if (!watchlist.data || !restaurantId) return undefined;
  return watchlist.data.some((w) => w.restaurant.id === restaurantId);
}

export function useAddToWatchlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (restaurantId: string) => {
      // user_id defaults to the signed-in user in the database.
      const { error } = await supabase.from('watchlist').insert({ restaurant_id: restaurantId });
      // Already on the list (say, added on another device) is fine.
      if (error && error.code !== '23505') {
        throw new Error(
          error.code === '23514' ? WATCHLIST_FULL_MESSAGE : 'Couldn’t add this place. Please try again.',
        );
      }
    },
    onSettled: () => invalidateAfterChange(queryClient),
  });
}

export function useRemoveFromWatchlist() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  return useMutation({
    mutationFn: async (restaurantId: string) => {
      const { error } = await supabase
        .from('watchlist')
        .delete()
        .eq('user_id', session?.user.id ?? '')
        .eq('restaurant_id', restaurantId);
      if (error) throw new Error('Couldn’t remove this place. Please try again.');
    },
    onSettled: () => invalidateAfterChange(queryClient),
  });
}

/** The latest reviews of the places on the signed-in user's watchlist (theirs included), for Home. */
export function useWatchlistReviews(limit = 10) {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: [...reviewKeys.all, 'watchlist', userId, limit] as const,
    enabled: !!userId,
    queryFn: async (): Promise<FeedReview[]> => {
      const { data, error } = await supabase
        .rpc('watchlist_reviews')
        .select('*, author:profiles(username, avatar_url, avatar_choice), restaurant:restaurants(id, name, city)')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data;
    },
  });
}
