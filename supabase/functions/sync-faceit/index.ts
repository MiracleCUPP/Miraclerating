// ============================================================
// Edge Function — sync-faceit
// Берёт турниры и матчи FACEIT, обновляет live score,
// а после finished создаёт профили команд/игроков из FACEIT stats.
//
// Secrets:
//   FACEIT_API_KEY
//   SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY
//   FACEIT_ORGANIZER_ID       optional, for auto-creating tournament tabs
//   SYNC_FACEIT_SECRET        optional, protects public function calls
//
// Deploy:
//   supabase functions deploy sync-faceit --no-verify-jwt
//
// Call manually:
//   POST https://<project>.functions.supabase.co/sync-faceit
//   body: { "tournamentId": "FACEIT_TOURNAMENT_ID" }  // optional
// ============================================================

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

const FACEIT_API_KEY = Deno.env.get('FACEIT_API_KEY') ?? '';
const FACEIT_ORGANIZER_ID = Deno.env.get('FACEIT_ORGANIZER_ID') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const SYNC_FACEIT_SECRET = Deno.env.get('SYNC_FACEIT_SECRET') ?? '';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  },
});

const slugify = (value: string) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9а-яё]+/gi, '-')
    .replace(/^-+|-+$/g, '') || 'unknown';

const arr = (value: unknown): any[] => Array.isArray(value) ? value : [];
const num = (value: unknown): number => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const parsed = Number(String(value ?? '').replace('%', '').replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
};
const first = (...values: any[]) => values.find((v) => v !== undefined && v !== null && v !== '');

function safeTimestamp(value: any): Date | null {
  const raw = first(value);
  if (raw === undefined || raw === null || raw === '') return null;

  const normalizeDate = (date: Date) => {
    if (Number.isNaN(date.getTime())) return null;
    const year = date.getUTCFullYear();
    // Prevent broken dates like 1970 or 58374 from ever reaching the DB.
    if (year < 2000 || year > 2100) return null;
    return date;
  };

  const fromNumber = (input: number) => {
    if (!Number.isFinite(input) || input <= 0) return null;

    // FACEIT usually returns seconds, but some payloads may contain ms/us.
    let ms = input;
    if (input >= 1000000000000000) ms = input / 1000; // microseconds
    else if (input >= 1000000000000) ms = input; // milliseconds
    else if (input >= 1000000000) ms = input * 1000; // seconds
    else return null;

    return normalizeDate(new Date(ms));
  };

  if (typeof raw === 'number') return fromNumber(raw);

  if (typeof raw === 'object') {
    return safeTimestamp(
      first(
        raw.date,
        raw.start,
        raw.start_at,
        raw.started_at,
        raw.timestamp,
        raw.time,
        raw.value,
      )
    );
  }

  const s = String(raw).trim();
  if (!s) return null;

  if (/^\d+(\.\d+)?$/.test(s)) {
    return fromNumber(Number(s));
  }

  return normalizeDate(new Date(s));
}

function safeDate(value: any) {
  return safeTimestamp(value)?.toISOString().slice(0, 10) ?? new Date().toISOString().slice(0, 10);
}

function safeDateTime(value: any) {
  return safeTimestamp(value)?.toISOString() ?? null;
}

function safeTime(value: any) {
  return safeTimestamp(value)?.toISOString().slice(11, 16) ?? '';
}

const cleanText = (value: any, fallback = '') => String(first(value) ?? fallback ?? '');

function compact<T>(values: T[]) {
  return values.filter((value) => value !== undefined && value !== null && String(value).trim() !== '');
}

function humanize(value: any) {
  return String(value ?? '')
    .replace(/^de[_-]/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function readMapName(value: any) {
  const raw = typeof value === 'string'
    ? value
    : first(
        value?.name,
        value?.label,
        value?.map,
        value?.map_name,
        value?.mapName,
        value?.game_map,
        value?.game_map_id,
        value?.id,
        value?.guid,
      );

  if (!raw) return '';
  const normalized = humanize(raw);
  const known: Record<string, string> = {
    ancient: 'Ancient',
    anubis: 'Anubis',
    cache: 'Cache',
    cobblestone: 'Cobblestone',
    dust2: 'Dust2',
    'dust 2': 'Dust2',
    inferno: 'Inferno',
    mirage: 'Mirage',
    nuke: 'Nuke',
    overpass: 'Overpass',
    train: 'Train',
    tuscan: 'Tuscan',
    vertigo: 'Vertigo',
  };
  const key = normalized.toLowerCase();
  return known[key] ?? normalized;
}

function collectMapCandidates(data: any, output: any[] = [], depth = 0) {
  if (!data || depth > 4) return output;

  if (Array.isArray(data)) {
    for (const item of data) collectMapCandidates(item, output, depth + 1);
    return output;
  }

  if (typeof data !== 'object') return output;

  for (const [key, value] of Object.entries(data)) {
    if (/map/i.test(key) && Array.isArray(value)) {
      output.push(...value);
    }
    if (/voting|settings|config|configuration|rules|match/i.test(key) && value && typeof value === 'object') {
      collectMapCandidates(value, output, depth + 1);
    }
  }

  return output;
}

const DEFAULT_CS2_MAP_POOL = [
  'Dust2',
  'Mirage',
  'Nuke',
  'Ancient',
  'Inferno',
  'Overpass',
  'Anubis',
];

const MAP_NAME_ALIASES: Record<string, string> = {
  dust2: 'Dust2',
  de_dust2: 'Dust2',
  mirage: 'Mirage',
  de_mirage: 'Mirage',
  nuke: 'Nuke',
  de_nuke: 'Nuke',
  ancient: 'Ancient',
  de_ancient: 'Ancient',
  inferno: 'Inferno',
  de_inferno: 'Inferno',
  overpass: 'Overpass',
  de_overpass: 'Overpass',
  anubis: 'Anubis',
  de_anubis: 'Anubis',
};

function normalizeMapName(value: string) {
  const clean = value.trim();
  if (!clean) return '';
  const key = clean.toLowerCase().replace(/\s+/g, '').replace(/^de-/, 'de_');
  return MAP_NAME_ALIASES[key] ?? clean.replace(/^de[_-]/i, '').replace(/^./, (char) => char.toUpperCase());
}

function readMapPool(data: any) {
  const explicit = [
    data?.map_pool,
    data?.mapPool,
    data?.maps,
    data?.voting?.map?.entities,
    data?.voting?.map?.pick,
    data?.voting?.map?.maps,
    data?.voting?.maps,
    data?.settings?.map_pool,
    data?.settings?.mapPool,
    data?.settings?.maps,
    data?.match_config?.map_pool,
    data?.match_config?.maps,
    data?.match_configuration?.map_pool,
    data?.match_configuration?.maps,
    data?.matchConfiguration?.mapPool,
    data?.matchConfiguration?.maps,
    data?.rules?.map_pool,
    data?.rules?.maps,
  ].filter(Array.isArray).flat();

  const recursive = collectMapCandidates(data);
  const maps = [...explicit, ...recursive]
    .map(readMapName)
    .map((name) => normalizeMapName(String(name)))
    .filter(Boolean);

  const uniqueMaps = Array.from(new Set(maps));

  // FACEIT Open API often does not expose the configured map pool
  // before matches are generated. Use a CS2 fallback so the site
  // shows maps immediately after the tournament is created.
  return uniqueMaps.length ? uniqueMaps : DEFAULT_CS2_MAP_POOL;
}

function normalizeFormatName(value: any) {
  const raw = String(first(value) ?? '').trim();
  if (!raw) return '';
  const key = raw.toLowerCase().replace(/[\s-]+/g, '_');
  const map: Record<string, string> = {
    single_elimination: 'Single elimination',
    singleelim: 'Single elimination',
    double_elimination: 'Double elimination',
    doubleelim: 'Double elimination',
    round_robin: 'Round robin',
    swiss: 'Swiss',
    ladder: 'Ladder',
    league: 'League',
  };
  return map[key] ?? humanize(raw);
}

function readPlayoffsFormat(data: any) {
  return normalizeFormatName(first(
    data?.playoffs_format,
    data?.playoffsFormat,
    data?.bracket?.type,
    data?.bracket_type,
    data?.bracketType,
    data?.schedule?.type,
    data?.settings?.bracket_type,
    data?.settings?.bracketType,
    data?.settings?.playoffs_format,
    data?.rules?.bracket_type,
    data?.rules?.type,
    data?.championship_type,
    data?.type,
  )) || 'Single elimination';
}

function readGroupStageFormat(data: any) {
  return normalizeFormatName(first(
    data?.group_stage_format,
    data?.groupStageFormat,
    data?.group_stage?.type,
    data?.groupStage?.type,
    data?.settings?.group_stage_format,
    data?.settings?.groupStageFormat,
  ));
}

function readTournamentFormat(data: any, competitionType = '') {
  const gameMode = normalizeFormatName(first(
    data?.game_mode,
    data?.gameMode,
    data?.mode,
    data?.match_type,
    data?.matchType,
  ));
  const teamSize = first(data?.team_size, data?.teamSize, data?.team_size_label, data?.settings?.team_size, data?.match_configuration?.team_size);
  const bracket = readPlayoffsFormat(data);
  const parts = compact([
    teamSize ? `${teamSize}v${teamSize}` : '',
    gameMode,
    bracket,
  ]);

  return parts.length ? parts.join(' / ') : (competitionType === 'championship' ? 'Championship' : 'FACEIT');
}


async function faceit(path: string) {
  if (!FACEIT_API_KEY) throw new Error('FACEIT_API_KEY is missing');

  const url = `https://open.faceit.com/data/v4${path}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${FACEIT_API_KEY}` },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`FACEIT ${res.status}: ${path} ${text.slice(0, 400)}`);
  }

  return res.json();
}

