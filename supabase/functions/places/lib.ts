// Pure helpers for the `places` Edge Function: no Deno or Node APIs, so Jest can test them.
// Google Places API (New) reference:
//   Autocomplete: POST https://places.googleapis.com/v1/places:autocomplete
//   Details:      GET  https://places.googleapis.com/v1/places/{placeId}  (also the rating lookup)
//   Nearby:       POST https://places.googleapis.com/v1/places:searchNearby

/**
 * Autocomplete filter. It matches a place's *primary* type only, so "restaurant" alone would miss
 * e.g. "ramen_restaurant"; "food" is Google's broad collection type. Max five entries.
 */
/**
 * Autocomplete's filter (includedPrimaryTypes): at most 5 values, matched against a place's primary
 * type only. The broad Table B "food" catches the many specific restaurant types ("ramen_restaurant"
 * and so on) but also supermarkets, so food searches check each suggestion's types afterwards
 * (parseAutocomplete's foodOnly).
 */
export const FOOD_TYPES = ['food', 'restaurant', 'cafe', 'bar', 'bakery'];

export const DETAILS_FIELD_MASK = 'id,displayName,formattedAddress,location,addressComponents,types';
/**
 * The restaurant page's Google chip. `rating` and `userRatingCount` put the call in Google's
 * Place Details Enterprise charge, which has its own, smaller free allowance (see GLOBAL_DAILY_LIMITS).
 * Google's terms allow storing only the place ID, so the rating is fetched fresh, never saved.
 */
export const RATING_FIELD_MASK = 'rating,userRatingCount,googleMapsUri';
/**
 * Google's "Food and Drink" place types (Table A of Google's place types, as of 2026). A place counts
 * as a food place only if one of its types is here. The broad Table B type "food" is deliberately not
 * included: Google also gives it to supermarkets, and every real food place has a specific type such
 * as "restaurant" or "ramen_restaurant" besides. `details` saves only food places, and food searches
 * drop the rest, so a house, a school or a supermarket can't become a "restaurant".
 */
export const FOOD_AND_DRINK_TYPES: ReadonlySet<string> = new Set([
  'acai_shop', 'afghani_restaurant', 'african_restaurant', 'american_restaurant',
  'argentinian_restaurant', 'asian_fusion_restaurant', 'asian_restaurant',
  'australian_restaurant', 'austrian_restaurant', 'bagel_shop', 'bakery',
  'bangladeshi_restaurant', 'bar', 'bar_and_grill', 'barbecue_restaurant', 'basque_restaurant',
  'bavarian_restaurant', 'beer_garden', 'belgian_restaurant', 'bistro', 'brazilian_restaurant',
  'breakfast_restaurant', 'brewery', 'brewpub', 'british_restaurant', 'brunch_restaurant',
  'buffet_restaurant', 'burmese_restaurant', 'burrito_restaurant', 'cafe', 'cafeteria',
  'cajun_restaurant', 'cake_shop', 'californian_restaurant', 'cambodian_restaurant',
  'candy_store', 'cantonese_restaurant', 'caribbean_restaurant', 'cat_cafe', 'chicken_restaurant',
  'chicken_wings_restaurant', 'chilean_restaurant', 'chinese_noodle_restaurant',
  'chinese_restaurant', 'chocolate_factory', 'chocolate_shop', 'cocktail_bar', 'coffee_roastery',
  'coffee_shop', 'coffee_stand', 'colombian_restaurant', 'confectionery', 'croatian_restaurant',
  'cuban_restaurant', 'czech_restaurant', 'danish_restaurant', 'deli', 'dessert_restaurant',
  'dessert_shop', 'dim_sum_restaurant', 'diner', 'dog_cafe', 'donut_shop', 'dumpling_restaurant',
  'dutch_restaurant', 'eastern_european_restaurant', 'ethiopian_restaurant',
  'european_restaurant', 'falafel_restaurant', 'family_restaurant', 'fast_food_restaurant',
  'filipino_restaurant', 'fine_dining_restaurant', 'fish_and_chips_restaurant',
  'fondue_restaurant', 'food_court', 'french_restaurant', 'fusion_restaurant', 'gastropub',
  'german_restaurant', 'greek_restaurant', 'gyro_restaurant', 'halal_restaurant',
  'hamburger_restaurant', 'hawaiian_restaurant', 'hookah_bar', 'hot_dog_restaurant',
  'hot_dog_stand', 'hot_pot_restaurant', 'hungarian_restaurant', 'ice_cream_shop',
  'indian_restaurant', 'indonesian_restaurant', 'irish_pub', 'irish_restaurant',
  'israeli_restaurant', 'italian_restaurant', 'japanese_curry_restaurant',
  'japanese_izakaya_restaurant', 'japanese_restaurant', 'juice_shop', 'kebab_shop',
  'korean_barbecue_restaurant', 'korean_restaurant', 'latin_american_restaurant',
  'lebanese_restaurant', 'lounge_bar', 'malaysian_restaurant', 'meal_delivery', 'meal_takeaway',
  'mediterranean_restaurant', 'mexican_restaurant', 'middle_eastern_restaurant',
  'mongolian_barbecue_restaurant', 'moroccan_restaurant', 'noodle_shop',
  'north_indian_restaurant', 'oyster_bar_restaurant', 'pakistani_restaurant', 'pastry_shop',
  'persian_restaurant', 'peruvian_restaurant', 'pizza_delivery', 'pizza_restaurant',
  'polish_restaurant', 'portuguese_restaurant', 'pub', 'ramen_restaurant', 'restaurant',
  'romanian_restaurant', 'russian_restaurant', 'salad_shop', 'sandwich_shop',
  'scandinavian_restaurant', 'seafood_restaurant', 'shawarma_restaurant', 'snack_bar',
  'soul_food_restaurant', 'soup_restaurant', 'south_american_restaurant',
  'south_indian_restaurant', 'southwestern_us_restaurant', 'spanish_restaurant', 'sports_bar',
  'sri_lankan_restaurant', 'steak_house', 'sushi_restaurant', 'swiss_restaurant',
  'taco_restaurant', 'taiwanese_restaurant', 'tapas_restaurant', 'tea_house',
  'tex_mex_restaurant', 'thai_restaurant', 'tibetan_restaurant', 'tonkatsu_restaurant',
  'turkish_restaurant', 'ukrainian_restaurant', 'vegan_restaurant', 'vegetarian_restaurant',
  'vietnamese_restaurant', 'western_restaurant', 'wine_bar', 'winery', 'yakiniku_restaurant',
  'yakitori_restaurant',
]);

