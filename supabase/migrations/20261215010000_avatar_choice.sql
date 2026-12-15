-- Let people pick one of Gourmand's own profile pictures instead of their Google photo.
--
-- avatar_choice names one of the pictures the app ships (assets/avatars/<name>.svg), or is null to
-- show the Google photo in avatar_url (or the username's initial when there is none). Users may
-- change only this column and username; avatar_url stays locked to Google photos
-- (20261214170000_lock_review_insert_and_avatar), so nobody can upload a picture or point theirs at
-- a URL of their own. The list must match AVATAR_CHOICES in src/utils/avatars.ts.

alter table public.profiles
  add column avatar_choice text,
  add constraint profiles_avatar_choice_known check (
    avatar_choice is null
    or avatar_choice in ('tomato', 'dumpling', 'avocado', 'onigiri', 'egg', 'pizza', 'mushroom', 'boba')
  );

-- The update policy already limits people to their own row.
grant update (avatar_choice) on public.profiles to authenticated;
