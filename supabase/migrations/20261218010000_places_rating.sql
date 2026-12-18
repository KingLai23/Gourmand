-- The places function's "rating" action (the restaurant page's Google chip) is counted like the
-- others, under its own daily limits (DAILY_LIMITS and GLOBAL_DAILY_LIMITS in the function's lib.ts).
alter table public.places_usage drop constraint places_usage_action;
alter table public.places_usage
  add constraint places_usage_action check (action in ('autocomplete', 'details', 'locate', 'nearby', 'rating'));
