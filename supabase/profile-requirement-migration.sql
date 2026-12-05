-- A membership request now needs at least one photo and an Instagram handle.
-- Run once in the Supabase SQL editor on the live database.
-- (supabase/schema.sql holds the same definitions for fresh setups.)

-- The admin queue only lists people who have finished the minimum profile, and
-- now includes their Instagram so you can check them before approving.
drop function if exists public.admin_pending_members();

create function public.admin_pending_members()
returns table (
  id uuid, name text, email text, city text, country text,
  about text, photo_url text, social_handle text, created_at timestamptz
)
language sql
security definer
stable
set search_path = public
as $$
  select p.id, p.name, u.email::text, p.city, p.country, p.about,
         coalesce(p.photo_url, p.photos[1]), p.social_handle, p.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.status = 'pending'
    and public.is_admin()
    and (coalesce(array_length(p.photos, 1), 0) > 0 or p.photo_url is not null)
    and coalesce(btrim(p.social_handle), '') <> ''
  order by p.created_at
$$;

grant execute on function public.admin_pending_members() to authenticated;

-- The database also refuses to approve an incomplete profile, so it can't
-- happen by accident from any screen.
create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- auth.uid() is null when running as the database owner (SQL editor).
  if auth.uid() is not null then
    if not public.is_admin() then
      new.status := old.status;
      new.is_admin := old.is_admin;
    elsif new.status = 'approved'
      and old.status is distinct from 'approved'
      and (
        (coalesce(array_length(new.photos, 1), 0) = 0 and new.photo_url is null)
        or coalesce(btrim(new.social_handle), '') = ''
      )
    then
      raise exception 'A profile needs a photo and an Instagram handle before it can be approved';
    end if;
  end if;
  return new;
end
$$;
