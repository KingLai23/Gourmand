-- Gourmand database smoke test. Needs the migration and seed.sql applied.
-- Run in the Supabase SQL editor (or `npx supabase db query --linked -f supabase/tests/smoke_test.sql`).
-- Everything runs in one transaction that is rolled back, so no data changes.
-- Any failed check raises an error naming it; reaching the last line means all checks passed.

begin;

-- ── As the database owner: set-up that normal users can't do ──────────────
-- A restaurant with no reviews, which must not appear in restaurant_stats.
insert into public.restaurants (id, google_place_id, name, city)
values ('a0000000-0000-4000-8000-0000000000ff', 'demo:no-reviews', 'Unreviewed Place', 'Toronto');

-- A new Google sign-up gets a profile with a sanitized default username.
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data,
                        confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', 'e0000000-0000-4000-8000-000000000001',
        'authenticated', 'authenticated', 'new@test.foodie.invalid',
        '{"full_name":"José Álvarez-Smith","picture":"https://lh3.googleusercontent.com/a/test123=s96-c"}',
        '', '', '', ''),
       -- A sign-up whose picture isn't a Google photo (e.g. set through email sign-up metadata).
       ('00000000-0000-0000-0000-000000000000', 'e0000000-0000-4000-8000-000000000002',
        'authenticated', 'authenticated', 'pixel@test.foodie.invalid',
        '{"full_name":"Pixel Person","avatar_url":"https://tracker.example.com/p.gif"}', '', '', '', '');

-- Value averages count only the reviews that rated it, in the stats and in a saved chart. Uses next
-- week's chart, then puts everything back.
do $$
declare
  place uuid := 'a0000000-0000-4000-8000-000000000001';
  next_week date := public.chart_week_start(now()) + 7;
  got float8;
begin
  if (select avg_value from public.restaurant_stats where id = place) is not null then
    raise exception 'FAIL: avg_value set with no Value scores';
  end if;
  update public.reviews set value = 6.4
   where id = (select id from public.reviews where restaurant_id = place order by id limit 1);
  select avg_value into got from public.restaurant_stats where id = place;
  if got is distinct from 6.4 then raise exception 'FAIL: restaurant_stats avg_value is %', got; end if;

  perform public.save_top_rated_week(next_week);
  select avg_value into got from public.top_rated_entries where week_start = next_week and restaurant_id = place;
  if got is distinct from 6.4 then raise exception 'FAIL: chart avg_value is %', got; end if;
  delete from public.top_rated_weeks where week_start = next_week;
  update public.reviews set value = null where restaurant_id = place;
  raise notice 'PASS: Value averages in the stats and the weekly chart';
end $$;

do $$
declare p record;
begin
  select * into p from public.profiles where id = 'e0000000-0000-4000-8000-000000000001';
  if p is null then raise exception 'FAIL: no profile created on sign-up'; end if;
  if p.username !~ '^Jos[0-9]{4}$' then raise exception 'FAIL: unexpected default username %', p.username; end if;
  if p.avatar_url is distinct from 'https://lh3.googleusercontent.com/a/test123=s96-c' then
    raise exception 'FAIL: Google avatar not copied';
  end if;
  raise notice 'PASS: profile created on sign-up (%)', p.username;

  select * into p from public.profiles where id = 'e0000000-0000-4000-8000-000000000002';
  if p is null then raise exception 'FAIL: sign-up with a non-Google picture failed'; end if;
  if p.avatar_url is not null then raise exception 'FAIL: non-Google avatar kept: %', p.avatar_url; end if;
  raise notice 'PASS: non-Google avatar dropped on sign-up';

  -- The constraint holds even for writers that bypass column privileges.
  begin
    update public.profiles set avatar_url = 'https://tracker.example.com/p.gif'
     where id = 'e0000000-0000-4000-8000-000000000001';
    raise exception 'FAIL: non-Google avatar_url stored';
  exception when check_violation then raise notice 'PASS: non-Google avatar_url rejected';
  end;
  begin
    update public.profiles set avatar_url = 'https://script.googleusercontent.com/x'
     where id = 'e0000000-0000-4000-8000-000000000001';
    raise exception 'FAIL: non-photo googleusercontent host accepted';
  exception when check_violation then raise notice 'PASS: non-photo googleusercontent host rejected';
  end;
end $$;

