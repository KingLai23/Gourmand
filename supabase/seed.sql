-- Gourmand demo data: 3 demo users, 10 fictional restaurants, 18 reviews.
-- Safe to run more than once. Everything here is fake and tagged so it can be removed:
--   demo users have emails ending in @demo.foodie.invalid (they can't sign in),
--   demo restaurants have google_place_id starting with 'demo:'.
-- To remove it all, run supabase/remove_demo_data.sql.

-- Demo users. The on_auth_user_created trigger creates their profiles.
insert into auth.users (
  instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change
)
values
  ('00000000-0000-0000-0000-000000000000', 'd0000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'maya@demo.foodie.invalid', '{"provider":"demo","providers":["demo"]}', '{"full_name":"Maya Demo"}',
   now() - interval '60 days', now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'd0000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated',
   'theo@demo.foodie.invalid', '{"provider":"demo","providers":["demo"]}', '{"full_name":"Theo Demo"}',
   now() - interval '45 days', now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'd0000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated',
   'priya@demo.foodie.invalid', '{"provider":"demo","providers":["demo"]}', '{"full_name":"Priya Demo"}',
   now() - interval '30 days', now(), '', '', '', '')
on conflict (id) do nothing;

-- Fixed, readable demo usernames.
update public.profiles set username = 'maya_eats'  where id = 'd0000000-0000-4000-8000-000000000001';
update public.profiles set username = 'theo.tastes' where id = 'd0000000-0000-4000-8000-000000000002';
update public.profiles set username = 'priya_plates' where id = 'd0000000-0000-4000-8000-000000000003';

-- Fictional restaurants (not real businesses).
insert into public.restaurants (id, google_place_id, name, address, city, lat, lng)
values
  ('a0000000-0000-4000-8000-000000000001', 'demo:copper-ladle',   'The Copper Ladle',    '12 Harbour Lane',     'Toronto',     43.6420, -79.3800),
  ('a0000000-0000-4000-8000-000000000002', 'demo:noodle-theory',  'Noodle Theory',       '88 Dundas Street',    'Toronto',     43.6550, -79.3950),
  ('a0000000-0000-4000-8000-000000000003', 'demo:saffron-stone',  'Saffron & Stone',     '410 Queen Street',    'Toronto',     43.6480, -79.4000),
  ('a0000000-0000-4000-8000-000000000004', 'demo:little-ember',   'Little Ember Pizza',  '5 Ossington Avenue',  'Toronto',     43.6460, -79.4200),
  ('a0000000-0000-4000-8000-000000000005', 'demo:green-fork',     'The Green Fork',      '230 King Street',     'Toronto',     43.6450, -79.3900),
  ('a0000000-0000-4000-8000-000000000006', 'demo:dumpling-den',   'Dumpling Den',        '77 Main Street',      'Mississauga', 43.5890, -79.6440),
  ('a0000000-0000-4000-8000-000000000007', 'demo:taco-lantern',   'Taco Lantern',        '19 Lakeshore Road',   'Mississauga', 43.5520, -79.5850),
  ('a0000000-0000-4000-8000-000000000008', 'demo:brine-barley',   'Brine & Barley',      '301 James Street',    'Hamilton',    43.2560, -79.8690),
  ('a0000000-0000-4000-8000-000000000009', 'demo:morning-crumb',  'Morning Crumb Bakery','44 Water Street',     'Hamilton',    43.2600, -79.8700),
  ('a0000000-0000-4000-8000-000000000010', 'demo:quiet-quince',   'Quiet Quince',        '9 Princess Street',   'Kingston',    44.2310, -76.4800)
on conflict (google_place_id) do nothing;

-- Reviews: (user, restaurant, overall, food, service, atmosphere, body, days ago)
insert into public.reviews (user_id, restaurant_id, overall, food, service, atmosphere, body, visited_on, created_at)
select r.user_id::uuid, r.restaurant_id::uuid, r.overall, r.food, r.service, r.atmosphere, r.body,
       current_date - r.days_ago, now() - make_interval(days => r.days_ago)
from (values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 9.1, 9.4, 8.8, 9.0, 'Braised short rib was unreal. Worth the wait for a table.', 3),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 8.6, 9.0, 8.2, 8.5, 'Rich, comforting food. A little loud on a Friday night.', 10),
  ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 8.9, 9.2, 9.0, 8.4, null, 21),
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 7.8, 8.5, 6.9, 7.0, 'Great hand-pulled noodles, slow service when busy.', 5),
  ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002', 8.2, 8.8, 7.5, 7.6, 'Spicy cumin lamb noodles are the move.', 14),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000003', 9.4, 9.6, 9.3, 9.2, 'Best meal of the year. Every dish had a surprise in it.', 2),
  ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000003', 9.0, 9.3, 8.7, 9.1, 'Pricey but special. The saffron rice alone is worth it.', 18),
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 8.0, 8.7, 7.2, 7.5, 'Leopard-spotted crust, great tomato sauce. Tiny room.', 7),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000004', 7.4, 7.9, 7.0, 6.8, null, 25),
  ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000005', 6.5, 6.8, 7.4, 6.0, 'Healthy and fine, but forgettable. Salads need more salt.', 9),
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000006', 8.7, 9.1, 8.0, 7.2, 'Pork and chive dumplings, crispy bottoms. Cash only.', 12),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000006', 8.3, 8.9, 7.8, 6.9, 'No frills, all flavour.', 30),
  ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000007', 7.1, 7.5, 6.8, 7.3, 'Solid al pastor. Patio is lovely in summer.', 16),
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000008', 5.8, 5.5, 6.4, 7.0, 'Nice beer list, food was greasy and underseasoned.', 20),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000008', 6.2, 6.0, 6.5, 7.1, null, 35),
  ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000009', 8.8, 9.2, 8.5, 8.0, 'Cardamom buns sell out by 10am. Go early.', 4),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000010', 4.6, 4.2, 5.0, 6.1, 'Beautiful room, but cold mains and a 40 minute wait.', 40),
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000010', 5.3, 5.0, 5.5, 6.4, 'Wanted to love it. Dessert was the highlight.', 28)
) as r(user_id, restaurant_id, overall, food, service, atmosphere, body, days_ago)
on conflict (user_id, restaurant_id) do nothing;
