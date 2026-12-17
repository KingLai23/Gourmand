import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

import type { LatLng } from '@/utils/geo';

/** The part of the world the maps show: the phone's location, or an address or area the user typed. */
export type MapArea = LatLng & { kind: 'me' | 'place'; label: string };

// Shared by the Home map, the Restaurants map and the review picker, so moving to an area in one
// carries over to the others. Lives for the app session; recent typed areas are saved.
let current: MapArea | null = null;
let recents: MapArea[] = [];
const listeners = new Set<() => void>();
const RECENTS_KEY = 'gourmand.recentAreas';
const MAX_RECENTS = 4;

const emit = () => listeners.forEach((l) => l());

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Moves every map to `area`. A typed place joins the recent areas; pass `remember: false` when the
 * app picks the place itself (Explore nearby), so recents stay what the user typed.
 */
export function setMapArea(area: MapArea | null, { remember = true }: { remember?: boolean } = {}) {
  current = area;
  if (remember && area?.kind === 'place') {
    recents = [area, ...recents.filter((r) => r.label !== area.label)].slice(0, MAX_RECENTS);
    AsyncStorage.setItem(RECENTS_KEY, JSON.stringify(recents)).catch(() => {});
  }
  emit();
}

export function useMapArea(): MapArea | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => current,
  );
}

let recentsLoaded = false;
function loadRecents() {
  if (recentsLoaded) return;
  recentsLoaded = true;
  AsyncStorage.getItem(RECENTS_KEY)
    .then((raw) => {
      const saved = raw ? (JSON.parse(raw) as MapArea[]) : [];
      if (Array.isArray(saved) && saved.length) {
        recents = saved.filter((a) => typeof a?.lat === 'number' && typeof a?.label === 'string');
        emit();
      }
    })
    .catch(() => {});
}

/** Areas the user typed before, newest first. */
export function useRecentAreas(): MapArea[] {
  useEffect(loadRecents, []);
  return useSyncExternalStore(
    subscribe,
    () => recents,
    () => recents,
  );
}
