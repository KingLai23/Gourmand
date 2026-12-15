// Pure helpers for the `places` Edge Function: no Deno or Node APIs, so Jest can test them.
// Google Places API (New) reference:
//   Autocomplete: POST https://places.googleapis.com/v1/places:autocomplete
//   Details:      GET  https://places.googleapis.com/v1/places/{placeId}
//   Nearby:       POST https://places.googleapis.com/v1/places:searchNearby

/**
 * Autocomplete filter. It matches a place's *primary* type only, so "restaurant" alone would miss
 * e.g. "ramen_restaurant"; "food" is Google's broad collection type. Max five entries.
 */
export const FOOD_TYPES = ['food', 'restaurant', 'cafe', 'bar', 'bakery'];

export const DETAILS_FIELD_MASK = 'id,displayName,formattedAddress,location,addressComponents';

/** Just enough to centre the map on an address or area the user typed. */
export const LOCATE_FIELD_MASK = 'id,displayName,location';

/** Nearby search: types must be Table A types (not the "food" collection). */
export const NEARBY_TYPES = ['restaurant', 'cafe', 'bar', 'bakery', 'meal_takeaway'];
export const NEARBY_FIELD_MASK = 'places.id,places.displayName,places.formattedAddress,places.location';
/** Metres around the map centre that nearby search covers, and that autocomplete leans towards. */
export const NEARBY_RADIUS_M = 1500;
export const BIAS_RADIUS_M = 5000;

export type LatLng = { lat: number; lng: number };
export type NearbyPlace = { placeId: string; name: string; address: string | null; lat: number; lng: number };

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

export type NearbyResponse = { places?: PlaceDetails[] };

/** Places with an id, a name and a location; the rest are dropped. */
export function parseNearby(json: NearbyResponse): NearbyPlace[] {
  const out: NearbyPlace[] = [];
  for (const p of json.places ?? []) {
    const name = p.displayName?.text?.trim();
    const lat = p.location?.latitude;
    const lng = p.location?.longitude;
    if (!p.id || !name || typeof lat !== 'number' || typeof lng !== 'number') continue;
    out.push({ placeId: p.id, name, address: p.formattedAddress ?? null, lat, lng });
  }
  return out;
}

/** An address or area's name and position, for centring the map. */
export function placeToArea(place: PlaceDetails): { label: string } & LatLng {
  const lat = place.location?.latitude;
  const lng = place.location?.longitude;
  const label = place.displayName?.text?.trim();
  if (!label || typeof lat !== 'number' || typeof lng !== 'number') {
    throw new Error('Google returned an area without a name or location.');
  }
  return { label, lat, lng };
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
  | { action: 'autocomplete'; input: string; sessionToken: string; kind: 'food' | 'area'; near: LatLng | null }
  | { action: 'details'; placeId: string; sessionToken: string }
  | { action: 'locate'; placeId: string; sessionToken: string }
  | { action: 'nearby'; near: LatLng };

const TOKEN_RE = /^[A-Za-z0-9_-]{8,64}$/;
const PLACE_ID_RE = /^[A-Za-z0-9_-]{10,300}$/;

/** A { lat, lng } pair in range, null when absent, or a string error when malformed. */
function parseLatLng(value: unknown): LatLng | null | string {
  if (value === undefined || value === null) return null;
  const v = value as Record<string, unknown>;
  const lat = v.lat;
  const lng = v.lng;
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  ) {
    return 'Location must be { lat, lng } in range.';
  }
  return { lat, lng };
}

export function parseRequest(body: unknown): PlacesRequest | string {
  if (!body || typeof body !== 'object') return 'Request body must be JSON.';
  const b = body as Record<string, unknown>;

  const near = parseLatLng(b.near);
  if (typeof near === 'string') return near;

  if (b.action === 'nearby') {
    if (!near) return 'Nearby search needs a location.';
    return { action: 'nearby', near };
  }

  const sessionToken = typeof b.sessionToken === 'string' ? b.sessionToken : '';
  if (!TOKEN_RE.test(sessionToken)) return 'Missing or invalid sessionToken.';

  if (b.action === 'autocomplete') {
    const input = typeof b.input === 'string' ? b.input.trim() : '';
    if (input.length < 2 || input.length > 100) return 'Search text must be 2–100 characters.';
    const kind = b.kind === 'area' ? 'area' : 'food';
    return { action: 'autocomplete', input, sessionToken, kind, near };
  }
  if (b.action === 'details' || b.action === 'locate') {
    const placeId = typeof b.placeId === 'string' ? b.placeId : '';
    if (!PLACE_ID_RE.test(placeId)) return 'Missing or invalid placeId.';
    return { action: b.action, placeId, sessionToken };
  }
  return 'Unknown action. Use "autocomplete", "details", "locate" or "nearby".';
}

type Action = PlacesRequest['action'];

// The limits below are described in docs/ARCHITECTURE.md, "Limits on Google Places calls": keep both
// in step.

/**
 * Most calls to Google per user per day (Toronto time), by action. Every call costs money, and anyone
 * with a Google account can sign in, so being signed in alone doesn't protect the bill. Normal use
 * stays well below these: one place search is a handful of autocompletes, one review one `details`.
 */
export const DAILY_LIMITS: Record<Action, number> = {
  autocomplete: 100,
  details: 20,
  locate: 20,
  nearby: 30,
};

/**
 * Most calls per day from all users together, for each kind of Google charge, so many accounts can't
 * add up past it. `details` and `locate` are the same Place Details charge, so they share a limit.
 * Google gives each charge a free monthly allowance (in 2026: 10,000 autocomplete requests, 5,000 to
 * 10,000 Place Details depending on fields, 5,000 Nearby Search); 30 days at these limits stays
 * inside it. Check Google's price list before raising them.
 */
export const GLOBAL_DAILY_LIMITS: { actions: Action[]; limit: number }[] = [
  { actions: ['autocomplete'], limit: 300 },
  { actions: ['details', 'locate'], limit: 150 },
  { actions: ['nearby'], limit: 150 },
];

/** The global limit an action counts toward, with every action that shares it. */
export function globalLimitFor(action: Action): { actions: Action[]; limit: number } {
  const group = GLOBAL_DAILY_LIMITS.find((g) => g.actions.includes(action));
  if (!group) throw new Error(`No global limit for ${action}`);
  return group;
}

/** What the database's take_places_call answers. */
export type LimitVerdict = 'ok' | 'user_limit' | 'global_limit';

/** The message for a call refused by a daily limit, or null when the call may go ahead. */
export function limitMessage(verdict: LimitVerdict): string | null {
  switch (verdict) {
    case 'ok':
      return null;
    case 'user_limit':
      return 'You’ve reached today’s limit for restaurant searches. Try again tomorrow.';
    case 'global_limit':
      return 'Restaurant search is resting for today because of heavy use. Try again tomorrow.';
  }
}

export function isLimitVerdict(value: unknown): value is LimitVerdict {
  return value === 'ok' || value === 'user_limit' || value === 'global_limit';
}
