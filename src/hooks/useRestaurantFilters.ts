import { useSyncExternalStore } from 'react';

import { DEFAULT_FILTERS, type RestaurantFilters } from '@/utils/restaurantFilters';

// Shared by the Restaurants tab and the Filters sheet (two separate screens). Lives for the
// app session; it starts from the defaults each time the app opens, and on sign-out
// (resetRestaurantFilters), so the next person to sign in doesn't inherit them.
let current: RestaurantFilters = DEFAULT_FILTERS;
const listeners = new Set<() => void>();

export function setRestaurantFilters(
  next: RestaurantFilters | ((prev: RestaurantFilters) => RestaurantFilters),
) {
  current = typeof next === 'function' ? next(current) : next;
  listeners.forEach((l) => l());
}

export function resetRestaurantFilters() {
  setRestaurantFilters(DEFAULT_FILTERS);
}

/** The current filters, outside React. */
export function getRestaurantFilters(): RestaurantFilters {
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRestaurantFilters(): RestaurantFilters {
  return useSyncExternalStore(subscribe, () => current, () => current);
}
