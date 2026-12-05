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

-- ---------------------------------------------------------------- blocks
create table if not exists public.blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.blocks enable row level security;

create policy "Users can view their own blocks"
  on public.blocks for select using (auth.uid() = blocker_id);

create policy "Users can block people"
  on public.blocks for insert with check (auth.uid() = blocker_id);

create policy "Users can unblock people"
  on public.blocks for delete using (auth.uid() = blocker_id);

-- True when either person has blocked the other. Security definer so the
-- person who was blocked is never able to read the blocks table, but the
-- policies below can still hide both sides from each other.
create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b)
       or (blocker_id = b and blocked_id = a)
  )
$;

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
      and not public.is_blocked_between(auth.uid(), id)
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
  using (
    (auth.uid() = sender_id or auth.uid() = recipient_id)
    and not public.is_blocked_between(sender_id, recipient_id)
  );

create policy "Approved members can send messages"
  on public.messages for insert
  with check (
    auth.uid() = sender_id
    and public.is_approved()
    and not public.is_blocked_between(sender_id, recipient_id)
  );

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
-- only admins can read). Only people with a photo and an Instagram handle appear.
create or replace function public.admin_pending_members()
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

-- Names of the people you've blocked (their profiles are hidden from you, so
-- this is how the "Blocked members" list shows who they are).
create or replace function public.my_blocked_members()
returns table (id uuid, name text)
language sql
security definer
stable
set search_path = public
as $
  select b.blocked_id, coalesce(nullif(p.name, ''), 'Member')
  from public.blocks b
  left join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid()
  order by b.created_at desc
$;

grant execute on function public.my_blocked_members() to authenticated;

-- --------------------------------------------------------------- reports
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reported_id uuid not null references auth.users(id) on delete cascade,
  reason text not null,
  details text,
  context text, -- optional excerpt of messages the reporter chose to share
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  check (reporter_id <> reported_id)
);

create index if not exists reports_status_idx on public.reports(status);

alter table public.reports enable row level security;

-- Reporters can file reports but never read them back; only admins can.
create policy "Approved members can report people"
  on public.reports for insert
  with check (auth.uid() = reporter_id and public.is_approved() and status = 'open');

create policy "Admins can view reports"
  on public.reports for select using (public.is_admin());

create policy "Admins can update reports"
  on public.reports for update using (public.is_admin());

create or replace function public.admin_open_reports()
returns table (
  id uuid, reported_id uuid, reported_name text, reported_status text,
  reporter_name text, reason text, details text, context text,
  created_at timestamptz
)
language sql
security definer
stable
set search_path = public
as $
  select r.id, r.reported_id, coalesce(nullif(rd.name, ''), 'Member'), rd.status,
         coalesce(nullif(rp.name, ''), 'Member'), r.reason, r.details, r.context,
         r.created_at
  from public.reports r
  left join public.profiles rd on rd.id = r.reported_id
  left join public.profiles rp on rp.id = r.reporter_id
  where r.status = 'open' and public.is_admin()
  order by r.created_at
$;

grant execute on function public.admin_open_reports() to authenticated;

-- ------------------------------------------------------ account deletion
-- Photos/videos in the avatars bucket are removed by the app (via the Storage
-- API) just before this runs; Supabase doesn't allow deleting storage rows
-- from SQL. Deleting the auth user cascades to the profile, messages,
-- favorites, blocks and reports.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end
$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Lets people remove their own uploaded files (needed for account deletion).
create policy "Users can delete their own avatar"
  on storage.objects for delete
  using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

-- After your first sign-in, make yourself an admin (set status to 'approved' too):
-- update public.profiles set is_admin = true, status = 'approved'
-- where id = (select id from auth.users where email = 'you@example.com');
