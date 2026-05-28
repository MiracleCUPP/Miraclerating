-- FACEIT-only patch for existing Supabase projects.
-- Run in Supabase SQL Editor if you already executed an older schema.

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

create index if not exists tournaments_faceit_tournament_id_idx on public.tournaments (faceit_tournament_id);
create index if not exists tournaments_sync_enabled_idx on public.tournaments (sync_enabled);
create index if not exists tournaments_source_idx on public.tournaments (source);
create index if not exists players_faceit_id_idx on public.players (faceit_id);
create index if not exists players_stats_source_idx on public.players (stats_source);

-- Optional: delete obvious mock/test tournament.
delete from public.tournaments
where coalesce(source, 'manual') <> 'faceit'
  and faceit_tournament_id is null
  and (
    lower(coalesce(title, '')) like '%test%'
    or lower(coalesce(title, '')) like '%тест%'
    or lower(coalesce(title, '')) like '%iem atlanta 2026%'
    or lower(coalesce(title, '')) like '%natus vincere%'
  );
