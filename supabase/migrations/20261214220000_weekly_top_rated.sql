-- The weekly Top 10 on Home.
--
-- Home's "Top rated this week" is a chart, like a music chart: it is fixed for the week and moves
-- on Monday. Each week's chart ranks every reviewed restaurant on the reviews written before that
-- Monday 00:00 (Toronto time), so a review written today counts from next Monday's chart on.
-- Comparing a week with the one before gives each place its movement (up 2, down 1, new) and the
-- number one its run of weeks on top.
--
-- Charts are saved in two tables the app can't read or write directly:
--   * top_rated_weeks: one row per saved week, even a week with nothing to rank, so the week
--     isn't worked out again;
--   * top_rated_entries: that week's top 100.
-- Once saved, a week's chart doesn't change when reviews are later edited or deleted. A deleted
-- restaurant drops out of every chart; the places below it move up a place when charts are read.
--
-- The app reads the chart through weekly_top_rated(). It saves any weeks that are missing up to the
-- current one first, so no scheduled job is needed: the first reader after Monday 00:00 saves the
-- new chart. The tables are filled back to the week of the first review (at most a year) when
-- this migration runs, so movement shows from the first day.
--
-- Ranking matches the old Top rated list: highest average overall score first, then more reviews,
-- then the most recently reviewed, then the restaurant id so ties always come out the same way.

create table public.top_rated_weeks (
  week_start  date primary key
              constraint week_start_is_monday check (extract(isodow from week_start) = 1),
  taken_at    timestamptz not null default now()
);

create table public.top_rated_entries (
  week_start      date not null references public.top_rated_weeks (week_start) on delete cascade,
  restaurant_id   uuid not null references public.restaurants (id) on delete cascade,
  rank            int not null check (rank between 1 and 100),
  avg_overall     float8 not null,
  avg_food        float8 not null,
  avg_service     float8 not null,
  avg_atmosphere  float8 not null,
  review_count    int not null check (review_count > 0),
  primary key (week_start, restaurant_id),
  unique (week_start, rank)
);

create index top_rated_entries_restaurant_idx on public.top_rated_entries (restaurant_id);

-- Only the functions below touch these tables. RLS with no policies blocks direct reads and writes
-- through the API even if a grant is added later.
alter table public.top_rated_weeks   enable row level security;
alter table public.top_rated_entries enable row level security;
revoke all on public.top_rated_weeks, public.top_rated_entries from anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- The Monday a chart week starts on, in Toronto time.
-- ─────────────────────────────────────────────────────────────
create function public.chart_week_start(moment timestamptz)
returns date
language sql
stable
set search_path = ''
as $$
  select (date_trunc('week', moment at time zone 'America/Toronto'))::date;
$$;

-- ─────────────────────────────────────────────────────────────
-- Save one week's chart, unless it is already saved. Internal: not callable through the API.
-- ─────────────────────────────────────────────────────────────
create function public.save_top_rated_week(week date)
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
    (week_start, restaurant_id, rank, avg_overall, avg_food, avg_service, avg_atmosphere, review_count)
  select week, s.restaurant_id, s.position, s.avg_overall, s.avg_food, s.avg_service,
         s.avg_atmosphere, s.review_count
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

revoke execute on function public.save_top_rated_week(date) from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- Save every missing week from the last saved one (or `first_week`) up to the current week.
-- Internal: not callable through the API.
-- ─────────────────────────────────────────────────────────────
create function public.save_missing_top_rated_weeks(first_week date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  this_week date := public.chart_week_start(now());
  week date;
begin
  if exists (select 1 from public.top_rated_weeks w where w.week_start = this_week) then
    return;
  end if;

  -- One saver at a time; anyone else waits here and then finds the weeks saved.
  perform pg_advisory_xact_lock(hashtext('public.top_rated_weeks'));

  select coalesce(max(w.week_start) + 7, first_week) into week from public.top_rated_weeks w;
  -- Never more than a year of weeks in one go.
  week := greatest(week, this_week - 52 * 7);
  while week <= this_week loop
    perform public.save_top_rated_week(week);
    week := week + 7;
  end loop;
end;
$$;

revoke execute on function public.save_missing_top_rated_weeks(date) from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- This week's chart for the app: the top `max_rank` places with last week's place, the number
-- one's weeks on top, and the restaurant's name, city, position and cover photo as they are now.
-- Scores are the chart's, frozen for the week.
-- ─────────────────────────────────────────────────────────────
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
         c.review_count
  from this_chart c
  join public.restaurants r on r.id = c.restaurant_id
  left join public.restaurant_stats s on s.id = c.restaurant_id
  left join last_chart l on l.restaurant_id = c.restaurant_id
  where c.position <= least(greatest(coalesce(max_rank, 10), 1), 100)
  order by c.position;
end;
$$;

revoke execute on function public.weekly_top_rated(int) from public, anon;
grant execute on function public.weekly_top_rated(int) to authenticated;

-- Fill the charts back to the week of the first review.
select public.save_missing_top_rated_weeks(
  coalesce(
    (select public.chart_week_start(min(v.created_at)) from public.reviews v),
    public.chart_week_start(now()) - 7
  )
);