/** True when one of Google's types for a place is a food or drink type. */
export function isFoodPlace(types: readonly string[] | undefined): boolean {
  return (types ?? []).some((t) => FOOD_AND_DRINK_TYPES.has(t));
}


/** Just enough to centre the map on an address or area the user typed. */
export const LOCATE_FIELD_MASK = 'id,displayName,location';

/** Nearby search: types must be Table A types (not the "food" collection). */
export const NEARBY_TYPES = ['restaurant', 'cafe', 'bar', 'bakery', 'meal_takeaway'];
export const NEARBY_FIELD_MASK = 'places.id,places.displayName,places.formattedAddress,places.location';
/** Metres around the map centre that nearby search covers, and that the area search leans towards. */
export const NEARBY_RADIUS_M = 1500;
/**
 * The range a nearby search may ask for. The map sends the area on screen so its 20 results spread
 * across what you see; Google charges the same for any radius.
 */
export const NEARBY_MIN_RADIUS_M = 200;
export const NEARBY_MAX_RADIUS_M = 3000;
export const BIAS_RADIUS_M = 5000;
/**
 * A restaurant search with a known area only returns places within this many metres (Google's
 * maximum), so its five suggestions are local matches instead of same-named places worldwide.
 * Searching elsewhere means picking that area on the map first.
 */
export const SEARCH_RADIUS_M = 50_000;

/** Autocomplete fields read: the place, its name and address, its types, and the distance to `near`. */
export const AUTOCOMPLETE_FIELD_MASK = [
  'suggestions.placePrediction.placeId',
  'suggestions.placePrediction.text',
  'suggestions.placePrediction.structuredFormat',
  'suggestions.placePrediction.types',
  'suggestions.placePrediction.distanceMeters',
].join(',');

export type LatLng = { lat: number; lng: number };
export type NearbyPlace = { placeId: string; name: string; address: string | null; lat: number; lng: number };

/** `distanceMeters`: straight-line distance from the search's `near` point, when one was sent. */
export type Suggestion = { placeId: string; name: string; secondary: string | null; distanceMeters: number | null };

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
      types?: string[];
      distanceMeters?: number;
    };
  }[];
};

export type PlaceDetails = {
  id?: string;
  displayName?: Text;
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  addressComponents?: AddressComponent[];
  types?: string[];
};

/**
 * Place predictions only (query predictions are dropped), deduplicated by place ID. With `foodOnly`,
 * predictions Google typed as something other than food (a supermarket, say) are dropped too; one
 * without types is kept, since `details` checks it again before anything is saved.
 */
