import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import type { ReviewAuthor } from '@/api/reviews';
import { RARELY_CHANGES } from '@/api/staleTimes';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { ChartEntry, Restaurant, RestaurantStats, ReviewedCity } from '@/types/models';
import { findCachedRestaurant, hasStats, type CachedRestaurant } from '@/utils/cachedRestaurant';
import { distanceMeters, type LatLng } from '@/utils/geo';
import { buildQueryPlan, type QueryPlan, type RestaurantFilters } from '@/utils/restaurantFilters';
import { containsPattern } from '@/utils/search';

export const restaurantKeys = {
  all: ['restaurants'] as const,
  byId: (id: string | undefined) => ['restaurants', 'byId', id] as const,
  stats: (id: string | undefined) => ['restaurants', 'stats', id] as const,
};

/** The restaurant `id` from any list or review already in the cache (see findCachedRestaurant). */
function cachedRestaurant(queryClient: QueryClient, id: string | undefined): CachedRestaurant | undefined {
  if (!id) return undefined;
  for (const [, data] of queryClient.getQueriesData({})) {
    const found = findCachedRestaurant(data, id);
    if (found) return found;
  }
  return undefined;
}

export function useRestaurant(id: string | undefined) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: restaurantKeys.byId(id),
    enabled: !!id,
    // Show the restaurant from the list it was tapped in while its own row loads.
    placeholderData: (): Restaurant | undefined => {
      const row = cachedRestaurant(queryClient, id);
      if (!row) return undefined;
      const { name, address, city, lat, lng, google_place_id } = row;
      // created_at isn't in the stats view and the page doesn't show it; the real row replaces this.
      return { id: row.id, name, address, city, lat, lng, google_place_id, created_at: row.created_at ?? '' };
    },
    // Null when no such restaurant exists. That's an answer, not a failure, so it isn't retried
    // and the page can tell "not found" apart from "couldn't load" (offline, server down).
    queryFn: async (): Promise<Restaurant | null> => {
      const { data, error } = await supabase.from('restaurants').select('*').eq('id', id!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/** Averages and review count for one restaurant; null when it has no reviews. */
export function useRestaurantStats(id: string | undefined) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: restaurantKeys.stats(id),
    enabled: !!id,
    // Lists hold the same stats row, so the averages can show at once too.
    placeholderData: (): RestaurantStats | undefined => {
      const row = cachedRestaurant(queryClient, id);
      return row && hasStats(row) ? row : undefined;
    },
    queryFn: async (): Promise<RestaurantStats | null> => {
      const { data, error } = await supabase
        .from('restaurant_stats')
        .select('*')
        .eq('id', id!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/** How many places Home's weekly chart shows. */
export const WEEKLY_CHART_SIZE = 10;

/**
 * This week's Top 10: the ranking of reviews written before this Monday (Toronto time), with each
 * place's movement since last week. Fixed for the week; the server saves a new chart on Monday.
 */
export function useWeeklyChart() {
  return useQuery({
    queryKey: [...restaurantKeys.all, 'weekly-chart', WEEKLY_CHART_SIZE] as const,
    queryFn: async (): Promise<ChartEntry[]> => {
      const { data, error } = await supabase.rpc('weekly_top_rated', { max_rank: WEEKLY_CHART_SIZE });
      if (error) throw error;
      return data as ChartEntry[];
    },
  });
}

/** Reviewed restaurants whose name contains the query, best rated first. */
export function useRestaurantSearch(query: string) {
  const pattern = containsPattern(query);
  return useQuery({
    queryKey: [...restaurantKeys.all, 'search', pattern] as const,
    enabled: pattern !== null,
    placeholderData: (previous) => previous, // keep old results on screen while typing
    queryFn: async (): Promise<RestaurantStats[]> => {
      const { data, error } = await supabase
        .from('restaurant_stats')
        .select('*')
        .ilike('name', pattern!)
        .order('avg_overall', { ascending: false })
        .order('review_count', { ascending: false })
        .limit(25);
      if (error) throw error;
      return data;
    },
  });
}

export const RESTAURANT_PAGE_SIZE = 25;

/** Ids of restaurants the user has reviewed (for "Reviewed by me"). */
async function myRestaurantIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from('reviews').select('restaurant_id').eq('user_id', userId);
  if (error) throw error;
  return data.map((r) => r.restaurant_id);
}

/** Ids of restaurants the people you follow have reviewed (for "Reviewed by people you follow"). */
async function followingRestaurantIds(): Promise<string[]> {
  const { data, error } = await supabase.rpc('following_reviews').select('restaurant_id').limit(5000);
  if (error) throw error;
  return data.map((r) => r.restaurant_id);
}

/**
 * The "reviewed by me / by people you follow" restriction as a list of ids, or null for anyone. Fetched
 * before the main query is built: Supabase queries run as soon as they're awaited.
 */
async function onlyIds(plan: QueryPlan, userId: string | undefined): Promise<string[] | null> {
  if (plan.reviewedBy === 'anyone') return null;
  if (!userId) throw new Error('Please sign in again.');
  const ids = [...new Set(plan.reviewedBy === 'me' ? await myRestaurantIds(userId) : await followingRestaurantIds())];
  // A made-up id keeps the query valid (and empty) when there's nothing to match yet.
  return ids.length ? ids : ['00000000-0000-0000-0000-000000000000'];
}

/** Part of a list's cache key: whose list it is, when the filter depends on who's asking. */
const viewer = (plan: QueryPlan, userId: string | undefined) => (plan.reviewedBy === 'anyone' ? null : userId);

/** restaurant_stats with the plan's conditions; `head` asks for just the count. */
function statsQuery(plan: QueryPlan, ids: string[] | null, head = false) {
  let query = head
    ? supabase.from('restaurant_stats').select('*', { count: 'exact', head: true })
    : supabase.from('restaurant_stats').select('*');
  if (plan.namePattern) query = query.ilike('name', plan.namePattern);
  if (plan.city) query = query.eq('city', plan.city);
  for (const [column, min] of plan.atLeast) query = query.gte(column, min);
  if (ids) query = query.in('id', ids);
  return query;
}

/** The Restaurants tab: filtered, sorted, loaded 25 at a time. */
export function useRestaurantList(filters: RestaurantFilters, enabled = true) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const plan = buildQueryPlan(filters);
  return useInfiniteQuery({
    queryKey: [...restaurantKeys.all, 'list', plan, viewer(plan, userId)] as const,
    enabled,
    initialPageParam: 0,
    placeholderData: keepPreviousData, // keep the old list visible while a new filter loads
    queryFn: async ({ pageParam }): Promise<RestaurantStats[]> => {
      let query = statsQuery(plan, await onlyIds(plan, userId));
      for (const o of plan.order) query = query.order(o.column, { ascending: o.ascending, nullsFirst: false });
      const from = pageParam * RESTAURANT_PAGE_SIZE;
      const { data, error } = await query.range(from, from + RESTAURANT_PAGE_SIZE - 1);
      if (error) throw error;
      return data;
    },
    getNextPageParam: (lastPage, pages) =>
      lastPage.length === RESTAURANT_PAGE_SIZE ? pages.length : undefined,
  });
}

/** Most pins one map shows; past this the map is a blur of stickers anyway. */
export const MAP_LIMIT = 300;

/**
 * Reviewed restaurants that have a location, for the maps, with the same filters as the list
 * (Home passes the defaults plus its search text). Sorted by the filter's sort.
 */
export function useMapRestaurants(filters: RestaurantFilters) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const plan = buildQueryPlan(filters);
  return useQuery({
    queryKey: [...restaurantKeys.all, 'map', plan, viewer(plan, userId)] as const,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<RestaurantStats[]> => {
      let query = statsQuery(plan, await onlyIds(plan, userId))
        .not('lat', 'is', null)
        .not('lng', 'is', null);
      for (const o of plan.order) query = query.order(o.column, { ascending: o.ascending, nullsFirst: false });
      const { data, error } = await query.limit(MAP_LIMIT);
      if (error) throw error;
      return data;
    },
  });
}

/** How many restaurants match (the Filters sheet's "Show N restaurants" button). */
export function useRestaurantCount(filters: RestaurantFilters, enabled = true) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const plan = buildQueryPlan(filters);
  return useQuery({
    queryKey: [...restaurantKeys.all, 'count', plan, viewer(plan, userId)] as const,
    enabled,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<number> => {
      const { count, error } = await statsQuery(plan, await onlyIds(plan, userId), true);
      if (error) throw error;
      return count ?? 0;
    },
  });
}

