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
  const label = [place.name, place.address].filter(Boolean).join(', ');
  const hasCoords = place.lat != null && place.lng != null;

  if (platform === 'ios') {
    const params = new URLSearchParams({ q: place.name });
    if (hasCoords) params.set('ll', `${place.lat},${place.lng}`);
    else if (place.address) params.set('address', place.address);
    return `https://maps.apple.com/?${params.toString()}`;
  }

  const params = new URLSearchParams({ api: '1', query: label });
  // Demo restaurants have made-up ids ("demo:…") that Google wouldn't recognize.
  if (!place.google_place_id.startsWith('demo:')) params.set('query_place_id', place.google_place_id);
  return `https://www.google.com/maps/search/?${params.toString()}`;
}
