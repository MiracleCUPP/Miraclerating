export type TournamentStatus = 'active' | 'completed' | 'upcoming';
export type TournamentMatchStatus = 'upcoming' | 'live' | 'finished';
export type TournamentBracketStage = 'upper' | 'lower' | 'grand_final' | 'group' | 'swiss' | 'other';

export interface TeamRosterMember {
  id?: string;
  playerId?: string;
  nickname: string;
  realName?: string;
  avatar?: string;
  country?: string;
  countryCode?: string;
  role?: string;
  age?: number;
  faceitNickname?: string;
  faceitElo?: number;
  faceitLevel?: number;
  faceitRating?: number;
  faceitStats?: FaceitPerformanceStats;
}


export interface TeamRating {
  id: string;
  name: string;
  logo?: string;
  faceitTeamId?: string;
  source?: 'faceit' | 'manual';
  matches: number;
  wins: number;
  losses: number;
  tournaments: number;
  rating: number;
  winRate?: number;
  roster?: TeamRosterMember[];
  matchHistory?: Array<{
    id: string;
    date?: string;
    event?: string;
    opponent?: string;
    score1?: number;
    score2?: number;
    result?: 'win' | 'loss' | 'draw';
    map?: string;
  }>;
  faceitTournamentIds?: string[];
  lastFaceitMatchAt?: string;
  createdAt?: string;
}

export interface Team {
  id: string;
  name: string;
  logo?: string;
  banner?: string;
  country?: string;
  countryCode?: string;
  region?: string;
  valveRanking?: number;
  worldRanking?: number;
  weeksInTop30?: number;
  averageAge?: number;
  coach?: string;
  coachCountryCode?: string;
  faceitTeamId?: string;
  source?: 'faceit' | 'manual';
  matchesPlayed?: number;
  wins?: number;
  losses?: number;
  roster?: TeamRosterMember[];
  mapWinRates?: Array<{ map: string; winRate: number; image?: string }>;
}



export interface TeamProfileOverride {
  id: string;
  name?: string;
  logo?: string;
  banner?: string;
  country?: string;
  countryCode?: string;
  region?: string;
  averageAge?: number;
  coach?: string;
  coachCountryCode?: string;
  faceitTeamId?: string;
  updatedAt?: string;
}

export interface FaceitPerformanceStats {
  rating?: number;
  swing?: number;
  adr?: number;
  kdRatio?: number;
  krRatio?: number;
  hsPercent?: number;
  rounds?: number;
  wins?: number;
  pentaKills?: number;
  quadraKills?: number;
  tripleKills?: number;
  doubleKills?: number;
  mvps?: number;
}

export interface PlayerRating {
  id: string;
  name: string;
  team: string;
  score: number;
  kills?: number;
  deaths?: number;
  assists?: number;
  adr?: number;
  kdRatio?: number;
  krRatio?: number;
  hsPercent?: number;
  mvps?: number;
}

export interface BracketMatch {
  id: string;
  round: number;
  team1: string;
  team2: string;
  score1?: number;
  score2?: number;
  winner?: string;
  status?: TournamentMatchStatus;
  bracketStage?: TournamentBracketStage;
  bracketLabel?: string;
  faceitMatchId?: string;
  source?: 'faceit' | 'manual';
}

export interface GroupTableEntry {
  id: string;
  team: string;
  wins: number;
  losses: number;
}

export interface TournamentMatch {
  id: string;
  date: string;
  time?: string;
  team1: string;
  team2: string;
  score1?: number;
  score2?: number;
  status: TournamentMatchStatus;
  format?: string;
  round?: string;
  streamLink?: string;
  map?: string;
  event?: string;
  faceitMatchId?: string;
  faceitTournamentId?: string;
  source?: 'faceit' | 'manual';
  winner?: string;
  bracketStage?: TournamentBracketStage;
  bracketRound?: number;
  bracketLabel?: string;
}

