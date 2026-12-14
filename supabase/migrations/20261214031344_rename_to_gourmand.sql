-- The app is now called Gourmand: new users without a usable name get "gourmand1234" instead of "foodie1234".
-- Same function as in the initial migration; only the fallback word changes.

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

  insert into public.profiles (id, username, avatar_url)
  values (
    new.id,
    candidate,
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
