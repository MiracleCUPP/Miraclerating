// ============================================================
// Storage — Miracle Platform
// Автоматически использует Supabase если настроен,
// иначе работает через localStorage (режим демо)
// ============================================================
import { Tournament, News, SiteSettings, Player, AdStand, TeamProfileOverride, TeamRating } from '../types';
import { mockTournaments, mockNews, mockPlayers, defaultAdmin } from '../data/mockData';
import { supabase, isSupabaseReady } from '../lib/supabase';

// ─── localStorage fallback helpers ───────────────────────────

const KEYS = {
  TOURNAMENTS: 'miracle_tournaments',
  NEWS:        'miracle_news',
  AUTH:        'miracle_auth',
  INITIALIZED: 'miracle_initialized',
  SETTINGS:    'miracle_settings',
  TOURNAMENT_EXTRAS: 'miracle_tournament_extras',
  FACEIT_ONLY_CLEANUP: 'miracle_faceit_only_cleanup_v1',
  TEAM_PROFILE_OVERRIDES: 'miracle_team_profile_overrides',
  TEAMS: 'miracle_teams',
};

const DEFAULT_SETTINGS: SiteSettings = {
  logo: 'MIRACLE',
  logoType: 'text',
  organizationName: 'Miracle',
  adStands: [],
};


// Дополнительные поля турнира сохраняем также локально.
// Это нужно для старых баз Supabase, где ещё нет новых колонок
// event_type / matches / map_pool / prize_distribution и т.д.
// Так сайт не падает, а данные из админки остаются видны в локальном проекте.
type TournamentExtraFields = Partial<Pick<
  Tournament,
  | 'endDate'
  | 'fullDescription'
  | 'location'
  | 'eventType'
  | 'groupStageFormat'
  | 'playoffsFormat'
  | 'mapPool'
  | 'relatedEvents'
  | 'inviteDate'
  | 'rankingDate'
  | 'playerShare'
  | 'matches'
  | 'prizeDistribution'
  | 'faceitTournamentId'
  | 'faceitChampionshipId'
  | 'faceitOrganizerId'
  | 'syncEnabled'
  | 'lastSyncedAt'
  | 'source'
>>;

const getTournamentExtrasMap = (): Record<string, TournamentExtraFields> => {
  try {
    return JSON.parse(localStorage.getItem(KEYS.TOURNAMENT_EXTRAS) || '{}');
  } catch {
    return {};
  }
};

const saveTournamentExtrasLocal = (tournament: Tournament): void => {
  const map = getTournamentExtrasMap();
  map[tournament.id] = {
    endDate: tournament.endDate,
    fullDescription: tournament.fullDescription,
    location: tournament.location,
    eventType: tournament.eventType,
    groupStageFormat: tournament.groupStageFormat,
    playoffsFormat: tournament.playoffsFormat,
    mapPool: tournament.mapPool ?? [],
    relatedEvents: tournament.relatedEvents ?? [],
    inviteDate: tournament.inviteDate,
    rankingDate: tournament.rankingDate,
    playerShare: tournament.playerShare,
    matches: tournament.matches ?? [],
    prizeDistribution: tournament.prizeDistribution ?? [],
    faceitTournamentId: tournament.faceitTournamentId,
    faceitChampionshipId: tournament.faceitChampionshipId,
    faceitOrganizerId: tournament.faceitOrganizerId,
    syncEnabled: tournament.syncEnabled,
    lastSyncedAt: tournament.lastSyncedAt,
    source: tournament.source,
  };
  localStorage.setItem(KEYS.TOURNAMENT_EXTRAS, JSON.stringify(map));
};

const mergeTournamentExtrasLocal = (tournament: Tournament): Tournament => {
  const extras = getTournamentExtrasMap()[tournament.id];
  return extras ? { ...tournament, ...extras } : tournament;
};


const hasFaceitTournamentData = (tournament: any): boolean =>
  Boolean(
    tournament?.source === 'faceit' ||
    tournament?.faceitTournamentId ||
    tournament?.faceit_tournament_id ||
    tournament?.syncEnabled ||
    tournament?.sync_enabled ||
    (Array.isArray(tournament?.matches) && tournament.matches.some((match: any) => match?.source === 'faceit' || match?.faceitMatchId || match?.faceit_match_id))
  );

const looksLikeLegacyTestTournament = (tournament: any): boolean => {
  const text = `${tournament?.id ?? ''} ${tournament?.title ?? ''} ${tournament?.description ?? ''}`.toLowerCase();
  return text.includes('test') || text.includes('тест') || text.includes('iem atlanta 2026') || text.includes('natus vincere');
};

const cleanupLegacyLocalDemoData = () => {
  if (localStorage.getItem(KEYS.FACEIT_ONLY_CLEANUP)) return;

  try {
    const tournaments = JSON.parse(localStorage.getItem(KEYS.TOURNAMENTS) || '[]');
    if (Array.isArray(tournaments)) {
      const cleaned = tournaments.filter((tournament: any) => hasFaceitTournamentData(tournament) || !looksLikeLegacyTestTournament(tournament));
      localStorage.setItem(KEYS.TOURNAMENTS, JSON.stringify(cleaned));
    }
  } catch {
    // local demo storage is optional
  }

  try {
    const players = JSON.parse(localStorage.getItem('miracle_players') || '[]');
    if (Array.isArray(players)) {
      const cleanedPlayers = players.filter((player: any) => player?.source === 'faceit' || player?.statsSource === 'faceit' || player?.faceitId || player?.faceit_id);
      localStorage.setItem('miracle_players', JSON.stringify(cleanedPlayers));
    }
  } catch {
    // local demo storage is optional
  }

  localStorage.setItem(KEYS.FACEIT_ONLY_CLEANUP, 'true');
};

