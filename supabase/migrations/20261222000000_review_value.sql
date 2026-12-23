-- Reviews get a fifth score: value for money, 0.0-10.0 like the others (user request 2026-12-22).
--
-- Null means not rated: reviews from before this have none, and the app shows a dash. The app
-- requires it on every new review. The database doesn't, because phones that haven't got the app
-- update yet post reviews without it, and those would start failing.
alter table public.reviews
  add column value numeric(3,1) check (value between 0 and 10);

-- Signed-in users write reviews through column grants, so the new column needs its own.
grant insert (value), update (value) on public.reviews to authenticated;