/** Cities that have at least one reviewed restaurant, A–Z, with how many. */
export function useReviewedCities() {
  return useQuery({
    queryKey: [...restaurantKeys.all, 'cities'] as const,
    staleTime: RARELY_CHANGES,
    queryFn: async (): Promise<ReviewedCity[]> => {
      const { data, error } = await supabase.from('reviewed_cities').select('*').order('city');
      if (error) throw error;
      return data;
    },
  });
}

/** How far "Nearest" looks from the chosen point. */
export const NEAREST_RADIUS_KM = 50;

export type NearbyRestaurant = RestaurantStats & { distance: number };

/**
 * "Nearest": reviewed places within NEAREST_RADIUS_KM of a point, closest first, with the list's
 * filters. The database can't sort by distance, so it returns the best rated places in a box
 * around the point (up to MAP_LIMIT) and the phone sorts them.
 */
export function useNearestRestaurants(filters: RestaurantFilters, point: LatLng | null, enabled: boolean) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const plan = buildQueryPlan(filters);
  const center = point ? { lat: Math.round(point.lat * 1e4) / 1e4, lng: Math.round(point.lng * 1e4) / 1e4 } : null;
  return useQuery({
    queryKey: [...restaurantKeys.all, 'nearest', plan, viewer(plan, userId), center] as const,
    enabled: enabled && !!center,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<NearbyRestaurant[]> => {
      const c = center!;
      const dLat = NEAREST_RADIUS_KM / 111;
      const dLng = NEAREST_RADIUS_KM / (111 * Math.max(0.2, Math.cos((c.lat * Math.PI) / 180)));
      let query = statsQuery(plan, await onlyIds(plan, userId))
        .gte('lat', c.lat - dLat)
        .lte('lat', c.lat + dLat)
        .gte('lng', c.lng - dLng)
        .lte('lng', c.lng + dLng);
      for (const o of plan.order) query = query.order(o.column, { ascending: o.ascending, nullsFirst: false });
      const { data, error } = await query.limit(MAP_LIMIT);
      if (error) throw error;
      return data
        .flatMap((r) =>
          r.lat != null && r.lng != null ? [{ ...r, distance: distanceMeters(c, { lat: r.lat, lng: r.lng }) }] : [],
        )
        .filter((r) => r.distance <= NEAREST_RADIUS_KM * 1000)
        .sort((a, b) => a.distance - b.distance);
    },
  });
}

