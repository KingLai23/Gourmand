/**
 * Grouping map pins that would overlap on screen: pure maths on the visible region, so Jest can
 * test it and it needs no native code.
 */
import { distanceMeters, type LatLng, type Region } from '@/utils/geo';

/** Anything drawn as a pin: reviewed places carry a score, unreviewed ones null. */
export type MapPin = LatLng & { key: string; score: number | null };

/** Pins drawn as one: at the leader's spot, which is the best-scored member (or the first). */
export type PinGroup<T extends MapPin> = {
  key: string;
  lat: number;
  lng: number;
  members: T[];
  /** The best score among the members; null when none is reviewed. */
  best: number | null;
};

export type MapSize = { width: number; height: number };

/** Below this many screen points apart, two pins overlap enough to group. */
export const PIN_GROUP_GAP = 40;

/** Screen position of a point in the region, in points from the top left (flat, fine at city scale). */
function toScreen(p: LatLng, r: Region, size: MapSize) {
  return {
    x: ((p.lng - (r.longitude - r.longitudeDelta / 2)) / r.longitudeDelta) * size.width,
    y: ((r.latitude + r.latitudeDelta / 2 - p.lat) / r.latitudeDelta) * size.height,
  };
}

/**
 * Groups pins that would sit within `gap` screen points of a group's leader. Reviewed pins lead
 * first, best score first, so a good place is never hidden behind an unreviewed one. Pins whose key
 * is in `alone` (the selected one) always stay on their own.
 */
export function groupPins<T extends MapPin>(
  pins: T[],
  region: Region,
  size: MapSize,
  { gap = PIN_GROUP_GAP, alone = new Set<string>() }: { gap?: number; alone?: Set<string> } = {},
): PinGroup<T>[] {
  const ordered = [...pins].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  const groups: (PinGroup<T> & { x: number; y: number })[] = [];
  for (const pin of ordered) {
    const { x, y } = toScreen(pin, region, size);
    const home = alone.has(pin.key)
      ? undefined
      : groups.find((g) => !alone.has(g.key) && Math.hypot(g.x - x, g.y - y) < gap);
    if (home) {
      home.members.push(pin);
    } else {
      groups.push({ key: pin.key, lat: pin.lat, lng: pin.lng, members: [pin], best: pin.score, x, y });
    }
  }
  return groups.map(({ x: _x, y: _y, ...g }) => g);
}

/** Whether zooming in can't split a group: its members are all within a few metres (one building). */
export function isStacked(group: PinGroup<MapPin>, withinMeters = 25): boolean {
  return group.members.every((m) => distanceMeters(group, m) <= withinMeters);
}

/**
 * Spots on a small ring round `center`, one per member, `radius` screen points out, starting at
 * the top: for fanning out places in the same building, which zooming can never separate.
 */
export function fanOut(center: LatLng, count: number, region: Region, size: MapSize, radius = 44): LatLng[] {
  const latPerPoint = region.latitudeDelta / size.height;
  const lngPerPoint = region.longitudeDelta / size.width;
  // Keep neighbours on the ring at least a pin apart when there are many.
  const r = Math.max(radius, (count * 34) / (2 * Math.PI));
  return Array.from({ length: count }, (_, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / count;
    return {
      lat: center.lat - Math.sin(angle) * r * latPerPoint,
      lng: center.lng + Math.cos(angle) * r * lngPerPoint,
    };
  });
}

/**
 * Keys of the pins within `gap` screen points of any of `anchors` (the selected pins): pins a
 * selected sticker would cover, which the map shrinks to dots in place rather than move or hide.
 */
export function coveredBy(
  pins: MapPin[],
  anchors: LatLng[],
  region: Region,
  size: MapSize,
  gap = PIN_GROUP_GAP,
): Set<string> {
  const spots = anchors.map((a) => toScreen(a, region, size));
  return new Set(
    pins
      .filter((p) => {
        const { x, y } = toScreen(p, region, size);
        return spots.some((s) => Math.hypot(s.x - x, s.y - y) < gap);
      })
      .map((p) => p.key),
  );
}
