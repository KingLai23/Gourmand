/** Small map maths: no native APIs, so Jest can test it. */

export type LatLng = { lat: number; lng: number };

/** react-native-maps' region shape: a centre and how many degrees the map shows. */
export type Region = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

const EARTH_RADIUS_M = 6_371_000;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in metres. */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "120 m", "1.4 km", "12 km". */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  const km = meters / 1000;
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}

/** A region showing about `spanKm` from top to bottom around a point. */
export function regionAround(point: LatLng, spanKm = 3): Region {
  const latitudeDelta = spanKm / 111;
  const cos = Math.max(0.2, Math.cos(toRad(point.lat)));
  return {
    latitude: point.lat,
    longitude: point.lng,
    latitudeDelta,
    longitudeDelta: latitudeDelta / cos,
  };
}

/** Whether a point is inside the region's rectangle. */
export function inRegion(point: LatLng, r: Region): boolean {
  return (
    Math.abs(point.lat - r.latitude) <= r.latitudeDelta / 2 && Math.abs(point.lng - r.longitude) <= r.longitudeDelta / 2
  );
}

/**
 * A region that fits every point with some margin, or null with no points. One point gets the
 * default neighbourhood span.
 */
export function regionFitting(points: LatLng[], minSpanKm = 2): Region | null {
  if (points.length === 0) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const p of points) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLng = Math.min(minLng, p.lng);
    maxLng = Math.max(maxLng, p.lng);
  }
  const center = { lat: (minLat + maxLat) / 2, lng: (minLng + maxLng) / 2 };
  const min = regionAround(center, minSpanKm);
  return {
    latitude: center.lat,
    longitude: center.lng,
    latitudeDelta: Math.max(min.latitudeDelta, (maxLat - minLat) * 1.4),
    longitudeDelta: Math.max(min.longitudeDelta, (maxLng - minLng) * 1.4),
  };
}

/** Round a point to about 100 m, so small map nudges reuse cached results. */
export function roundPoint(p: LatLng, decimals = 3): LatLng {
  const f = 10 ** decimals;
  return { lat: Math.round(p.lat * f) / f, lng: Math.round(p.lng * f) / f };
}

/**
 * The radius for a nearby search that covers what a region shows: between half its width and half
 * its height, so a tall phone map isn't searched mostly off screen. Pins found outside the view
 * still show when you pan to them.
 */
export function searchRadiusFor(r: Region): number {
  const heightM = r.latitudeDelta * 111_000;
  const widthM = r.longitudeDelta * 111_000 * Math.cos(toRad(r.latitude));
  return Math.round((heightM + widthM) / 4);
}

/** Whether the map has moved far enough from `from` that a new nearby search is worth offering. */
export function movedFar(from: LatLng, to: Region): boolean {
  const spanM = to.latitudeDelta * 111_000;
  return distanceMeters(from, { lat: to.latitude, lng: to.longitude }) > Math.max(300, spanM * 0.25);
}

/** A nearby search that has been run: where, and how far around it. */
export type SearchedArea = { center: LatLng; radius: number };

/**
 * Whether an earlier search already covers what the map shows: one centred close enough that
 * `movedFar` wouldn't offer a new search, and wide enough for this zoom (at least half the radius a
 * search here would use). Zooming well out past a search offers a wider one.
 */
export function isSearched(view: Region, searches: SearchedArea[]): boolean {
  const needed = searchRadiusFor(view) / 2;
  return searches.some((s) => s.radius >= needed && !movedFar(s.center, view));
}
