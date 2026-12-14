-- Foodie: initial schema.
-- Tables: profiles (one per Google user), restaurants (one per Google Place), reviews.
-- Views:  restaurant_stats (only restaurants with ≥1 review), reviewed_cities.
-- Every signed-in user can read everything; users can only change their own profile and reviews.
-- Restaurants are written only by the `places` Edge Function (service role), using data from Google.

create extension if not exists pg_trgm with schema extensions;

-- ─────────────────────────────────────────────────────────────
-- Tables
-- ─────────────────────────────────────────────────────────────

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text not null
              constraint username_format check (username ~ '^[A-Za-z0-9_.]{3,20}$'),
  avatar_url  text,
  created_at  timestamptz not null default now()
);

-- Usernames are unique regardless of case ("Sam" and "sam" can't both exist).
create unique index profiles_username_lower_key on public.profiles (lower(username));

create table public.restaurants (
  id               uuid primary key default gen_random_uuid(),
  google_place_id  text not null unique,
  name             text not null check (char_length(trim(name)) > 0),
  address          text,
  city             text,
  lat              double precision check (lat between -90 and 90),
  lng              double precision check (lng between -180 and 180),
  created_at       timestamptz not null default now()
);

create index restaurants_name_trgm_idx on public.restaurants using gin (name extensions.gin_trgm_ops);
create index restaurants_city_lower_idx on public.restaurants (lower(city));

create table public.reviews (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  restaurant_id  uuid not null references public.restaurants (id) on delete cascade,
  overall        numeric(3,1) not null check (overall    between 0 and 10),
  food           numeric(3,1) not null check (food       between 0 and 10),
  service        numeric(3,1) not null check (service    between 0 and 10),
  atmosphere     numeric(3,1) not null check (atmosphere between 0 and 10),
  body           varchar(300),
  visited_on     date not null default current_date
                 check (visited_on <= current_date + 1), -- +1 day of slack for time zones
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  -- One review per user per restaurant; revisits edit the existing review.
  constraint reviews_one_per_user unique (user_id, restaurant_id)
);

create index reviews_restaurant_id_idx on public.reviews (restaurant_id);
create index reviews_created_at_idx on public.reviews (created_at desc);

-- ─────────────────────────────────────────────────────────────
-- Triggers
-- ─────────────────────────────────────────────────────────────

-- Keep reviews.updated_at current, and store blank review text as null.
create function public.reviews_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.body := nullif(trim(new.body), '');
  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create trigger reviews_before_write
  before insert or update on public.reviews
  for each row execute function public.reviews_before_write();

-- Create a profile when someone signs in for the first time.
-- Default username: first name from Google (letters, digits, _ and . only) + 4 random digits, e.g. "Sam4821".
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base      text;
  candidate text;
  attempts  int := 0;
begin
  base := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(new.email, '@', 1),
    ''
  );
  base := left(regexp_replace(split_part(trim(base), ' ', 1), '[^A-Za-z0-9_.]', '', 'g'), 15);
  if char_length(base) < 3 then
    base := 'foodie';
  end if;

  loop
    candidate := base || lpad(floor(random() * 10000)::int::text, 4, '0');
    exit when not exists (
      select 1 from public.profiles p where lower(p.username) = lower(candidate)
    );
    attempts := attempts + 1;
    if attempts >= 20 then
      -- Practically unreachable; fall back to part of the user id.
      candidate := base || substr(replace(new.id::text, '-', ''), 1, 4);
      exit;
    end if;
  end loop;

  insert into public.profiles (id, username, avatar_url)
  values (
    new.id,
    candidate,
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- Views (security_invoker: the caller's row-level security applies)
-- ─────────────────────────────────────────────────────────────

-- Inner join: restaurants with no reviews never appear.
create view public.restaurant_stats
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
  max(v.created_at)                   as last_reviewed_at
from public.restaurants r
join public.reviews v on v.restaurant_id = r.id
group by r.id;

-- Cities for the Restaurants filter, with how many reviewed restaurants each has.
create view public.reviewed_cities
with (security_invoker = true)
as
select city, count(*)::int as restaurant_count
from public.restaurant_stats
where city is not null and city <> ''
group by city
order by city;

-- ─────────────────────────────────────────────────────────────
-- Privileges and row-level security
-- ─────────────────────────────────────────────────────────────

-- Nothing is public: signed-out (anon) clients can't read or write anything.
revoke all on public.profiles, public.restaurants, public.reviews from anon;
revoke all on public.restaurant_stats, public.reviewed_cities from anon;

-- Signed-in users: profiles and restaurants are read-only except the columns granted below.
revoke insert, update, delete on public.profiles from authenticated;
revoke insert, update, delete on public.restaurants from authenticated;
grant update (username, avatar_url) on public.profiles to authenticated;

-- Reviews: insert any column; update only the review content (never owner or restaurant).
revoke update on public.reviews from authenticated;
grant update (overall, food, service, atmosphere, body, visited_on) on public.reviews to authenticated;

alter table public.profiles    enable row level security;
alter table public.restaurants enable row level security;
alter table public.reviews     enable row level security;

create policy "Signed-in users can read profiles"
  on public.profiles for select to authenticated
  using (true);

create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Signed-in users can read restaurants"
  on public.restaurants for select to authenticated
  using (true);

create policy "Signed-in users can read reviews"
  on public.reviews for select to authenticated
  using (true);

create policy "Users can create their own reviews"
  on public.reviews for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own reviews"
  on public.reviews for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own reviews"
  on public.reviews for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Trigger functions aren't meant to be called directly.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.reviews_before_write() from public, anon, authenticated;
