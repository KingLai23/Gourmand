import { useSyncExternalStore } from 'react';

import { DEFAULT_FILTERS, type RestaurantFilters } from '@/utils/restaurantFilters';

// Shared by the Restaurants tab and the Filters sheet (two separate screens). Lives for the
// app session; it starts from the defaults each time the app opens.
let current: RestaurantFilters = DEFAULT_FILTERS;
const listeners = new Set<() => void>();

export function setRestaurantFilters(
  next: RestaurantFilters | ((prev: RestaurantFilters) => RestaurantFilters),
) {
  current = typeof next === 'function' ? next(current) : next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRestaurantFilters(): RestaurantFilters {
  return useSyncExternalStore(subscribe, () => current, () => current);
}