export interface PrizeDistributionItem {
  id: string;
  place: string;
  prize: string;
}

export interface Tournament {
  id: string;
  title: string;
  date: string;
  endDate?: string;
  format: string;
  description: string;
  fullDescription?: string;
  banner: string;
  teams: Team[];
  bracket: BracketMatch[];
  groupTable?: GroupTableEntry[];
  playerRatings?: PlayerRating[];
  status: TournamentStatus;
  telegramLink: string;
  prizePool?: string;
  game?: string;
  location?: string;
  eventType?: string;
  groupStageFormat?: string;
  playoffsFormat?: string;
  mapPool?: string[];
  relatedEvents?: string[];
  tournamentStartAt?: string;
  tournamentEndAt?: string;
  registrationStart?: string;
  registrationEnd?: string;
  checkinStart?: string;
  checkinEnd?: string;
  inviteDate?: string;
  rankingDate?: string;
  playerShare?: string;
  matches?: TournamentMatch[];
  prizeDistribution?: PrizeDistributionItem[];
  faceitTournamentId?: string;
  faceitChampionshipId?: string;
  faceitOrganizerId?: string;
  syncEnabled?: boolean;
  lastSyncedAt?: string;
  source?: 'faceit' | 'manual';
  createdAt: string;
}

export interface News {
  id: string;
  title: string;
  date: string;
  image: string;
  shortText: string;
  fullText: string;
  isPinned: boolean;
  createdAt: string;
}

export interface PlayerTeamHistoryItem {
  id?: string;
  team: string;
  teamId?: string;
  logo?: string;
  from?: string;
  to?: string;
}

export interface PlayerMatchHistoryItem {
  id: string;
  date: string;
  event?: string;
  team?: string;
  opponent: string;
  opponentLogo?: string;
  score1?: number;
  score2?: number;
  result?: 'win' | 'loss' | 'draw';
  map?: string;
  rating?: number;
  kills?: number;
  deaths?: number;
  assists?: number;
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
}

export interface Player {
  id: string;
  nickname: string;
  kills: number;
  deaths: number;
  assists: number;
  headshots: number;
  matches: number;
  avatar?: string;
  image?: string;
  realName?: string;
  country?: string;
  countryCode?: string;
  age?: number;
  currentTeam?: string;
  currentTeamId?: string;
  role?: string;
  prizeMoney?: string;
  faceitNickname?: string;
  faceitId?: string;
  faceitElo?: number;
  faceitLevel?: number;
  faceitRating?: number;
  adr?: number;
  kdRatio?: number;
  krRatio?: number;
  hsPercent?: number;
  swing?: number;
  rounds?: number;
  wins?: number;
  pentaKills?: number;
  quadraKills?: number;
  tripleKills?: number;
  doubleKills?: number;
  mvps?: number;
  faceitStats?: FaceitPerformanceStats;
  source?: 'faceit' | 'manual';
  statsSource?: 'faceit' | 'manual';
  lastFaceitMatchAt?: string;
  faceitTournamentIds?: string[];
  maps?: number;
  winRate?: number;
  firepower?: number;
  entrying?: number;
  trading?: number;
  opening?: number;
  clutching?: number;
  sniping?: number;
  utility?: number;
  teamsHistory?: PlayerTeamHistoryItem[];
  matchHistory?: PlayerMatchHistoryItem[];
  createdAt: string;
}

export interface Admin {
  username: string;
  password: string;
}

export type AdStandPlacement = 'right-column' | 'left-edge' | 'right-edge';

export interface AdStand {
  id: string;
  title: string;
  description: string;
  image?: string;
  link?: string;
  buttonText?: string;
  placement?: AdStandPlacement;
  isActive: boolean;
}

export interface SiteSettings {
  logo: string;
  logoType: 'text' | 'image' | 'emoji';
  organizationName: string;
  adStands: AdStand[];
}