function normalizeStatus(status: unknown) {
  const s = String(status ?? '').toLowerCase();
  if (['finished', 'cancelled', 'canceled'].includes(s)) return 'finished';
  if (['ongoing', 'live', 'playing', 'in_progress', 'in-progress'].includes(s)) return 'live';
  return 'upcoming';
}

function readScore(...sources: any[]) {
  const candidates = sources.flatMap((match) => [
    match?.results?.score,
    match?.results?.scores,
    match?.detailed_results?.score,
    match?.detailed_results?.scores,
    match?.score,
    match?.scores,
    match?.summary?.results?.score,
    match?.summary?.score,
    match,
  ]).filter(Boolean);

  for (const score of candidates) {
    const score1 = first(
      score.faction1,
      score.faction_1,
      score.team1,
      score.team_1,
      score.home,
      score[0],
      score.score_team1,
      score.score1,
    );
    const score2 = first(
      score.faction2,
      score.faction_2,
      score.team2,
      score.team_2,
      score.away,
      score[1],
      score.score_team2,
      score.score2,
    );

    if (score1 !== undefined || score2 !== undefined) {
      return {
        score1: score1 === undefined ? undefined : num(score1),
        score2: score2 === undefined ? undefined : num(score2),
      };
    }
  }

  return { score1: undefined, score2: undefined };
}

function readRoundNumber(value: any, fallback = 1) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const match = String(value ?? '').match(/\d+/);
  return match ? Number(match[0]) : fallback;
}

function readBracketStage(...values: any[]) {
  const text = values.filter(Boolean).map((value) => String(value)).join(' ').toLowerCase();
  if (/grand|гранд/.test(text)) return 'grand_final';
  if (/lower|loser|loss|лузер|нижн/.test(text)) return 'lower';
  if (/swiss|швейцар/.test(text)) return 'swiss';
  if (/round\s*robin|group|групп|кругов/.test(text)) return 'group';
  if (/upper|winner|верхн|побед/.test(text)) return 'upper';
  if (/double|single|elimination|playoff|выбывание|плей/.test(text)) return 'upper';
  return 'other';
}

function readBracketLabel(stage: string, round: any, fallbackTitle = '') {
  const raw = String(first(round, '')).trim();
  if (raw) return raw;
  if (stage === 'lower') return 'Lower bracket';
  if (stage === 'upper') return 'Upper bracket';
  if (stage === 'grand_final') return 'Grand final';
  if (stage === 'swiss') return 'Swiss round';
  if (stage === 'group') return 'Group round';
  return fallbackTitle || 'Round';
}

function prizeText(value: any) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return value.trim();

  const amount = first(value.amount, value.value, value.prize, value.reward, value.cash, value.total);
  const currency = first(value.currency, value.currency_code, value.currencyCode, value.unit);
  const text = [amount, currency].filter((part) => part !== undefined && part !== null && part !== '').join(' ');
  return text.trim();
}

function readPrizePool(data: any) {
  const direct = first(
    data?.prize_pool,
    data?.prizePool,
    data?.total_prize,
    data?.totalPrize,
    data?.prize,
    data?.prizes?.total,
    data?.prizes?.pool,
    data?.settings?.prize_pool,
    data?.championship?.prize_pool,
  );
  return prizeText(direct);
}

function readPrizeDistribution(data: any) {
  const source = first(
    Array.isArray(data?.prize_distribution) ? data.prize_distribution : undefined,
    Array.isArray(data?.prizeDistribution) ? data.prizeDistribution : undefined,
    Array.isArray(data?.prizes?.distribution) ? data.prizes.distribution : undefined,
    Array.isArray(data?.prizes?.items) ? data.prizes.items : undefined,
    Array.isArray(data?.prizes) ? data.prizes : undefined,
  );

  return arr(source).map((item: any, index: number) => {
    const place = first(item.place, item.placement, item.rank, item.position, item.name, item.title, `${index + 1}`);
    const prize = prizeText(first(item.prize, item.amount, item.value, item.reward, item.cash, item));
    return { id: String(first(item.id, `${index + 1}-${slugify(String(place))}`)), place: String(place), prize };
  }).filter((item) => item.place && item.prize);
}

