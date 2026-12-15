import { useSyncExternalStore } from 'react';

/** Screens that switch between a list and a map. */
export type MapViewScreen = 'home' | 'restaurants';

// Whether each screen shows its map, kept outside the screen so the choice survives the screen
// being rebuilt (for example while the Filters sheet is open over the Restaurants map). Lives for
// the app session; every screen starts on its list when the app opens.
const showing: Record<MapViewScreen, boolean> = { home: false, restaurants: false };
const listeners = new Set<() => void>();

export function setShowMap(screen: MapViewScreen, show: boolean) {
  if (showing[screen] === show) return;
  showing[screen] = show;
  listeners.forEach((l) => l());
}

/** Whether a screen shows its map, outside React. */
export function getShowMap(screen: MapViewScreen): boolean {
  return showing[screen];
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether this screen shows its map, and a setter that outlives the screen. */
export function useMapView(screen: MapViewScreen): [boolean, (show: boolean) => void] {
  const show = useSyncExternalStore(subscribe, () => showing[screen], () => showing[screen]);
  return [show, (next) => setShowMap(screen, next)];
}
