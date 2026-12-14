import { formatRating } from '@/utils/rating';
import { containsPattern } from '@/utils/search';

export type SortKey =
  | 'rating_desc'
  | 'rating_asc'
  | 'food'
  | 'service'
  | 'atmosphere'
  | 'most_reviewed'
  | 'recent'
  | 'name';

export const SORT_OPTIONS: { value: SortKey; label: string; short: string }[] = [
  { value: 'rating_desc', label: 'Rating: highest first', short: 'highest rated first' },
  { value: 'rating_asc', label: 'Rating: lowest first', short: 'lowest rated first' },
  { value: 'food', label: 'Best food', short: 'best food first' },
  { value: 'service', label: 'Best service', short: 'best service first' },
  { value: 'atmosphere', label: 'Best atmosphere', short: 'best atmosphere first' },
  { value: 'most_reviewed', label: 'Most reviewed', short: 'most reviewed first' },
  { value: 'recent', label: 'Recently reviewed', short: 'recently reviewed first' },
  { value: 'name', label: 'Name (A–Z)', short: 'A–Z' },
];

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
  reviewedBy: 'anyone' | 'me';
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
  onlyMine: boolean;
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
    onlyMine: f.reviewedBy === 'me',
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
  if (f.reviewedBy === 'me') chips.push({ key: 'reviewedBy', label: 'Reviewed by me' });
  return chips;
}

/** Reset one filter to its default (tapping a chip's ✕). */
export function clearFilter(f: RestaurantFilters, key: keyof RestaurantFilters): RestaurantFilters {
  return { ...f, [key]: DEFAULT_FILTERS[key] };
}

/** Reset everything in the Filters sheet, keeping the name search. */
export function resetFilters(f: RestaurantFilters): RestaurantFilters {
  return { ...DEFAULT_FILTERS, name: f.name };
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
