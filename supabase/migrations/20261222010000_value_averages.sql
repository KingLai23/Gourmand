-- The average Value score, for the restaurant page's ratings card and the Top 10's number one (user
-- request 2026-12-22). Only reviews that rated Value count; null when none did.
--
-- Charts already saved, this week's included, stay as they are, without one. The next chart, on
-- Monday, is the first to have it. Value doesn't affect the ranking.

-- The same view as in 20261214015824_review_photos, with avg_value at the end (columns can only be
-- added there).
create or replace view public.restaurant_stats
with (security_invoker = true)
as
select
  r.id,
  r.google_place_id,
  r.name,
  r.address,
  r.city,
  r.lat,
  r.lng,
  round(avg(v.overall), 1)::float8    as avg_overall,
  round(avg(v.food), 1)::float8       as avg_food,
  round(avg(v.service), 1)::float8    as avg_service,
  round(avg(v.atmosphere), 1)::float8 as avg_atmosphere,
  count(*)::int                       as review_count,
  max(v.created_at)                   as last_reviewed_at,
  (array_agg(v.photo_paths[1] order by v.created_at desc)
     filter (where cardinality(v.photo_paths) > 0))[1] as cover_photo_path,
  round(avg(v.value), 1)::float8      as avg_value
from public.restaurants r
join public.reviews v on v.restaurant_id = r.id
group by r.id;

alter table public.top_rated_entries add column avg_value float8;

-- The same two functions as in 20261214220000_weekly_top_rated, with avg_value.
create or replace function public.save_top_rated_week(week date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  cutoff timestamptz := week::timestamp at time zone 'America/Toronto';
begin
  if extract(isodow from week) <> 1 then
    raise exception 'week must be a Monday, got %', week;
  end if;

  insert into public.top_rated_weeks (week_start) values (week)
  on conflict (week_start) do nothing;
  if not found then
    return; -- already saved
  end if;

  insert into public.top_rated_entries
    (week_start, restaurant_id, rank, avg_overall, avg_food, avg_service, avg_atmosphere, avg_value,
     review_count)
  select week, s.restaurant_id, s.position, s.avg_overall, s.avg_food, s.avg_service,
         s.avg_atmosphere, s.avg_value, s.review_count
  from (
    select a.*,
           row_number() over (
             order by a.avg_overall desc, a.review_count desc, a.last_reviewed_at desc, a.restaurant_id
           )::int as position
    from (
      select v.restaurant_id,
             round(avg(v.overall), 1)::float8    as avg_overall,
             round(avg(v.food), 1)::float8       as avg_food,
             round(avg(v.service), 1)::float8    as avg_service,
             round(avg(v.atmosphere), 1)::float8 as avg_atmosphere,
             round(avg(v.value), 1)::float8      as avg_value,
             count(*)::int                       as review_count,
             max(v.created_at)                   as last_reviewed_at
      from public.reviews v
      where v.created_at < cutoff
      group by v.restaurant_id
    ) a
  ) s
  where s.position <= 100;
end;
$$;

-- A new column in the result means dropping the function first, which also drops its grants: they
-- are given again below (signed-in people, and guests since 20261218000000_guest_read).
drop function public.weekly_top_rated(int);

create function public.weekly_top_rated(max_rank int default 10)
returns table (
  week_start            date,
  rank                  int,
  -- Null when the place wasn't in last week's chart.
  previous_rank         int,
  -- False when last week had nothing ranked, so nothing counts as new or moved.
  has_previous_chart    boolean,
  -- For the number one only: how many weeks in a row it has been number one, this week included.
  weeks_on_top          int,
  restaurant_id         uuid,
  name                  text,
  city                  text,
  lat                   float8,
  lng                   float8,
  cover_photo_path      text,
  avg_overall           float8,
  avg_food              float8,
  avg_service           float8,
  avg_atmosphere        float8,
  -- Null when no review of the place had a Value score, or the chart was saved before it existed.
  avg_value             float8,
  review_count          int
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  this_week date := public.chart_week_start(now());
  last_week date := this_week - 7;
  had_previous boolean;
  leader uuid;
  streak int := 0;
  week date;
begin
  perform public.save_missing_top_rated_weeks(last_week);

  had_previous := exists (select 1 from public.top_rated_entries e where e.week_start = last_week);

  -- Places are numbered by their order in each week's chart, so a deleted restaurant leaves no gap.
  select e.restaurant_id into leader
  from public.top_rated_entries e
  where e.week_start = this_week
  order by e.rank
  limit 1;

  week := this_week;
  while leader is not null and leader = (
    select e.restaurant_id from public.top_rated_entries e
    where e.week_start = week
    order by e.rank
    limit 1
  ) loop
    streak := streak + 1;
    week := week - 7;
  end loop;

  return query
  with this_chart as (
    select e.*, row_number() over (order by e.rank)::int as position
    from public.top_rated_entries e
    where e.week_start = this_week
  ),
  last_chart as (
    select e.restaurant_id, row_number() over (order by e.rank)::int as position
    from public.top_rated_entries e
    where e.week_start = last_week
  )
  select this_week,
         c.position,
         l.position,
         had_previous,
         case when c.position = 1 then streak end,
         c.restaurant_id,
         r.name,
         r.city,
         r.lat,
         r.lng,
         s.cover_photo_path,
         c.avg_overall,
         c.avg_food,
         c.avg_service,
         c.avg_atmosphere,
         c.avg_value,
         c.review_count
  from this_chart c
  join public.restaurants r on r.id = c.restaurant_id
  left join public.restaurant_stats s on s.id = c.restaurant_id
  left join last_chart l on l.restaurant_id = c.restaurant_id
  where c.position <= least(greatest(coalesce(max_rank, 10), 1), 100)
  order by c.position;
end;
$$;

revoke execute on function public.weekly_top_rated(int) from public;
grant execute on function public.weekly_top_rated(int) to authenticated, anon;
