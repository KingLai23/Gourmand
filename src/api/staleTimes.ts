/**
 * How long data that rarely changes (friends, profiles, the reviewed cities) counts as fresh before
 * a screen refetches it; everything else uses the 30 seconds set in the root layout. Changes made in
 * this app invalidate these at once, and pull-to-refresh always refetches, so the wait only applies
 * to changes made by other people.
 */
export const RARELY_CHANGES = 5 * 60_000;
