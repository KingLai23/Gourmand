import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { RARELY_CHANGES } from '@/api/staleTimes';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { ChartEntry, Restaurant, RestaurantStats, ReviewedCity } from '@/types/models';
import { findCachedRestaurant, hasStats, type CachedRestaurant } from '@/utils/cachedRestaurant';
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
    queryFn: async (): Promise<Restaurant> => {
      const { data, error } = await supabase.from('restaurants').select('*').eq('id', id!).single();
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

/** A chart place in the shape the maps take, with the chart week's scores. */
export function chartEntryAsStats(e: ChartEntry): RestaurantStats {
  return {
    id: e.restaurant_id,
    google_place_id: null,
    name: e.name,
    address: null,
    city: e.city,
    lat: e.lat,
    lng: e.lng,
    avg_overall: e.avg_overall,
    avg_food: e.avg_food,
    avg_service: e.avg_service,
    avg_atmosphere: e.avg_atmosphere,
    review_count: e.review_count,
    last_reviewed_at: null,
    cover_photo_path: e.cover_photo_path,
  };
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

/**
 * The "reviewed by me" restriction as a list of ids, or null when not filtering by me. Fetched
 * before the main query is built: Supabase queries run as soon as they're awaited.
 */
async function onlyIds(plan: QueryPlan, userId: string | undefined): Promise<string[] | null> {
  if (!plan.onlyMine) return null;
  if (!userId) throw new Error('Please sign in again.');
  const ids = await myRestaurantIds(userId);
  // A made-up id keeps the query valid (and empty) when the user hasn't reviewed anything yet.
  return ids.length ? ids : ['00000000-0000-0000-0000-000000000000'];
}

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
export function useRestaurantList(filters: RestaurantFilters) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const plan = buildQueryPlan(filters);
  return useInfiniteQuery({
    queryKey: [...restaurantKeys.all, 'list', plan, plan.onlyMine ? userId : null] as const,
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
    queryKey: [...restaurantKeys.all, 'map', plan, plan.onlyMine ? userId : null] as const,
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
export function useRestaurantCount(filters: RestaurantFilters) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const plan = buildQueryPlan(filters);
  return useQuery({
    queryKey: [...restaurantKeys.all, 'count', plan, plan.onlyMine ? userId : null] as const,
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