export const initializeStorage = () => {
  if (!localStorage.getItem(KEYS.INITIALIZED)) {
    localStorage.setItem(KEYS.TOURNAMENTS,  JSON.stringify(mockTournaments));
    localStorage.setItem(KEYS.NEWS,         JSON.stringify(mockNews));
    localStorage.setItem('miracle_players', JSON.stringify(mockPlayers));
    localStorage.setItem(KEYS.INITIALIZED,  'true');
  }

  try {
    const localPlayers = JSON.parse(localStorage.getItem('miracle_players') || '[]');
    const localTournaments = JSON.parse(localStorage.getItem(KEYS.TOURNAMENTS) || '[]');
    if (Array.isArray(mockPlayers) && mockPlayers.length > 0 && Array.isArray(localPlayers) && localPlayers.length === 0) {
      localStorage.setItem('miracle_players', JSON.stringify(mockPlayers));
    }
    if (Array.isArray(mockTournaments) && mockTournaments.length > 0 && Array.isArray(localTournaments) && localTournaments.length === 0) {
      localStorage.setItem(KEYS.TOURNAMENTS, JSON.stringify(mockTournaments));
    }
  } catch {
    // local demo seed is optional
  }

  cleanupLegacyLocalDemoData();

  try {
    const localPlayers = JSON.parse(localStorage.getItem('miracle_players') || '[]');
    const localTournaments = JSON.parse(localStorage.getItem(KEYS.TOURNAMENTS) || '[]');
    if (Array.isArray(mockPlayers) && mockPlayers.length > 0 && Array.isArray(localPlayers) && localPlayers.length === 0) {
      localStorage.setItem('miracle_players', JSON.stringify(mockPlayers));
    }
    if (Array.isArray(mockTournaments) && mockTournaments.length > 0 && Array.isArray(localTournaments) && localTournaments.length === 0) {
      localStorage.setItem(KEYS.TOURNAMENTS, JSON.stringify(mockTournaments));
    }
  } catch {
    // local demo seed is optional
  }
};

export const clearAllData = () => {
  localStorage.setItem(KEYS.TOURNAMENTS,  JSON.stringify([]));
  localStorage.setItem(KEYS.NEWS,         JSON.stringify([]));
};

// ─── TOURNAMENTS ─────────────────────────────────────────────

export const getTournaments = async (): Promise<Tournament[]> => {
  if (isSupabaseReady && supabase) {
    const { data, error } = await supabase
      .from('tournaments')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && data) return data.map(dbToTournament).map(mergeTournamentExtrasLocal);
  }
  const raw = localStorage.getItem(KEYS.TOURNAMENTS);
  return raw ? JSON.parse(raw) : [];
};

export const getTournamentById = async (id: string): Promise<Tournament | undefined> => {
  if (isSupabaseReady && supabase) {
    const { data } = await supabase.from('tournaments').select('*').eq('id', id).single();
    return data ? mergeTournamentExtrasLocal(dbToTournament(data)) : undefined;
  }
  const all = JSON.parse(localStorage.getItem(KEYS.TOURNAMENTS) || '[]') as Tournament[];
  return all.find(t => t.id === id);
};

export const getActiveTournaments = async (): Promise<Tournament[]> => {
  if (isSupabaseReady && supabase) {
    const { data, error } = await supabase
      .from('tournaments')
      .select('*')
      .in('status', ['active', 'upcoming'])
      .order('created_at', { ascending: false });
    if (!error && data) return data.map(dbToTournament).map(mergeTournamentExtrasLocal);
  }
  const all = JSON.parse(localStorage.getItem(KEYS.TOURNAMENTS) || '[]') as Tournament[];
  return all
    .filter(t => t.status === 'active' || t.status === 'upcoming')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

export const getCompletedTournaments = async (): Promise<Tournament[]> => {
  if (isSupabaseReady && supabase) {
    const { data, error } = await supabase
      .from('tournaments')
      .select('*')
      .eq('status', 'completed')
      .order('date', { ascending: false });
    if (!error && data) return data.map(dbToTournament).map(mergeTournamentExtrasLocal);
  }
  const all = JSON.parse(localStorage.getItem(KEYS.TOURNAMENTS) || '[]') as Tournament[];
  return all
    .filter(t => t.status === 'completed')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
};

const getMissingColumnName = (error: any): string | null => {
  const text = `${error?.message ?? ''}`;
  const match = text.match(/'([^']+)' column/i) || text.match(/column "([^"]+)"/i);
  return match?.[1] ?? null;
};

const saveTournamentToSupabaseWithSchemaFallback = async (row: any): Promise<void> => {
  if (!supabase) return;

  const safeRow = { ...row };
  const removedColumns = new Set<string>();

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const { error } = await supabase.from('tournaments').upsert(safeRow);
    if (!error) return;

    const missingColumn = getMissingColumnName(error);
    const isSchemaCacheError = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase().includes('schema cache');

    if (missingColumn && isSchemaCacheError && missingColumn in safeRow) {
      delete safeRow[missingColumn];
      removedColumns.add(missingColumn);
      continue;
    }

    const hint = error.message.includes('updated_at') || removedColumns.size > 0
      ? ' Для полного сохранения всех новых полей можно выполнить database/fix_existing_supabase.sql в Supabase SQL Editor.'
      : '';
    throw new Error(`Supabase saveTournament: ${error.message}.${hint}`);
  }

  throw new Error('Supabase saveTournament: не удалось подобрать совместимую схему таблицы tournaments.');
};

