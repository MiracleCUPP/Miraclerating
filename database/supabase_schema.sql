-- Miracle Platform database schema for Supabase
-- Run this file in Supabase SQL Editor.

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────────────────────
-- Helpers
-- ─────────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- Tournaments
-- ─────────────────────────────────────────────────────────────
create table if not exists public.tournaments (
  id text primary key,
  title text not null,
  date date not null,
  end_date date,
  format text default '',
  description text default '',
  full_description text,
  banner text default '',
  teams jsonb not null default '[]'::jsonb,
  bracket jsonb not null default '[]'::jsonb,
  group_table jsonb not null default '[]'::jsonb,
  player_ratings jsonb not null default '[]'::jsonb,
  status text not null default 'upcoming' check (status in ('active', 'completed', 'upcoming')),
  telegram_link text default '',
  prize_pool text,
  game text,
  location text,
  event_type text,
  group_stage_format text,
  playoffs_format text,
  map_pool jsonb not null default '[]'::jsonb,
  related_events jsonb not null default '[]'::jsonb,
  invite_date date,
  ranking_date date,
  player_share text,
  matches jsonb not null default '[]'::jsonb,
  prize_distribution jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Existing projects may already have this table without new columns.
alter table public.tournaments add column if not exists end_date date;
alter table public.tournaments add column if not exists full_description text;
alter table public.tournaments add column if not exists banner text default '';
alter table public.tournaments add column if not exists teams jsonb not null default '[]'::jsonb;
alter table public.tournaments add column if not exists bracket jsonb not null default '[]'::jsonb;
alter table public.tournaments add column if not exists group_table jsonb not null default '[]'::jsonb;
alter table public.tournaments add column if not exists player_ratings jsonb not null default '[]'::jsonb;
alter table public.tournaments add column if not exists telegram_link text default '';
alter table public.tournaments add column if not exists prize_pool text;
alter table public.tournaments add column if not exists game text;
alter table public.tournaments add column if not exists location text;
alter table public.tournaments add column if not exists event_type text;
alter table public.tournaments add column if not exists group_stage_format text;
alter table public.tournaments add column if not exists playoffs_format text;
alter table public.tournaments add column if not exists map_pool jsonb not null default '[]'::jsonb;
alter table public.tournaments add column if not exists related_events jsonb not null default '[]'::jsonb;
alter table public.tournaments add column if not exists invite_date date;
alter table public.tournaments add column if not exists ranking_date date;
alter table public.tournaments add column if not exists player_share text;
alter table public.tournaments add column if not exists matches jsonb not null default '[]'::jsonb;
alter table public.tournaments add column if not exists prize_distribution jsonb not null default '[]'::jsonb;
alter table public.tournaments add column if not exists created_at timestamptz not null default now();
alter table public.tournaments add column if not exists updated_at timestamptz not null default now();

drop trigger if exists tournaments_set_updated_at on public.tournaments;
create trigger tournaments_set_updated_at
before update on public.tournaments
for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- News
-- ─────────────────────────────────────────────────────────────
create table if not exists public.news (
  id text primary key,
  title text not null,
  date date not null,
  image text default '',
  short_text text default '',
  full_text text default '',
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Existing projects may already have this table without new columns.
alter table public.news add column if not exists image text default '';
alter table public.news add column if not exists short_text text default '';
alter table public.news add column if not exists full_text text default '';
alter table public.news add column if not exists is_pinned boolean not null default false;
alter table public.news add column if not exists created_at timestamptz not null default now();
alter table public.news add column if not exists updated_at timestamptz not null default now();

drop trigger if exists news_set_updated_at on public.news;
create trigger news_set_updated_at
before update on public.news
for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- Players / rating
-- ─────────────────────────────────────────────────────────────
create table if not exists public.players (
  id text primary key,
  nickname text not null,
  kills integer not null default 0,
  deaths integer not null default 0,
  assists integer not null default 0,
  headshots integer not null default 0,
  matches integer not null default 0,
  avatar text,
  image text,
  real_name text,
  country text,
  country_code text,
  age integer,
  current_team text,
  current_team_id text,
  role text,
  prize_money text,
  faceit_nickname text,
  faceit_id text,
  faceit_elo integer,
  faceit_level integer,
  faceit_rating numeric,
  adr numeric,
  kd_ratio numeric,
  kr_ratio numeric,
  hs_percent numeric,
  swing numeric,
  rounds integer,
  wins integer,
  penta_kills integer not null default 0,
  quadra_kills integer not null default 0,
  triple_kills integer not null default 0,
  double_kills integer not null default 0,
  mvps integer not null default 0,
  faceit_stats jsonb not null default '{}'::jsonb,
  maps integer,
  win_rate numeric,
  firepower integer,
  entrying integer,
  trading integer,
  opening integer,
  clutching integer,
  sniping integer,
  utility integer,
  teams_history jsonb not null default '[]'::jsonb,
  match_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Existing projects may already have this table without new columns.
alter table public.players add column if not exists kills integer not null default 0;
alter table public.players add column if not exists deaths integer not null default 0;
alter table public.players add column if not exists assists integer not null default 0;
alter table public.players add column if not exists headshots integer not null default 0;
alter table public.players add column if not exists matches integer not null default 0;
alter table public.players add column if not exists avatar text;
alter table public.players add column if not exists image text;
alter table public.players add column if not exists real_name text;
alter table public.players add column if not exists country text;
alter table public.players add column if not exists country_code text;
alter table public.players add column if not exists age integer;
alter table public.players add column if not exists current_team text;
alter table public.players add column if not exists current_team_id text;
alter table public.players add column if not exists role text;
alter table public.players add column if not exists prize_money text;
alter table public.players add column if not exists faceit_nickname text;
alter table public.players add column if not exists faceit_id text;
alter table public.players add column if not exists faceit_elo integer;
alter table public.players add column if not exists faceit_level integer;
alter table public.players add column if not exists faceit_rating numeric;
alter table public.players add column if not exists adr numeric;
alter table public.players add column if not exists kd_ratio numeric;
alter table public.players add column if not exists kr_ratio numeric;
alter table public.players add column if not exists hs_percent numeric;
alter table public.players add column if not exists swing numeric;
alter table public.players add column if not exists rounds integer;
alter table public.players add column if not exists wins integer;
alter table public.players add column if not exists penta_kills integer not null default 0;
alter table public.players add column if not exists quadra_kills integer not null default 0;
alter table public.players add column if not exists triple_kills integer not null default 0;
alter table public.players add column if not exists double_kills integer not null default 0;
alter table public.players add column if not exists mvps integer not null default 0;
alter table public.players add column if not exists faceit_stats jsonb not null default '{}'::jsonb;
alter table public.players add column if not exists maps integer;
alter table public.players add column if not exists win_rate numeric;
alter table public.players add column if not exists firepower integer;
alter table public.players add column if not exists entrying integer;
alter table public.players add column if not exists trading integer;
alter table public.players add column if not exists opening integer;
alter table public.players add column if not exists clutching integer;
alter table public.players add column if not exists sniping integer;
alter table public.players add column if not exists utility integer;
alter table public.players add column if not exists teams_history jsonb not null default '[]'::jsonb;
alter table public.players add column if not exists match_history jsonb not null default '[]'::jsonb;
alter table public.players add column if not exists created_at timestamptz not null default now();
alter table public.players add column if not exists updated_at timestamptz not null default now();

drop trigger if exists players_set_updated_at on public.players;
create trigger players_set_updated_at
before update on public.players
for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- Site settings, including ad stands
-- adStands is stored as JSON string in value because the frontend
-- already saves all settings through one settings table.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

alter table public.settings add column if not exists value text not null default '';
alter table public.settings add column if not exists updated_at timestamptz not null default now();

drop trigger if exists settings_set_updated_at on public.settings;
create trigger settings_set_updated_at
before update on public.settings
for each row execute function public.set_updated_at();

insert into public.settings (key, value) values
  ('logo', 'MIRACLE'),
  ('logoType', 'text'),
  ('organizationName', 'Miracle'),
  ('adStands', '[]')
on conflict (key) do nothing;

-- ─────────────────────────────────────────────────────────────
-- Row Level Security
-- Public visitors can read content. Only logged-in Supabase users
-- can create, edit or delete content from the admin panel.
-- ─────────────────────────────────────────────────────────────
alter table public.tournaments enable row level security;
alter table public.news enable row level security;
alter table public.players enable row level security;
alter table public.settings enable row level security;

drop policy if exists "Public read tournaments" on public.tournaments;
create policy "Public read tournaments" on public.tournaments
for select using (true);

drop policy if exists "Admins manage tournaments" on public.tournaments;
create policy "Admins manage tournaments" on public.tournaments
for all using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Public read news" on public.news;
create policy "Public read news" on public.news
for select using (true);

drop policy if exists "Admins manage news" on public.news;
create policy "Admins manage news" on public.news
for all using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Public read players" on public.players;
create policy "Public read players" on public.players
for select using (true);

drop policy if exists "Admins manage players" on public.players;
create policy "Admins manage players" on public.players
for all using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Public read settings" on public.settings;
create policy "Public read settings" on public.settings
for select using (true);

drop policy if exists "Admins manage settings" on public.settings;
create policy "Admins manage settings" on public.settings
for all using (public.is_admin())
with check (public.is_admin());

-- ─────────────────────────────────────────────────────────────
-- Advertisement stands
-- Рекламные стенды для правой колонки главной страницы.
-- Новая отдельная таблица нужна, чтобы стенды стабильно сохранялись
-- и редактировались из админ-панели.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.ad_stands (
  id text primary key,
  title text not null default '',
  description text not null default '',
  image text,
  link text,
  button_text text not null default '',
  placement text not null default 'right-column' check (placement in ('right-column','left-edge','right-edge')),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ad_stands add column if not exists placement text not null default 'right-column';

drop trigger if exists ad_stands_set_updated_at on public.ad_stands;
create trigger ad_stands_set_updated_at
before update on public.ad_stands
for each row execute function public.set_updated_at();


alter table public.ad_stands enable row level security;

drop policy if exists "Public read ad_stands" on public.ad_stands;
create policy "Public read ad_stands" on public.ad_stands
for select using (true);

drop policy if exists "Admins manage ad_stands" on public.ad_stands;
create policy "Admins manage ad_stands" on public.ad_stands
for all using (public.is_admin())
with check (public.is_admin());

-- ─────────────────────────────────────────────────────────────
-- FACEIT-only sync fields
-- ─────────────────────────────────────────────────────────────
alter table public.tournaments add column if not exists faceit_tournament_id text;
alter table public.tournaments add column if not exists faceit_championship_id text;
alter table public.tournaments add column if not exists faceit_organizer_id text;
alter table public.tournaments add column if not exists sync_enabled boolean not null default false;
alter table public.tournaments add column if not exists last_synced_at timestamptz;
alter table public.tournaments add column if not exists source text default 'manual';

alter table public.players add column if not exists source text default 'manual';
alter table public.players add column if not exists stats_source text;
alter table public.players add column if not exists last_faceit_match_at timestamptz;
alter table public.players add column if not exists faceit_tournament_ids jsonb not null default '[]'::jsonb;

create index if not exists tournaments_faceit_tournament_id_idx on public.tournaments (faceit_tournament_id);
create index if not exists tournaments_sync_enabled_idx on public.tournaments (sync_enabled);
create index if not exists tournaments_source_idx on public.tournaments (source);
create index if not exists players_faceit_id_idx on public.players (faceit_id);
create index if not exists players_stats_source_idx on public.players (stats_source);

-- Optional cleanup for the old local/test tournament that was used only as a mock.
-- It removes obvious test/demo tournaments, not real FACEIT-synced rows.
delete from public.tournaments
where coalesce(source, 'manual') <> 'faceit'
  and faceit_tournament_id is null
  and (
    lower(coalesce(title, '')) like '%test%'
    or lower(coalesce(title, '')) like '%тест%'
    or lower(coalesce(title, '')) like '%iem atlanta 2026%'
    or lower(coalesce(title, '')) like '%natus vincere%'
  );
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

alter table public.teams enable row level security;

drop policy if exists "Public read teams" on public.teams;
create policy "Public read teams" on public.teams
for select using (true);

drop policy if exists "Admins manage teams" on public.teams;
create policy "Admins manage teams" on public.teams
for all using (public.is_admin())
with check (public.is_admin());