function readFaction(match: any, faction: 'faction1' | 'faction2') {
  const data = match?.teams?.[faction] ?? match?.teams?.[faction === 'faction1' ? 0 : 1] ?? {};
  return {
    id: first(data.faction_id, data.team_id, data.id, slugify(data.name ?? faction)),
    name: first(data.name, data.nickname, data.faction_name, faction === 'faction1' ? 'Team 1' : 'Team 2'),
    avatar: first(data.avatar, data.logo, data.image),
    roster: arr(data.roster).map((p: any) => ({
      id: first(p.player_id, p.id, slugify(p.nickname ?? p.name ?? 'player')),
      playerId: first(p.player_id, p.id, slugify(p.nickname ?? p.name ?? 'player')),
      nickname: first(p.nickname, p.name, p.game_player_name, '?'),
      avatar: first(p.avatar, p.image),
      faceitNickname: first(p.nickname, p.name, p.game_player_name),
    })),
  };
}


function readWinnerName(detail: any, summary: any, faction1: any, faction2: any, score1?: number, score2?: number) {
  const raw = String(first(
    detail?.results?.winner,
    detail?.winner,
    detail?.winning_faction,
    summary?.results?.winner,
    summary?.winner,
    '',
  ));
  const normalized = raw.toLowerCase();

  if (normalized) {
    if ([String(faction1.id).toLowerCase(), String(faction1.name).toLowerCase(), 'faction1', 'team1'].includes(normalized)) return faction1.name;
    if ([String(faction2.id).toLowerCase(), String(faction2.name).toLowerCase(), 'faction2', 'team2'].includes(normalized)) return faction2.name;
  }

  if (score1 !== undefined && score2 !== undefined && score1 !== score2) {
    return score1 > score2 ? faction1.name : faction2.name;
  }

  return raw || undefined;
}

function makeTeamFromFaction(faction: any) {
  return {
    id: String(faction.id),
    name: String(faction.name),
    logo: faction.avatar ?? '',
    faceitTeamId: String(faction.id),
    source: 'faceit',
    matchesPlayed: 0,
    wins: 0,
    losses: 0,
    // Ростер для профиля команды заполняем только после finished stats,
    // чтобы не создавать пустые профили игроков до первого FACEIT-матча.
    roster: [],
  };
}

function mergeTeam(existing: any, incoming: any) {
  const roster = new Map<string, any>();
  arr(existing?.roster).forEach((p) => roster.set(String(p.playerId ?? p.id ?? p.nickname), p));
  arr(incoming?.roster).forEach((p) => {
    const key = String(p.playerId ?? p.id ?? p.nickname);
    roster.set(key, { ...roster.get(key), ...p });
  });

  return {
    ...existing,
    ...incoming,
    matchesPlayed: Math.max(num(existing?.matchesPlayed), num(incoming?.matchesPlayed)),
    wins: num(existing?.wins) + num(incoming?.wins),
    losses: num(existing?.losses) + num(incoming?.losses),
    roster: Array.from(roster.values()),
  };
}


function calcTeamRatingValue(matchesPlayed: number, wins: number, losses: number, tournamentsCount: number) {
  const matches = Math.max(num(matchesPlayed), 0);
  const winRate = matches > 0 ? num(wins) / matches : 0;
  const raw = num(wins) * 100 + winRate * 250 - num(losses) * 20 + Math.max(0, tournamentsCount - 1) * 10;
  return Math.round(Math.max(0, raw) * 10) / 10;
}

function mergeRosterMembers(existing: any[], incoming: any[]) {
  const roster = new Map<string, any>();
  arr(existing).forEach((member) => {
    const key = String(first(member.playerId, member.id, member.faceitNickname, member.nickname, '')).toLowerCase();
    if (key) roster.set(key, member);
  });
  arr(incoming).forEach((member) => {
    const key = String(first(member.playerId, member.id, member.faceitNickname, member.nickname, '')).toLowerCase();
    if (!key) return;
    roster.set(key, { ...roster.get(key), ...member });
  });
  return Array.from(roster.values()).filter((member) => member?.nickname && member.nickname !== '?');
}

async function upsertTeamRatingFromFinishedMatch(args: {
  team: any;
  opponent: any;
  matchRow: any;
  faceitTournamentId: string;
  tournamentTitle: string;
  scoreFor: number;
  scoreAgainst: number;
}) {
  try {
    const teamId = String(first(args.team.faceitTeamId, args.team.id, slugify(args.team.name)));
    if (!teamId || teamId === 'unknown') return null;

    const { data: existing, error: readError } = await supabase
      .from('teams')
      .select('*')
      .eq('id', teamId)
      .maybeSingle();

    if (readError) {
      console.warn(`team rating read skipped for ${teamId}:`, readError.message);
      return null;
    }

    const existingHistory = arr(existing?.match_history);
    const alreadyHasMatch = existingHistory.some((match: any) => String(match.id) === String(args.matchRow.id));
    const add = alreadyHasMatch ? 0 : 1;
    const result = args.scoreFor === args.scoreAgainst ? 'draw' : args.scoreFor > args.scoreAgainst ? 'win' : 'loss';
    const wins = num(existing?.wins) + (!alreadyHasMatch && result === 'win' ? 1 : 0);
    const losses = num(existing?.losses) + (!alreadyHasMatch && result === 'loss' ? 1 : 0);
    const matchesPlayed = num(existing?.matches_played) + add;
    const faceitTournamentIds = Array.from(new Set([...arr(existing?.faceit_tournament_ids), args.faceitTournamentId].filter(Boolean).map(String)));
    const tournamentsCount = faceitTournamentIds.length;
    const winRate = matchesPlayed > 0 ? Math.round((wins / matchesPlayed) * 1000) / 10 : 0;
    const rating = calcTeamRatingValue(matchesPlayed, wins, losses, tournamentsCount);
    const roster = mergeRosterMembers(existing?.roster, args.team.roster);

    const nextHistory = alreadyHasMatch ? existingHistory : [{
      id: args.matchRow.id,
      date: args.matchRow.date,
      event: args.tournamentTitle,
      tournamentId: args.faceitTournamentId,
      opponent: args.opponent.name,
      opponentId: args.opponent.faceitTeamId ?? args.opponent.id,
      score1: args.scoreFor,
      score2: args.scoreAgainst,
      result,
      map: args.matchRow.map,
    }, ...existingHistory];

    const row = {
      id: teamId,
      name: String(first(args.team.name, existing?.name, 'Unknown Team')),
      logo: first(args.team.logo, existing?.logo, ''),
      faceit_team_id: String(first(args.team.faceitTeamId, existing?.faceit_team_id, teamId)),
      source: 'faceit',
      matches_played: matchesPlayed,
      wins,
      losses,
      tournaments_count: tournamentsCount,
      rating,
      win_rate: winRate,
      roster,
      match_history: nextHistory,
      faceit_tournament_ids: faceitTournamentIds,
      last_faceit_match_at: args.matchRow.date,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from('teams').upsert(row, { onConflict: 'id' });
    if (error) {
      console.warn(`team rating upsert skipped for ${teamId}:`, error.message);
      return null;
    }

    return row;
  } catch (error) {
    console.warn('team rating sync skipped:', error.message ?? String(error));
    return null;
  }
}

function getItems(payload: any) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.matches)) return payload.matches;
  return [];
}

