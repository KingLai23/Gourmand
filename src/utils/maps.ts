type Place = {
  name: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  google_place_id: string;
};

/**
 * A link that opens the restaurant in the phone's maps app: Apple Maps on iOS, Google Maps
 * elsewhere (it opens the Google Maps app when installed, otherwise the browser).
 */
export function mapsUrl(place: Place, platform: 'ios' | 'android' | string): string {
  const hasCoords = place.lat != null && place.lng != null;

  if (platform === 'ios') {
    const params = new URLSearchParams({ q: place.name });
    if (hasCoords) params.set('ll', `${place.lat},${place.lng}`);
    else if (place.address) params.set('address', place.address);
    return `https://maps.apple.com/?${params.toString()}`;
  }

  return googleMapsUrl(place);
}

/** The restaurant on Google Maps, on every platform (the app when installed, otherwise the browser). */
export function googleMapsUrl(place: Place): string {
  const label = [place.name, place.address].filter(Boolean).join(', ');
  const params = new URLSearchParams({ api: '1', query: label });
  // Demo restaurants have made-up ids ("demo:…") that Google wouldn't recognize.
  if (!place.google_place_id.startsWith('demo:')) params.set('query_place_id', place.google_place_id);
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

/** How many people rated a place on Google, short enough for a chip: 87, 1.2k, 12k, 1.2M. */
export function compactCount(n: number): string {
  if (n < 1000) return String(n);
  const [value, unit] = n < 1_000_000 ? [n / 1000, 'k'] : [n / 1_000_000, 'M'];
  // One decimal below 10 (1.2k), none above (12k); never a trailing ".0".
  const shown = value < 10 ? Math.floor(value * 10) / 10 : Math.floor(value);
  return `${shown}${unit}`;
}

