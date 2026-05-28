-- Persistent FACEIT team rating table.
-- Run this once in Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.teams (
  id text primary key,
  name text not null,
  logo text,
  faceit_team_id text,
  source text not null default 'faceit',
  matches_played integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  tournaments_count integer not null default 0,
  rating numeric not null default 0,
  win_rate numeric not null default 0,
  roster jsonb not null default '[]'::jsonb,
  match_history jsonb not null default '[]'::jsonb,
  faceit_tournament_ids jsonb not null default '[]'::jsonb,
  last_faceit_match_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.teams add column if not exists logo text;
alter table public.teams add column if not exists faceit_team_id text;
alter table public.teams add column if not exists source text not null default 'faceit';
alter table public.teams add column if not exists matches_played integer not null default 0;
alter table public.teams add column if not exists wins integer not null default 0;
alter table public.teams add column if not exists losses integer not null default 0;
alter table public.teams add column if not exists tournaments_count integer not null default 0;
alter table public.teams add column if not exists rating numeric not null default 0;
alter table public.teams add column if not exists win_rate numeric not null default 0;
alter table public.teams add column if not exists roster jsonb not null default '[]'::jsonb;
alter table public.teams add column if not exists match_history jsonb not null default '[]'::jsonb;
alter table public.teams add column if not exists faceit_tournament_ids jsonb not null default '[]'::jsonb;
alter table public.teams add column if not exists last_faceit_match_at timestamptz;
alter table public.teams add column if not exists created_at timestamptz not null default now();
alter table public.teams add column if not exists updated_at timestamptz not null default now();

create index if not exists teams_rating_idx on public.teams (rating desc);
create index if not exists teams_faceit_team_id_idx on public.teams (faceit_team_id);
create index if not exists teams_source_idx on public.teams (source);

-- Backfill saved teams from already synced finished FACEIT matches.
insert into public.teams (
  id, name, logo, faceit_team_id, source,
  matches_played, wins, losses, tournaments_count, rating, win_rate,
  roster, match_history, faceit_tournament_ids, last_faceit_match_at
)
with finished as (
  select
    t.faceit_tournament_id,
    t.title as tournament_title,
    t.teams,
    match
  from public.tournaments t
  cross join lateral jsonb_array_elements(coalesce(t.matches, '[]'::jsonb)) as match
  where coalesce(t.source, '') = 'faceit'
    and coalesce(match->>'status', '') = 'finished'
), sides as (
  select
    coalesce(team_meta->>'faceitTeamId', team_meta->>'id', lower(regexp_replace(match->>'team1', '[^a-zA-Z0-9а-яА-ЯёЁ]+', '-', 'g'))) as id,
    match->>'team1' as name,
    team_meta->>'logo' as logo,
    coalesce(team_meta->>'faceitTeamId', team_meta->>'id') as faceit_team_id,
    faceit_tournament_id,
    tournament_title,
    match,
    coalesce((match->>'score1')::int, 0) as score_for,
    coalesce((match->>'score2')::int, 0) as score_against
  from finished f
  left join lateral (
    select team
    from jsonb_array_elements(coalesce(f.teams, '[]'::jsonb)) as team
    where lower(team->>'name') = lower(f.match->>'team1')
    limit 1
  ) team_lookup(team_meta) on true

  union all

  select
    coalesce(team_meta->>'faceitTeamId', team_meta->>'id', lower(regexp_replace(match->>'team2', '[^a-zA-Z0-9а-яА-ЯёЁ]+', '-', 'g'))) as id,
    match->>'team2' as name,
    team_meta->>'logo' as logo,
    coalesce(team_meta->>'faceitTeamId', team_meta->>'id') as faceit_team_id,
    faceit_tournament_id,
    tournament_title,
    match,
    coalesce((match->>'score2')::int, 0) as score_for,
    coalesce((match->>'score1')::int, 0) as score_against
  from finished f
  left join lateral (
    select team
    from jsonb_array_elements(coalesce(f.teams, '[]'::jsonb)) as team
    where lower(team->>'name') = lower(f.match->>'team2')
    limit 1
  ) team_lookup(team_meta) on true
), agg as (
  select
    id,
    max(name) as name,
    max(logo) as logo,
    max(faceit_team_id) as faceit_team_id,
    count(*)::int as matches_played,
    sum(case when score_for > score_against then 1 else 0 end)::int as wins,
    sum(case when score_for < score_against then 1 else 0 end)::int as losses,
    count(distinct faceit_tournament_id)::int as tournaments_count,
    jsonb_agg(distinct to_jsonb(faceit_tournament_id)) as faceit_tournament_ids,
    max(match->>'date') as last_faceit_match_at,
    jsonb_agg(jsonb_build_object(
      'id', match->>'id',
      'date', match->>'date',
      'event', tournament_title,
      'tournamentId', faceit_tournament_id,
      'opponent', case when name = match->>'team1' then match->>'team2' else match->>'team1' end,
      'score1', score_for,
      'score2', score_against,
      'result', case when score_for > score_against then 'win' when score_for < score_against then 'loss' else 'draw' end,
      'map', match->>'map'
    ) order by match->>'date' desc) as match_history
  from sides
  where id is not null and name is not null and name <> ''
  group by id
)
select
  id,
  name,
  logo,
  faceit_team_id,
  'faceit',
  matches_played,
  wins,
  losses,
  tournaments_count,
  round(greatest(0, wins * 100 + (wins::numeric / greatest(matches_played, 1)) * 250 - losses * 20 + greatest(tournaments_count - 1, 0) * 10), 1),
  round((wins::numeric / greatest(matches_played, 1)) * 100, 1),
  '[]'::jsonb,
  match_history,
  faceit_tournament_ids,
  nullif(last_faceit_match_at, '')::timestamptz
from agg
on conflict (id) do update set
  name = excluded.name,
  logo = coalesce(excluded.logo, public.teams.logo),
  faceit_team_id = coalesce(excluded.faceit_team_id, public.teams.faceit_team_id),
  matches_played = excluded.matches_played,
  wins = excluded.wins,
  losses = excluded.losses,
  tournaments_count = excluded.tournaments_count,
  rating = excluded.rating,
  win_rate = excluded.win_rate,
  match_history = excluded.match_history,
  faceit_tournament_ids = excluded.faceit_tournament_ids,
  last_faceit_match_at = excluded.last_faceit_match_at,
  updated_at = now();


-- Admin allowlist. Only users listed here can manage content through RLS.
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

alter table public.teams enable row level security;

drop policy if exists "Public read teams" on public.teams;
create policy "Public read teams" on public.teams
for select using (true);

drop policy if exists "Admins manage teams" on public.teams;
create policy "Admins manage teams" on public.teams
for all using (public.is_admin())
with check (public.is_admin());
