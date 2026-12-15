// Short names for database rows. Kept apart from db.ts, which `npm run db:types` overwrites.
import type { Database } from './db';

type PublicSchema = Database['public'];

export type Profile = PublicSchema['Tables']['profiles']['Row'];
export type Restaurant = PublicSchema['Tables']['restaurants']['Row'];
export type Review = PublicSchema['Tables']['reviews']['Row'];
export type RestaurantStats = PublicSchema['Views']['restaurant_stats']['Row'];
export type ReviewedCity = PublicSchema['Views']['reviewed_cities']['Row'];
export type Friendship = PublicSchema['Tables']['friendships']['Row'];
type WeeklyTopRatedRow = PublicSchema['Functions']['weekly_top_rated']['Returns'][number];
/**
 * One place in this week's chart (`weekly_top_rated()`). The type generator marks every column of
 * a function's result as non-null, so the ones that can be null are corrected here.
 */
export type ChartEntry = Omit<
  WeeklyTopRatedRow,
  'previous_rank' | 'weeks_on_top' | 'city' | 'lat' | 'lng' | 'cover_photo_path'
> & {
  /** Last week's place; null when it wasn't in last week's chart. */
  previous_rank: number | null;
  /** Number one only: weeks in a row at number one, this week included. */
  weeks_on_top: number | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  cover_photo_path: string | null;
};
/** The public part of a profile: what other people see. */
export type PublicProfile = Pick<Profile, 'id' | 'username' | 'avatar_url' | 'avatar_choice'>;
