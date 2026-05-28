import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Trophy, Users, Shield, ChevronRight, Newspaper } from 'lucide-react';
import { motion } from 'framer-motion';
import { AdStand, News, Player, Tournament, TeamRating } from '../types';
import { calcRating, getActiveTournaments, getAdStands, getNews, getPlayers, getSavedTeamRatings, getTournaments, hasFaceitStats } from '../utils/storage';
import TournamentCard from '../components/TournamentCard';
import { isFaceitMatch, isFaceitTournament } from '../utils/profileData';
import NewsCard from '../components/NewsCard';

type RatedPlayer = Player & { _rating: number };
const buildTeamRatings = (tournaments: Tournament[]): TeamRating[] => {
  const map = new Map<string, TeamRating>();

  const ensureTeam = (name: unknown, logo?: string) => {
    const trimmed = String(name ?? '').trim();
    if (!trimmed) return null;
    const id = trimmed.toLowerCase();
    const entry = map.get(id) ?? { id, name: trimmed, logo, matches: 0, wins: 0, losses: 0, tournaments: 0, rating: 0 };
    if (logo && !entry.logo) entry.logo = logo;
    map.set(id, entry);
    return entry;
  };

  tournaments.filter(isFaceitTournament).forEach((tournament) => {
    const seen = new Set<string>();

    (tournament.matches ?? []).filter((match) => match.status === 'finished' && isFaceitMatch(match)).forEach((match) => {
      const team1Meta = tournament.teams?.find((team) => team.name.toLowerCase() === match.team1.toLowerCase());
      const team2Meta = tournament.teams?.find((team) => team.name.toLowerCase() === match.team2.toLowerCase());
      const team1 = ensureTeam(match.team1, team1Meta?.logo);
      const team2 = ensureTeam(match.team2, team2Meta?.logo);
      if (!team1 || !team2) return;

      team1.matches += 1;
      team2.matches += 1;
      if ((match.score1 ?? 0) > (match.score2 ?? 0)) {
        team1.wins += 1;
        team2.losses += 1;
      } else if ((match.score2 ?? 0) > (match.score1 ?? 0)) {
        team2.wins += 1;
        team1.losses += 1;
      }
      seen.add(team1.id);
      seen.add(team2.id);
    });

    seen.forEach((id) => {
      const entry = map.get(id);
      if (entry) entry.tournaments += 1;
    });
  });

  return Array.from(map.values())
    .filter((team) => team.matches > 0)
    .map((team) => {
      const winRate = team.matches > 0 ? team.wins / team.matches : 0;
      return { ...team, rating: Math.round((team.wins * 100 + winRate * 250 - team.losses * 20) * 10) / 10 };
    })
    .sort((a, b) => b.rating - a.rating);
};

const rankColor = (index: number) => index === 0 ? 'text-yellow-400' : index === 1 ? 'text-gray-300' : 'text-amber-500';

