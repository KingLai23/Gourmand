-- Allow longer written reviews: 300 → 500 characters.
-- Widening a varchar only changes metadata (no table rewrite), and existing reviews are unaffected.
alter table public.reviews alter column body type varchar(500);