export const saveTournament = async (tournament: Tournament): Promise<void> => {
  // Сначала сохраняем расширенные данные локально: даже старая схема Supabase
  // больше не ломает админку и страницу турнира.
  saveTournamentExtrasLocal(tournament);

  if (isSupabaseReady && supabase) {
    const row = tournamentToDb(tournament);
    await saveTournamentToSupabaseWithSchemaFallback(row);
    return;
  }
  const all = JSON.parse(localStorage.getItem(KEYS.TOURNAMENTS) || '[]') as Tournament[];
  const idx = all.findIndex(t => t.id === tournament.id);
  if (idx >= 0) all[idx] = tournament; else all.push(tournament);
  localStorage.setItem(KEYS.TOURNAMENTS, JSON.stringify(all));
};

export const deleteTournament = async (id: string): Promise<void> => {
  const extras = getTournamentExtrasMap();
  delete extras[id];
  localStorage.setItem(KEYS.TOURNAMENT_EXTRAS, JSON.stringify(extras));

  if (isSupabaseReady && supabase) {
    const { error } = await supabase.from('tournaments').delete().eq('id', id);
    if (error) throw new Error(`Supabase deleteTournament: ${error.message}`);
    return;
  }
  const all = JSON.parse(localStorage.getItem(KEYS.TOURNAMENTS) || '[]') as Tournament[];
  localStorage.setItem(KEYS.TOURNAMENTS, JSON.stringify(all.filter(t => t.id !== id)));
};

// ─── NEWS ────────────────────────────────────────────────────

export const getNews = async (): Promise<News[]> => {
  if (isSupabaseReady && supabase) {
    const { data, error } = await supabase
      .from('news')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });
    if (!error && data) return data.map(dbToNews);
  }
  const raw = localStorage.getItem(KEYS.NEWS);
  const news: News[] = raw ? JSON.parse(raw) : [];
  return news.sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });
};

export const getNewsById = async (id: string): Promise<News | undefined> => {
  if (isSupabaseReady && supabase) {
    const { data } = await supabase.from('news').select('*').eq('id', id).single();
    return data ? dbToNews(data) : undefined;
  }
  const all = JSON.parse(localStorage.getItem(KEYS.NEWS) || '[]') as News[];
  return all.find(n => n.id === id);
};

export const saveNews = async (newsItem: News): Promise<void> => {
  if (isSupabaseReady && supabase) {
    const { error } = await supabase.from('news').upsert(newsToDb(newsItem));
    if (error) throw new Error(`Supabase saveNews: ${error.message}`);
    return;
  }
  const all = JSON.parse(localStorage.getItem(KEYS.NEWS) || '[]') as News[];
  const idx = all.findIndex(n => n.id === newsItem.id);
  if (idx >= 0) all[idx] = newsItem; else all.push(newsItem);
  localStorage.setItem(KEYS.NEWS, JSON.stringify(all));
};

export const deleteNews = async (id: string): Promise<void> => {
  if (isSupabaseReady && supabase) {
    const { error } = await supabase.from('news').delete().eq('id', id);
    if (error) throw new Error(`Supabase deleteNews: ${error.message}`);
    return;
  }
  const all = JSON.parse(localStorage.getItem(KEYS.NEWS) || '[]') as News[];
  localStorage.setItem(KEYS.NEWS, JSON.stringify(all.filter(n => n.id !== id)));
};

// ─── SETTINGS / AD STANDS ────────────────────────────────────

const SETTINGS_KEYS = ['logo', 'logoType', 'organizationName'] as const;

const isMissingTableError = (error: any): boolean => {
  const text = `${error?.code ?? ''} ${error?.message ?? ''}`.toLowerCase();
  return text.includes('42p01') || text.includes('pgrst205') || text.includes('could not find') || text.includes('does not exist');
};

const dbToAdStand = (r: any): AdStand => ({
  id: r.id,
  title: r.title ?? '',
  description: r.description ?? '',
  image: r.image ?? undefined,
  link: r.link ?? undefined,
  buttonText: r.button_text ?? '',
  placement: r.placement ?? 'right-column',
  isActive: Boolean(r.is_active),
});

const adStandToDb = (ad: AdStand, index: number): any => ({
  id: ad.id,
  title: ad.title ?? '',
  description: ad.description ?? '',
  image: ad.image || null,
  link: ad.link || null,
  button_text: ad.buttonText ?? '',
  placement: ad.placement ?? 'right-column',
  is_active: ad.isActive,
  sort_order: index,
});

const getAdStandsFromTable = async (): Promise<{ data: AdStand[] | null; missingTable: boolean }> => {
  if (!isSupabaseReady || !supabase) return { data: null, missingTable: false };

  const { data, error } = await supabase
    .from('ad_stands')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    if (isMissingTableError(error)) return { data: null, missingTable: true };
    console.warn('Supabase getAdStands:', error.message);
    return { data: null, missingTable: false };
  }

  return { data: (data ?? []).map(dbToAdStand), missingTable: false };
};

