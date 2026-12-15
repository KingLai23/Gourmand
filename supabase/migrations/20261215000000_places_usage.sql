-- Daily limits on the places Edge Function's calls to Google.
--
-- Every call the function makes to Google Places costs money, and anyone with a Google account can
-- sign in, so a script could run up the bill. Before each call the function asks
-- take_places_call() whether the user may make it; a refused call never reaches Google. There are
-- two limits, both set by the function (DAILY_LIMITS and GLOBAL_DAILY_LIMITS in its lib.ts):
--   * per user, per action (autocomplete, details, locate, nearby), per day;
--   * all users together, per day, for each kind of Google charge (details and locate are both
--     Place Details, so they share one), so many accounts can't add up past Google's free allowance.
-- A day is a calendar day in Toronto time, like the weekly chart.
--
-- places_usage holds one row per user, day and action with the number of calls let through. Only
-- the Edge Function uses it, with the service role; the app can neither read nor write it. Rows
-- older than a week are deleted as new calls come in.

create table public.places_usage (
  user_id  uuid not null references auth.users (id) on delete cascade,
  day      date not null,
  action   text not null
           constraint places_usage_action check (action in ('autocomplete', 'details', 'locate', 'nearby')),
  calls    int not null check (calls >= 0),
  primary key (user_id, day, action)
);

create index places_usage_day on public.places_usage (day);

-- RLS on with no policies, and no grants: the API can't reach the table even if a grant is added
-- later. The service role bypasses RLS.
alter table public.places_usage enable row level security;
revoke all on public.places_usage from anon, authenticated;

-- Count one call for the user if both limits allow it. Answers 'ok' (counted, go ahead),
-- 'user_limit' or 'global_limit' (not counted, don't call Google).
create function public.take_places_call(
  p_user uuid,
  p_action text,
  p_user_limit int,
  p_global_actions text[],
  p_global_limit int
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'America/Toronto')::date;
  used_today bigint;
  counted int;
begin
  -- One caller at a time per day, so two calls at the same moment can't both slip under the
  -- global limit. Each call holds it only for a few row updates.
  perform pg_advisory_xact_lock(hashtext('places_usage'), (today - date '2000-01-01'));

  select coalesce(sum(calls), 0) into used_today
  from public.places_usage
  where day = today and action = any (p_global_actions);
  if used_today >= p_global_limit then
    return 'global_limit';
  end if;

  -- The update only happens under the user's limit; at the limit no row comes back.
  insert into public.places_usage as u (user_id, day, action, calls)
  values (p_user, today, p_action, 1)
  on conflict (user_id, day, action) do update
    set calls = u.calls + 1
    where u.calls < p_user_limit
  returning u.calls into counted;

  if counted is null then
    return 'user_limit';
  end if;

  delete from public.places_usage where day < today - 7;
  return 'ok';
end;
$$;

revoke execute on function public.take_places_call(uuid, text, int, text[], int) from public, anon, authenticated;
grant execute on function public.take_places_call(uuid, text, int, text[], int) to service_role;
