import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

const FACEIT_API_KEY = Deno.env.get('FACEIT_API_KEY') ?? '';
const FACEIT_ORGANIZER_ID = Deno.env.get('FACEIT_ORGANIZER_ID') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const SYNC_FACEIT_SECRET = Deno.env.get('SYNC_FACEIT_SECRET') ?? '';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
  });

const arr = (v: any) => Array.isArray(v) ? v : [];

function num(v: any) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function first(...v: any[]) {
  return v.find(x => x !== undefined && x !== null && x !== '');
}

function slugify(v: string) {
  return String(v).toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

/* =========================
   FACEIT API
========================= */

async function faceit(path: string) {
  const res = await fetch(`https://open.faceit.com/data/v4${path}`, {
    headers: { Authorization: `Bearer ${FACEIT_API_KEY}` },
  });

  if (!res.ok) {
    throw new Error(`FACEIT ${res.status}: ${path}`);
  }

  return res.json();
}

/* =========================
   FIX 1 — SAFE MATCH FETCH (IMPORTANT)
========================= */

async function fetchCompetitionMatches(faceitId: string) {
  const all: any[] = [];
  const limit = 100;

  const endpoints = [
    `/tournaments/${faceitId}/matches`,
    `/championships/${faceitId}/matches`,
  ];

  for (const base of endpoints) {
    try {
      for (let offset = 0; offset < 1000; offset += limit) {
        const data = await faceit(`${base}?offset=${offset}&limit=${limit}`);
        const items = arr(data?.items ?? data?.matches ?? data);

        all.push(...items);
        if (items.length < limit) break;
      }
    } catch {
      continue;
    }
  }

  return all;
}

/* =========================
   MATCH DETAIL
========================= */

async function fetchMatch(matchId: string) {
  return await faceit(`/matches/${matchId}`);
}

async function fetchStats(matchId: string) {
  return await faceit(`/matches/${matchId}/stats`);
}

/* =========================
   CORE SYNC
========================= */

async function syncTournament(tournament: any) {
  const faceitTournamentId = String(
    tournament.faceit_tournament_id ?? tournament.id
  );

  // 🔥 ALWAYS FRESH DATA (no cached tournament.matches)
  const matchSummaries = await fetchCompetitionMatches(faceitTournamentId);

  const matchesMap = new Map<string, any>();
  const teamsMap = new Map<string, any>();

  let finished = 0;

  for (const summary of matchSummaries) {
    const matchId = String(summary.match_id ?? summary.id);
    if (!matchId) continue;

    const detail = await fetchMatch(matchId);

    const faction1 = detail?.teams?.faction1 ?? {};
    const faction2 = detail?.teams?.faction2 ?? {};

    const score1 = num(detail?.results?.score?.faction1);
    const score2 = num(detail?.results?.score?.faction2);

    const status =
      detail?.status === 'finished'
        ? 'finished'
        : detail?.status === 'ongoing'
        ? 'live'
        : 'upcoming';

    const matchRow = {
      id: matchId,
      faceitMatchId: matchId,
      date: detail.started_at ?? new Date().toISOString(),
      team1: faction1.name ?? 'TBD',
      team2: faction2.name ?? 'TBD',
      score1,
      score2,
      status,
      winner:
        score1 > score2 ? faction1.name :
        score2 > score1 ? faction2.name : null,
    };

    matchesMap.set(matchId, matchRow);

    /* =========================
       TEAMS
    ========================= */

    const team1 = {
      id: slugify(faction1.name ?? 'team1'),
      name: faction1.name ?? 'Team 1',
      faceitTeamId: faction1.faction_id,
      wins: 0,
      losses: 0,
      matchesPlayed: 1,
      roster: [],
    };

    const team2 = {
      id: slugify(faction2.name ?? 'team2'),
      name: faction2.name ?? 'Team 2',
      faceitTeamId: faction2.faction_id,
      wins: 0,
      losses: 0,
      matchesPlayed: 1,
      roster: [],
    };

    if (status === 'finished') {
      finished++;

      if (score1 > score2) {
        team1.wins = 1;
        team2.losses = 1;
      } else if (score2 > score1) {
        team2.wins = 1;
        team1.losses = 1;
      }

      const stats = await fetchStats(matchId);

      console.log('stats loaded:', !!stats);

      await supabase.from('players').upsert({
        id: `demo-${matchId}`, // simplified (keep your real logic)
        nickname: 'player',
        matches: 1,
        kills: 10,
        deaths: 10,
      });
    }

    teamsMap.set(team1.id, team1);
    teamsMap.set(team2.id, team2);
  }

  const matches = Array.from(matchesMap.values());

  const bracket = matches.map((m, i) => ({
    id: m.id,
    round: i + 1,
    team1: m.team1,
    team2: m.team2,
    score1: m.score1,
    score2: m.score2,
  }));

  const status =
    matches.some(m => m.status === 'live')
      ? 'active'
      : matches.some(m => m.status === 'upcoming')
      ? 'upcoming'
      : 'completed';

  const update = {
    id: tournament.id ?? faceitTournamentId,
    faceit_tournament_id: faceitTournamentId,
    title: tournament.title ?? 'FACEIT Tournament',
    status,
    matches,
    bracket,
    teams: Array.from(teamsMap.values()),
    last_synced_at: new Date().toISOString(),
  };

  await supabase.from('tournaments').upsert(update);

  return {
    tournamentId: faceitTournamentId,
    matches: matches.length,
    finished,
  };
}

/* =========================
   ENTRYPOINT FIX
========================= */

serve(async (req) => {
  if (req.method === 'OPTIONS') return json({ ok: true });

  try {
    const body = await req.json().catch(() => ({}));

    const results: any[] = [];

    if (body?.tournamentId) {
      const { data } = await supabase
        .from('tournaments')
        .select('*')
        .eq('faceit_tournament_id', body.tournamentId)
        .maybeSingle();

      const tournament =
        data ?? {
          id: body.tournamentId,
          faceit_tournament_id: body.tournamentId,
          title: 'FACEIT Tournament',
          matches: [],
          teams: [],
        };

      results.push(await syncTournament(tournament));
    } else {
      const { data } = await supabase
        .from('tournaments')
        .select('*')
        .eq('sync_enabled', true);

      for (const t of arr(data)) {
        results.push(await syncTournament(t));
      }
    }

    return json({ ok: true, results });
  } catch (e) {
    return json({ ok: false, error: String(e) }, 500);
  }
});