-- Photo uploads are capped at 2 MB (the app's JPEGs are typically 300-600 KB).
do $$
begin
  if (select file_size_limit from storage.buckets where id = 'review-photos') <> 2097152 then
    raise exception 'FAIL: review-photos size limit is not 2 MB';
  end if;
  raise notice 'PASS: review-photos size limit is 2 MB';
end $$;

-- Daily limits on the places function's calls to Google (take_places_call).
do $$
declare
  me constant uuid := 'e0000000-0000-4000-8000-000000000001';
  other constant uuid := 'e0000000-0000-4000-8000-000000000002';
  today date := (now() at time zone 'America/Toronto')::date;
  v text;
  n int;
begin
  -- An old row, which the next allowed call must clean up.
  insert into public.places_usage (user_id, day, action, calls) values (me, today - 8, 'details', 9);

  for i in 1..3 loop
    v := public.take_places_call(me, 'autocomplete', 3, array['autocomplete'], 1000);
    if v <> 'ok' then raise exception 'FAIL: call % under the user limit answered %', i, v; end if;
  end loop;
  v := public.take_places_call(me, 'autocomplete', 3, array['autocomplete'], 1000);
  if v <> 'user_limit' then raise exception 'FAIL: call over the user limit answered %', v; end if;
  select calls into n from public.places_usage where user_id = me and day = today and action = 'autocomplete';
  if n <> 3 then raise exception 'FAIL: a refused call was counted (% calls)', n; end if;
  raise notice 'PASS: user limit refuses the call after the limit, without counting it';

  if public.take_places_call(me, 'details', 3, array['details', 'locate'], 1000) <> 'ok' then
    raise exception 'FAIL: another action shares the autocomplete limit';
  end if;
  if public.take_places_call(other, 'autocomplete', 3, array['autocomplete'], 1000) <> 'ok' then
    raise exception 'FAIL: another user shares the limit';
  end if;
  raise notice 'PASS: limits are per user and per action';

  if exists (select 1 from public.places_usage where day < today - 7) then
    raise exception 'FAIL: rows older than a week were kept';
  end if;
  raise notice 'PASS: old usage rows are deleted';

  -- Autocomplete so far today: 3 by me and 1 by other, plus any real calls (on the live database).
  -- A global limit of that many refuses everyone, whichever user calls; other kinds of call aren't
  -- counted toward it.
  select coalesce(sum(calls), 0) into n from public.places_usage where day = today and action = 'autocomplete';
  v := public.take_places_call(other, 'autocomplete', 100, array['autocomplete'], n);
  if v <> 'global_limit' then raise exception 'FAIL: call over the global limit answered %', v; end if;
  if public.take_places_call(other, 'autocomplete', 100, array['autocomplete'], n + 1) <> 'ok' then
    raise exception 'FAIL: call under the global limit refused';
  end if;
  raise notice 'PASS: global limit counts every user''s calls';

  -- details (1 so far, by me) and locate share one global limit.
  v := public.take_places_call(other, 'locate', 100, array['details', 'locate'], 1);
  if v <> 'global_limit' then raise exception 'FAIL: locate ignored the shared Place Details limit (%)', v; end if;
  select coalesce(sum(calls), 0) into n from public.places_usage where day = today and action = 'nearby';
  if public.take_places_call(other, 'nearby', 100, array['nearby'], n + 1) <> 'ok' then
    raise exception 'FAIL: nearby counted other kinds of call toward its global limit';
  end if;
  raise notice 'PASS: global limits are per kind of Google charge';

  -- The rating chip's lookups are counted too, under their own limit.
  select coalesce(sum(calls), 0) into n from public.places_usage where day = today and action = 'rating';
  if public.take_places_call(me, 'rating', 10, array['rating'], n + 1) <> 'ok' then
    raise exception 'FAIL: a rating lookup could not be counted';
  end if;
  if public.take_places_call(other, 'rating', 10, array['rating'], n + 1) <> 'global_limit' then
    raise exception 'FAIL: rating lookups ignored their global limit';
  end if;
  raise notice 'PASS: rating lookups have their own limit';
end $$;

-- A follow between two other people (theo follows priya), which maya must not be able to see.
insert into public.follows (follower_id, followee_id, status, accepted_at)
values ('d0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000003', 'accepted', now());

-- Someone else's watchlist, which maya must not be able to see.
insert into public.watchlist (user_id, restaurant_id)
values ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000010');
-- Watchlists between people who follow each other: theo has asked to follow maya (she accepts
-- later), and theo also watches the Copper Ladle; priya watches a place and never follows maya.
insert into public.follows (follower_id, followee_id)
values ('d0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001');
insert into public.watchlist (user_id, restaurant_id)
values ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001'),
       ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000003');

-- ── As demo user maya_eats ────────────────────────────────────────────────
select set_config('request.jwt.claims',
  '{"sub":"d0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

do $$
declare
  s record;
  n int;
  new_id uuid;
begin
  -- Stats view: averages rounded to 1 decimal, unreviewed restaurants hidden.
  select * into s from public.restaurant_stats where id = 'a0000000-0000-4000-8000-000000000001';
  if s.avg_overall <> 8.9 or s.review_count <> 3 then
    raise exception 'FAIL: Copper Ladle stats wrong (avg %, count %)', s.avg_overall, s.review_count;
  end if;
  if exists (select 1 from public.restaurant_stats where id = 'a0000000-0000-4000-8000-0000000000ff') then
    raise exception 'FAIL: restaurant with no reviews appears in restaurant_stats';
  end if;
  if not exists (select 1 from public.reviewed_cities where city = 'Kingston') then
    raise exception 'FAIL: reviewed_cities missing Kingston';
  end if;
  raise notice 'PASS: restaurant_stats and reviewed_cities';

  -- Ratings must be 0–10.
  begin
    insert into public.reviews (restaurant_id, overall, food, service, atmosphere)
    values ('a0000000-0000-4000-8000-000000000005', 10.5, 5, 5, 5);
    raise exception 'FAIL: rating 10.5 accepted';
  exception when check_violation then raise notice 'PASS: rating 10.5 rejected';
  end;
  begin
    insert into public.reviews (restaurant_id, overall, food, service, atmosphere)
    values ('a0000000-0000-4000-8000-000000000005', 5, -0.1, 5, 5);
    raise exception 'FAIL: rating -0.1 accepted';
  exception when check_violation then raise notice 'PASS: rating -0.1 rejected';
  end;

  -- Review text is capped at 500 characters.
  begin
    insert into public.reviews (restaurant_id, overall, food, service, atmosphere, body)
    values ('a0000000-0000-4000-8000-000000000005', 5, 5, 5, 5, repeat('x', 501));
    raise exception 'FAIL: 501-character review accepted';
  exception when string_data_right_truncation then raise notice 'PASS: 501-character review rejected';
  end;

  -- A valid review: user_id defaults to the signed-in user, 8.25 is stored as 8.3, blank body becomes null.
  insert into public.reviews (restaurant_id, overall, food, service, atmosphere, body)
  values ('a0000000-0000-4000-8000-000000000005', 8.25, 8, 7.5, 9, '   ')
  returning id into new_id;
  select * into s from public.reviews where id = new_id;
  if s.user_id <> 'd0000000-0000-4000-8000-000000000001' then raise exception 'FAIL: user_id not defaulted'; end if;
  if s.overall <> 8.3 then raise exception 'FAIL: 8.25 stored as %', s.overall; end if;
  if s.body is not null then raise exception 'FAIL: blank body not stored as null'; end if;
  if s.created_at <> now() or s.updated_at <> now() then
    raise exception 'FAIL: new review timestamps not set by the database (%, %)', s.created_at, s.updated_at;
  end if;
  raise notice 'PASS: valid review created';

  -- Value can be left out (reviews from before it existed), and is otherwise 0-10 like the rest.
  if s.value is not null then raise exception 'FAIL: value not null when left out'; end if;
  update public.reviews set value = 7.25 where id = new_id;
  select * into s from public.reviews where id = new_id;
  if s.value <> 7.3 then raise exception 'FAIL: value 7.25 stored as %', s.value; end if;
  begin
    insert into public.reviews (restaurant_id, overall, food, service, atmosphere, value)
    values ('a0000000-0000-4000-8000-000000000007', 5, 5, 5, 5, 10.5);
    raise exception 'FAIL: value 10.5 accepted';
  exception when check_violation then raise notice 'PASS: value is optional and 0-10';
  end;

  -- Ids and timestamps come from the database, never the client (a future created_at would pin a
  -- review to the top of every feed and make its photo the restaurant's cover).
  begin
    insert into public.reviews (restaurant_id, overall, food, service, atmosphere, created_at)
    values ('a0000000-0000-4000-8000-000000000007', 5, 5, 5, 5, '2999-01-01');
    raise exception 'FAIL: client-chosen created_at accepted';
  exception when insufficient_privilege then raise notice 'PASS: client created_at rejected';
  end;
  begin
    insert into public.reviews (restaurant_id, overall, food, service, atmosphere, updated_at)
    values ('a0000000-0000-4000-8000-000000000007', 5, 5, 5, 5, '2999-01-01');
    raise exception 'FAIL: client-chosen updated_at accepted';
  exception when insufficient_privilege then raise notice 'PASS: client updated_at rejected';
  end;
  begin
    insert into public.reviews (id, restaurant_id, overall, food, service, atmosphere)
    values ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000007', 5, 5, 5, 5);
    raise exception 'FAIL: client-chosen review id accepted';
  exception when insufficient_privilege then raise notice 'PASS: client review id rejected';
  end;

  -- 500 characters exactly is fine (update own review; updated_at changes).
  update public.reviews set body = repeat('y', 500) where id = new_id;
  raise notice 'PASS: 500-character review accepted';

  -- Photos: up to 10, only from your own folder, no repeats; the newest photo becomes the cover.
  update public.reviews
     set photo_paths = array['d0000000-0000-4000-8000-000000000001/photoAAAA1.jpg',
                             'd0000000-0000-4000-8000-000000000001/photoBBBB2.jpg']
   where id = new_id;
  if (select cover_photo_path from public.restaurant_stats where id = 'a0000000-0000-4000-8000-000000000005')
     is distinct from 'd0000000-0000-4000-8000-000000000001/photoAAAA1.jpg' then
    raise exception 'FAIL: cover photo is not the newest review''s first photo';
  end if;
  raise notice 'PASS: own photos accepted and used as cover';
  begin
    update public.reviews
       set photo_paths = array['d0000000-0000-4000-8000-000000000002/someoneElse1.jpg'] where id = new_id;
    raise exception 'FAIL: photo from another user''s folder accepted';
  exception when check_violation then raise notice 'PASS: another user''s photo rejected';
  end;
  begin
    update public.reviews
       set photo_paths = array['d0000000-0000-4000-8000-000000000001/photoAAAA1.jpg',
                               'd0000000-0000-4000-8000-000000000001/photoAAAA1.jpg'] where id = new_id;
    raise exception 'FAIL: repeated photo accepted';
  exception when check_violation then raise notice 'PASS: repeated photo rejected';
  end;
  update public.reviews
     set photo_paths = array(select 'd0000000-0000-4000-8000-000000000001/photoNum' || g || 'xx.jpg'
                             from generate_series(1, 10) g) where id = new_id;
  raise notice 'PASS: 10 photos accepted';
  begin
    update public.reviews
       set photo_paths = array(select 'd0000000-0000-4000-8000-000000000001/photoNum' || g || 'xx.jpg'
                               from generate_series(1, 11) g) where id = new_id;
    raise exception 'FAIL: 11 photos accepted';
  exception when check_violation then raise notice 'PASS: 11 photos rejected';
  end;
  begin
    update public.reviews
       set photo_paths = array['d0000000-0000-4000-8000-000000000001/../../x.jpg'] where id = new_id;
    raise exception 'FAIL: odd photo path accepted';
  exception when check_violation then raise notice 'PASS: odd photo path rejected';
  end;

  -- Storage rules: upload only into your own folder.
  begin
    insert into storage.objects (bucket_id, name, owner_id)
    values ('review-photos', 'd0000000-0000-4000-8000-000000000002/sneaky00.jpg', 'd0000000-0000-4000-8000-000000000001');
    raise exception 'FAIL: uploaded into another user''s photo folder';
  exception when insufficient_privilege then raise notice 'PASS: can''t upload into another user''s folder';
  end;
  insert into storage.objects (bucket_id, name, owner_id)
  values ('review-photos', 'd0000000-0000-4000-8000-000000000001/mine0000.jpg', 'd0000000-0000-4000-8000-000000000001');
  raise notice 'PASS: can upload into own folder';

  -- Only names the app makes ("<user id>/<random id>.jpg"): no other types, sub-folders or short names.
  begin
    insert into storage.objects (bucket_id, name, owner_id)
    values ('review-photos', 'd0000000-0000-4000-8000-000000000001/movie000.mp4', 'd0000000-0000-4000-8000-000000000001');
    raise exception 'FAIL: non-.jpg upload accepted';
  exception when insufficient_privilege then raise notice 'PASS: non-.jpg upload rejected';
  end;
  begin
    insert into storage.objects (bucket_id, name, owner_id)
    values ('review-photos', 'd0000000-0000-4000-8000-000000000001/sub/deeper00.jpg', 'd0000000-0000-4000-8000-000000000001');
    raise exception 'FAIL: upload into a sub-folder accepted';
  exception when insufficient_privilege then raise notice 'PASS: sub-folder upload rejected';
  end;
  begin
    insert into storage.objects (bucket_id, name, owner_id)
    values ('review-photos', 'd0000000-0000-4000-8000-000000000001/x.jpg', 'd0000000-0000-4000-8000-000000000001');
    raise exception 'FAIL: oddly named upload accepted';
  exception when insufficient_privilege then raise notice 'PASS: oddly named upload rejected';
  end;

  -- At most 150 uploads in 24 hours: mine0000.jpg above plus 149 more fill the allowance.
  for i in 1..149 loop
    insert into storage.objects (bucket_id, name, owner_id)
    values ('review-photos', 'd0000000-0000-4000-8000-000000000001/bulk' || lpad(i::text, 4, '0') || '.jpg',
            'd0000000-0000-4000-8000-000000000001');
  end loop;
  begin
    insert into storage.objects (bucket_id, name, owner_id)
    values ('review-photos', 'd0000000-0000-4000-8000-000000000001/oneTooMany.jpg', 'd0000000-0000-4000-8000-000000000001');
    raise exception 'FAIL: 151st upload in a day accepted';
  exception when insufficient_privilege then raise notice 'PASS: daily upload limit enforced';
  end;

  -- One review per user per restaurant.
  begin
    insert into public.reviews (restaurant_id, overall, food, service, atmosphere)
    values ('a0000000-0000-4000-8000-000000000001', 5, 5, 5, 5);
    raise exception 'FAIL: second review of the same restaurant accepted';
  exception when unique_violation then raise notice 'PASS: duplicate review rejected';
  end;

  -- Can't post a review as someone else (user_id isn't insertable; the row policy also blocks it).
  begin
    insert into public.reviews (user_id, restaurant_id, overall, food, service, atmosphere)
    values ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000007', 5, 5, 5, 5);
    raise exception 'FAIL: review inserted for another user';
  exception when insufficient_privilege then raise notice 'PASS: review as another user rejected';
  end;

  -- Can't edit or delete someone else's review (RLS hides it: 0 rows affected).
  update public.reviews set overall = 0
  where user_id = 'd0000000-0000-4000-8000-000000000002';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: edited % of another user''s reviews', n; end if;
  delete from public.reviews where user_id = 'd0000000-0000-4000-8000-000000000002';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: deleted % of another user''s reviews', n; end if;
  raise notice 'PASS: other users'' reviews are read-only';

  -- Can't move a review to another restaurant or owner (column privileges).
  begin
    update public.reviews set restaurant_id = 'a0000000-0000-4000-8000-000000000009' where id = new_id;
    raise exception 'FAIL: review restaurant_id changed';
  exception when insufficient_privilege then raise notice 'PASS: review restaurant can''t be changed';
  end;

  -- Can't write restaurants directly (only the places Edge Function can).
  begin
    insert into public.restaurants (google_place_id, name) values ('fake', 'Fake Place');
    raise exception 'FAIL: user inserted a restaurant';
  exception when insufficient_privilege then raise notice 'PASS: users can''t insert restaurants';
  end;

  -- Usernames: format checked, unique regardless of case.
  begin
    update public.profiles set username = 'ab' where id = 'd0000000-0000-4000-8000-000000000001';
    raise exception 'FAIL: 2-character username accepted';
  exception when check_violation then raise notice 'PASS: short username rejected';
  end;
  begin
    update public.profiles set username = 'bad name!' where id = 'd0000000-0000-4000-8000-000000000001';
    raise exception 'FAIL: username with spaces accepted';
  exception when check_violation then raise notice 'PASS: invalid username characters rejected';
  end;
  begin
    update public.profiles set username = 'THEO.TASTES' where id = 'd0000000-0000-4000-8000-000000000001';
    raise exception 'FAIL: duplicate username (different case) accepted';
  exception when unique_violation then raise notice 'PASS: duplicate username rejected';
  end;
  update public.profiles set username = 'maya.new' where id = 'd0000000-0000-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: could not change own username'; end if;
  update public.profiles set username = 'hacked' where id = 'd0000000-0000-4000-8000-000000000002';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: changed another user''s username'; end if;
  raise notice 'PASS: username rules';

  -- The profile picture comes from Google sign-up only; users can't change it.
  begin
    update public.profiles set avatar_url = 'https://lh3.googleusercontent.com/a/other'
     where id = 'd0000000-0000-4000-8000-000000000001';
    raise exception 'FAIL: user changed their own avatar_url';
  exception when insufficient_privilege then raise notice 'PASS: avatar_url not user-editable';
  end;

  -- Instead, users pick one of the app's own pictures, by name, or null for their Google photo.
  update public.profiles set avatar_choice = 'dumpling' where id = 'd0000000-0000-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: could not pick an avatar'; end if;
  -- One of the six added later (20261216040000_more_avatars).
  update public.profiles set avatar_choice = 'icecream' where id = 'd0000000-0000-4000-8000-000000000001';
  if (select avatar_choice from public.profiles where id = 'd0000000-0000-4000-8000-000000000001') <> 'icecream' then
    raise exception 'FAIL: newer avatar_choice not saved';
  end if;
  update public.profiles set avatar_choice = null where id = 'd0000000-0000-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: could not go back to the Google photo'; end if;
  begin
    update public.profiles set avatar_choice = 'https://tracker.example.com/p.gif'
     where id = 'd0000000-0000-4000-8000-000000000001';
    raise exception 'FAIL: unknown avatar_choice accepted';
  exception when check_violation then raise notice 'PASS: unknown avatar_choice rejected';
  end;
  update public.profiles set avatar_choice = 'pizza' where id = 'd0000000-0000-4000-8000-000000000002';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: changed another user''s avatar_choice'; end if;
  raise notice 'PASS: avatar_choice rules';

  -- Follows: ask, and the other person accepts; following_reviews shows only accepted follows.
  if exists (select 1 from public.following_reviews()) then
    raise exception 'FAIL: following_reviews returned reviews before following anyone';
  end if;
  insert into public.follows (followee_id) values ('d0000000-0000-4000-8000-000000000002');
  if (select status from public.follows
       where follower_id = 'd0000000-0000-4000-8000-000000000001'
         and followee_id = 'd0000000-0000-4000-8000-000000000002') <> 'pending' then
    raise exception 'FAIL: a new follow isn''t pending';
  end if;
  if exists (select 1 from public.following_reviews()) then
    raise exception 'FAIL: following_reviews shows a follow that hasn''t been accepted';
  end if;
  raise notice 'PASS: asking to follow makes a pending request';
  begin
    insert into public.follows (followee_id, status) values ('d0000000-0000-4000-8000-000000000003', 'accepted');
    raise exception 'FAIL: followed someone without asking';
  exception when insufficient_privilege then raise notice 'PASS: can''t skip the request';
  end;
  update public.follows set status = 'accepted' where follower_id = 'd0000000-0000-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: accepted your own request'; end if;
  raise notice 'PASS: can''t accept your own request';
  begin
    insert into public.follows (followee_id) values ('d0000000-0000-4000-8000-000000000002');
    raise exception 'FAIL: same follow asked twice';
  exception when unique_violation then raise notice 'PASS: duplicate follow rejected';
  end;
  begin
    insert into public.follows (followee_id) values ('d0000000-0000-4000-8000-000000000001');
    raise exception 'FAIL: followed yourself';
  exception when check_violation then raise notice 'PASS: can''t follow yourself';
  end;
  begin
    insert into public.follows (follower_id, followee_id)
    values ('d0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000001');
    raise exception 'FAIL: asked to follow on someone else''s behalf';
  exception when insufficient_privilege then raise notice 'PASS: can''t ask on someone else''s behalf';
  end;
  if exists (select 1 from public.follows
              where 'd0000000-0000-4000-8000-000000000001' not in (follower_id, followee_id)) then
    raise exception 'FAIL: can see a follow between two other people';
  end if;
  delete from public.follows where follower_id = 'd0000000-0000-4000-8000-000000000002'
                               and followee_id = 'd0000000-0000-4000-8000-000000000003';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: ended a follow between two other people'; end if;
  raise notice 'PASS: follows are private to the two people';

  -- As theo: accept maya's request. Then maya sees his reviews.
  perform set_config('request.jwt.claims',
    '{"sub":"d0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
  begin
    update public.follows set followee_id = 'd0000000-0000-4000-8000-000000000003'
     where follower_id = 'd0000000-0000-4000-8000-000000000001';
    raise exception 'FAIL: changed who a follow is of';
  exception when insufficient_privilege then raise notice 'PASS: only a follow''s status can change';
  end;
  update public.follows set status = 'accepted' where follower_id = 'd0000000-0000-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: couldn''t accept a request to follow you'; end if;
  if (select accepted_at from public.follows where follower_id = 'd0000000-0000-4000-8000-000000000001') is null then
    raise exception 'FAIL: accepted_at not stamped';
  end if;
  update public.follows set status = 'pending' where follower_id = 'd0000000-0000-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: an accepted follow went back to pending'; end if;
  perform set_config('request.jwt.claims',
    '{"sub":"d0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
  if (select count(*) from public.following_reviews())
     <> (select count(*) from public.reviews where user_id = 'd0000000-0000-4000-8000-000000000002') then
    raise exception 'FAIL: following_reviews doesn''t match the followed person''s reviews';
  end if;
  if exists (select 1 from public.following_reviews() where user_id <> 'd0000000-0000-4000-8000-000000000002') then
    raise exception 'FAIL: following_reviews includes someone you don''t follow';
  end if;
  raise notice 'PASS: once accepted, you see their reviews';
  delete from public.follows where follower_id = 'd0000000-0000-4000-8000-000000000001'
                               and followee_id = 'd0000000-0000-4000-8000-000000000002';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: couldn''t unfollow'; end if;
  raise notice 'PASS: unfollow';

  -- Watchlist: your own list only, up to 10 places; watchlist_reviews shows other people's
  -- reviews of them.
  if exists (select 1 from public.watchlist) then
    raise exception 'FAIL: can see someone else''s watchlist';
  end if;
  if exists (select 1 from public.watchlist_reviews()) then
    raise exception 'FAIL: watchlist_reviews returned reviews before adding any places';
  end if;
  -- The Copper Ladle, which maya and two others have reviewed.
  insert into public.watchlist (restaurant_id) values ('a0000000-0000-4000-8000-000000000001');
  if (select user_id from public.watchlist) <> 'd0000000-0000-4000-8000-000000000001' then
    raise exception 'FAIL: watchlist user_id not defaulted';
  end if;
  -- Everyone's reviews of it, your own included.
  if (select count(*) from public.watchlist_reviews())
     <> (select count(*) from public.reviews
          where restaurant_id = 'a0000000-0000-4000-8000-000000000001') then
    raise exception 'FAIL: watchlist_reviews doesn''t match the place''s reviews';
  end if;
  if not exists (select 1 from public.watchlist_reviews()
                  where user_id = 'd0000000-0000-4000-8000-000000000001') then
    raise exception 'FAIL: watchlist_reviews leaves out your own review';
  end if;
  if exists (select 1 from public.watchlist_reviews()
              where restaurant_id <> 'a0000000-0000-4000-8000-000000000001') then
    raise exception 'FAIL: watchlist_reviews includes another place';
  end if;
  raise notice 'PASS: add a place and see its reviews, your own included';
  begin
    insert into public.watchlist (restaurant_id) values ('a0000000-0000-4000-8000-000000000001');
    raise exception 'FAIL: same place added twice';
  exception when unique_violation then raise notice 'PASS: duplicate watchlist place rejected';
  end;
  begin
    insert into public.watchlist (user_id, restaurant_id)
    values ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002');
    raise exception 'FAIL: added to someone else''s watchlist';
  exception when insufficient_privilege then raise notice 'PASS: can''t add to someone else''s watchlist';
  end;
  begin
    update public.watchlist set restaurant_id = 'a0000000-0000-4000-8000-000000000002';
    raise exception 'FAIL: watchlist rows can be updated';
  exception when insufficient_privilege then raise notice 'PASS: watchlist rows can''t be updated';
  end;
  -- Nine more makes ten; the eleventh (the unreviewed place) is refused.
  insert into public.watchlist (restaurant_id)
  select ('a0000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid
  from generate_series(2, 10) i;
  if (select count(*) from public.watchlist) <> 10 then raise exception 'FAIL: couldn''t fill the watchlist'; end if;
  begin
    insert into public.watchlist (restaurant_id) values ('a0000000-0000-4000-8000-0000000000ff');
    raise exception 'FAIL: an 11th place was accepted';
  exception when check_violation then raise notice 'PASS: watchlist holds at most 10 places';
  end;
  delete from public.watchlist where user_id = 'd0000000-0000-4000-8000-000000000002';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: removed a place from someone else''s watchlist'; end if;
  delete from public.watchlist where restaurant_id = 'a0000000-0000-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: couldn''t remove a place from own watchlist'; end if;
  insert into public.watchlist (restaurant_id) values ('a0000000-0000-4000-8000-0000000000ff');
  raise notice 'PASS: watchlists are private and only yours to change; removing makes room';

  -- People who follow each other see each other's watchlists, read only. theo has asked to follow
  -- maya: neither a pending request nor a one-way follow shows anything.
  if exists (select 1 from public.watchlist where user_id <> 'd0000000-0000-4000-8000-000000000001') then
    raise exception 'FAIL: saw the watchlist of someone who only asked to follow you';
  end if;
  update public.follows set status = 'accepted' where follower_id = 'd0000000-0000-4000-8000-000000000002';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: couldn''t accept theo''s request'; end if;
  if exists (select 1 from public.watchlist where user_id = 'd0000000-0000-4000-8000-000000000002') then
    raise exception 'FAIL: saw the watchlist of someone who follows you but you don''t follow';
  end if;
  insert into public.follows (followee_id) values ('d0000000-0000-4000-8000-000000000003');
  insert into public.follows (followee_id) values ('d0000000-0000-4000-8000-000000000002');
  if exists (select 1 from public.watchlist where user_id = 'd0000000-0000-4000-8000-000000000002') then
    raise exception 'FAIL: saw a watchlist while your request was still pending';
  end if;
  -- As theo: accept. Now they follow each other.
  perform set_config('request.jwt.claims',
    '{"sub":"d0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
  update public.follows set status = 'accepted' where follower_id = 'd0000000-0000-4000-8000-000000000001';
  if (select count(*) from public.watchlist where user_id = 'd0000000-0000-4000-8000-000000000001') <> 10 then
    raise exception 'FAIL: theo can''t see the watchlist of someone he follows back';
  end if;
  perform set_config('request.jwt.claims',
    '{"sub":"d0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
  if (select count(*) from public.watchlist where user_id = 'd0000000-0000-4000-8000-000000000002') <> 2 then
    raise exception 'FAIL: can''t see the watchlist of someone you follow each other with';
  end if;
  if exists (select 1 from public.watchlist where user_id = 'd0000000-0000-4000-8000-000000000003') then
    raise exception 'FAIL: a pending request''s watchlist showed up alongside a mutual one';
  end if;
  -- theo watches the Copper Ladle, which maya took off her own list.
  if exists (select 1 from public.watchlist_reviews()
              where restaurant_id = 'a0000000-0000-4000-8000-000000000001') then
    raise exception 'FAIL: watchlist_reviews includes someone else''s places';
  end if;
  delete from public.watchlist where user_id = 'd0000000-0000-4000-8000-000000000002';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: removed a place from someone else''s watchlist'; end if;
  -- maya removes theo as a follower: no longer both ways.
  delete from public.follows where follower_id = 'd0000000-0000-4000-8000-000000000002'
                               and followee_id = 'd0000000-0000-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: couldn''t remove a follower'; end if;
  if exists (select 1 from public.watchlist where user_id = 'd0000000-0000-4000-8000-000000000002') then
    raise exception 'FAIL: still saw the watchlist after removing the follower';
  end if;
  -- Declining: priya can turn down maya's request by deleting it.
  perform set_config('request.jwt.claims',
    '{"sub":"d0000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
  delete from public.follows where follower_id = 'd0000000-0000-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: couldn''t decline a request'; end if;
  perform set_config('request.jwt.claims',
    '{"sub":"d0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
  raise notice 'PASS: only people who follow each other see each other''s watchlists, read only';

  -- Counts on profiles: anyone's, accepted follows only. Now theo follows priya, and maya follows
  -- theo; maya's new request to priya is pending, so it isn't counted.
  insert into public.follows (followee_id) values ('d0000000-0000-4000-8000-000000000003');
  if (select (followers, following) from public.follow_counts('d0000000-0000-4000-8000-000000000002')) <> (1, 1) then
    raise exception 'FAIL: follow_counts wrong for theo';
  end if;
  if (select (followers, following) from public.follow_counts('d0000000-0000-4000-8000-000000000003')) <> (1, 0) then
    raise exception 'FAIL: follow_counts counted a pending request';
  end if;
  if (select (followers, following) from public.follow_counts('d0000000-0000-4000-8000-000000000001')) <> (0, 1) then
    raise exception 'FAIL: follow_counts wrong for yourself';
  end if;
  raise notice 'PASS: follow counts for anyone, accepted follows only';
end $$;

-- The weekly Top 10: readable through weekly_top_rated() only.
do $$
declare
  n int;
  bad int;
begin
  select count(*), count(*) filter (where c.rank <> c.n)
    into n, bad
  from (select t.rank, row_number() over (order by t.rank) as n from public.weekly_top_rated(10) t) c;
  if n > 10 then raise exception 'FAIL: weekly_top_rated(10) returned % rows', n; end if;
  if bad > 0 then raise exception 'FAIL: weekly chart ranks are not 1, 2, 3, …'; end if;
  if exists (select 1 from public.weekly_top_rated(10) t where t.weeks_on_top is not null and t.rank <> 1) then
    raise exception 'FAIL: weeks_on_top set below number one';
  end if;
  raise notice 'PASS: weekly chart (% places)', n;

  begin
    perform 1 from public.top_rated_entries limit 1;
    raise exception 'FAIL: signed-in user can read top_rated_entries';
  exception when insufficient_privilege then raise notice 'PASS: chart tables not readable directly';
  end;
  begin
    perform public.save_top_rated_week(public.chart_week_start(now()) - 7000);
    raise exception 'FAIL: signed-in user can save a chart week';
  exception when insufficient_privilege then raise notice 'PASS: chart weeks only saved by the server';
  end;
  begin
    perform 1 from public.places_usage limit 1;
    raise exception 'FAIL: signed-in user can read places_usage';
  exception when insufficient_privilege then raise notice 'PASS: places usage not readable';
  end;
  begin
    perform public.take_places_call(auth.uid(), 'autocomplete', 1000000, array['autocomplete'], 1000000);
    raise exception 'FAIL: signed-in user can count their own places calls';
  exception when insufficient_privilege then raise notice 'PASS: only the server counts places calls';
  end;
end $$;

-- ── Signed out (anon): guests read, never write ──────────────────────────
-- Guest mode (2026-12-18): reviews, restaurants, profiles, stats, cities, the Top 10 and review
-- photos are readable; nothing is writable; follows and watchlists stay private.
reset role;
set local role anon;

do $$
declare
  n int;
begin
  select count(*) into n from public.reviews;
  if n = 0 then raise exception 'FAIL: guests can''t see reviews'; end if;
  select count(*) into n from public.restaurants;
  if n = 0 then raise exception 'FAIL: guests can''t see restaurants'; end if;
  select count(*) into n from public.profiles;
  if n = 0 then raise exception 'FAIL: guests can''t see profiles'; end if;
  select count(*) into n from public.restaurant_stats;
  if n = 0 then raise exception 'FAIL: guests can''t see restaurant stats'; end if;
  perform 1 from public.reviewed_cities limit 1;
  perform 1 from public.weekly_top_rated(10) limit 1;
  perform 1 from storage.objects where bucket_id = 'review-photos' limit 1;
  raise notice 'PASS: guests can read reviews, restaurants, profiles, stats, cities, the Top 10 and photos';

  begin
    insert into public.reviews (restaurant_id, overall, food, service, atmosphere)
      select id, 8, 8, 8, 8 from public.restaurants limit 1;
    raise exception 'FAIL: a guest can write a review';
  exception when insufficient_privilege then raise notice 'PASS: guests can''t write reviews';
  end;
  begin
    update public.profiles set username = 'hacked';
    raise exception 'FAIL: a guest can change a profile';
  exception when insufficient_privilege then raise notice 'PASS: guests can''t change profiles';
  end;
  begin
    delete from public.reviews;
    raise exception 'FAIL: a guest can delete reviews';
  exception when insufficient_privilege then raise notice 'PASS: guests can''t delete reviews';
  end;
  begin
    insert into public.restaurants (google_place_id, name) values ('guest-test', 'Guest test');
    raise exception 'FAIL: a guest can add a restaurant';
  exception when insufficient_privilege then raise notice 'PASS: guests can''t add restaurants';
  end;
  begin
    perform 1 from public.follows limit 1;
    raise exception 'FAIL: anon can read follows';
  exception when insufficient_privilege then raise notice 'PASS: anon can''t read follows';
  end;
  begin
    perform 1 from public.watchlist limit 1;
    raise exception 'FAIL: anon can read watchlists';
  exception when insufficient_privilege then raise notice 'PASS: anon can''t read watchlists';
  end;
  begin
    perform 1 from public.watchlist_reviews() limit 1;
    raise exception 'FAIL: anon can read watchlist reviews';
  exception when insufficient_privilege then raise notice 'PASS: anon can''t read watchlist reviews';
  end;
  begin
    perform private.is_mutual_follow('d0000000-0000-4000-8000-000000000002');
    raise exception 'FAIL: anon can ask who follows whom';
  exception when insufficient_privilege then raise notice 'PASS: anon can''t ask who follows whom';
  end;
  begin
    perform 1 from public.following_reviews() limit 1;
    raise exception 'FAIL: anon can call following_reviews';
  exception when insufficient_privilege then raise notice 'PASS: anon can''t call following_reviews';
  end;
  begin
    perform 1 from public.follow_counts('d0000000-0000-4000-8000-000000000002');
    raise exception 'FAIL: anon can call follow_counts';
  exception when insufficient_privilege then raise notice 'PASS: anon can''t call follow_counts';
  end;
end $$;

select 'ALL CHECKS PASSED' as result;

rollback;
