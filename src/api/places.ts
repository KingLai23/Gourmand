import { useMutation, useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';
import type { Restaurant } from '@/types/models';

export type PlaceSuggestion = { placeId: string; name: string; secondary: string | null };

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

/** Google Places autocomplete for `query` (≥ 2 characters). */
export function usePlaceSearch(query: string, sessionToken: string) {
  const input = query.trim();
  return useQuery({
    queryKey: ['places', 'autocomplete', input],
    enabled: input.length >= 2,
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async () => {
      const data = await callPlaces<{ suggestions: PlaceSuggestion[] }>({
        action: 'autocomplete',
        input,
        sessionToken,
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
