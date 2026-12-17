import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import { formatRating } from '@/utils/rating';
import { containsPattern } from '@/utils/search';

export type SortKey =
  | 'rating_desc'
  | 'rating_asc'
  | 'food'
  | 'service'
  | 'atmosphere'
  | 'nearest'
  | 'most_reviewed'
  | 'recent'
  | 'name';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** The sorts, in the order the Sort sheet lists them. `short` is the sort pill's label. */
export const SORT_OPTIONS: { value: SortKey; label: string; short: string; icon: IconName }[] = [
  { value: 'rating_desc', label: 'Top rated', short: 'Top rated', icon: 'trophy-outline' },
  { value: 'food', label: 'Best food', short: 'Best food', icon: 'restaurant-outline' },
  { value: 'service', label: 'Best service', short: 'Best service', icon: 'people-outline' },
  { value: 'atmosphere', label: 'Best atmosphere', short: 'Best atmosphere', icon: 'wine-outline' },
  { value: 'nearest', label: 'Nearest', short: 'Nearest', icon: 'navigate-outline' },
  { value: 'most_reviewed', label: 'Most reviewed', short: 'Most reviewed', icon: 'chatbubbles-outline' },
  { value: 'recent', label: 'Recently reviewed', short: 'Recent', icon: 'time-outline' },
  { value: 'name', label: 'Name (A–Z)', short: 'A–Z', icon: 'text-outline' },
  { value: 'rating_asc', label: 'Lowest rated', short: 'Lowest rated', icon: 'trending-down-outline' },
];

/** Whose reviews count: anyone's, the people you follow, or your own. */
export type ReviewedBy = 'anyone' | 'following' | 'me';

export type RestaurantFilters = {
  /** Name contains (the search box on the tab). */
  name: string;
  city: string | null;
  /** Minimum average scores; 0 means "any". */
  minOverall: number;
  minFood: number;
  minService: number;
  minAtmosphere: number;
  /** Minimum number of reviews; 1 means "any" (every listed restaurant has at least one). */
  minReviews: number;
  reviewedBy: ReviewedBy;
  sort: SortKey;
};

export const DEFAULT_FILTERS: RestaurantFilters = {
  name: '',
  city: null,
  minOverall: 0,
  minFood: 0,
  minService: 0,
  minAtmosphere: 0,
  minReviews: 1,
  reviewedBy: 'anyone',
  sort: 'rating_desc',
};

type StatsColumn =
  | 'avg_overall'
  | 'avg_food'
  | 'avg_service'
  | 'avg_atmosphere'
  | 'review_count'
  | 'last_reviewed_at'
  | 'name'
  | 'id';

/** Plain description of the database query, so it can be tested without a database. */
export type QueryPlan = {
  namePattern: string | null;
  city: string | null;
  atLeast: [StatsColumn, number][];
  /** Only places reviewed by these people ('anyone' = no restriction). */
  reviewedBy: ReviewedBy;
  order: { column: StatsColumn; ascending: boolean }[];
};

const desc = (column: StatsColumn) => ({ column, ascending: false });
const asc = (column: StatsColumn) => ({ column, ascending: true });

// Every sort ends with id so pages never overlap or skip rows when values tie.
const ORDERS: Record<SortKey, QueryPlan['order']> = {
  rating_desc: [desc('avg_overall'), desc('review_count'), asc('name'), asc('id')],
  rating_asc: [asc('avg_overall'), desc('review_count'), asc('name'), asc('id')],
  food: [desc('avg_food'), desc('avg_overall'), asc('name'), asc('id')],
  service: [desc('avg_service'), desc('avg_overall'), asc('name'), asc('id')],
  atmosphere: [desc('avg_atmosphere'), desc('avg_overall'), asc('name'), asc('id')],
  // Distance is worked out on the phone (useNearestRestaurants); this order only decides which
  // places come back if more than fit.
  nearest: [desc('avg_overall'), desc('review_count'), asc('name'), asc('id')],
  most_reviewed: [desc('review_count'), desc('avg_overall'), asc('name'), asc('id')],
  recent: [desc('last_reviewed_at'), asc('id')],
  name: [asc('name'), asc('id')],
};

