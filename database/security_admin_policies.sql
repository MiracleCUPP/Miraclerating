-- Security hardening for admin-only writes.
-- 1) Run this in Supabase SQL Editor.
-- 2) Replace YOUR_AUTH_USER_ID and YOUR_EMAIL below with your account from auth.users.

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz default now()
);

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

-- Find your user id:
-- select id, email from auth.users;

-- Add yourself as admin:
-- insert into public.admin_users (user_id, email)
-- values ('YOUR_AUTH_USER_ID', 'YOUR_EMAIL')
-- on conflict (user_id) do nothing;

drop policy if exists "Admins manage tournaments" on public.tournaments;
create policy "Admins manage tournaments" on public.tournaments
for all using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Admins manage news" on public.news;
create policy "Admins manage news" on public.news
for all using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Admins manage players" on public.players;
create policy "Admins manage players" on public.players
for all using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Admins manage settings" on public.settings;
create policy "Admins manage settings" on public.settings
for all using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Admins manage ad_stands" on public.ad_stands;
create policy "Admins manage ad_stands" on public.ad_stands
for all using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Admins manage teams" on public.teams;
create policy "Admins manage teams" on public.teams
for all using (public.is_admin())
with check (public.is_admin());
