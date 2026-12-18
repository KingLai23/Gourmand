import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { supabase } from '@/lib/supabase';
import type { Restaurant, RestaurantStats } from '@/types/models';
import { roundPoint, type LatLng, type SearchedArea } from '@/utils/geo';

/** `distanceMeters`: from the search's area; null when no area was sent. */
export type PlaceSuggestion = {
  placeId: string;
  name: string;
  secondary: string | null;
  distanceMeters: number | null;
};
export type NearbyPlace = { placeId: string; name: string; address: string | null; lat: number; lng: number };

/** The Edge Function returns { error } with a readable message; surface it instead of "non-2xx". */
export async function functionErrorMessage(error: unknown): Promise<string> {
  const context = (error as { context?: unknown } | null)?.context;
  if (context && typeof (context as Response).json === 'function') {
    try {
      const body = (await (context as Response).clone().json()) as { error?: string };
      if (body?.error) return body.error;
    } catch {
      // not JSON; fall through
    }
  }
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

/** A failed call to the places function; `status` is its HTTP status (429: a daily limit), when known. */
export class PlacesError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
  }
}

/** Whether a places call was refused because a daily search limit was reached. */
export function isLimitError(error: unknown): boolean {
  return error instanceof PlacesError && error.status === 429;
}

async function callPlaces<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>('places', { body });
  if (error) {
    const status = (error as { context?: { status?: unknown } }).context?.status;
    throw new PlacesError(await functionErrorMessage(error), typeof status === 'number' ? status : null);
  }
  if (!data) throw new Error('Restaurant search returned nothing. Please try again.');
  return data;
}

/**
 * Google Places autocomplete for `query` (≥ 2 characters): restaurants by default, or any address
 * or area with kind "area". `near` makes nearby results come first.
 */
export function usePlaceSearch(
  query: string,
  sessionToken: string,
  { near = null, kind = 'food' }: { near?: LatLng | null; kind?: 'food' | 'area' } = {},
) {
  const input = query.trim();
  const bias = near ? roundPoint(near, 2) : null; // about 1 km: enough to rank results
  return useQuery({
    queryKey: ['places', 'autocomplete', kind, input, bias],
    enabled: input.length >= 2,
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async () => {
      const data = await callPlaces<{ suggestions: PlaceSuggestion[] }>({
        action: 'autocomplete',
        input,
        sessionToken,
        kind,
        near: bias,
      });
      return data.suggestions;
    },
  });
}

/** Look up a suggestion's details; the function saves it and returns the restaurants row. */
export function useSelectPlace() {
  return useMutation({
    mutationFn: async ({ placeId, sessionToken }: { placeId: string; sessionToken: string }) => {
      const data = await callPlaces<{ restaurant: Restaurant }>({
        action: 'details',
        placeId,
        sessionToken,
      });
      return data.restaurant;
    },
  });
}

/** An address or area's position, to centre the map on it. */
export function useLocateArea() {
  return useMutation({
    mutationFn: async ({ placeId, sessionToken }: { placeId: string; sessionToken: string }) => {
      const data = await callPlaces<{ area: { label: string; lat: number; lng: number } }>({
        action: 'locate',
        placeId,
        sessionToken,
      });
      return data.area;
    },
  });
}

/**
 * Up to 20 restaurants, cafés and bars around a point: by default within about 1.5 km, nearest
 * first; or within `radius` metres, best-known first. Each search is one Google call and counts
 * once toward the daily limits, so results are kept for an hour on this phone.
 */
export function useNearbyPlaces(
  near: LatLng | null,
  { radius, rank = 'distance' }: { radius?: number; rank?: 'distance' | 'popularity' } = {},
) {
  const point = near ? roundPoint(near) : null;
  const meters = radius === undefined ? undefined : Math.round(radius / 100) * 100; // reuse near-identical searches
  return useQuery({
    queryKey: ['places', 'nearby', point, meters ?? null, rank],
    enabled: point !== null,
    // Places don't move: a search's results stay fresh for as long as they're kept, so reopening
    // the map on an area searched earlier never searches it again.
    staleTime: 60 * 60_000,
    gcTime: 60 * 60_000,
    retry: false,
    queryFn: async () => {
      const data = await callPlaces<{ places: NearbyPlace[] }>({ action: 'nearby', near: point, radius: meters, rank });
      return data.places;
    },
  });
}

/**
 * Every place any nearby search on this phone has found and still holds (for up to an hour), so
 * the map keeps earlier searches' pins when you search somewhere else. `latest` is the newest
 * search's data; passing it makes the list update when that search arrives.
 */
export function useFoundNearbyPlaces(latest: NearbyPlace[] | undefined): NearbyPlace[] {
  const queryClient = useQueryClient();
  return useMemo(() => {
    const byId = new Map<string, NearbyPlace>();
    for (const p of latest ?? []) byId.set(p.placeId, p);
    for (const [, data] of queryClient.getQueriesData<NearbyPlace[]>({ queryKey: ['places', 'nearby'] })) {
      for (const p of data ?? []) if (!byId.has(p.placeId)) byId.set(p.placeId, p);
    }
    return [...byId.values()];
  }, [queryClient, latest]);
}

/** The radius the places function searches when none is sent (NEARBY_RADIUS_M there). */
const NEARBY_DEFAULT_RADIUS_M = 1500;

/**
 * Every nearby search this phone still holds results for (up to an hour), read from the query
 * cache: the map uses it to skip offering "Search this area" where a search has already been run.
 */
export function searchedAreas(queryClient: QueryClient): SearchedArea[] {
  return queryClient
    .getQueryCache()
    .findAll({ queryKey: ['places', 'nearby'] })
    .filter((q) => q.state.data !== undefined)
    .map((q) => {
      const [, , center, meters] = q.queryKey as [string, string, LatLng, number | null, string];
      return { center, radius: meters ?? NEARBY_DEFAULT_RADIUS_M };
    });
}

/** Gourmand's scores for any of these Google places that have been reviewed, by Google place id. */
export function useScoresForPlaces(placeIds: string[]) {
  const ids = [...placeIds].sort();
  return useQuery({
    queryKey: ['restaurants', 'byPlaceIds', ids],
    enabled: ids.length > 0,
    queryFn: async (): Promise<Map<string, RestaurantStats>> => {
      const { data, error } = await supabase.from('restaurant_stats').select('*').in('google_place_id', ids);
      if (error) throw error;
      return new Map(data.filter((r) => r.google_place_id).map((r) => [r.google_place_id!, r]));
    },
  });
}

/** A place's Google rating (1–5) and how many people gave one, with its Google Maps link. */
export type GoogleRating = { rating: number; count: number; url: string | null };

/**
 * The restaurant page's Google chip. Google's terms allow keeping only the place ID, so the rating is
 * asked for while the app is open and never saved. Null whenever there's no rating to show: no
 * account, a demo place, Google has none, the free monthly allowance's daily share is used up, or
 * the call failed. The chip then stays a plain link, so none of these is an error.
 */
export function useGoogleRating(placeId: string | undefined, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['places', 'rating', placeId],
    enabled: enabled && !!placeId && !placeId.startsWith('demo:'),
    staleTime: 60 * 60_000,
    gcTime: 60 * 60_000,
    retry: false,
    queryFn: async (): Promise<GoogleRating | null> => {
      try {
        const data = await callPlaces<{ rating: number | null; count: number | null; url: string | null }>({
          action: 'rating',
          placeId,
        });
        return data.rating != null && data.count != null ? { rating: data.rating, count: data.count, url: data.url } : null;
      } catch {
        return null;
      }
    },
  });
}
