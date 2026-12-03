-- Member approval. Run ONCE in the Supabase SQL editor on an existing database.
-- (Fresh installs get all of this from schema.sql instead.)

-- 1. Approval state and admin flag. New sign-ups start as 'pending'.
alter table public.profiles
  add column if not exists status text not null default 'pending'
    check (status in ('pending', 'approved', 'declined'));
alter table public.profiles
  add column if not exists is_admin boolean not null default false;

-- 2. Everyone who already exists is let in.
update public.profiles set status = 'approved' where status = 'pending';

-- 3. Helpers (security definer so policies can call them without recursing).
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_approved()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select coalesce((select status = 'approved' from public.profiles where id = auth.uid()), false)
$$;

-- 4. Only approved members can see other members (owners and admins always see
--    their own / everyone's rows).
drop policy if exists "Profiles are viewable based on interest match" on public.profiles;
drop policy if exists "Profiles are viewable by approved members" on public.profiles;
create policy "Profiles are viewable by approved members"
  on public.profiles for select
  using (
    auth.uid() = id
    or public.is_admin()
    or (
      status = 'approved'
      and public.is_approved()
      and (
        interested_in is null
        or 'everyone' = any(interested_in)
        or public.my_identity() = any(interested_in)
      )
    )
  );

-- 5. People can only create their own row, and only as a pending non-admin.
drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id and status = 'pending' and is_admin = false);

-- 6. Admins can update any profile (to approve/decline).
drop policy if exists "Admins can update any profile" on public.profiles;
create policy "Admins can update any profile"
  on public.profiles for update
  using (public.is_admin());

-- 7. Members can edit their own profile but never their own status or admin flag.
create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- auth.uid() is null when running as the database owner (SQL editor).
  if auth.uid() is not null and not public.is_admin() then
    new.status := old.status;
    new.is_admin := old.is_admin;
  end if;
  return new;
end
$$;

drop trigger if exists protect_profile_privileges on public.profiles;
create trigger protect_profile_privileges
  before update on public.profiles
  for each row execute function public.protect_profile_privileges();

-- 8. Only approved members can send messages.
drop policy if exists "Users can send messages" on public.messages;
drop policy if exists "Approved members can send messages" on public.messages;
create policy "Approved members can send messages"
  on public.messages for insert
  with check (auth.uid() = sender_id and public.is_approved());

-- 9. Public counts only include approved members.
create or replace function public.member_count()
returns integer
language sql
security definer
stable
set search_path = public
as $$
  select count(*)::int from public.profiles where status = 'approved'
$$;

create or replace function public.city_counts()
returns table (city text, members integer)
language sql
security definer
stable
set search_path = public
as $$
  select city, count(*)::int
  from public.profiles
  where status = 'approved' and city is not null and city <> ''
  group by city
$$;

-- 10. The admin page's list of people waiting for approval (includes email,
--     which only admins can read).
create or replace function public.admin_pending_members()
returns table (
  id uuid, name text, email text, city text, country text,
  about text, photo_url text, created_at timestamptz
)
language sql
security definer
stable
set search_path = public
as $$
  select p.id, p.name, u.email::text, p.city, p.country, p.about, p.photo_url, p.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.status = 'pending' and public.is_admin()
  order by p.created_at
$$;

grant execute on function public.admin_pending_members() to authenticated;

-- 11. Make yourself an admin (replace the email, then run this separately):
-- update public.profiles set is_admin = true
-- where id = (select id from auth.users where email = 'you@example.com');
