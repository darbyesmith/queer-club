-- Safety features: blocking, reporting, and account deletion.
-- Run once in the Supabase SQL editor on the live database.
-- (supabase/schema.sql holds the same definitions for fresh setups.)

-- ---------------------------------------------------------------- blocks
create table if not exists public.blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.blocks enable row level security;

drop policy if exists "Users can view their own blocks" on public.blocks;
create policy "Users can view their own blocks"
  on public.blocks for select using (auth.uid() = blocker_id);

drop policy if exists "Users can block people" on public.blocks;
create policy "Users can block people"
  on public.blocks for insert with check (auth.uid() = blocker_id);

drop policy if exists "Users can unblock people" on public.blocks;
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
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b)
       or (blocker_id = b and blocked_id = a)
  )
$$;

-- Blocked people can't see each other's profiles (owner and admins excepted).
drop policy if exists "Profiles are viewable by approved members" on public.profiles;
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

-- Blocked people can't message each other, and existing conversations vanish
-- for both sides (they come back if the block is removed).
drop policy if exists "Users can view their own messages" on public.messages;
create policy "Users can view their own messages"
  on public.messages for select
  using (
    (auth.uid() = sender_id or auth.uid() = recipient_id)
    and not public.is_blocked_between(sender_id, recipient_id)
  );

drop policy if exists "Approved members can send messages" on public.messages;
create policy "Approved members can send messages"
  on public.messages for insert
  with check (
    auth.uid() = sender_id
    and public.is_approved()
    and not public.is_blocked_between(sender_id, recipient_id)
  );

-- Names of the people you've blocked (their profiles are hidden from you, so
-- this is how the "Blocked members" list shows who they are).
create or replace function public.my_blocked_members()
returns table (id uuid, name text)
language sql
security definer
stable
set search_path = public
as $$
  select b.blocked_id, coalesce(nullif(p.name, ''), 'Member')
  from public.blocks b
  left join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid()
  order by b.created_at desc
$$;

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
drop policy if exists "Approved members can report people" on public.reports;
create policy "Approved members can report people"
  on public.reports for insert
  with check (auth.uid() = reporter_id and public.is_approved() and status = 'open');

drop policy if exists "Admins can view reports" on public.reports;
create policy "Admins can view reports"
  on public.reports for select using (public.is_admin());

drop policy if exists "Admins can update reports" on public.reports;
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
as $$
  select r.id, r.reported_id, coalesce(nullif(rd.name, ''), 'Member'), rd.status,
         coalesce(nullif(rp.name, ''), 'Member'), r.reason, r.details, r.context,
         r.created_at
  from public.reports r
  left join public.profiles rd on rd.id = r.reported_id
  left join public.profiles rp on rp.id = r.reporter_id
  where r.status = 'open' and public.is_admin()
  order by r.created_at
$$;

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
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Lets people remove their own uploaded files (needed for account deletion).
drop policy if exists "Users can delete their own avatar" on storage.objects;
create policy "Users can delete their own avatar"
  on storage.objects for delete
  using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);
