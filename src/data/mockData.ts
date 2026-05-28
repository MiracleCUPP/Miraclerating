import { Tournament, News, Admin, Player } from '../types';

const demoTeamAvalonRoster = [
  { id: 'faceit_endo8666', playerId: 'faceit_endo8666', nickname: 'endo8666', avatar: '', faceitNickname: 'endo8666', faceitElo: 1722, faceitLevel: 8, faceitRating: 1.42 },
  { id: 'faceit_tappy_iwnl', playerId: 'faceit_tappy_iwnl', nickname: 'Tappy-iwnl-', avatar: '', faceitNickname: 'Tappy-iwnl-', faceitElo: 1960, faceitLevel: 9, faceitRating: 1.36 },
  { id: 'faceit_avalonxx', playerId: 'faceit_avalonxx', nickname: 'avalonxx', avatar: '', faceitNickname: 'avalonxx', faceitElo: 2250, faceitLevel: 10, faceitRating: 1.32 },
  { id: 'faceit_svinets_jk', playerId: 'faceit_svinets_jk', nickname: 'svinets_jk', avatar: '', faceitNickname: 'svinets_jk', faceitElo: 1423, faceitLevel: 7, faceitRating: 1.19 },
  { id: 'faceit_dobryachok', playerId: 'faceit_dobryachok', nickname: 'dobryachok', avatar: '', faceitNickname: 'dobryachok', faceitElo: 1783, faceitLevel: 9, faceitRating: 0.96 },
];

const demoTeamAdikRoster = [
  { id: 'faceit_adikotoken', playerId: 'faceit_adikotoken', nickname: 'adikоtoken', avatar: '', faceitNickname: 'adikоtoken', faceitElo: 1905, faceitLevel: 9, faceitRating: 1.29 },
  { id: 'faceit_kenyera', playerId: 'faceit_kenyera', nickname: 'KENyera', avatar: '', faceitNickname: 'KENyera', faceitElo: 1849, faceitLevel: 9, faceitRating: 1.12 },
  { id: 'faceit_rezorn', playerId: 'faceit_rezorn', nickname: 'rezorN', avatar: '', faceitNickname: 'rezorN', faceitElo: 1846, faceitLevel: 9, faceitRating: 0.9 },
  { id: 'faceit_nbmx', playerId: 'faceit_nbmx', nickname: 'nbmx', avatar: '', faceitNickname: 'nbmx', faceitElo: 0, faceitLevel: 0, faceitRating: 0.85 },
  { id: 'faceit_l77777', playerId: 'faceit_l77777', nickname: 'L_77777', avatar: '', faceitNickname: 'L_77777', faceitElo: 1515, faceitLevel: 7, faceitRating: 0.7 },
];

export const mockTournaments: Tournament[] = [];

export const mockPlayers: Player[] = [];

export const mockNews: News[] = [];

export const defaultAdmin: Admin = {
  username: 'Garfield',
  password: 'REPLACED_BY_SUPABASE_AUTH'
};
