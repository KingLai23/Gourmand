-- Removes everything supabase/seed.sql added. Real users, restaurants and reviews are untouched.
-- Deleting the demo users cascades to their profiles and reviews.
delete from auth.users where email like '%@demo.foodie.invalid';
delete from public.restaurants where google_place_id like 'demo:%';
