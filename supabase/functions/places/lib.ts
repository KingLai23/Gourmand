// Pure helpers for the `places` Edge Function: no Deno or Node APIs, so Jest can test them.
// Google Places API (New) reference:
//   Autocomplete: POST https://places.googleapis.com/v1/places:autocomplete
//   Details:      GET  https://places.googleapis.com/v1/places/{placeId}

/**
 * Autocomplete filter. It matches a place's *primary* type only, so "restaurant" alone would miss
 * e.g. "ramen_restaurant"; "food" is Google's broad collection type. Max five entries.
 */
export const FOOD_TYPES = ['food', 'restaurant', 'cafe', 'bar', 'bakery'];

export const DETAILS_FIELD_MASK = 'id,displayName,formattedAddress,location,addressComponents';

export type Suggestion = { placeId: string; name: string; secondary: string | null };

export type RestaurantInput = {
  google_place_id: string;
  name: string;
  address: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
};

type Text = { text?: string };
type AddressComponent = { longText?: string; shortText?: string; types?: string[] };

export type AutocompleteResponse = {
  suggestions?: {
    placePrediction?: {
      placeId?: string;
      text?: Text;
      structuredFormat?: { mainText?: Text; secondaryText?: Text };
    };
  }[];
};

export type PlaceDetails = {
  id?: string;
  displayName?: Text;
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  addressComponents?: AddressComponent[];
};

/** Place predictions only (query predictions are dropped), deduplicated by place ID. */
export function parseAutocomplete(json: AutocompleteResponse): Suggestion[] {
  const seen = new Set<string>();
  const out: Suggestion[] = [];
  for (const s of json.suggestions ?? []) {
    const p = s.placePrediction;
    if (!p?.placeId || seen.has(p.placeId)) continue;
    const name = p.structuredFormat?.mainText?.text ?? p.text?.text;
    if (!name) continue;
    seen.add(p.placeId);
    out.push({ placeId: p.placeId, name, secondary: p.structuredFormat?.secondaryText?.text ?? null });
  }
  return out;
}

/** City from address components: locality, else postal_town (UK), else the first admin area below a state. */
export function pickCity(components: AddressComponent[] | undefined): string | null {
  const find = (type: string) => components?.find((c) => c.types?.includes(type))?.longText ?? null;
  return find('locality') ?? find('postal_town') ?? find('administrative_area_level_3') ?? find('sublocality');
}

export function placeToRestaurant(place: PlaceDetails): RestaurantInput {
  const name = place.displayName?.text?.trim();
  if (!place.id || !name) throw new Error('Google returned a place without an ID or name.');
  const lat = place.location?.latitude;
  const lng = place.location?.longitude;
  return {
    google_place_id: place.id,
    name,
    address: place.formattedAddress ?? null,
    city: pickCity(place.addressComponents),
    lat: typeof lat === 'number' ? lat : null,
    lng: typeof lng === 'number' ? lng : null,
  };
}

/** Request bodies the function accepts, validated. Returns a string error for bad input. */
export type PlacesRequest =
  | { action: 'autocomplete'; input: string; sessionToken: string }
  | { action: 'details'; placeId: string; sessionToken: string };

const TOKEN_RE = /^[A-Za-z0-9_-]{8,64}$/;
const PLACE_ID_RE = /^[A-Za-z0-9_-]{10,300}$/;

export function parseRequest(body: unknown): PlacesRequest | string {
  if (!body || typeof body !== 'object') return 'Request body must be JSON.';
  const b = body as Record<string, unknown>;

  const sessionToken = typeof b.sessionToken === 'string' ? b.sessionToken : '';
  if (!TOKEN_RE.test(sessionToken)) return 'Missing or invalid sessionToken.';

  if (b.action === 'autocomplete') {
    const input = typeof b.input === 'string' ? b.input.trim() : '';
    if (input.length < 2 || input.length > 100) return 'Search text must be 2–100 characters.';
    return { action: 'autocomplete', input, sessionToken };
  }
  if (b.action === 'details') {
    const placeId = typeof b.placeId === 'string' ? b.placeId : '';
    if (!PLACE_ID_RE.test(placeId)) return 'Missing or invalid placeId.';
    return { action: 'details', placeId, sessionToken };
  }
  return 'Unknown action. Use "autocomplete" or "details".';
}