function stat(ps: any, ...names: string[]) {
  return first(...names.map((name) => ps?.[name]), ...names.map((name) => ps?.[name.toLowerCase()]));
}

function extractPlayersFromStats(stats: any, match: any, tournament: any, matchRow: any) {
  const byTeamName = new Map<string, any[]>();
  const rounds = arr(stats?.rounds);

  for (const round of rounds) {
    const roundStats = round?.round_stats ?? round?.stats ?? {};
    const totalRounds = num(first(
      roundStats.Rounds,
      roundStats.rounds,
      roundStats['Total Rounds'],
      roundStats['Total rounds'],
      (num(matchRow.score1) + num(matchRow.score2)) || undefined,
    ));

    for (const team of arr(round?.teams)) {
      const teamName = first(team?.team_stats?.Team, team?.team_stats?.team, team?.name, team?.team_id, '?');
      const list = byTeamName.get(String(teamName)) ?? [];

      for (const player of arr(team?.players)) {
        const ps = player?.player_stats ?? player?.stats ?? {};
        const kills = num(stat(ps, 'Kills', 'K'));
        const deaths = num(stat(ps, 'Deaths', 'D'));
        const assists = num(stat(ps, 'Assists', 'A'));
        const hsRaw = stat(ps, 'Headshots', 'HS');
        const hsPercent = num(stat(ps, 'Headshots %', 'HS %', 'HS%', 'Headshot %'));
        const headshots = hsRaw !== undefined ? num(hsRaw) : Math.round(kills * hsPercent / 100);
        const rating = num(stat(ps, 'Rating', 'FACEIT Rating', 'HLTV Rating', 'Rating 2.0', 'Rating 3.0'));
        const adr = num(stat(ps, 'ADR', 'Average Damage per Round', 'Damage/Round', 'Damage per Round', 'Damage/Round'));
        const kdRatio = num(stat(ps, 'K/D Ratio', 'K/D', 'KD', 'У/С')) || (kills > 0 || deaths > 0 ? kills / Math.max(deaths, 1) : 0);
        const krRatio = num(stat(ps, 'K/R Ratio', 'K/R', 'KR', 'У/Р')) || (totalRounds > 0 ? kills / totalRounds : 0);
        const swing = num(stat(ps, 'Swing', 'SWING'));
        const pentaKills = num(stat(ps, 'Penta Kills', '5K', '5k'));
        const quadraKills = num(stat(ps, 'Quadro Kills', 'Quadro kills', 'Quadro Kills', '4K', '4k'));
        const tripleKills = num(stat(ps, 'Triple Kills', '3K', '3k'));
        const doubleKills = num(stat(ps, 'Double Kills', '2K', '2k'));
        const mvps = num(stat(ps, 'MVPs', 'MVP'));

        list.push({
          id: String(first(player.player_id, player.id, slugify(player.nickname ?? player.name ?? 'player'))),
          nickname: String(first(player.nickname, player.name, player.game_player_name, '?')),
          avatar: first(player.avatar, player.image),
          kills,
          deaths,
          assists,
          headshots,
          hsPercent: hsPercent || (kills > 0 ? (headshots / kills) * 100 : 0),
          rating: rating > 0 ? rating : undefined,
          adr: adr || undefined,
          kdRatio: kdRatio || undefined,
          krRatio: krRatio || undefined,
          swing: swing || undefined,
          rounds: totalRounds || undefined,
          pentaKills,
          quadraKills,
          tripleKills,
          doubleKills,
          mvps,
          teamName: String(teamName),
        });
      }

      byTeamName.set(String(teamName), list);
    }
  }

  return Array.from(byTeamName.entries()).flatMap(([teamName, players]) => players.map((player) => ({
    ...player,
    currentTeam: teamName,
    currentTeamId: slugify(teamName),
    event: tournament?.title ?? matchRow?.event,
    matchId: matchRow.faceitMatchId,
    date: matchRow.date,
    map: matchRow.map,
    opponent: matchRow.team1 === teamName ? matchRow.team2 : matchRow.team1,
    score1: matchRow.team1 === teamName ? matchRow.score1 : matchRow.score2,
    score2: matchRow.team1 === teamName ? matchRow.score2 : matchRow.score1,
    result: matchRow.score1 === matchRow.score2 ? 'draw' :
      ((matchRow.team1 === teamName && matchRow.score1 > matchRow.score2) || (matchRow.team2 === teamName && matchRow.score2 > matchRow.score1)) ? 'win' : 'loss',
  })));
}

async function maybeFetchPlayer(playerId: string) {
  try {
    return await faceit(`/players/${playerId}`);
  } catch {
    return null;
  }
}

function calcFaceitRating(stats: any) {
  if (num(stats.providedRating) > 0) return Math.round(num(stats.providedRating) * 100) / 100;
  const matches = Math.max(num(stats.matches), 1);
  const kills = num(stats.kills);
  const deaths = num(stats.deaths);
  const assists = num(stats.assists);
  const rounds = num(stats.rounds);
  const headshots = num(stats.headshots);
  const adr = num(stats.adr);
  const kdRatio = num(stats.kdRatio) || (kills > 0 || deaths > 0 ? kills / Math.max(deaths, 1) : 0);
  const krRatio = num(stats.krRatio) || (rounds > 0 ? kills / rounds : 0);
  const hsPercent = num(stats.hsPercent) || (kills > 0 ? (headshots / kills) * 100 : 0);
  const multiKills = num(stats.doubleKills) * 0.012 + num(stats.tripleKills) * 0.035 + num(stats.quadraKills) * 0.08 + num(stats.pentaKills) * 0.14;
  const mvpBonus = Math.min(0.18, (num(stats.mvps) / matches) * 0.04);
  const assistBonus = Math.min(0.08, (assists / matches) * 0.01);
  const swingBonus = Math.max(-0.12, Math.min(0.12, num(stats.swing) / 100));

  const raw = 0.18 + kdRatio * 0.33 + (adr / 100) * 0.28 + (krRatio / 0.75) * 0.22 + (hsPercent / 100) * 0.06 + multiKills / matches + mvpBonus + assistBonus + swingBonus;
  return Math.round(Math.max(0.01, Math.min(2.5, raw)) * 100) / 100;
}