const saveAdStandsToTable = async (adStands: AdStand[]): Promise<boolean> => {
  if (!isSupabaseReady || !supabase) return false;

  // Supabase ругался на duplicate key, когда стенд с таким id уже был в базе
  // или когда в настройках случайно появлялись два стенда с одинаковым id.
  // Поэтому сначала нормализуем список, затем используем upsert вместо insert.
  const uniqueAdStandsMap = new Map<string, AdStand>();

  adStands.forEach((ad, index) => {
    const id = ad.id || `ad-stand-${Date.now()}-${index}`;
    uniqueAdStandsMap.set(id, { ...ad, id });
  });

  const uniqueAdStands = Array.from(uniqueAdStandsMap.values());

  if (uniqueAdStands.length === 0) {
    const { error: deleteError } = await supabase
      .from('ad_stands')
      .delete()
      .neq('id', '__never_delete_this_id__');

    if (deleteError) {
      if (isMissingTableError(deleteError)) return false;
      throw new Error(`Supabase delete ad_stands: ${deleteError.message}`);
    }

    return true;
  }

  const rows = uniqueAdStands.map(adStandToDb);

  const { error: upsertError } = await supabase
    .from('ad_stands')
    .upsert(rows, { onConflict: 'id' });

  if (upsertError) {
    if (isMissingTableError(upsertError)) return false;
    throw new Error(`Supabase upsert ad_stands: ${upsertError.message}`);
  }

  // Удаляем из базы стенды, которых больше нет в актуальном списке.
  const ids = rows.map(row => row.id);
  const quotedIds = ids.map(id => `"${String(id).replace(/"/g, '\\"')}"`).join(',');

  const { error: deleteOldError } = await supabase
    .from('ad_stands')
    .delete()
    .not('id', 'in', `(${quotedIds})`);

  if (deleteOldError) {
    if (isMissingTableError(deleteOldError)) return false;
    throw new Error(`Supabase delete old ad_stands: ${deleteOldError.message}`);
  }

  return true;
};

const getSettingsRows = async (): Promise<Record<string, string>> => {
  if (!isSupabaseReady || !supabase) return {};
  const { data, error } = await supabase.from('settings').select('*');

  // Если таблица settings ещё не создана или схема старая, не роняем сайт.
  // Админ увидит ошибку только при попытке сохранить, а публичная часть
  // продолжит работать с DEFAULT_SETTINGS/localStorage fallback.
  if (error) {
    if (isMissingTableError(error) || error.code === '400') return {};
    console.warn('Supabase getSettings:', error.message);
    return {};
  }

  const map: Record<string, string> = {};
  (data ?? []).forEach((r: any) => { map[r.key] = r.value; });
  return map;
};

const getAdStandsFromSettingsJson = (map: Record<string, string>): AdStand[] => {
  try {
    return map.adStands ? JSON.parse(map.adStands) : DEFAULT_SETTINGS.adStands;
  } catch {
    return DEFAULT_SETTINGS.adStands;
  }
};

export const getSettings = async (): Promise<SiteSettings> => {
  if (isSupabaseReady && supabase) {
    const map = await getSettingsRows();
    const fromTable = await getAdStandsFromTable();

    return {
      logo: map.logo ?? DEFAULT_SETTINGS.logo,
      logoType: (map.logoType as any) ?? DEFAULT_SETTINGS.logoType,
      organizationName: map.organizationName ?? DEFAULT_SETTINGS.organizationName,
      adStands: fromTable.data ?? getAdStandsFromSettingsJson(map),
    };
  }

  const raw = localStorage.getItem(KEYS.SETTINGS);
  const parsed = raw ? JSON.parse(raw) : {};
  return { ...DEFAULT_SETTINGS, ...parsed, adStands: parsed.adStands ?? DEFAULT_SETTINGS.adStands };
};

export const saveSettings = async (settings: SiteSettings): Promise<void> => {
  if (isSupabaseReady && supabase) {
    const rows = SETTINGS_KEYS.map((key) => ({
      key,
      value: String(settings[key] ?? ''),
    }));

    const { error: settingsError } = await supabase.from('settings').upsert(rows);
    if (settingsError) throw new Error(`Supabase saveSettings: ${settingsError.message}`);

    const savedToAdTable = await saveAdStandsToTable(settings.adStands ?? []);

    // Для старой базы без таблицы ad_stands оставляем совместимость:
    // стенды сохраняются JSON-ом в settings.adStands.
    if (!savedToAdTable) {
      const { error: legacyError } = await supabase.from('settings').upsert({
        key: 'adStands',
        value: JSON.stringify(settings.adStands ?? []),
      });
      if (legacyError) throw new Error(`Supabase save legacy adStands: ${legacyError.message}`);
    }
    return;
  }

  localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
};

export const getAdStands = async (): Promise<AdStand[]> => {
  if (isSupabaseReady && supabase) {
    const fromTable = await getAdStandsFromTable();
    if (fromTable.data) return fromTable.data.filter(ad => ad.isActive);
  }

  const settings = await getSettings();
  return (settings.adStands ?? []).filter(ad => ad.isActive);
};

// ─── TEAM PROFILE OVERRIDES ──────────────────────────────────
// Здесь хранятся только основные данные профиля команды: название, лого,
// страна, регион, тренер и средний возраст. Статистика команды берётся только
// из FACEIT-матчей и не редактируется в админке.

const TEAM_PROFILE_OVERRIDES_SETTING_KEY = 'teamProfileOverrides';

