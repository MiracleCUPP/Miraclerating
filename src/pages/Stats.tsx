import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Trophy, Target, Swords, Users, TrendingUp, Shield } from 'lucide-react';
import { Player, Tournament, TeamRating } from '../types';
import { getPlayers, getSavedTeamRatings, getTournaments, calcRating, hasFaceitStats } from '../utils/storage';
import { playerProfilePath, teamProfilePath } from '../utils/profileLinks';
import { isFaceitMatch, isFaceitTournament } from '../utils/profileData';
import AnimatedSection from '../components/AnimatedSection';

type RatedPlayer = Player & { _rating: number };
const medalColor = (rank: number) => {
  if (rank === 1) return 'text-yellow-400';
  if (rank === 2) return 'text-gray-300';
  if (rank === 3) return 'text-amber-600';
  return 'text-white/40';
};

const rankBg = (rank: number) => {
  if (rank === 1) return 'bg-yellow-400/10 border-yellow-400/30';
  if (rank === 2) return 'bg-gray-300/10 border-gray-300/20';
  if (rank === 3) return 'bg-amber-600/10 border-amber-600/30';
  return 'bg-white/5 border-white/10';
};

const buildTeamRatings = (tournaments: Tournament[]): TeamRating[] => {
  const map = new Map<string, TeamRating>();

  const ensureTeam = (name: string, logo?: string) => {
    const trimmed = name.trim();
    if (!trimmed) return null;

    const key = trimmed.toLowerCase();
    const current = map.get(key) ?? {
      id: key,
      name: trimmed,
      logo,
      matches: 0,
      wins: 0,
      losses: 0,
      tournaments: 0,
      rating: 0,
    };

    if (logo && !current.logo) current.logo = logo;
    map.set(key, current);
    return current;
  };

  tournaments.filter(isFaceitTournament).forEach((tournament) => {
    const seenInTournament = new Set<string>();

    (tournament.matches ?? []).filter((match) => match.status === 'finished' && isFaceitMatch(match)).forEach((match) => {
      const team1Meta = tournament.teams?.find((team) => team.name.toLowerCase() === match.team1.toLowerCase());
      const team2Meta = tournament.teams?.find((team) => team.name.toLowerCase() === match.team2.toLowerCase());
      const team1 = ensureTeam(match.team1, team1Meta?.logo);
      const team2 = ensureTeam(match.team2, team2Meta?.logo);
      if (!team1 || !team2) return;

      team1.matches += 1;
      team2.matches += 1;

      const s1 = match.score1 ?? 0;
      const s2 = match.score2 ?? 0;
      if (s1 > s2) {
        team1.wins += 1;
        team2.losses += 1;
      } else if (s2 > s1) {
        team2.wins += 1;
        team1.losses += 1;
      }

      seenInTournament.add(team1.id);
      seenInTournament.add(team2.id);
    });

    seenInTournament.forEach((id) => {
      const entry = map.get(id);
      if (entry) entry.tournaments += 1;
    });
  });

  return Array.from(map.values())
    .filter(team => team.matches > 0)
    .map(team => {
      const winRate = team.matches > 0 ? team.wins / team.matches : 0;
      const rating = Math.round((team.wins * 100 + winRate * 250 - team.losses * 20) * 10) / 10;
      return { ...team, rating };
    })
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 30);
};

