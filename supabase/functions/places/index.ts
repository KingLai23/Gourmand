// Supabase Edge Function: Google Places proxy for Gourmand.
//
// POST { action: "autocomplete", input, sessionToken } → { suggestions: [{ placeId, name, secondary }] }
// POST { action: "details", placeId, sessionToken }     → { restaurant: <restaurants row> }
// POST { action: "locate", placeId, sessionToken }      → { area: { label, lat, lng } }  (an address or area)
// POST { action: "nearby", near: { lat, lng } }         → { places: [{ placeId, name, address, lat, lng }] }
// autocomplete also takes kind: "food" (default) | "area", and near: { lat, lng } to prefer nearby results.
//
// The Google key stays here (secret GOOGLE_PLACES_KEY). "details" also saves the restaurant with the
// service role, so restaurant names and addresses always come from Google, never from the app.
// Deployed with --no-verify-jwt; the signed-in user is checked below instead, which works with both
// legacy and new (asymmetric) Supabase JWT signing keys.

import { createClient } from 'npm:@supabase/supabase-js@2';

import {
  BIAS_RADIUS_M,
  DETAILS_FIELD_MASK,
  FOOD_TYPES,
  LOCATE_FIELD_MASK,
  NEARBY_FIELD_MASK,
  NEARBY_RADIUS_M,
  NEARBY_TYPES,
  parseAutocomplete,
  parseNearby,
  parseRequest,
  placeToArea,
  placeToRestaurant,
  type AutocompleteResponse,
  type LatLng,
  type NearbyResponse,
  type PlaceDetails,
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
  const bias = near ? { locationBias: circle(near, BIAS_RADIUS_M) } : {};
  const call = (withTypes: boolean) =>
    fetch(`${GOOGLE}/places:autocomplete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey },
      body: JSON.stringify({
        input,
        sessionToken,
        ...bias,
        ...(withTypes ? { includedPrimaryTypes: FOOD_TYPES } : {}),
      }),
    });

  // Areas and addresses are any kind of place, so they skip the food filter.
  let res = await call(kind === 'food');
  // If Google ever rejects the type filter, fall back to an unfiltered search rather than failing.
  if (res.status === 400 && kind === 'food') res = await call(false);
  if (!res.ok) throw new Error(`Google autocomplete failed (${res.status}): ${await res.text()}`);
  return parseAutocomplete((await res.json()) as AutocompleteResponse);
}

async function googleNearby(apiKey: string, near: LatLng) {
  const res = await fetch(`${GOOGLE}/places:searchNearby`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': NEARBY_FIELD_MASK },
    body: JSON.stringify({
      includedTypes: NEARBY_TYPES,
      maxResultCount: 20,
      rankPreference: 'DISTANCE',
      locationRestriction: circle(near, NEARBY_RADIUS_M),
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
      return json({ places: await googleNearby(placesKey, request.near) });
    }
    if (request.action === 'locate') {
      return json({ area: await googleLocate(placesKey, request.placeId, request.sessionToken) });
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
    console.error(e);
    return json({ error: 'Restaurant search failed. Please try again.' }, 502);
  }
});
