import { useMutation, useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';
import type { Restaurant, RestaurantStats } from '@/types/models';
import { roundPoint, type LatLng } from '@/utils/geo';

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

async function callPlaces<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>('places', { body });
  if (error) throw new Error(await functionErrorMessage(error));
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

/** Restaurants, cafés and bars within about 1.5 km of a point, nearest first. */
export function useNearbyPlaces(near: LatLng | null) {
  const point = near ? roundPoint(near) : null;
  return useQuery({
    queryKey: ['places', 'nearby', point],
    enabled: point !== null,
    staleTime: 30 * 60_000, // places don't move; don't pay for the same search twice
    gcTime: 60 * 60_000,
    retry: false,
    queryFn: async () => {
      const data = await callPlaces<{ places: NearbyPlace[] }>({ action: 'nearby', near: point });
      return data.places;
    },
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
