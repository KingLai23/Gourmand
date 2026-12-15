import type { NearbyPlace, PlaceSuggestion } from '@/api/places';
import { distanceMeters, type LatLng } from '@/utils/geo';

/** One row in the review form's restaurant search. */
export type PlaceResult = {
  placeId: string;
  name: string;
  detail: string | null;
  /** From the search's area; null when there is no area or Google didn't say. */
  distanceMeters: number | null;
};

/** Lower case, no accents, letters and digits only: "bb.q Chicken" → "bbqchicken", "Café" → "cafe". */
function squash(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '') // the accent marks NFD splits off
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

/** Whether a place's name contains what was typed, ignoring case, accents, spaces and punctuation. */
export function matchesPlaceName(name: string, query: string): boolean {
  const typed = squash(query);
  return typed.length >= 2 && squash(name).includes(typed);
}

const byDistance = (a: PlaceResult, b: PlaceResult) =>
  (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity);

/**
 * The restaurant search's rows: places from the map's nearby search whose names match, then Google's
 * autocomplete suggestions, each group nearest first and without repeats. Google's five suggestions
 * rank by relevance across up to 50 km, so for a chain a branch round the corner can be left out;
 * the nearby search (within 1.5 km, already loaded for the map) puts it back at the top for free.
 */
export function combinePlaceResults(
  query: string,
  nearby: readonly NearbyPlace[],
  suggestions: readonly PlaceSuggestion[],
  center: LatLng | null,
): PlaceResult[] {
  const near: PlaceResult[] = nearby
    .filter((p) => matchesPlaceName(p.name, query))
    .map((p) => ({
      placeId: p.placeId,
      name: p.name,
      detail: p.address,
      distanceMeters: center ? distanceMeters(center, p) : null,
    }))
    .sort(byDistance);
  const seen = new Set(near.map((p) => p.placeId));
  const rest: PlaceResult[] = suggestions
    .filter((s) => !seen.has(s.placeId))
    .map((s) => ({ placeId: s.placeId, name: s.name, detail: s.secondary, distanceMeters: s.distanceMeters }))
    .sort(byDistance);
  return [...near, ...rest];
}