export function buildQueryPlan(f: RestaurantFilters): QueryPlan {
  const atLeast: QueryPlan['atLeast'] = [];
  if (f.minOverall > 0) atLeast.push(['avg_overall', f.minOverall]);
  if (f.minFood > 0) atLeast.push(['avg_food', f.minFood]);
  if (f.minService > 0) atLeast.push(['avg_service', f.minService]);
  if (f.minAtmosphere > 0) atLeast.push(['avg_atmosphere', f.minAtmosphere]);
  if (f.minReviews > 1) atLeast.push(['review_count', f.minReviews]);
  return {
    namePattern: containsPattern(f.name),
    city: f.city,
    atLeast,
    reviewedBy: f.reviewedBy,
    order: ORDERS[f.sort],
  };
}

export type FilterChip = { key: keyof RestaurantFilters; label: string };

/** The filters that differ from the defaults, as removable chips (sort and name are shown elsewhere). */
export function activeFilterChips(f: RestaurantFilters): FilterChip[] {
  const chips: FilterChip[] = [];
  if (f.city) chips.push({ key: 'city', label: f.city });
  if (f.minOverall > 0) chips.push({ key: 'minOverall', label: `Overall ${formatRating(f.minOverall)}+` });
  if (f.minFood > 0) chips.push({ key: 'minFood', label: `Food ${formatRating(f.minFood)}+` });
  if (f.minService > 0) chips.push({ key: 'minService', label: `Service ${formatRating(f.minService)}+` });
  if (f.minAtmosphere > 0) {
    chips.push({ key: 'minAtmosphere', label: `Atmosphere ${formatRating(f.minAtmosphere)}+` });
  }
  if (f.minReviews > 1) chips.push({ key: 'minReviews', label: `${f.minReviews}+ reviews` });
  if (f.reviewedBy === 'following') chips.push({ key: 'reviewedBy', label: 'Reviewed by people you follow' });
  if (f.reviewedBy === 'me') chips.push({ key: 'reviewedBy', label: 'Reviewed by me' });
  return chips;
}

/** Reset one filter to its default (tapping a chip's ✕). */
export function clearFilter(f: RestaurantFilters, key: keyof RestaurantFilters): RestaurantFilters {
  return { ...f, [key]: DEFAULT_FILTERS[key] };
}

/**
 * Reset everything the Filters sheet sets (its Reset, the tab's Clear all and Clear filters). The
 * name search and the sort have their own controls on the tab, so they stay.
 */
export function resetFilters(f: RestaurantFilters): RestaurantFilters {
  return { ...DEFAULT_FILTERS, name: f.name, sort: f.sort };
}

export function sortShortLabel(sort: SortKey): string {
  return SORT_OPTIONS.find((o) => o.value === sort)?.short ?? '';
}

/** Which category score a list row should show for the current sort (null = overall). */
export function sortMetric(sort: SortKey): { column: 'avg_food' | 'avg_service' | 'avg_atmosphere'; label: string } | null {
  if (sort === 'food') return { column: 'avg_food', label: 'Food' };
  if (sort === 'service') return { column: 'avg_service', label: 'Service' };
  if (sort === 'atmosphere') return { column: 'avg_atmosphere', label: 'Atmosphere' };
  return null;
}

/** Sorts that rank places by a score, so the list numbers them like a chart. */
export function isRankedSort(sort: SortKey): boolean {
  return sort === 'rating_desc' || sort === 'food' || sort === 'service' || sort === 'atmosphere';
}

/**
 * Chart places for scores already sorted best first. Scores that look the same (one decimal)
 * share a place, and the next place skips ahead: 8.9, 8.4, 8.4, 7.0 → 1, 2, 2, 4.
 */
export function competitionRanks(scores: (number | null | undefined)[]): number[] {
  const shown = (v: number | null | undefined) => (v == null ? null : formatRating(v));
  const ranks: number[] = [];
  scores.forEach((v, i) => {
    ranks.push(i > 0 && shown(v) === shown(scores[i - 1]) ? ranks[i - 1] : i + 1);
  });
  return ranks;
}
