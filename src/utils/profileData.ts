import { Player, PlayerMatchHistoryItem, PlayerTeamHistoryItem, Team, TeamProfileOverride, TeamRosterMember, Tournament, TournamentMatch } from '../types';
import { sameName, slugify } from './profileLinks';
import { calcRating, hasFaceitStats } from './storage';

export type TeamProfileData = {
  team: Team;
  tournaments: Tournament[];
  matches: Array<TournamentMatch & { tournamentTitle?: string }>;
  upcoming: Array<TournamentMatch & { tournamentTitle?: string }>;
  finished: Array<TournamentMatch & { tournamentTitle?: string }>;
  wins: number;
  losses: number;
  maps: number;
  roster: TeamRosterMember[];
  winRate: number;
  matchName: string;
};

export type PlayerProfileData = {
  player: Player;
  currentTeam?: Team;
  teamHistory: PlayerTeamHistoryItem[];
  matches: PlayerMatchHistoryItem[];
  rating: number;
};

export const isFaceitTournament = (tournament?: Pick<Tournament, 'source' | 'faceitTournamentId' | 'syncEnabled'>): boolean =>
  Boolean(tournament?.source === 'faceit' || tournament?.faceitTournamentId || tournament?.syncEnabled);

export const isFaceitMatch = (match?: Pick<TournamentMatch, 'source' | 'faceitMatchId' | 'faceitTournamentId'>): boolean =>
  Boolean(match?.source === 'faceit' || match?.faceitMatchId || match?.faceitTournamentId);

export const isFinishedFaceitMatch = (match: TournamentMatch, tournament?: Tournament): boolean =>
  match.status === 'finished' && isFaceitMatch(match) && isFaceitTournament(tournament);

export const teamHasPlayedFaceitMatch = (teamName: string | undefined, tournaments: Tournament[]): boolean => {
  if (!teamName) return false;
  return tournaments.some((tournament) =>
    isFaceitTournament(tournament) &&
    (tournament.matches ?? []).some((match) =>
      isFinishedFaceitMatch(match, tournament) && (sameName(match.team1, teamName) || sameName(match.team2, teamName))
    )
  );
};

const matchTeam = (teamName: string, team: Team) => sameName(teamName, team.name) || sameName(slugify(teamName), slugify(team.id));

const compactTeamFields = (team: Team): Team => {
  const copy = { ...team };
  Object.keys(copy).forEach((key) => {
    const value = (copy as any)[key];
    if (value === undefined || value === '') delete (copy as any)[key];
  });
  return copy;
};

const teamOverrideMatches = (override: TeamProfileOverride, team: Team): boolean => {
  const teamKeys = [team.id, team.name, team.faceitTeamId].map(value => slugify(value || '')).filter(Boolean);
  const overrideKeys = [override.id, override.name, override.faceitTeamId].map(value => slugify(value || '')).filter(Boolean);
  return overrideKeys.some(key => teamKeys.includes(key));
};

const getTeamOverride = (team: Team, overrides: TeamProfileOverride[]) =>
  overrides.find(override => teamOverrideMatches(override, team));

const applyTeamOverride = (team: Team, overrides: TeamProfileOverride[]): Team => {
  const override = getTeamOverride(team, overrides);
  if (!override) return team;

  // Только основная информация профиля. Счёт, победы, поражения, карты,
  // roster и другая статистика остаются из FACEIT-данных.
  return compactTeamFields({
    ...team,
    name: override.name || team.name,
    logo: override.logo || team.logo,
    banner: override.banner || team.banner,
    country: override.country || team.country,
    countryCode: override.countryCode || team.countryCode,
    region: override.region || team.region,
    averageAge: override.averageAge ?? team.averageAge,
    coach: override.coach || team.coach,
    coachCountryCode: override.coachCountryCode || team.coachCountryCode,
    faceitTeamId: override.faceitTeamId || team.faceitTeamId,
  });
};

const mergeRoster = (base: TeamRosterMember[], extra: TeamRosterMember[]) => {
  const map = new Map<string, TeamRosterMember>();
  [...base, ...extra].forEach((member) => {
    const key = slugify(member.playerId || member.id || member.faceitNickname || member.nickname);
    if (!key) return;
    map.set(key, { ...map.get(key), ...member });
  });
  return Array.from(map.values()).filter((member) => member.nickname && member.nickname !== '?');
};