const Stats: React.FC = () => {
  const [players, setPlayers] = useState<RatedPlayer[]>([]);
  const [teams, setTeams] = useState<TeamRating[]>([]);
  const [activeTab, setActiveTab] = useState<'players' | 'teams'>('players');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getPlayers(), getTournaments(), getSavedTeamRatings()])
      .then(([playersData, tournamentsData, savedTeams]) => {
        const sortedPlayers = [...playersData]
          .filter(hasFaceitStats)
          .map(p => ({ ...p, _rating: calcRating(p) }))
          .filter(p => p._rating > 0)
          .sort((a, b) => b._rating - a._rating)
          .slice(0, 30);

        setPlayers(sortedPlayers);
        setTeams(savedTeams.length ? savedTeams : buildTeamRatings(tournamentsData));
      })
      .finally(() => setLoading(false));
  }, []);

  const top3 = players.slice(0, 3);
  const teamTop3 = teams.slice(0, 3);
  const tabs = useMemo(() => [
    { value: 'players' as const, label: 'Топ игроков', icon: Users, count: players.length },
    { value: 'teams' as const, label: 'Топ команд', icon: Shield, count: teams.length },
  ], [players.length, teams.length]);

  return (
    <div className="min-h-screen bg-black pt-24 lg:pt-28 pb-16">
      {/* Header */}
      <section className="relative overflow-hidden py-16">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-gray-900 via-black to-black" />
          <motion.div
            animate={{ scale: [1,1.2,1], opacity: [0.1,0.2,0.1] }}
            transition={{ duration: 8, repeat: Infinity }}
            className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-white/10 rounded-full blur-[100px]"
          />
        </div>
        <div className="relative max-w-6xl mx-auto px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center space-x-2 px-4 py-2 bg-white/10 rounded-full border border-white/20 mb-6">
              <Trophy size={16} className="text-yellow-400" />
              <span className="text-white/80 text-sm font-medium">Рейтинг</span>
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white mb-4 tracking-tight">
              Рейтинг
            </h1>
            <p className="text-white/50 text-lg max-w-xl mx-auto">
              Топ игроков и команд платформы Miracle
            </p>
          </motion.div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4">
        <div className="flex flex-wrap justify-center gap-2 mb-10">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.value;
            return (
              <motion.button
                key={tab.value}
                onClick={() => setActiveTab(tab.value)}
                className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-bold transition-all duration-300 ${
                  isActive
                    ? 'bg-white text-black'
                    : 'bg-white/5 text-white/60 border border-white/10 hover:bg-white/10 hover:text-white'
                }`}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <Icon size={17} />
                <span>{tab.label}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${isActive ? 'bg-black/10' : 'bg-white/10'}`}>{tab.count}</span>
              </motion.button>
            );
          })}
        </div>

        {loading && (
          <div className="flex justify-center py-20">
            <div className="w-10 h-10 border-2 border-white/20 border-t-white rounded-full animate-spin" />
          </div>
        )}

        {!loading && activeTab === 'players' && players.length === 0 && (
          <div className="text-center py-20 text-white/40">
            <Trophy size={48} className="mx-auto mb-4 opacity-30" />
            <p className="text-xl">Пока нет игроков в рейтинге</p>
          </div>
        )}

        {!loading && activeTab === 'teams' && teams.length === 0 && (
          <div className="text-center py-20 text-white/40">
            <Shield size={48} className="mx-auto mb-4 opacity-30" />
            <p className="text-xl">Пока нет команд в рейтинге</p>
          </div>
        )}

        {!loading && activeTab === 'players' && top3.length > 0 && (
          <AnimatedSection>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
              {[top3[1], top3[0], top3[2]].filter(Boolean).map((p: RatedPlayer, i) => {
                const realRank = p === top3[0] ? 1 : p === top3[1] ? 2 : 3;
                const order = realRank === 1 ? 'sm:order-2' : realRank === 2 ? 'sm:order-1' : 'sm:order-3';
                const height = realRank === 1 ? 'py-8' : 'py-6';
                return (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className={`${order} ${height} px-6 rounded-2xl border ${rankBg(realRank)} text-center flex flex-col items-center justify-center gap-2`}
                  >
                    <span className={`text-4xl font-black ${medalColor(realRank)}`}>#{realRank}</span>
                    <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center text-white font-bold text-xl">
                      {p.nickname.charAt(0).toUpperCase()}
                    </div>
                    <Link to={playerProfilePath(p)} className="text-white font-bold text-lg hover:text-white/80 transition-colors">{p.nickname}</Link>
                    <p className={`text-2xl font-black ${medalColor(realRank)}`}>{p._rating}</p>
                    <p className="text-white/40 text-sm">рейтинг</p>
                    <div className="flex gap-4 mt-1 text-xs text-white/50">
                      <span>KD {(p.kills / Math.max(p.deaths, 1)).toFixed(2)}</span>
                      <span>HS {p.kills > 0 ? Math.round(p.headshots / p.kills * 100) : 0}%</span>
                      <span>{p.matches} матчей</span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </AnimatedSection>
        )}

        {!loading && activeTab === 'teams' && teamTop3.length > 0 && (
          <AnimatedSection>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
              {[teamTop3[1], teamTop3[0], teamTop3[2]].filter(Boolean).map((team: TeamRating, i) => {
                const realRank = team === teamTop3[0] ? 1 : team === teamTop3[1] ? 2 : 3;
                const order = realRank === 1 ? 'sm:order-2' : realRank === 2 ? 'sm:order-1' : 'sm:order-3';
                const height = realRank === 1 ? 'py-8' : 'py-6';
                const winRate = team.matches > 0 ? Math.round((team.wins / team.matches) * 100) : 0;
                return (
                  <motion.div
                    key={team.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className={`${order} ${height} px-6 rounded-2xl border ${rankBg(realRank)} text-center flex flex-col items-center justify-center gap-2`}
                  >
                    <span className={`text-4xl font-black ${medalColor(realRank)}`}>#{realRank}</span>
                    <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center text-white font-bold text-xl overflow-hidden">
                      {team.logo?.startsWith('data:') || team.logo?.startsWith('http') ? (
                        <img src={team.logo} alt="" className="w-full h-full object-cover" />
                      ) : (
                        team.logo || team.name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <Link to={teamProfilePath(team)} className="text-white font-bold text-lg hover:text-white/80 transition-colors">{team.name}</Link>
                    <p className={`text-2xl font-black ${medalColor(realRank)}`}>{team.rating}</p>
                    <p className="text-white/40 text-sm">рейтинг</p>
                    <div className="flex gap-4 mt-1 text-xs text-white/50">
                      <span>{team.wins} побед</span>
                      <span>{winRate}% WR</span>
                      <span>{team.tournaments} турниров</span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </AnimatedSection>
        )}

        {!loading && activeTab === 'players' && players.length > 0 && (
          <AnimatedSection>
            <div className="bg-white/5 rounded-2xl border border-white/10 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-white/10">
                      <th className="text-left py-4 px-6 text-white/50 text-sm font-medium w-12">#</th>
                      <th className="text-left py-4 px-4 text-white/50 text-sm font-medium">
                        <div className="flex items-center gap-2"><Users size={14} />Ник</div>
                      </th>
                      <th className="text-center py-4 px-4 text-white/50 text-sm font-medium">
                        <div className="flex items-center justify-center gap-2"><TrendingUp size={14} />Рейтинг</div>
                      </th>
                      <th className="text-center py-4 px-4 text-white/50 text-sm font-medium">
                        <div className="flex items-center justify-center gap-2"><Swords size={14} />K/D</div>
                      </th>
                      <th className="text-center py-4 px-4 text-white/50 text-sm font-medium">
                        <div className="flex items-center justify-center gap-2"><Target size={14} />HS%</div>
                      </th>
                      <th className="text-center py-4 px-4 text-white/50 text-sm font-medium hidden sm:table-cell">Убийства</th>
                      <th className="text-center py-4 px-4 text-white/50 text-sm font-medium hidden sm:table-cell">Смерти</th>
                      <th className="text-center py-4 px-4 text-white/50 text-sm font-medium hidden md:table-cell">Ассисты</th>
                      <th className="text-center py-4 px-6 text-white/50 text-sm font-medium">Матчей</th>
                    </tr>
                  </thead>
                  <tbody>
                    {players.map((p, idx) => {
                      const rank = idx + 1;
                      const kd = (p.kills / Math.max(p.deaths, 1)).toFixed(2);
                      const hs = p.kills > 0 ? Math.round(p.headshots / p.kills * 100) : 0;
                      return (
                        <motion.tr
                          key={p.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: idx * 0.02 }}
                          className={`border-b border-white/5 hover:bg-white/5 transition-colors ${rank <= 3 ? 'bg-white/[0.02]' : ''}`}
                        >
                          <td className="py-4 px-6"><span className={`font-bold text-sm ${medalColor(rank)}`}>{rank}</span></td>
                          <td className="py-4 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                                {p.nickname.charAt(0).toUpperCase()}
                              </div>
                              <Link to={playerProfilePath(p)} className="text-white font-medium hover:text-white/75 transition-colors">{p.nickname}</Link>
                            </div>
                          </td>
                          <td className="py-4 px-4 text-center"><span className={`font-bold ${rank <= 3 ? medalColor(rank) : 'text-white'}`}>{p._rating}</span></td>
                          <td className="py-4 px-4 text-center text-white/70">{kd}</td>
                          <td className="py-4 px-4 text-center text-white/70">{hs}%</td>
                          <td className="py-4 px-4 text-center text-white/70 hidden sm:table-cell">{p.kills}</td>
                          <td className="py-4 px-4 text-center text-white/70 hidden sm:table-cell">{p.deaths}</td>
                          <td className="py-4 px-4 text-center text-white/70 hidden md:table-cell">{p.assists}</td>
                          <td className="py-4 px-6 text-center text-white/70">{p.matches}</td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-6 p-4 bg-white/5 rounded-xl border border-white/10">
              <p className="text-white/40 text-sm text-center">
                Рейтинг игроков считается только по статистике, которую sync получил из FACEIT-турниров. Игрок без FACEIT-матча в топ не попадает.
              </p>
            </div>
          </AnimatedSection>
        )}

        {!loading && activeTab === 'teams' && teams.length > 0 && (
          <AnimatedSection>
            <div className="bg-white/5 rounded-2xl border border-white/10 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-white/10">
                      <th className="text-left py-4 px-6 text-white/50 text-sm font-medium w-12">#</th>
                      <th className="text-left py-4 px-4 text-white/50 text-sm font-medium">
                        <div className="flex items-center gap-2"><Shield size={14} />Команда</div>
                      </th>
                      <th className="text-center py-4 px-4 text-white/50 text-sm font-medium">
                        <div className="flex items-center justify-center gap-2"><TrendingUp size={14} />Рейтинг</div>
                      </th>
                      <th className="text-center py-4 px-4 text-white/50 text-sm font-medium">Победы</th>
                      <th className="text-center py-4 px-4 text-white/50 text-sm font-medium">Поражения</th>
                      <th className="text-center py-4 px-4 text-white/50 text-sm font-medium">Winrate</th>
                      <th className="text-center py-4 px-6 text-white/50 text-sm font-medium">Турниров</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teams.map((team, idx) => {
                      const rank = idx + 1;
                      const winRate = team.matches > 0 ? Math.round((team.wins / team.matches) * 100) : 0;
                      return (
                        <motion.tr
                          key={team.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: idx * 0.02 }}
                          className={`border-b border-white/5 hover:bg-white/5 transition-colors ${rank <= 3 ? 'bg-white/[0.02]' : ''}`}
                        >
                          <td className="py-4 px-6"><span className={`font-bold text-sm ${medalColor(rank)}`}>{rank}</span></td>
                          <td className="py-4 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white text-sm font-bold flex-shrink-0 overflow-hidden">
                                {team.logo?.startsWith('data:') || team.logo?.startsWith('http') ? (
                                  <img src={team.logo} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  team.logo || team.name.charAt(0).toUpperCase()
                                )}
                              </div>
                              <Link to={teamProfilePath(team)} className="text-white font-medium hover:text-white/75 transition-colors">{team.name}</Link>
                            </div>
                          </td>
                          <td className="py-4 px-4 text-center"><span className={`font-bold ${rank <= 3 ? medalColor(rank) : 'text-white'}`}>{team.rating}</span></td>
                          <td className="py-4 px-4 text-center text-white/70">{team.wins}</td>
                          <td className="py-4 px-4 text-center text-white/70">{team.losses}</td>
                          <td className="py-4 px-4 text-center text-white/70">{winRate}%</td>
                          <td className="py-4 px-6 text-center text-white/70">{team.tournaments}</td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-6 p-4 bg-white/5 rounded-xl border border-white/10">
              <p className="text-white/40 text-sm text-center">
                Рейтинг команд считается только по завершённым матчам FACEIT-турниров.
              </p>
            </div>
          </AnimatedSection>
        )}
      </div>
    </div>
  );
};

export default Stats;