function weightedAvg(oldValue: unknown, oldWeight: number, newValue: unknown, newWeight = 1) {
  const next = num(newValue);
  if (!next) return num(oldValue) || null;
  if (!oldWeight) return Math.round(next * 100) / 100;
  return Math.round(((num(oldValue) * oldWeight + next * newWeight) / (oldWeight + newWeight)) * 100) / 100;
}

async function upsertPlayerFromFinishedMatch(player: any, tournamentId: string) {
  if (num(player.kills) + num(player.deaths) + num(player.assists) + num(player.headshots) === 0 && !player.rating) return null;
  const id = player.id;
  const { data: existing } = await supabase.from('players').select('*').eq('id', id).maybeSingle();
  const existingHistory = arr(existing?.match_history);
  const alreadyHasMatch = existingHistory.some((m: any) => String(m.id) === String(player.matchId));
  const profile = await maybeFetchPlayer(id);
  const cs2 = profile?.games?.cs2 ?? profile?.games?.csgo ?? {};

  const oldMatches = num(existing?.matches);
  const add = alreadyHasMatch ? 0 : 1;
  const kills = num(existing?.kills) + (alreadyHasMatch ? 0 : num(player.kills));
  const deaths = num(existing?.deaths) + (alreadyHasMatch ? 0 : num(player.deaths));
  const assists = num(existing?.assists) + (alreadyHasMatch ? 0 : num(player.assists));
  const headshots = num(existing?.headshots) + (alreadyHasMatch ? 0 : num(player.headshots));
  const matches = oldMatches + add;
  const rounds = num(existing?.rounds) + (alreadyHasMatch ? 0 : num(player.rounds));
  const wins = num(existing?.wins) + (!alreadyHasMatch && player.result === 'win' ? 1 : 0);
  const pentaKills = num(existing?.penta_kills) + (alreadyHasMatch ? 0 : num(player.pentaKills));
  const quadraKills = num(existing?.quadra_kills) + (alreadyHasMatch ? 0 : num(player.quadraKills));
  const tripleKills = num(existing?.triple_kills) + (alreadyHasMatch ? 0 : num(player.tripleKills));
  const doubleKills = num(existing?.double_kills) + (alreadyHasMatch ? 0 : num(player.doubleKills));
  const mvps = num(existing?.mvps) + (alreadyHasMatch ? 0 : num(player.mvps));
  const adr = alreadyHasMatch ? num(existing?.adr) || null : weightedAvg(existing?.adr, oldMatches, player.adr);
  const swing = alreadyHasMatch ? num(existing?.swing) || null : weightedAvg(existing?.swing, oldMatches, player.swing);
  const kdRatio = kills > 0 || deaths > 0 ? Math.round((kills / Math.max(deaths, 1)) * 100) / 100 : null;
  const krRatio = rounds > 0 ? Math.round((kills / rounds) * 100) / 100 : (alreadyHasMatch ? num(existing?.kr_ratio) || null : weightedAvg(existing?.kr_ratio, oldMatches, player.krRatio));
  const hsPercent = kills > 0 ? Math.round((headshots / kills) * 1000) / 10 : null;
  const winRate = matches > 0 ? Math.round((wins / matches) * 1000) / 10 : null;

  const faceitRating = calcFaceitRating({
    providedRating: player.rating,
    kills,
    deaths,
    assists,
    headshots,
    matches,
    rounds,
    adr,
    kdRatio,
    krRatio,
    hsPercent,
    swing,
    pentaKills,
    quadraKills,
    tripleKills,
    doubleKills,
    mvps,
  });

  const newMatchHistory = alreadyHasMatch ? existingHistory : [{
    id: player.matchId,
    date: player.date,
    event: player.event,
    team: player.currentTeam,
    opponent: player.opponent,
    score1: player.score1,
    score2: player.score2,
    result: player.result,
    map: player.map,
    rating: player.rating,
    kills: player.kills,
    deaths: player.deaths,
    assists: player.assists,
    adr: player.adr,
    kdRatio: player.kdRatio,
    krRatio: player.krRatio,
    hsPercent: player.hsPercent,
    swing: player.swing,
    pentaKills: player.pentaKills,
    quadraKills: player.quadraKills,
    tripleKills: player.tripleKills,
    doubleKills: player.doubleKills,
    mvps: player.mvps,
  }, ...existingHistory];

  const teamsHistory = arr(existing?.teams_history);
  if (!teamsHistory.some((team: any) => String(team.team) === String(player.currentTeam))) {
    teamsHistory.unshift({
      id: `${slugify(player.currentTeam)}-${tournamentId}`,
      team: player.currentTeam,
      teamId: player.currentTeamId,
      from: 'FACEIT',
    });
  }

  const faceitTournamentIds = Array.from(new Set([...arr(existing?.faceit_tournament_ids), tournamentId]));
  const faceitStats = {
    rating: faceitRating,
    swing,
    adr,
    kdRatio,
    krRatio,
    hsPercent,
    rounds,
    wins,
    pentaKills,
    quadraKills,
    tripleKills,
    doubleKills,
    mvps,
  };

  const row = {
    id,
    nickname: profile?.nickname ?? player.nickname,
    kills,
    deaths,
    assists,
    headshots,
    matches,
    avatar: profile?.avatar ?? player.avatar ?? existing?.avatar,
    image: existing?.image ?? profile?.avatar ?? player.avatar,
    real_name: existing?.real_name ?? null,
    country: profile?.country ?? existing?.country ?? null,
    country_code: String(profile?.country ?? existing?.country_code ?? '').slice(0, 2).toUpperCase() || null,
    current_team: player.currentTeam,
    current_team_id: player.currentTeamId,
    faceit_nickname: profile?.nickname ?? player.nickname,
    faceit_id: id,
    faceit_elo: num(cs2.faceit_elo) || existing?.faceit_elo || null,
    faceit_level: num(cs2.skill_level) || existing?.faceit_level || null,
    faceit_rating: faceitRating ?? null,
    adr,
    kd_ratio: kdRatio,
    kr_ratio: krRatio,
    hs_percent: hsPercent,
    swing,
    rounds,
    wins,
    penta_kills: pentaKills,
    quadra_kills: quadraKills,
    triple_kills: tripleKills,
    double_kills: doubleKills,
    mvps,
    faceit_stats: faceitStats,
    maps: matches,
    win_rate: winRate,
    stats_source: 'faceit',
    source: 'faceit',
    last_faceit_match_at: player.date,
    faceit_tournament_ids: faceitTournamentIds,
    teams_history: teamsHistory,
    match_history: newMatchHistory,
  };

  const { error } = await supabase.from('players').upsert(row, { onConflict: 'id' });
  if (error) throw new Error(`upsert player ${id}: ${error.message}`);

  return row;
}