/** Who you know has reviewed each place: you, and the people you follow (newest review first). */
export type PlacePeople = { mine: Set<string>; following: Map<string, ReviewAuthor[]> };

/**
 * For the people line on restaurant rows. One request for everything rather than one per page:
 * the reviews of the people you follow are a small set. Under restaurantKeys, so a new review refreshes it.
 */
export function usePlacePeople() {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: [...restaurantKeys.all, 'people', userId] as const,
    enabled: !!userId,
    queryFn: async (): Promise<PlacePeople> => {
      const [mine, followingReviews] = await Promise.all([
        myRestaurantIds(userId!),
        supabase
          .rpc('following_reviews')
          .select('restaurant_id, user_id, author:profiles(username, avatar_url, avatar_choice)')
          .order('created_at', { ascending: false })
          .limit(5000),
      ]);
      if (followingReviews.error) throw followingReviews.error;
      const following = new Map<string, ReviewAuthor[]>();
      for (const r of followingReviews.data) {
        if (!r.author) continue;
        const list = following.get(r.restaurant_id) ?? [];
        // One review per person per place, but a username could repeat if data is ever odd.
        if (!list.some((a) => a.username === r.author!.username)) list.push(r.author);
        following.set(r.restaurant_id, list);
      }
      return { mine: new Set(mine), following };
    },
  });
}
