// Supabase Edge Function: Google Places proxy for Gourmand.
//
// POST { action: "autocomplete", input, sessionToken } → { suggestions: [{ placeId, name, secondary }] }
// POST { action: "details", placeId, sessionToken }     → { restaurant: <restaurants row> }
// POST { action: "locate", placeId, sessionToken }      → { area: { label, lat, lng } }  (an address or area)
// POST { action: "nearby", near: { lat, lng } }         → { places: [{ placeId, name, address, lat, lng }] }
// POST { action: "rating", placeId }                   → { rating, count, url }  (nulls when unknown)
//   nearby also takes radius (metres, 200–3000, default 1500) and rank: "distance" (default) | "popularity".
// autocomplete also takes kind: "food" (default) | "area", and near: { lat, lng } to prefer nearby results.
//
// The Google key stays here (secret GOOGLE_PLACES_KEY). "details" also saves the restaurant with the
// service role, so restaurant names and addresses always come from Google, never from the app.
// Deployed with --no-verify-jwt; the signed-in user is checked below instead, which works with both
// legacy and new (asymmetric) Supabase JWT signing keys. Each user, and all users together for each
// kind of Google charge, have a daily limit of calls (DAILY_LIMITS, GLOBAL_DAILY_LIMITS), counted by
// the database function take_places_call before Google is asked.

import { createClient } from 'npm:@supabase/supabase-js@2';

import {
  AUTOCOMPLETE_FIELD_MASK,
  BIAS_RADIUS_M,
  DAILY_LIMITS,
  DETAILS_FIELD_MASK,
  FOOD_TYPES,
  globalLimitFor,
  isLimitVerdict,
  limitMessage,
  LOCATE_FIELD_MASK,
  NEARBY_FIELD_MASK,
  NEARBY_TYPES,
  NotFoodPlaceError,
  parseAutocomplete,
  parseNearby,
  parseRating,
  parseRequest,
  placeToArea,
  placeToRestaurant,
  SEARCH_RADIUS_M,
  type AutocompleteResponse,
  type LatLng,
  type NearbyRank,
  type NearbyResponse,
  type PlaceDetails,
  type PlaceRatingResponse,
  RATING_FIELD_MASK,
} from './lib.ts';

const GOOGLE = 'https://places.googleapis.com/v1';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function serviceRoleKey(): string | undefined {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  // Projects on the new API keys expose secret keys as JSON: {"default": "sb_secret_..."}.
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>;
    return keys.default ?? Object.values(keys)[0];
  } catch {
    return undefined;
  }
}

const circle = (near: LatLng, radius: number) => ({
  circle: { center: { latitude: near.lat, longitude: near.lng }, radius },
});

async function googleAutocomplete(
  apiKey: string,
  input: string,
  sessionToken: string,
  kind: 'food' | 'area',
  near: LatLng | null,
) {
  // A restaurant search stays within the area (otherwise same-named places anywhere take the five
  // slots); an area search, used to jump elsewhere, only leans towards it. `origin` adds distances.
  const where = !near
    ? {}
    : {
        ...(kind === 'food'
          ? { locationRestriction: circle(near, SEARCH_RADIUS_M) }
          : { locationBias: circle(near, BIAS_RADIUS_M) }),
        origin: { latitude: near.lat, longitude: near.lng },
      };
  // Areas and addresses are any kind of place, so they skip the food filter. If Google rejects the
  // filter (a 400, e.g. after renaming a type), the search fails and the log says why: retrying
  // without it would return every kind of place and bill a second call each time.
  const res = await fetch(`${GOOGLE}/places:autocomplete`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': AUTOCOMPLETE_FIELD_MASK,
    },
    body: JSON.stringify({
      input,
      sessionToken,
      ...where,
      ...(kind === 'food' ? { includedPrimaryTypes: FOOD_TYPES } : {}),
    }),
  });
  if (!res.ok) throw new Error(`Google autocomplete failed (${res.status}): ${await res.text()}`);
  return parseAutocomplete((await res.json()) as AutocompleteResponse, { foodOnly: kind === 'food' });
}

async function googleNearby(apiKey: string, near: LatLng, radius: number, rank: NearbyRank) {
  const res = await fetch(`${GOOGLE}/places:searchNearby`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': NEARBY_FIELD_MASK },
    body: JSON.stringify({
      includedTypes: NEARBY_TYPES,
      maxResultCount: 20,
      rankPreference: rank === 'popularity' ? 'POPULARITY' : 'DISTANCE',
      locationRestriction: circle(near, radius),
    }),
  });
  if (!res.ok) throw new Error(`Google nearby search failed (${res.status}): ${await res.text()}`);
  return parseNearby((await res.json()) as NearbyResponse);
}