export const findTeamProfile = (key: string | undefined, tournaments: Tournament[], players: Player[], teamOverrides: TeamProfileOverride[] = []): TeamProfileData | null => {
  if (!key) return null;
  const decoded = decodeURIComponent(key);
  const normalized = slugify(decoded);
  const teams = new Map<string, Team>();

  tournaments.filter(isFaceitTournament).forEach((tournament) => {
    (tournament.teams ?? []).forEach((team) => {
      const idKey = slugify(team.id || team.name);
      const nameKey = slugify(team.name);
      const existing = teams.get(idKey) || teams.get(nameKey) || {} as Team;
      const merged = {
        ...existing,
        ...team,
        source: 'faceit',
        roster: mergeRoster(existing.roster ?? [], team.roster ?? []),
      } as Team;
      teams.set(idKey, merged);
      teams.set(nameKey, merged);
    });
  });

  const direct = teams.get(normalized);
  const uniqueTeams = Array.from(new Set(teams.values()));
  const team = direct || uniqueTeams.find((item) =>
    slugify(item.id) === normalized ||
    slugify(item.name) === normalized ||
    slugify(item.faceitTeamId || '') === normalized ||
    teamOverrides.some((override) => teamOverrideMatches(override, item) && slugify(override.name || '') === normalized)
  );
  if (!team) return null;

  const displayTeam = applyTeamOverride(team, teamOverrides);

  const relatedTournaments: Tournament[] = [];
  const matches: Array<TournamentMatch & { tournamentTitle?: string }> = [];
  let wins = 0;
  let losses = 0;
  let maps = 0;

  tournaments.filter(isFaceitTournament).forEach((tournament) => {
    let playedInTournament = false;

    (tournament.matches ?? []).forEach((match) => {
      const isTeam1 = matchTeam(match.team1, team);
      const isTeam2 = matchTeam(match.team2, team);
      if (!isTeam1 && !isTeam2) return;
      if (!isFaceitMatch(match)) return;

      if (isFinishedFaceitMatch(match, tournament)) {
        playedInTournament = true;
        maps += 1;
        const s1 = match.score1 ?? 0;
        const s2 = match.score2 ?? 0;
        if ((isTeam1 && s1 > s2) || (isTeam2 && s2 > s1)) wins += 1;
        else if (s1 !== s2) losses += 1;
      }

      // Upcoming/live are shown only after the team already has a real FACEIT profile.
      matches.push({ ...match, tournamentTitle: tournament.title, event: match.event || tournament.title });
    });

    if (playedInTournament) relatedTournaments.push(tournament);
  });

  // No empty/fake team profiles. A profile appears only after the first finished FACEIT tournament match.
  if (maps === 0) return null;

  const playersFromStats = players
    .filter((player) => hasFaceitStats(player) && (sameName(player.currentTeam, team.name) || sameName(player.currentTeamId, team.id) || sameName(player.currentTeamId, team.faceitTeamId)))
    .map<TeamRosterMember>((player) => ({
      id: player.id,
      playerId: player.id,
      nickname: player.nickname,
      realName: player.realName,
      avatar: player.avatar || player.image,
      country: player.country,
      countryCode: player.countryCode,
      role: player.role,
      age: player.age,
      faceitNickname: player.faceitNickname,
      faceitElo: player.faceitElo,
      faceitLevel: player.faceitLevel,
      faceitRating: player.faceitRating,
    }));

  const roster = mergeRoster(displayTeam.roster ?? team.roster ?? [], playersFromStats);
  const finished = matches.filter((match) => match.status === 'finished').sort((a, b) => new Date(b.date || '').getTime() - new Date(a.date || '').getTime());
  const upcoming = matches.filter((match) => match.status !== 'finished').sort((a, b) => new Date(a.date || '').getTime() - new Date(b.date || '').getTime());
  const winRate = maps > 0 ? Math.round((wins / maps) * 1000) / 10 : 0;

  return { team: { ...displayTeam, matchesPlayed: maps, wins, losses, source: 'faceit' }, tournaments: relatedTournaments, matches, upcoming, finished, wins, losses, maps, roster, winRate, matchName: team.name };
};

export const findPlayerProfile = (key: string | undefined, tournaments: Tournament[], players: Player[]): PlayerProfileData | null => {
  if (!key) return null;
  const decoded = decodeURIComponent(key);
  const normalized = slugify(decoded);

  const player = players.find((item) =>
    hasFaceitStats(item) &&
    (slugify(item.id) === normalized || slugify(item.nickname) === normalized || slugify(item.faceitNickname || '') === normalized || slugify(item.faceitId || '') === normalized)
  );

  // No manual/fake player profiles. A player appears only after FACEIT sync created stats for them.
  if (!player) return null;

  let currentTeam: Team | undefined;
  if (player.currentTeam || player.currentTeamId) {
    for (const tournament of tournaments.filter(isFaceitTournament)) {
      currentTeam = (tournament.teams ?? []).find((team) => sameName(team.name, player.currentTeam) || sameName(team.id, player.currentTeamId) || sameName(team.faceitTeamId, player.currentTeamId));
      if (currentTeam && teamHasPlayedFaceitMatch(currentTeam.name, tournaments)) break;
    }
  }

  const teamHistory: PlayerTeamHistoryItem[] = (player.teamsHistory ?? []).filter((team) => team.team && teamHasPlayedFaceitMatch(team.team, tournaments));
  if (teamHistory.length === 0 && player.currentTeam && teamHasPlayedFaceitMatch(player.currentTeam, tournaments)) {
    teamHistory.push({ id: `${player.id}-faceit-current-team`, team: player.currentTeam, teamId: player.currentTeamId, logo: currentTeam?.logo, from: 'FACEIT' });
  }

  const matches = (player.matchHistory ?? [])
    .filter((match) => match.id && match.opponent)
    .sort((a, b) => new Date(b.date || '').getTime() - new Date(a.date || '').getTime());

  return { player, currentTeam, teamHistory, matches, rating: calcRating(player) };
};
