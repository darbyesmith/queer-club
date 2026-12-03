-- Run this once in the Supabase SQL editor (Project > SQL Editor > New query).

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  age int,
  height_in int, -- total inches, e.g. 5'7" = 67
  single boolean,
  identity text, -- 'women' | 'men' | 'nonbinary' | null (prefer not to say)
  interested_in text[],
  country text,
  city text,
  neighborhood text,
  occupation text,
  languages text,
  social_handle text,
  about text,
  interests text[],
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  is_admin boolean not null default false,
  photo_url text, -- primary photo, kept in sync with photos[0]
  photos text[], -- up to 5 gallery photos
  video_url text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Looks up the current user's own identity, bypassing RLS for just this
-- lookup (security definer) so the select policy below can check it
-- without recursively re-evaluating itself against the profiles table.
create or replace function public.my_identity()
returns text
language sql
security definer
stable
set search_path = public
as $$
  select identity from public.profiles where id = auth.uid()
$$;

-- Helpers (security definer so policies can call them without recursing).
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

-- A profile is visible to: its owner, admins, or an approved viewer when the
-- profile is approved and has no "interested in" preference, includes
-- "everyone", or matches the viewer's own identity.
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

-- People can only create their own row, and only as a pending non-admin.
create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id and status = 'pending' and is_admin = false);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Admins can update any profile (to approve/decline).
create policy "Admins can update any profile"
  on public.profiles for update
  using (public.is_admin());

-- Members can edit their own profile but never their own status or admin flag.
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

create trigger protect_profile_privileges
  before update on public.profiles
  for each row execute function public.protect_profile_privileges();

-- Storage bucket for uploaded profile photos.
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "Avatar images are publicly accessible"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "Users can upload their own avatar"
  on storage.objects for insert
  with check (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can update their own avatar"
  on storage.objects for update
  using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

-- Direct messages between members.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists messages_sender_idx on public.messages(sender_id);
create index if not exists messages_recipient_idx on public.messages(recipient_id);

alter table public.messages enable row level security;

create policy "Users can view their own messages"
  on public.messages for select
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

create policy "Approved members can send messages"
  on public.messages for insert
  with check (auth.uid() = sender_id and public.is_approved());

create policy "Recipients can mark messages as read"
  on public.messages for update
  using (auth.uid() = recipient_id)
  with check (auth.uid() = recipient_id);

-- Favorited conversations, pinned to the top of the Messages page.
create table if not exists public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  favorite_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, favorite_id)
);

alter table public.favorites enable row level security;

create policy "Users can view their own favorites"
  on public.favorites for select
  using (auth.uid() = user_id);

create policy "Users can add their own favorites"
  on public.favorites for insert
  with check (auth.uid() = user_id);

create policy "Users can remove their own favorites"
  on public.favorites for delete
  using (auth.uid() = user_id);

-- Aggregate counts that ignore profile visibility, so signed-out visitors (and
-- members who can't see everyone) still see how big the community is. They
-- return only numbers and city names, never profile data.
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

grant execute on function public.member_count() to anon, authenticated;
grant execute on function public.city_counts() to anon, authenticated;

-- The admin page's list of people waiting for approval (includes email, which
-- only admins can read).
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

-- After your first sign-in, make yourself an admin (set status to 'approved' too):
-- update public.profiles set is_admin = true, status = 'approved'
-- where id = (select id from auth.users where email = 'you@example.com');