async function googleLocate(apiKey: string, placeId: string, sessionToken: string) {
  const url = `${GOOGLE}/places/${encodeURIComponent(placeId)}?sessionToken=${encodeURIComponent(sessionToken)}`;
  const res = await fetch(url, { headers: { 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': LOCATE_FIELD_MASK } });
  if (!res.ok) throw new Error(`Google place lookup failed (${res.status}): ${await res.text()}`);
  return placeToArea((await res.json()) as PlaceDetails);
}

async function googleDetails(apiKey: string, placeId: string, sessionToken: string) {
  const url = `${GOOGLE}/places/${encodeURIComponent(placeId)}?sessionToken=${encodeURIComponent(sessionToken)}`;
  const res = await fetch(url, {
    headers: { 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': DETAILS_FIELD_MASK },
  });
  if (!res.ok) throw new Error(`Google place details failed (${res.status}): ${await res.text()}`);
  return placeToRestaurant((await res.json()) as PlaceDetails);
}

async function googleRating(apiKey: string, placeId: string) {
  const res = await fetch(`${GOOGLE}/places/${encodeURIComponent(placeId)}`, {
    headers: { 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': RATING_FIELD_MASK },
  });
  if (!res.ok) throw new Error(`Google rating lookup failed (${res.status}): ${await res.text()}`);
  return parseRating((await res.json()) as PlaceRatingResponse);
}

/** The rating chip's answer when Google isn't asked: the chip stays a plain link. */
const NO_RATING = { rating: null, count: null, url: null };

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const adminKey = serviceRoleKey();
  if (!supabaseUrl || !adminKey) return json({ error: 'Function is missing Supabase settings.' }, 500);

  const admin = createClient(supabaseUrl, adminKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Only signed-in Gourmand users may search (each search costs money).
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const { data: userData, error: userError } = token
    ? await admin.auth.getUser(token)
    : { data: { user: null }, error: null };
  if (userError || !userData.user) return json({ error: 'Please sign in again.' }, 401);

  const placesKey = Deno.env.get('GOOGLE_PLACES_KEY');
  if (!placesKey) {
    return json(
      { error: 'Restaurant search isn’t set up yet: the GOOGLE_PLACES_KEY secret is missing.' },
      503,
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Request body must be JSON.' }, 400);
  }
  const request = parseRequest(body);
  if (typeof request === 'string') return json({ error: request }, 400);

  // Count the call before asking Google, so a refused call costs nothing. If the count can't be
  // checked, refuse too: an unchecked call could be the one that runs up the bill.
  const global = globalLimitFor(request.action);
  const { data: verdict, error: limitError } = await admin.rpc('take_places_call', {
    p_user: userData.user.id,
    p_action: request.action,
    p_user_limit: DAILY_LIMITS[request.action],
    p_global_actions: global.actions,
    p_global_limit: global.limit,
  });
  if (limitError || !isLimitVerdict(verdict)) {
    console.error('take_places_call failed', limitError ?? verdict);
    return json({ error: 'Restaurant search isn’t available right now. Please try again later.' }, 503);
  }
  const refused = limitMessage(verdict);
  // The rating is extra: past its limit the chip quietly stays a link instead of showing an error.
  if (refused) return request.action === 'rating' ? json(NO_RATING) : json({ error: refused }, 429);

  try {
    if (request.action === 'autocomplete') {
      const suggestions = await googleAutocomplete(
        placesKey,
        request.input,
        request.sessionToken,
        request.kind,
        request.near,
      );
      return json({ suggestions });
    }
    if (request.action === 'nearby') {
      return json({ places: await googleNearby(placesKey, request.near, request.radius, request.rank) });
    }
    if (request.action === 'locate') {
      return json({ area: await googleLocate(placesKey, request.placeId, request.sessionToken) });
    }
    if (request.action === 'rating') {
      return json(await googleRating(placesKey, request.placeId));
    }

    const place = await googleDetails(placesKey, request.placeId, request.sessionToken);
    const { data: restaurant, error } = await admin
      .from('restaurants')
      .upsert(place, { onConflict: 'google_place_id' })
      .select('*')
      .single();
    if (error) throw new Error(`Saving restaurant failed: ${error.message}`);
    return json({ restaurant });
  } catch (e) {
    if (e instanceof NotFoodPlaceError) return json({ error: e.message }, 422);
    console.error(e);
    return json({ error: 'Restaurant search failed. Please try again.' }, 502);
  }
});
