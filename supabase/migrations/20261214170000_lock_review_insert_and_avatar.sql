-- Close two ways a signed-in user could write columns the app never sets.
--
-- 1. Reviews: INSERT was allowed on every column, so a client could pick its own id, created_at and
--    updated_at. A review dated 2999-01-01 would top every "recent" feed forever and its photo would
--    stay the restaurant's cover in restaurant_stats. Signed-in users may now insert only the columns
--    the app sends; id, user_id and the timestamps always come from their defaults.
--    (Done with column privileges rather than the reviews_before_write trigger so that seed.sql,
--    which runs as the database owner, can still backdate demo reviews.)
--
-- 2. Profiles: avatar_url was user-updatable, so anyone could point their picture at a tracking
--    pixel and log the IP address of everyone who sees them. Only the username is editable now, and
--    avatar_url must be a Google profile-photo URL. Sign-up keeps the Google picture only if it is
--    one; any other picture (e.g. from email sign-up metadata) is dropped rather than failing sign-up.

-- ─────────────────────────────────────────────────────────────
-- Reviews: insert only the columns the app writes
-- ─────────────────────────────────────────────────────────────
revoke insert on public.reviews from authenticated;
grant insert (restaurant_id, overall, food, service, atmosphere, body, visited_on, photo_paths)
  on public.reviews to authenticated;

-- ─────────────────────────────────────────────────────────────
-- Profiles: username is the only editable column; avatar_url is a Google photo or null
-- ─────────────────────────────────────────────────────────────

-- Revoking the table-level privilege also revokes the column-level grants on profiles.
revoke update on public.profiles from authenticated;
grant update (username) on public.profiles to authenticated;

-- True when url is null or a Google profile photo (https://lh3.googleusercontent.com/...).
-- Only the lhN hosts: other *.googleusercontent.com hosts serve user-uploaded content.
create function public.avatar_url_ok(url text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select url is null
      or (char_length(url) <= 2048 and url ~ '^https://lh[0-9]+\.googleusercontent\.com/[^[:space:]]*$')
$$;

-- Existing avatars that aren't Google photos are cleared so the constraint can be added.
update public.profiles set avatar_url = null where not public.avatar_url_ok(avatar_url);

alter table public.profiles
  add constraint profiles_avatar_url_google check (public.avatar_url_ok(avatar_url));

-- Same function as in 20261214031344_rename_to_gourmand; only the avatar line changes.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base      text;
  candidate text;
  attempts  int := 0;
  avatar    text;
begin
  base := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(new.email, '@', 1),
    ''
  );
  base := left(regexp_replace(split_part(trim(base), ' ', 1), '[^A-Za-z0-9_.]', '', 'g'), 15);
  if char_length(base) < 3 then
    base := 'gourmand';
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

  avatar := coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture');
  if not public.avatar_url_ok(avatar) then
    avatar := null;
  end if;

  insert into public.profiles (id, username, avatar_url)
  values (new.id, candidate, avatar);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
