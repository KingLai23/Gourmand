-- Six more of Gourmand's own profile pictures (user request 2026-12-16): croissant, taco, donut,
-- ramen, ice cream and lemon, so 14 in all. Only the list of allowed names changes; people still
-- can't upload a picture (20261215010000_avatar_choice). The list must match AVATAR_CHOICES in
-- src/utils/avatars.ts.

alter table public.profiles drop constraint profiles_avatar_choice_known;

alter table public.profiles
  add constraint profiles_avatar_choice_known check (
    avatar_choice is null
    or avatar_choice in (
      'tomato', 'dumpling', 'avocado', 'onigiri', 'egg', 'pizza', 'mushroom', 'boba',
      'croissant', 'taco', 'donut', 'ramen', 'icecream', 'lemon'
    )
  );