const parseTeamProfileOverrides = (value: unknown): TeamProfileOverride[] => {
  if (Array.isArray(value)) return value as TeamProfileOverride[];
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const normalizeTeamProfileOverrides = (items: TeamProfileOverride[]): TeamProfileOverride[] => {
  const map = new Map<string, TeamProfileOverride>();
  items.forEach((item) => {
    if (!item?.id) return;
    map.set(item.id, { ...item, id: String(item.id) });
  });
  return Array.from(map.values());
};


// ─── SAVED TEAMS / TEAM RATING ───────────────────────────────

function dbToTeamRating(row: any): TeamRating {
  return {
    id: row.id,
    name: row.name ?? 'Unknown Team',
    logo: row.logo ?? undefined,
    faceitTeamId: row.faceit_team_id ?? undefined,
    source: row.source ?? 'faceit',
    matches: row.matches_played ?? 0,
    wins: row.wins ?? 0,
    losses: row.losses ?? 0,
    tournaments: row.tournaments_count ?? 0,
    rating: Number(row.rating ?? 0),
    winRate: row.win_rate ?? undefined,
    roster: normalizeArray(row.roster),
    matchHistory: normalizeArray(row.match_history),
    faceitTournamentIds: normalizeArray(row.faceit_tournament_ids),
    lastFaceitMatchAt: row.last_faceit_match_at ?? undefined,
    createdAt: row.created_at ?? undefined,
  };
}

export const getSavedTeamRatings = async (): Promise<TeamRating[]> => {
  if (isSupabaseReady && supabase) {
    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .order('rating', { ascending: false })
      .order('wins', { ascending: false })
      .order('matches_played', { ascending: false })
      .limit(30);

    if (!error && data) return data.map(dbToTeamRating).filter((team) => team.matches > 0);
    if (error && !isMissingTableError(error)) console.warn('Supabase getSavedTeamRatings:', error.message);
  }

  try {
    const raw = localStorage.getItem(KEYS.TEAMS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const getTeamProfileOverrides = async (): Promise<TeamProfileOverride[]> => {
  if (isSupabaseReady && supabase) {
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', TEAM_PROFILE_OVERRIDES_SETTING_KEY)
      .maybeSingle();

    if (!error && data?.value) return normalizeTeamProfileOverrides(parseTeamProfileOverrides(data.value));
    if (error && !isMissingTableError(error)) console.warn('Supabase getTeamProfileOverrides:', error.message);
  }

  return normalizeTeamProfileOverrides(parseTeamProfileOverrides(localStorage.getItem(KEYS.TEAM_PROFILE_OVERRIDES)));
};

const saveTeamProfileOverrides = async (items: TeamProfileOverride[]): Promise<void> => {
  const normalized = normalizeTeamProfileOverrides(items);
  localStorage.setItem(KEYS.TEAM_PROFILE_OVERRIDES, JSON.stringify(normalized));

  if (isSupabaseReady && supabase) {
    const { error } = await supabase.from('settings').upsert({
      key: TEAM_PROFILE_OVERRIDES_SETTING_KEY,
      value: JSON.stringify(normalized),
    });
    if (error && !isMissingTableError(error)) throw new Error(`Supabase saveTeamProfileOverrides: ${error.message}`);
  }
};

export const saveTeamProfileOverride = async (override: TeamProfileOverride): Promise<void> => {
  const all = await getTeamProfileOverrides();
  const idx = all.findIndex(item => item.id === override.id);
  const cleaned: TeamProfileOverride = {
    id: override.id,
    name: override.name?.trim() || undefined,
    logo: override.logo?.trim() || undefined,
    banner: override.banner?.trim() || undefined,
    country: override.country?.trim() || undefined,
    countryCode: override.countryCode?.trim() || undefined,
    region: override.region?.trim() || undefined,
    averageAge: override.averageAge || undefined,
    coach: override.coach?.trim() || undefined,
    coachCountryCode: override.coachCountryCode?.trim() || undefined,
    faceitTeamId: override.faceitTeamId?.trim() || undefined,
    updatedAt: new Date().toISOString(),
  };
  if (idx >= 0) all[idx] = cleaned; else all.push(cleaned);
  await saveTeamProfileOverrides(all);
};

export const deleteTeamProfileOverride = async (id: string): Promise<void> => {
  const all = await getTeamProfileOverrides();
  await saveTeamProfileOverrides(all.filter(item => item.id !== id));
};

// ─── AUTH ────────────────────────────────────────────────────

export const login = (username: string, password: string): boolean => {
  if (username === defaultAdmin.username && password === defaultAdmin.password) {
    localStorage.setItem(KEYS.AUTH, JSON.stringify({ loggedIn: true, timestamp: Date.now() }));
    return true;
  }
  return false;
};

export const logout = (): void => { localStorage.removeItem(KEYS.AUTH); };

export const isAuthenticated = (): boolean => {
  const raw = localStorage.getItem(KEYS.AUTH);
  if (!raw) return false;
  const { loggedIn, timestamp } = JSON.parse(raw);
  if (Date.now() - timestamp > 24 * 60 * 60 * 1000) { logout(); return false; }
  return loggedIn;
};

// ─── UTILS ───────────────────────────────────────────────────

export const generateId = (): string => Date.now().toString(36) + Math.random().toString(36).substr(2);

export const formatDate = (dateString: string): string => {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateString)
    ? new Date(...dateString.split('-').map((part, index) => index === 1 ? Number(part) - 1 : Number(part)) as [number, number, number])
    : new Date(dateString);

  if (Number.isNaN(date.getTime())) return 'Дата не указана';

  const year = Number(new Intl.DateTimeFormat('ru-RU', { year: 'numeric' }).format(date));
  if (year < 2000 || year > 2100) return 'Дата не указана';

  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

// ─── DB MAPPERS ──────────────────────────────────────────────
// Преобразование между форматом Supabase (snake_case) и TypeScript (camelCase)

function normalizeArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

const FACEIT_SCHEDULE_PREFIX = '__faceit_schedule__:';

type ScheduleMeta = {
  visibleEvents: string[];
  tournamentStartAt?: string;
  tournamentEndAt?: string;
  registrationStart?: string;
  registrationEnd?: string;
  checkinStart?: string;
  checkinEnd?: string;
};

function extractFaceitScheduleMeta(relatedEvents: string[]): ScheduleMeta {
  const meta: ScheduleMeta = { visibleEvents: [] };

  for (const event of relatedEvents) {
    if (typeof event !== 'string' || !event.startsWith(FACEIT_SCHEDULE_PREFIX)) {
      meta.visibleEvents.push(event);
      continue;
    }

    const payload = event.slice(FACEIT_SCHEDULE_PREFIX.length);
    const separatorIndex = payload.indexOf('=');
    if (separatorIndex === -1) continue;

    const key = payload.slice(0, separatorIndex);
    const value = payload.slice(separatorIndex + 1);
    if (!value) continue;

    if (key === 'tournament_start') meta.tournamentStartAt = value;
    if (key === 'tournament_end') meta.tournamentEndAt = value;
    if (key === 'registration_start') meta.registrationStart = value;
    if (key === 'registration_end') meta.registrationEnd = value;
    if (key === 'checkin_start') meta.checkinStart = value;
    if (key === 'checkin_end') meta.checkinEnd = value;
  }

  return meta;
}

function dbToTournament(r: any): Tournament {
  const rawRelatedEvents = normalizeArray<string>(r.related_events);
  const scheduleMeta = extractFaceitScheduleMeta(rawRelatedEvents);

  return {
    id: r.id,
    title: r.title ?? 'Без названия',
    date: r.date ?? new Date().toISOString(),
    endDate: r.end_date ?? undefined,
    format: r.format ?? 'Турнир',
    description: r.description ?? '',
    fullDescription: r.full_description ?? '',
    banner: r.banner ?? '',
    teams: normalizeArray(r.teams),
    bracket: normalizeArray(r.bracket),
    groupTable: normalizeArray(r.group_table),
    playerRatings: normalizeArray(r.player_ratings),
    status: r.status ?? 'upcoming',
    telegramLink: r.telegram_link ?? '',
    prizePool: r.prize_pool ?? undefined,
    game: r.game ?? undefined,
    location: r.location ?? undefined,
    eventType: r.event_type ?? undefined,
    groupStageFormat: r.group_stage_format ?? undefined,
    playoffsFormat: r.playoffs_format ?? undefined,
    mapPool: normalizeArray(r.map_pool),
    relatedEvents: scheduleMeta.visibleEvents,
    tournamentStartAt: scheduleMeta.tournamentStartAt,
    tournamentEndAt: scheduleMeta.tournamentEndAt,
    registrationStart: scheduleMeta.registrationStart,
    registrationEnd: scheduleMeta.registrationEnd,
    checkinStart: scheduleMeta.checkinStart,
    checkinEnd: scheduleMeta.checkinEnd,
    inviteDate: r.invite_date ?? undefined,
    rankingDate: r.ranking_date ?? undefined,
    playerShare: r.player_share ?? undefined,
    matches: normalizeArray(r.matches),
    prizeDistribution: normalizeArray(r.prize_distribution),
    faceitTournamentId: r.faceit_tournament_id ?? undefined,
    faceitChampionshipId: r.faceit_championship_id ?? undefined,
    faceitOrganizerId: r.faceit_organizer_id ?? undefined,
    syncEnabled: Boolean(r.sync_enabled),
    lastSyncedAt: r.last_synced_at ?? undefined,
    source: r.source ?? (r.faceit_tournament_id ? 'faceit' : undefined),
    createdAt: r.created_at ?? new Date().toISOString(),
  };
}

function tournamentToDb(t: Tournament): any {
  return {
    id: t.id,
    title: t.title,
    date: t.date,
    end_date: t.endDate,
    format: t.format,
    description: t.description,
    full_description: t.fullDescription,
    banner: t.banner,
    teams: t.teams,
    bracket: t.bracket,
    group_table: t.groupTable ?? [],
    player_ratings: t.playerRatings ?? [],
    status: t.status,
    telegram_link: t.telegramLink,
    prize_pool: t.prizePool,
    game: t.game,
    location: t.location,
    event_type: t.eventType,
    group_stage_format: t.groupStageFormat,
    playoffs_format: t.playoffsFormat,
    map_pool: t.mapPool ?? [],
    related_events: t.relatedEvents ?? [],
    invite_date: t.inviteDate,
    ranking_date: t.rankingDate,
    player_share: t.playerShare,
    matches: t.matches ?? [],
    prize_distribution: t.prizeDistribution ?? [],
    faceit_tournament_id: t.faceitTournamentId,
    faceit_championship_id: t.faceitChampionshipId,
    faceit_organizer_id: t.faceitOrganizerId,
    sync_enabled: t.syncEnabled ?? false,
    last_synced_at: t.lastSyncedAt,
    source: t.source,
    created_at: t.createdAt,
  };
}

function dbToNews(r: any): News {
  return {
    id: r.id, title: r.title ?? 'Без названия', date: r.date ?? new Date().toISOString(), image: r.image ?? '',
    shortText: r.short_text ?? '', fullText: r.full_text ?? '',
    isPinned: Boolean(r.is_pinned), createdAt: r.created_at ?? new Date().toISOString(),
  };
}

function newsToDb(n: News): any {
  return {
    id: n.id, title: n.title, date: n.date, image: n.image,
    short_text: n.shortText, full_text: n.fullText,
    is_pinned: n.isPinned, created_at: n.createdAt,
  };
}

// ─── PLAYERS ─────────────────────────────────────────────────

export function hasFaceitStats(player: Pick<Player, 'matches'> & { faceitId?: string; faceitNickname?: string; statsSource?: string; source?: string }): boolean {
  return Boolean((player.faceitId || player.faceitNickname) && player.statsSource === 'faceit' && (player.matches ?? 0) > 0);
}

const n = (value: unknown): number => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const parsed = Number(String(value ?? '').replace('%', '').replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
};

export function calcFaceitRatingFromStats(stats: {
  kills?: number;
  deaths?: number;
  assists?: number;
  matches?: number;
  rounds?: number;
  headshots?: number;
  adr?: number;
  kdRatio?: number;
  krRatio?: number;
  hsPercent?: number;
  swing?: number;
  pentaKills?: number;
  quadraKills?: number;
  tripleKills?: number;
  doubleKills?: number;
  mvps?: number;
  faceitRating?: number;
}): number {
  if (n(stats.faceitRating) > 0) return Math.round(n(stats.faceitRating) * 100) / 100;
  const matches = Math.max(n(stats.matches), 1);
  const kills = n(stats.kills);
  const deaths = n(stats.deaths);
  const assists = n(stats.assists);
  const rounds = n(stats.rounds);
  const adr = n(stats.adr);
  const kdRatio = n(stats.kdRatio) || (kills > 0 || deaths > 0 ? kills / Math.max(deaths, 1) : 0);
  const krRatio = n(stats.krRatio) || (rounds > 0 ? kills / rounds : 0);
  const hsPercent = n(stats.hsPercent) || (kills > 0 ? (n(stats.headshots) / kills) * 100 : 0);
  const swing = n(stats.swing);
  const multiKills = n(stats.doubleKills) * 0.012 + n(stats.tripleKills) * 0.035 + n(stats.quadraKills) * 0.08 + n(stats.pentaKills) * 0.14;
  const mvpBonus = Math.min(0.18, (n(stats.mvps) / matches) * 0.04);
  const assistBonus = Math.min(0.08, (assists / matches) * 0.01);
  const swingBonus = Math.max(-0.12, Math.min(0.12, swing / 100));

  // FACEIT-like 0.xx–2.xx rating. It is calculated only from FACEIT match stats:
  // K/D, K/R, ADR, HS%, multikills, MVP, assists and swing. No random fallback values.
  const raw =
    0.18 +
    kdRatio * 0.33 +
    (adr / 100) * 0.28 +
    (krRatio / 0.75) * 0.22 +
    (hsPercent / 100) * 0.06 +
    multiKills / matches +
    mvpBonus +
    assistBonus +
    swingBonus;

  return Math.round(Math.max(0.01, Math.min(2.5, raw)) * 100) / 100;
}

export function calcRating(p: Pick<Player, 'kills' | 'deaths' | 'assists' | 'headshots' | 'matches'> & {
  faceitRating?: number;
  faceitId?: string;
  faceitNickname?: string;
  statsSource?: string;
  source?: string;
  adr?: number;
  kdRatio?: number;
  krRatio?: number;
  hsPercent?: number;
  swing?: number;
  rounds?: number;
  pentaKills?: number;
  quadraKills?: number;
  tripleKills?: number;
  doubleKills?: number;
  mvps?: number;
}): number {
  // Рейтинг считается строго по FACEIT-турнирным матчам.
  if (!hasFaceitStats(p)) return 0;

  return calcFaceitRatingFromStats({
    faceitRating: p.faceitRating,
    kills: p.kills,
    deaths: p.deaths,
    assists: p.assists,
    headshots: p.headshots,
    matches: p.matches,
    rounds: p.rounds,
    adr: p.adr,
    kdRatio: p.kdRatio,
    krRatio: p.krRatio,
    hsPercent: p.hsPercent,
    swing: p.swing,
    pentaKills: p.pentaKills,
    quadraKills: p.quadraKills,
    tripleKills: p.tripleKills,
    doubleKills: p.doubleKills,
    mvps: p.mvps,
  });
}

const PLAYERS_KEY = 'miracle_players';

export const getPlayers = async (): Promise<Player[]> => {
  if (isSupabaseReady && supabase) {
    const { data, error } = await supabase
      .from('players')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && data) return data.map(dbToPlayer);
  }
  const raw = localStorage.getItem(PLAYERS_KEY);
  return raw ? JSON.parse(raw) : [];
};

const savePlayerToSupabaseWithSchemaFallback = async (player: Player): Promise<boolean> => {
  if (!isSupabaseReady || !supabase) return false;

  const safeRow = playerToDb(player);

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const { error } = await supabase.from('players').upsert(safeRow);
    if (!error) return true;

    const missingColumn = getMissingColumnName(error);
    const isSchemaCacheError = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase().includes('schema cache');

    if (missingColumn && isSchemaCacheError && missingColumn in safeRow) {
      delete safeRow[missingColumn];
      continue;
    }

    console.warn('Supabase savePlayer:', error.message);
    return false;
  }

  return false;
};

export const savePlayer = async (player: Player): Promise<void> => {
  if (await savePlayerToSupabaseWithSchemaFallback(player)) return;

  const all = JSON.parse(localStorage.getItem(PLAYERS_KEY) || '[]') as Player[];
  const idx = all.findIndex(p => p.id === player.id);
  if (idx >= 0) all[idx] = player; else all.push(player);
  localStorage.setItem(PLAYERS_KEY, JSON.stringify(all));
};

export const deletePlayer = async (id: string): Promise<void> => {
  if (isSupabaseReady && supabase) {
    await supabase.from('players').delete().eq('id', id);
    return;
  }
  const all = JSON.parse(localStorage.getItem(PLAYERS_KEY) || '[]') as Player[];
  localStorage.setItem(PLAYERS_KEY, JSON.stringify(all.filter(p => p.id !== id)));
};

function dbToPlayer(r: any): Player {
  return {
    id: r.id,
    nickname: r.nickname,
    kills: r.kills ?? 0,
    deaths: r.deaths ?? 0,
    assists: r.assists ?? 0,
    headshots: r.headshots ?? 0,
    matches: r.matches ?? 0,
    avatar: r.avatar ?? undefined,
    image: r.image ?? undefined,
    realName: r.real_name ?? undefined,
    country: r.country ?? undefined,
    countryCode: r.country_code ?? undefined,
    age: r.age ?? undefined,
    currentTeam: r.current_team ?? undefined,
    currentTeamId: r.current_team_id ?? undefined,
    role: r.role ?? undefined,
    prizeMoney: r.prize_money ?? undefined,
    faceitNickname: r.faceit_nickname ?? undefined,
    faceitId: r.faceit_id ?? undefined,
    faceitElo: r.faceit_elo ?? undefined,
    faceitLevel: r.faceit_level ?? undefined,
    faceitRating: r.faceit_rating ?? undefined,
    adr: r.adr ?? undefined,
    kdRatio: r.kd_ratio ?? undefined,
    krRatio: r.kr_ratio ?? undefined,
    hsPercent: r.hs_percent ?? undefined,
    swing: r.swing ?? undefined,
    rounds: r.rounds ?? undefined,
    wins: r.wins ?? undefined,
    pentaKills: r.penta_kills ?? undefined,
    quadraKills: r.quadra_kills ?? undefined,
    tripleKills: r.triple_kills ?? undefined,
    doubleKills: r.double_kills ?? undefined,
    mvps: r.mvps ?? undefined,
    faceitStats: r.faceit_stats ?? undefined,
    source: r.source ?? undefined,
    statsSource: r.stats_source ?? undefined,
    lastFaceitMatchAt: r.last_faceit_match_at ?? undefined,
    faceitTournamentIds: normalizeArray(r.faceit_tournament_ids),
    maps: r.maps ?? undefined,
    winRate: r.win_rate ?? undefined,
    firepower: r.firepower ?? undefined,
    entrying: r.entrying ?? undefined,
    trading: r.trading ?? undefined,
    opening: r.opening ?? undefined,
    clutching: r.clutching ?? undefined,
    sniping: r.sniping ?? undefined,
    utility: r.utility ?? undefined,
    teamsHistory: normalizeArray(r.teams_history),
    matchHistory: normalizeArray(r.match_history),
    createdAt: r.created_at ?? new Date().toISOString(),
  };
}

function playerToDb(p: Player): any {
  return {
    id: p.id,
    nickname: p.nickname,
    kills: p.kills ?? 0,
    deaths: p.deaths ?? 0,
    assists: p.assists ?? 0,
    headshots: p.headshots ?? 0,
    matches: p.matches ?? 0,
    avatar: p.avatar,
    image: p.image,
    real_name: p.realName,
    country: p.country,
    country_code: p.countryCode,
    age: p.age,
    current_team: p.currentTeam,
    current_team_id: p.currentTeamId,
    role: p.role,
    prize_money: p.prizeMoney,
    faceit_nickname: p.faceitNickname,
    faceit_id: p.faceitId,
    faceit_elo: p.faceitElo,
    faceit_level: p.faceitLevel,
    faceit_rating: p.faceitRating,
    adr: p.adr,
    kd_ratio: p.kdRatio,
    kr_ratio: p.krRatio,
    hs_percent: p.hsPercent,
    swing: p.swing,
    rounds: p.rounds,
    wins: p.wins,
    penta_kills: p.pentaKills,
    quadra_kills: p.quadraKills,
    triple_kills: p.tripleKills,
    double_kills: p.doubleKills,
    mvps: p.mvps,
    faceit_stats: p.faceitStats,
    source: p.source,
    stats_source: p.statsSource,
    last_faceit_match_at: p.lastFaceitMatchAt,
    faceit_tournament_ids: p.faceitTournamentIds ?? [],
    maps: p.maps,
    win_rate: p.winRate,
    firepower: p.firepower,
    entrying: p.entrying,
    trading: p.trading,
    opening: p.opening,
    clutching: p.clutching,
    sniping: p.sniping,
    utility: p.utility,
    teams_history: p.teamsHistory ?? [],
    match_history: p.matchHistory ?? [],
    created_at: p.createdAt,
  };
}