const FACEIT_SCHEDULE_PREFIX = '__faceit_schedule__:';

function isScheduleTag(value: any) {
  return typeof value === 'string' && value.startsWith(FACEIT_SCHEDULE_PREFIX);
}

function stripScheduleTags(values: any[]) {
  return arr(values).filter((value) => !isScheduleTag(value));
}

function makeScheduleTag(key: string, value: any) {
  const dateTime = safeDateTime(value);
  return dateTime ? `${FACEIT_SCHEDULE_PREFIX}${key}=${dateTime}` : null;
}

function readScheduleTags(data: any) {
  const tags = [
    makeScheduleTag('tournament_start', first(data?.championship_start, data?.started_at, data?.start_date, data?.schedule?.start?.date, data?.schedule?.started?.date)),
    makeScheduleTag('tournament_end', first(data?.championship_end, data?.finished_at, data?.end_date, data?.schedule?.end?.date, data?.schedule?.finished?.date)),
    makeScheduleTag('registration_start', first(data?.subscription_start, data?.subscriptions_start, data?.registration_start, data?.registration?.start, data?.registration?.started_at, data?.schedule?.registration_start?.date)),
    makeScheduleTag('registration_end', first(data?.subscription_end, data?.subscriptions_end, data?.registration_end, data?.registration?.end, data?.registration?.ended_at, data?.schedule?.registration_end?.date)),
    makeScheduleTag('checkin_start', first(data?.checkin_start, data?.check_in_start, data?.checkin?.start, data?.schedule?.checkin_start?.date)),
    makeScheduleTag('checkin_end', first(data?.checkin_clear, data?.checkin_end, data?.check_in_end, data?.checkin?.end, data?.schedule?.checkin_end?.date)),
  ];

  return tags.filter(Boolean) as string[];
}

function mergeRelatedEventsWithSchedule(existing: any, source: any) {
  const visible = stripScheduleTags(arr(existing));
  const nextTags = readScheduleTags(source);
  const oldTags = arr(existing).filter(isScheduleTag);
  return [...visible, ...(nextTags.length ? nextTags : oldTags)];
}

async function fetchOrganizerCompetitions() {
  if (!FACEIT_ORGANIZER_ID) return [];

  const requests = [
    { type: 'championship', path: `/organizers/${FACEIT_ORGANIZER_ID}/championships?offset=0&limit=100` },
    { type: 'tournament', path: `/organizers/${FACEIT_ORGANIZER_ID}/tournaments?offset=0&limit=100` },
  ];

  const all: any[] = [];

  for (const request of requests) {
    try {
      const payload = await faceit(request.path);
      for (const item of getItems(payload)) {
        all.push({ ...item, __faceitCompetitionType: request.type });
      }
    } catch (error) {
      console.warn(`organizer ${request.type}s sync skipped:`, error.message);
    }
  }

  const byId = new Map<string, any>();
  for (const item of all) {
    const id = String(first(item.championship_id, item.tournament_id, item.id, ''));
    if (id) byId.set(id, item);
  }

  return Array.from(byId.values());
}

async function ensureOrganizerTournaments() {
  const items = await fetchOrganizerCompetitions();
  const rows = items.map((item: any) => {
    const competitionType = String(first(item.__faceitCompetitionType, item.championship_id ? 'championship' : 'tournament'));
    const faceitId = String(first(item.championship_id, item.tournament_id, item.id));
    const startedAt = first(
      item.championship_start,
      item.started_at,
      item.start_date,
      item.created_at,
      new Date().toISOString(),
    );
    const finishedAt = first(item.championship_end, item.finished_at, item.end_date, null);
    const rawStatus = first(item.status, item.state, 'upcoming');

    const prizePool = readPrizePool(item);
    const prizeDistribution = readPrizeDistribution(item);
    const row: any = {
      id: faceitId,
      title: String(first(item.name, item.title, 'FACEIT Tournament')),
      date: safeDate(startedAt),
      end_date: finishedAt ? safeDate(finishedAt) : null,
      format: readTournamentFormat(item, competitionType),
      description: cleanText(item.description),
      banner: cleanText(first(item.cover_image, item.featured_image, item.background_image, item.avatar)),
      group_stage_format: readGroupStageFormat(item),
      playoffs_format: readPlayoffsFormat(item),
      status: normalizeStatus(rawStatus) === 'finished' ? 'completed' : normalizeStatus(rawStatus) === 'live' ? 'active' : 'upcoming',
      teams: [],
      bracket: [],
      group_table: [],
      player_ratings: [],
      matches: [],
      map_pool: readMapPool(item),
      related_events: mergeRelatedEventsWithSchedule(item.related_events, item),
      telegram_link: '',
      faceit_tournament_id: faceitId,
      faceit_organizer_id: FACEIT_ORGANIZER_ID,
      sync_enabled: true,
      source: 'faceit',
      last_synced_at: new Date().toISOString(),
    };
    if (prizePool) row.prize_pool = prizePool;
    if (prizeDistribution.length) row.prize_distribution = prizeDistribution;
    return row;
  }).filter((row: any) => row.id && row.faceit_tournament_id);

  if (rows.length) {
    const { error } = await supabase.from('tournaments').upsert(rows, { onConflict: 'id' });
    if (error) throw new Error(`upsert organizer tournaments: ${error.message}`);
  }

  return rows;
}

