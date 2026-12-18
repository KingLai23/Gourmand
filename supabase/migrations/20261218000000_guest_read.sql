-- Guest mode (user request 2026-12-18): people without an account can look around. They can read
-- reviews, restaurants (with their stats and cities), profiles (name, picture, when they joined),
-- the weekly Top 10 and review photos. Read only: they can't write anything, and follows,
-- watchlists, follow counts and Google search stay for signed-in people.
--
-- This makes those readable by anyone with the app's public key, not only through the app. The
-- user chose that on 2026-12-18.

grant select on public.profiles, public.restaurants, public.reviews to anon;
grant select on public.restaurant_stats, public.reviewed_cities to anon;

create policy "Anyone can read profiles"
  on public.profiles for select to anon
  using (true);

create policy "Anyone can read restaurants"
  on public.restaurants for select to anon
  using (true);

create policy "Anyone can read reviews"
  on public.reviews for select to anon
  using (true);

-- The Top 10 is computed by a security-definer function; let guests call it too.
grant execute on function public.weekly_top_rated(int) to anon;

create policy "Review photos: anyone can view"
  on storage.objects for select to anon
  using (bucket_id = 'review-photos');