const Home: React.FC = () => {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [news, setNews] = useState<News[]>([]);
  const [players, setPlayers] = useState<RatedPlayer[]>([]);
  const [teams, setTeams] = useState<TeamRating[]>([]);
  const [adStands, setAdStands] = useState<AdStand[]>([]);

  useEffect(() => {
    Promise.all([getActiveTournaments(), getNews(), getPlayers(), getTournaments(), getAdStands(), getSavedTeamRatings()])
      .then(([activeTournaments, newsItems, playersData, allTournaments, ads, savedTeams]) => {
        setTournaments(activeTournaments.slice(0, 6));
        setNews(newsItems.slice(0, 4));
        setPlayers([...playersData].filter(hasFaceitStats).map(p => ({ ...p, _rating: calcRating(p) })).filter(p => p._rating > 0).sort((a, b) => b._rating - a._rating).slice(0, 3));
        setTeams((savedTeams.length ? savedTeams : buildTeamRatings(allTournaments)).slice(0, 3));
        setAdStands(ads);
      })
      .catch(console.error);
  }, []);

  const leftEdgeAd = adStands.find(ad => ad.placement === 'left-edge');
  const rightEdgeAd = adStands.find(ad => ad.placement === 'right-edge');
  const rightColumnAds = adStands.filter(ad => !ad.placement || ad.placement === 'right-column').slice(0, 4);
  const hasRightColumnAds = rightColumnAds.length > 0;

  return (
    <div className="home-page min-h-screen bg-black overflow-hidden pt-24 lg:pt-28">
      <EdgeAdStand ad={leftEdgeAd} side="left" />
      <EdgeAdStand ad={rightEdgeAd} side="right" />

      <section className="relative pb-16 sm:pb-20">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.08),_transparent_40%)]" />
        <div className="home-feed-shell site-shell relative">
          <div className="rounded-3xl border border-white/10 bg-[#111821] p-6 sm:p-8 mb-8 overflow-hidden relative">
            <div className="absolute inset-0 opacity-10" style={{
              backgroundImage: 'linear-gradient(rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px)',
              backgroundSize: '36px 36px'
            }} />
            <div className="relative max-w-4xl">
              <p className="text-white/45 uppercase tracking-[0.22em] text-xs sm:text-sm mb-3">Miracle Esports Platform</p>
              <h1 className="text-3xl sm:text-5xl font-black text-white mb-4 leading-tight">
                Турниры, результаты и рейтинги в одном месте
              </h1>
              <p className="text-white/65 max-w-2xl leading-relaxed mb-6">
                Мы убрали лишний стартовый блок и сделали главную страницу более строгой: сразу показываем турниры, новости и рейтинг.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <Link to="/tournaments" className="inline-flex items-center justify-center px-6 py-3 rounded-2xl bg-white text-black font-bold hover:bg-gray-100 transition-colors">
                  Смотреть турниры <ArrowRight size={18} className="ml-2" />
                </Link>
                <Link to="/stats" className="inline-flex items-center justify-center px-6 py-3 rounded-2xl bg-white/5 border border-white/10 text-white font-bold hover:bg-white/10 transition-colors">
                  Открыть рейтинг
                </Link>
              </div>
            </div>
          </div>

          <div className={`grid grid-cols-1 ${hasRightColumnAds ? 'xl:grid-cols-[290px_minmax(0,1fr)_300px]' : 'xl:grid-cols-[290px_minmax(0,1fr)]'} gap-5 lg:gap-6 items-start`}>
            <aside className="relative pl-6">
              <div className="absolute left-0 top-0 bottom-0 w-px bg-gradient-to-b from-white/60 via-white/20 to-transparent" />
              <div className="space-y-6 sticky top-28">
                <RatingBlock title="Топ 3 команд" icon={<Shield size={18} />} empty="Команды появятся после добавления результатов">
                  {teams.map((team, index) => (
                    <Link to="/stats" key={team.id} className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all">
                      <span className={`text-xl font-black ${rankColor(index)}`}>#{index + 1}</span>
                      <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center overflow-hidden text-white font-bold">
                        {team.logo ? <img src={team.logo} alt={team.name} className="w-full h-full object-cover" /> : team.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-white font-bold truncate">{team.name}</p>
                        <p className="text-white/40 text-xs">{team.rating} рейтинга</p>
                      </div>
                    </Link>
                  ))}
                </RatingBlock>

                <RatingBlock title="Топ 3 игрока" icon={<Users size={18} />} empty="Игроки появятся после добавления статистики">
                  {players.map((player, index) => (
                    <Link to="/stats" key={player.id} className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all">
                      <span className={`text-xl font-black ${rankColor(index)}`}>#{index + 1}</span>
                      <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-white font-bold">{player.nickname.charAt(0).toUpperCase()}</div>
                      <div className="min-w-0">
                        <p className="text-white font-bold truncate">{player.nickname}</p>
                        <p className="text-white/40 text-xs">{player._rating} рейтинга</p>
                      </div>
                    </Link>
                  ))}
                </RatingBlock>
              </div>
            </aside>

            <main className="space-y-12">
              <FeedSection title="Актуальные турниры" badge="Турниры" icon={<Trophy size={14} />} link="/tournaments" linkText="Все турниры">
                {tournaments.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {tournaments.map((tournament, index) => <TournamentCard key={tournament.id} tournament={tournament} index={index} />)}
                  </div>
                ) : <EmptyState text="Пока нет активных турниров" />}
              </FeedSection>

              <FeedSection title="Последние новости" badge="Новости" icon={<Newspaper size={14} />} link="/news" linkText="Все новости">
                {news.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {news.map((item, index) => <NewsCard key={item.id} news={item} index={index} />)}
                  </div>
                ) : <EmptyState text="Пока нет последних новостей" />}
              </FeedSection>
            </main>

            {hasRightColumnAds && (
              <aside className="flex flex-col gap-10 sticky top-28">
                {rightColumnAds.map((ad) => <AdStandCard key={ad.id} ad={ad} />)}
              </aside>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

const RatingBlock = ({ title, icon, empty, children }: { title: string; icon: React.ReactNode; empty: string; children: React.ReactNode[] }) => (
  <div className="rounded-3xl bg-white/[0.04] border border-white/10 p-4">
    <div className="flex items-center gap-2 text-white font-bold mb-4">{icon}{title}</div>
    <div className="space-y-3">
      {children.length > 0 ? children : <p className="text-white/40 text-sm leading-relaxed">{empty}</p>}
    </div>
  </div>
);

const FeedSection = ({ title, badge, icon, link, linkText, children }: { title: string; badge: string; icon: React.ReactNode; link: string; linkText: string; children: React.ReactNode }) => (
  <div>
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 text-white/70 text-xs font-medium mb-3 border border-white/10">{icon}{badge}</span>
        <h3 className="text-2xl sm:text-3xl font-black text-white">{title}</h3>
      </div>
      <Link to={link} className="flex items-center px-5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white/80 hover:text-white hover:bg-white/10 hover:border-white/20 transition-all group text-sm flex-shrink-0">
        <span>{linkText}</span>
        <ChevronRight size={18} className="ml-1 group-hover:translate-x-1 transition-transform" />
      </Link>
    </div>
    {children}
  </div>
);

const AdStandCard = ({ ad }: { ad: AdStand }) => {
  const title = ad.title?.trim() ?? '';
  const description = ad.description?.trim() ?? '';
  const buttonText = ad.buttonText?.trim() ?? '';
  const hasAction = Boolean(ad.link && buttonText);
  const hasTextPanel = Boolean(description || hasAction || (!ad.image && title));
  const imageOnly = Boolean(ad.image && !hasTextPanel);

  const content = (
    <div className={`group rounded-3xl bg-gradient-to-b from-white/10 to-white/5 border border-white/10 hover:border-white/20 overflow-hidden transition-all ${imageOnly ? 'min-h-[260px]' : ''}`}>
      {ad.image && <img src={ad.image} alt={title || 'Реклама'} className={`w-full object-cover ${imageOnly ? 'h-full min-h-[260px]' : 'h-44'}`} />}
      {hasTextPanel && (
        <div className="p-5">
          {title && <p className="text-white font-black text-lg mb-2">{title}</p>}
          {description && <p className="text-white/50 text-sm leading-relaxed mb-4">{description}</p>}
          {hasAction && <span className="inline-flex items-center text-sm font-bold text-white group-hover:translate-x-1 transition-transform">{buttonText} <ArrowRight size={15} className="ml-1" /></span>}
        </div>
      )}
      {!ad.image && !hasTextPanel && <div className="h-48" />}
    </div>
  );

  return ad.link ? <a href={ad.link} target="_blank" rel="noreferrer" className="block">{content}</a> : <div className="block">{content}</div>;
};

const EdgeAdStand = ({ ad, side }: { ad?: AdStand; side: 'left' | 'right' }) => {
  if (!ad) return null;

  const title = ad.title?.trim() || 'Реклама';
  const content = (
    <div className={`home-edge-ad home-edge-ad-${side}`}>
      {ad.image ? (
        <img src={ad.image} alt={title} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full p-5 flex items-center justify-center text-center text-white/70 bg-white/5">
          {title}
        </div>
      )}
    </div>
  );

  return ad.link ? <a href={ad.link} target="_blank" rel="noreferrer" aria-label={title}>{content}</a> : content;
};

const EmptyState = ({ text }: { text: string }) => (
  <div className="rounded-3xl bg-white/[0.04] border border-white/10 p-8 text-center text-white/40">{text}</div>
);

export default Home;
