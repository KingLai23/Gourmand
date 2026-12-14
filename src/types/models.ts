// Short names for database rows. Kept apart from db.ts, which `npm run db:types` overwrites.
import type { Database } from './db';

type PublicSchema = Database['public'];

export type Profile = PublicSchema['Tables']['profiles']['Row'];
export type Restaurant = PublicSchema['Tables']['restaurants']['Row'];
export type Review = PublicSchema['Tables']['reviews']['Row'];
export type RestaurantStats = PublicSchema['Views']['restaurant_stats']['Row'];
export type ReviewedCity = PublicSchema['Views']['reviewed_cities']['Row'];
export type Friendship = PublicSchema['Tables']['friendships']['Row'];
/** The public part of a profile: what other people see. */
export type PublicProfile = Pick<Profile, 'id' | 'username' | 'avatar_url'>;