export function parseAutocomplete(json: AutocompleteResponse, { foodOnly = false } = {}): Suggestion[] {
  const seen = new Set<string>();
  const out: Suggestion[] = [];
  for (const s of json.suggestions ?? []) {
    const p = s.placePrediction;
    if (!p?.placeId || seen.has(p.placeId)) continue;
    const name = p.structuredFormat?.mainText?.text ?? p.text?.text;
    if (!name) continue;
    if (foodOnly && p.types && !isFoodPlace(p.types)) continue;
    seen.add(p.placeId);
    out.push({
      placeId: p.placeId,
      name,
      secondary: p.structuredFormat?.secondaryText?.text ?? null,
      // Google leaves the field out at 0 m; that case reads as "no distance" rather than "0 m".
      distanceMeters: typeof p.distanceMeters === 'number' && p.distanceMeters > 0 ? p.distanceMeters : null,
    });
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

/** Thrown by placeToRestaurant for a place that isn't a food or drink place. */
export class NotFoodPlaceError extends Error {}

export function placeToRestaurant(place: PlaceDetails): RestaurantInput {
  const name = place.displayName?.text?.trim();
  if (!place.id || !name) throw new Error('Google returned a place without an ID or name.');
  if (!isFoodPlace(place.types)) {
    throw new NotFoodPlaceError('That place isn’t a restaurant, café, bar or other food place.');
  }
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
  | { action: 'nearby'; near: LatLng; radius: number; rank: NearbyRank }
  | { action: 'rating'; placeId: string };

/** "distance": nearest first (the review picker). "popularity": best-known first (the map). */
export type NearbyRank = 'distance' | 'popularity';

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
    let radius = NEARBY_RADIUS_M;
    if (b.radius !== undefined) {
      if (typeof b.radius !== 'number' || !Number.isFinite(b.radius)) return 'Radius must be a number of metres.';
      radius = Math.round(Math.min(NEARBY_MAX_RADIUS_M, Math.max(NEARBY_MIN_RADIUS_M, b.radius)));
    }
    const rank: NearbyRank = b.rank === 'popularity' ? 'popularity' : 'distance';
    return { action: 'nearby', near, radius, rank };
  }

  // A single lookup, not part of a search, so it has no session token.
  if (b.action === 'rating') {
    const placeId = typeof b.placeId === 'string' ? b.placeId : '';
    if (!PLACE_ID_RE.test(placeId)) return 'Missing or invalid placeId.';
    return { action: 'rating', placeId };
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
  return 'Unknown action. Use "autocomplete", "details", "locate", "nearby" or "rating".';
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
  rating: 10,
};

/**
 * Most calls per day from all users together, for each kind of Google charge, so many accounts can't
 * add up past it. `details` and `locate` are the same Place Details charge, so they share a limit.
 * Google gives each charge a free monthly allowance (in 2026: 10,000 autocomplete requests, 5,000
 * Place Details at the Pro rate, which displayName puts us in, 5,000 Nearby Search, 1,000 Place
 * Details at the Enterprise rate, which `rating` uses); a month at these limits stays inside it.
 * Check Google's price list before raising them.
 */
export const GLOBAL_DAILY_LIMITS: { actions: Action[]; limit: number }[] = [
  { actions: ['autocomplete'], limit: 300 },
  { actions: ['details', 'locate'], limit: 150 },
  { actions: ['nearby'], limit: 150 },
  { actions: ['rating'], limit: 32 },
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

/** Google's answer to a rating lookup (RATING_FIELD_MASK). */
export type PlaceRatingResponse = { rating?: number; userRatingCount?: number; googleMapsUri?: string };

/**
 * A place's Google rating (1–5) and how many people rated it, or nulls when Google has none. The
 * link is kept only when it really is a Google Maps address.
 */
export type GoogleRating = { rating: number | null; count: number | null; url: string | null };

export function parseRating(json: PlaceRatingResponse): GoogleRating {
  const rating =
    typeof json.rating === 'number' && json.rating >= 1 && json.rating <= 5 ? Math.round(json.rating * 10) / 10 : null;
  const count =
    typeof json.userRatingCount === 'number' && Number.isInteger(json.userRatingCount) && json.userRatingCount > 0
      ? json.userRatingCount
      : null;
  const url =
    typeof json.googleMapsUri === 'string' && /^https:\/\/(maps\.google\.com|www\.google\.com\/maps|maps\.app\.goo\.gl)\//.test(json.googleMapsUri)
      ? json.googleMapsUri
      : null;
  // A rating means nothing without the number of people behind it, and the other way round.
  return rating != null && count != null ? { rating, count, url } : { rating: null, count: null, url };
}