async function fetchCompetitionDetail(faceitId: string, preferredType?: string) {
  const types = preferredType === 'championship' ? ['championship', 'tournament'] : preferredType === 'tournament' ? ['tournament', 'championship'] : ['championship', 'tournament'];

  let lastError: any = null;
  for (const type of types) {
    try {
      const detail = await faceit(type === 'championship' ? `/championships/${faceitId}` : `/tournaments/${faceitId}`);
      return { detail, type };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
}

async function fetchCompetitionMatches(faceitId: string, type: string) {
  const all: any[] = [];
  const limit = 100;

  for (let offset = 0; offset < 1000; offset += limit) {
    const path = type === 'championship'
      ? `/championships/${faceitId}/matches?offset=${offset}&limit=${limit}`
      : `/tournaments/${faceitId}/matches?offset=${offset}&limit=${limit}`;
    const payload = await faceit(path);
    const items = getItems(payload);
    all.push(...items);
    if (items.length < limit) break;
  }

  return all;
}

function makeBracketFromMatches(matches: any[], existingBracket: any[] = []) {
  const existingByMatchId = new Map<string, any>();
  for (const item of arr(existingBracket)) {
    const key = String(first(item.faceitMatchId, item.faceit_match_id, item.id, ''));
    if (key) existingByMatchId.set(key, item);
  }

  return arr(matches).map((match: any, index: number) => {
    const key = String(first(match.faceitMatchId, match.faceit_match_id, match.id, `match-${index}`));
    const existing = existingByMatchId.get(key) ?? {};
    const winner = first(
      match.winner,
      existing.winner,
      match.status === 'finished' && match.score1 !== match.score2
        ? (num(match.score1) > num(match.score2) ? match.team1 : match.team2)
        : undefined,
    );

    return {
      ...existing,
      id: key,
      faceitMatchId: key,
      source: match.source ?? existing.source ?? 'faceit',
      round: match.bracketRound ?? existing.round ?? readRoundNumber(match.round, index + 1),
      bracketStage: match.bracketStage ?? existing.bracketStage ?? 'other',
      bracketLabel: match.bracketLabel ?? match.round ?? existing.bracketLabel,
      team1: match.team1 ?? existing.team1 ?? 'TBD',
      team2: match.team2 ?? existing.team2 ?? 'TBD',
      score1: match.score1 ?? existing.score1,
      score2: match.score2 ?? existing.score2,
      status: match.status ?? existing.status,
      winner,
    };
  });
}

async function syncTournament(tournament: any) {
  const faceitTournamentId = String(tournament.faceit_tournament_id ?? tournament.faceitTournamentId ?? tournament.id);
  let tournamentDetail: any = null;
  let competitionType = String(first(tournament.faceit_competition_type, tournament.faceitCompetitionType, ''));
  try {
    const competition = await fetchCompetitionDetail(faceitTournamentId, competitionType);
    tournamentDetail = competition.detail;
    competitionType = competition.type;
  } catch (error) {
    console.warn(`competition detail sync skipped for ${faceitTournamentId}:`, error.message);
  }

  const savedTitle = String(tournament.title ?? '').trim();
  const title = String(first(savedTitle && savedTitle !== 'FACEIT Tournament' ? savedTitle : undefined, tournamentDetail?.name, tournamentDetail?.title, 'FACEIT Tournament'));
  const tournamentDate = safeDate(first(
    tournamentDetail?.championship_start,
    tournamentDetail?.started_at,
    tournamentDetail?.start_date,
    tournamentDetail?.created_at,
    tournament.date,
    new Date().toISOString()
  ));
  const tournamentEndDate = first(
    tournamentDetail?.championship_end,
    tournamentDetail?.finished_at,
    tournamentDetail?.end_date,
    tournament.end_date,
    tournament.endDate,
    null,
  );
  const detailMapPool = readMapPool(tournamentDetail);
  const existingMapPool = arr(tournament.map_pool ?? tournament.mapPool);
  const mapPool = detailMapPool.length ? detailMapPool : existingMapPool;
  const detailGroupStageFormat = readGroupStageFormat(tournamentDetail);
  const detailPlayoffsFormat = readPlayoffsFormat(tournamentDetail);
  const prizePool = first(tournament.prize_pool, tournament.prizePool, readPrizePool(tournamentDetail), readPrizePool(tournament), '');
  const savedPrizeDistribution = arr(tournament.prize_distribution ?? tournament.prizeDistribution);
  const prizeDistribution = savedPrizeDistribution.length ? savedPrizeDistribution : readPrizeDistribution(tournamentDetail);
  const matchSummaries = await fetchCompetitionMatches(faceitTournamentId, competitionType || 'tournament');
  const existingMatches = arr(tournament.matches);
  const matchesById = new Map<string, any>();
  existingMatches.forEach((match) => matchesById.set(String(match.faceitMatchId ?? match.faceit_match_id ?? match.id), match));

  const teamsById = new Map<string, any>();
  arr(tournament.teams).forEach((team) => teamsById.set(String(team.faceitTeamId ?? team.id ?? slugify(team.name)), team));

  const playerRatingsById = new Map<string, any>();
  arr(tournament.player_ratings ?? tournament.playerRatings).forEach((rating) => playerRatingsById.set(String(rating.id), rating));

  let finishedCount = 0;

  for (const summary of matchSummaries) {
    const matchId = String(first(summary.match_id, summary.id));
    if (!matchId) continue;

    const detail = await faceit(`/matches/${matchId}`);
    const faction1 = readFaction(detail, 'faction1');
    const faction2 = readFaction(detail, 'faction2');
    const { score1, score2 } = readScore(detail, summary);
    const status = normalizeStatus(first(detail.status, summary.status));
    const startedAt = first(detail.started_at, detail.scheduled_at, summary.started_at, summary.scheduled_at, tournament.date, new Date().toISOString());
    const date = safeDate(startedAt);
    const time = safeTime(startedAt);
    const rawRound = first(
      detail.round,
      detail.round_label,
      detail.roundLabel,
      detail.bracket_round,
      summary.round,
      summary.round_label,
      summary.bracket_round,
      detail.competition_name,
      title,
    );
    const rawStage = first(
      detail.bracket_stage,
      detail.bracketStage,
      detail.stage,
      detail.phase,
      summary.bracket_stage,
      summary.stage,
      summary.phase,
      rawRound,
      detailPlayoffsFormat,
      detailGroupStageFormat,
      tournament.format,
    );
    const bracketStage = readBracketStage(rawStage, rawRound, detailPlayoffsFormat, detailGroupStageFormat, tournamentDetail?.type);
    const bracketRound = readRoundNumber(rawRound, matchSummaries.indexOf(summary) + 1);
    const bracketLabel = readBracketLabel(bracketStage, rawRound, title);

    const row = {
      id: matchId,
      faceitMatchId: matchId,
      faceitTournamentId,
      source: 'faceit',
      date,
      time,
      team1: faction1.name,
      team2: faction2.name,
      score1,
      score2,
      status,
      event: title,
      round: bracketLabel,
      bracketStage,
      bracketRound,
      bracketLabel,
      winner: readWinnerName(detail, summary, faction1, faction2, score1, score2),
    };
    matchesById.set(matchId, { ...matchesById.get(matchId), ...row });

    const team1 = makeTeamFromFaction(faction1);
    const team2 = makeTeamFromFaction(faction2);

    if (status === 'finished') {
      finishedCount += 1;
      team1.matchesPlayed = 1;
      team2.matchesPlayed = 1;
      if ((score1 ?? 0) > (score2 ?? 0)) {
        team1.wins = 1;
        team2.losses = 1;
      } else if ((score2 ?? 0) > (score1 ?? 0)) {
        team2.wins = 1;
        team1.losses = 1;
      }

      const stats = await faceit(`/matches/${matchId}/stats`);
      const statsPlayers = extractPlayersFromStats(stats, detail, tournament, row);

      const savedPlayersById = new Map<string, any>();
      for (const player of statsPlayers) {
        const savedPlayer = await upsertPlayerFromFinishedMatch(player, faceitTournamentId);
        if (!savedPlayer) continue;
        savedPlayersById.set(String(savedPlayer.id), savedPlayer);
        const rating = num(savedPlayer.faceit_rating);
        if (rating > 0) {
          playerRatingsById.set(String(savedPlayer.id), {
            id: String(savedPlayer.id),
            name: savedPlayer.nickname,
            team: savedPlayer.current_team,
            score: rating,
            kills: savedPlayer.kills,
            deaths: savedPlayer.deaths,
            assists: savedPlayer.assists,
            adr: savedPlayer.adr,
            kdRatio: savedPlayer.kd_ratio,
            krRatio: savedPlayer.kr_ratio,
            hsPercent: savedPlayer.hs_percent,
            mvps: savedPlayer.mvps,
          });
        }
      }

      // Stats response is the only source for roster/profile links after first match.
      const makeRosterMember = (p: any) => {
        const saved = savedPlayersById.get(String(p.id));
        return {
          id: p.id,
          playerId: p.id,
          nickname: saved?.nickname ?? p.nickname,
          avatar: saved?.avatar ?? p.avatar,
          faceitNickname: saved?.faceit_nickname ?? p.nickname,
          faceitElo: saved?.faceit_elo ?? undefined,
          faceitLevel: saved?.faceit_level ?? undefined,
          faceitRating: saved?.faceit_rating ?? p.rating,
          faceitStats: saved?.faceit_stats ?? undefined,
        };
      };
      const team1StatsRoster = statsPlayers.filter((p) => p.currentTeam === faction1.name).map(makeRosterMember);
      const team2StatsRoster = statsPlayers.filter((p) => p.currentTeam === faction2.name).map(makeRosterMember);
      if (team1StatsRoster.length) team1.roster = team1StatsRoster;
      if (team2StatsRoster.length) team2.roster = team2StatsRoster;

      await upsertTeamRatingFromFinishedMatch({
        team: team1,
        opponent: team2,
        matchRow: row,
        faceitTournamentId,
        tournamentTitle: title,
        scoreFor: score1 ?? 0,
        scoreAgainst: score2 ?? 0,
      });
      await upsertTeamRatingFromFinishedMatch({
        team: team2,
        opponent: team1,
        matchRow: row,
        faceitTournamentId,
        tournamentTitle: title,
        scoreFor: score2 ?? 0,
        scoreAgainst: score1 ?? 0,
      });
    }

    teamsById.set(team1.faceitTeamId, mergeTeam(teamsById.get(team1.faceitTeamId), team1));
    teamsById.set(team2.faceitTeamId, mergeTeam(teamsById.get(team2.faceitTeamId), team2));
  }

  const matches = Array.from(matchesById.values()).sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.time ?? '').localeCompare(String(b.time ?? '')));
  const bracket = makeBracketFromMatches(matches, tournament.bracket);
  const anyLive = matches.some((match) => match.status === 'live');
  const anyUpcoming = matches.some((match) => match.status === 'upcoming');
  const status = anyLive ? 'active' : anyUpcoming ? 'upcoming' : finishedCount > 0 ? 'completed' : tournament.status ?? 'upcoming';

  const update = {
    id: tournament.id ?? faceitTournamentId,
    title,
    date: tournamentDate,
    end_date: tournamentEndDate ? safeDate(tournamentEndDate) : null,
    format: readTournamentFormat(tournamentDetail, competitionType) || tournament.format || 'FACEIT',
    description: cleanText(first(tournamentDetail?.description, tournament.description)),
    banner: cleanText(first(tournamentDetail?.cover_image, tournamentDetail?.featured_image, tournamentDetail?.background_image, tournamentDetail?.avatar, tournament.banner)),
    group_stage_format: detailGroupStageFormat || tournament.group_stage_format || tournament.groupStageFormat || null,
    playoffs_format: detailPlayoffsFormat || tournament.playoffs_format || tournament.playoffsFormat || 'Single elimination',
    prize_pool: prizePool || null,
    prize_distribution: prizeDistribution,
    map_pool: mapPool,
    related_events: mergeRelatedEventsWithSchedule(tournament.related_events ?? tournament.relatedEvents, tournamentDetail),
    status,
    teams: Array.from(teamsById.values()),
    bracket,
    matches,
    player_ratings: Array.from(playerRatingsById.values()).sort((a, b) => num(b.score) - num(a.score)),
    faceit_tournament_id: faceitTournamentId,
    faceit_organizer_id: tournament.faceit_organizer_id ?? FACEIT_ORGANIZER_ID ?? null,
    sync_enabled: true,
    source: 'faceit',
    last_synced_at: new Date().toISOString(),
  };

  const { error } = await supabase.from('tournaments').upsert(update, { onConflict: 'id' });
  if (error) throw new Error(`upsert tournament ${faceitTournamentId}: ${error.message}`);

  return { tournamentId: faceitTournamentId, matches: matches.length, finished: finishedCount };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: { 'Access-Control-Allow-Origin': '*' } });
  if (req.method !== 'POST') return json({ error: 'Method Not Allowed' }, 405);

  if (SYNC_FACEIT_SECRET) {
    const provided = req.headers.get('x-sync-secret') ?? '';
    if (provided !== SYNC_FACEIT_SECRET) {
      return json({ ok: false, error: 'Forbidden' }, 403);
    }
  }

  try {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY is missing');
    if (!FACEIT_API_KEY) throw new Error('FACEIT_API_KEY is missing');

    const body = await req.json().catch(() => ({}));
    const results: any[] = [];

    if (body?.tournamentId) {
      const faceitTournamentId = String(body.tournamentId);
      const { data: existing } = await supabase.from('tournaments').select('*').eq('faceit_tournament_id', faceitTournamentId).maybeSingle();
      const tournament = existing ?? {
        id: faceitTournamentId,
        title: body.title ?? 'FACEIT Tournament',
        date: new Date().toISOString().slice(0, 10),
        faceit_tournament_id: faceitTournamentId,
        sync_enabled: true,
        source: 'faceit',
        teams: [],
        matches: [],
      };
      results.push(await syncTournament(tournament));
    } else {
      await ensureOrganizerTournaments();
      const { data, error } = await supabase.from('tournaments').select('*').eq('sync_enabled', true);
      if (error) throw new Error(`load sync tournaments: ${error.message}`);
      for (const tournament of arr(data)) {
        if (!tournament.faceit_tournament_id && tournament.source !== 'faceit') continue;
        results.push(await syncTournament(tournament));
      }
    }

    return json({ ok: true, results });
  } catch (error) {
    console.error(error);
    return json({ ok: false, error: error.message ?? String(error) }, 500);
  }
});
