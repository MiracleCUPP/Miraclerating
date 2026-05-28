import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BarChart3, Calendar, Clock, ExternalLink, Radio, Shield, Swords, Trophy, Users } from 'lucide-react';
import { motion } from 'framer-motion';
import { Player, Team, TeamRosterMember, Tournament, TournamentMatch } from '../types';
import { formatDate, getPlayers, getTeamProfileOverrides, getTournaments } from '../utils/storage';
import { countryFlag, playerProfilePath, sameName, teamProfilePath, unknown } from '../utils/profileLinks';
import { findTeamProfile, TeamProfileData } from '../utils/profileData';

type TeamTab = 'info' | 'roster' | 'matches' | 'events' | 'stats';

const tabs: Array<{ id: TeamTab; label: string }> = [
  { id: 'info', label: 'Info' },
  { id: 'roster', label: 'Roster' },
  { id: 'matches', label: 'Matches' },
  { id: 'events', label: 'Events' },
  { id: 'stats', label: 'Stats' },
];

const isImage = (src?: string) => Boolean(src && (src.startsWith('http') || src.startsWith('data:')));

const ProfileShell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen bg-black pt-24 lg:pt-28 pb-14 relative overflow-hidden">
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.08),_transparent_38%)]" />
    <div className="site-shell max-w-[1120px] relative z-10">{children}</div>
  </div>
);

const Empty: React.FC<{ text?: string }> = ({ text = '?' }) => (
  <div className="rounded-2xl bg-white/[0.035] border border-white/10 p-8 text-center text-white/45 font-bold">{text}</div>
);

const Panel: React.FC<{ title: string; children: React.ReactNode; icon?: React.ReactNode; action?: React.ReactNode }> = ({ title, children, icon, action }) => (
  <section className="overflow-hidden rounded-2xl bg-[linear-gradient(145deg,#151d26,#0d1218)] border border-white/10 shadow-[0_18px_40px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.04)]">
    <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10 bg-white/[0.025]">
      <div className="flex items-center gap-2 text-[#d7dee6] font-black">
        {icon}<span>{title}</span>
      </div>
      {action}
    </div>
    <div className="p-4 sm:p-5">{children}</div>
  </section>
);

const TeamLogo: React.FC<{ team?: Team; size?: string; compact?: boolean }> = ({ team, size = 'w-16 h-16', compact = false }) => {
  const logo = team?.logo;
  if (isImage(logo)) {
    return <img src={logo} alt={team?.name || ''} className={`${size} object-contain ${compact ? 'rounded-xl bg-[#10161d] border border-white/10 p-1' : ''}`} />;
  }
  return <div className={`${size} flex items-center justify-center rounded-2xl text-2xl font-black text-white/70 bg-white/[0.05] border border-white/10`}>{logo || team?.name?.charAt(0) || '?'}</div>;
};

const PlayerTile: React.FC<{ player: TeamRosterMember; index: number }> = ({ player, index }) => {
  const avatar = player.avatar;
  return (
    <Link
      key={player.playerId || player.id || `${player.nickname}-${index}`}
      to={playerProfilePath({ id: player.playerId || player.id || player.faceitNickname || player.nickname, nickname: player.nickname })}
      className="group relative h-32 sm:h-40 flex items-end justify-center overflow-hidden bg-[#10161d] border-r last:border-r-0 border-white/10 hover:bg-[#17222d] transition-colors"
    >
      {avatar ? (
        <img src={avatar} alt={player.nickname} className="absolute inset-0 w-full h-full object-cover object-top opacity-85 grayscale-[25%] group-hover:grayscale-0 group-hover:scale-105 transition-all duration-500" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-5xl font-black text-white/8">?</div>
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent h-20" />
      <div className="relative z-10 pb-2 text-center px-2 w-full">
        <p className="text-white text-xs sm:text-sm font-black leading-tight truncate">{countryFlag(player.countryCode)} {player.nickname}</p>
        <p className="text-white/38 text-[10px] font-bold truncate mt-0.5">{player.role || player.realName || 'player'}</p>
      </div>
    </Link>
  );
};

const RosterStrip: React.FC<{ roster: TeamRosterMember[] }> = ({ roster }) => {
  if (roster.length === 0) {
    return (
      <div className="h-32 sm:h-40 rounded-2xl bg-[#10161d] border border-white/10 flex items-center justify-center text-white/30 font-black">
        Состав пока не синхронизирован
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 overflow-hidden rounded-2xl border border-white/10 bg-[#10161d]">
      {roster.slice(0, 5).map((player, index) => <PlayerTile key={player.playerId || player.id || `${player.nickname}-${index}`} player={player} index={index} />)}
    </div>
  );
};

const InfoLine: React.FC<{ label: string; value?: React.ReactNode }> = ({ label, value }) => (
  <div className="flex items-center justify-between gap-4 py-2.5 border-b border-white/10 last:border-b-0 text-sm">
    <span className="text-white/42 font-bold">{label}</span>
    <span className="text-white/78 font-bold text-right min-w-0">{value ?? '?'}</span>
  </div>
);

const HeroStat: React.FC<{ label: string; value: React.ReactNode; highlight?: boolean }> = ({ label, value, highlight }) => (
  <div className="rounded-2xl bg-white/[0.035] border border-white/10 p-4 min-h-20">
    <p className="text-white/35 text-[11px] uppercase tracking-[0.18em] font-black mb-2">{label}</p>
    <p className={`text-2xl font-black ${highlight ? 'text-emerald-400' : 'text-[#edf2f6]'}`}>{value}</p>
  </div>
);

const TeamHeader: React.FC<{ data: TeamProfileData }> = ({ data }) => {
  const { team } = data;
  const banner = team.banner;
  return (
    <div className="overflow-hidden rounded-3xl bg-[linear-gradient(145deg,#151d26,#0d1218)] border border-white/10 shadow-[0_24px_70px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)]">
      <div className="relative h-44 sm:h-52 bg-[#10161d] overflow-hidden">
        {banner ? (
          <img src={banner} alt={team.name} className="absolute inset-0 w-full h-full object-cover opacity-65 grayscale-[30%]" />
        ) : (
          <div className="absolute inset-0 bg-[linear-gradient(135deg,#202a34,#10161d_60%,#070a0d)]" />
        )}
        <div className="absolute inset-0 opacity-[0.1]" style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.15) 1px, transparent 1px)',
          backgroundSize: '34px 34px'
        }} />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0d1218] via-[#0d1218]/45 to-black/20" />
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <div className="w-24 h-24 rounded-3xl bg-[#111821]/92 border border-white/10 flex items-center justify-center p-3 shadow-2xl backdrop-blur">
              <TeamLogo team={team} size="w-16 h-16" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-white/38 uppercase tracking-[0.24em] text-xs font-black mb-2">Miracle team profile</p>
              <h1 className="text-4xl sm:text-5xl font-black text-white leading-none truncate">{team.name}</h1>
              <p className="text-white/58 font-semibold mt-3 truncate">{countryFlag(team.countryCode)} {unknown(team.region || team.country || 'Europe')}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        <div className="grid lg:grid-cols-[1fr_360px] gap-5 items-start">
          <RosterStrip roster={data.roster} />
          <div className="rounded-2xl bg-black/18 border border-white/10 px-4 py-2">
            <InfoLine label="Valve ranking" value={team.valveRanking ? `#${team.valveRanking}` : '?'} />
            <InfoLine label="World ranking" value={team.worldRanking ? `#${team.worldRanking}` : '?'} />
            <InfoLine label="Weeks in top 30 core" value={team.weeksInTop30 ?? '?'} />
            <InfoLine label="Average player age" value={team.averageAge ?? '?'} />
            <InfoLine label="Coach" value={team.coach ? `${countryFlag(team.coachCountryCode)} ${team.coach}` : '?'} />
          </div>
        </div>
      </div>
    </div>
  );
};

const MatchRow: React.FC<{ match: TournamentMatch & { tournamentTitle?: string }; teamName: string; displayName?: string }> = ({ match, teamName, displayName }) => {
  const isTeam1 = sameName(match.team1, teamName);
  const opponent = isTeam1 ? match.team2 : match.team1;
  const ownScore = isTeam1 ? match.score1 : match.score2;
  const oppScore = isTeam1 ? match.score2 : match.score1;
  const result = match.status === 'finished' && ownScore !== undefined && oppScore !== undefined
    ? ownScore > oppScore ? 'win' : ownScore < oppScore ? 'loss' : 'draw'
    : undefined;

  return (
    <div className={`grid grid-cols-[88px_1fr_auto] sm:grid-cols-[112px_1fr_auto] items-center gap-3 bg-white/[0.025] border-b last:border-b-0 border-white/10 px-4 py-3 text-sm hover:bg-white/[0.045] transition-colors ${result === 'win' ? 'border-r-4 border-r-emerald-500' : result === 'loss' ? 'border-r-4 border-r-red-500' : ''}`}>
      <div className="text-white/38 font-bold">{match.date ? formatDate(match.date) : '?'}</div>
      <div className="min-w-0 text-white/72">
        <span className="font-black text-white/80">{displayName || teamName}</span>
        <span className="mx-2 text-white/28">vs</span>
        <Link to={teamProfilePath(opponent)} className="hover:text-white transition-colors font-bold">{opponent || 'TBD'}</Link>
        <div className="text-xs text-white/35 truncate mt-0.5">{match.event || match.tournamentTitle || match.round || '?'} {match.map ? `• ${match.map}` : ''}</div>
      </div>
      <div className="flex items-center gap-2">
        {match.status === 'live' && <span className="rounded-md text-[10px] font-black text-white bg-red-600 px-2 py-1">LIVE</span>}
        {match.status === 'finished' ? (
          <>
            <span className={`rounded-md text-[10px] font-black px-2 py-1 ${result === 'win' ? 'bg-emerald-600 text-white' : result === 'loss' ? 'bg-red-600 text-white' : 'bg-white/10 text-white/70'}`}>{result?.toUpperCase() || '?'}</span>
            <span className="text-white/85 font-black min-w-10 text-right">{ownScore ?? '?'} : {oppScore ?? '?'}</span>
          </>
        ) : (
          <span className="text-white/85 font-black min-w-10 text-right">{ownScore ?? '-'} : {oppScore ?? '-'}</span>
        )}
      </div>
    </div>
  );
};

const TeamStatBar: React.FC<{ label: string; value: React.ReactNode; pct: number }> = ({ label, value, pct }) => (
  <div>
    <div className="flex items-center justify-between text-sm mb-1.5">
      <span className="text-white/58 font-bold">{label}</span>
      <span className="text-white/78 font-black">{value}</span>
    </div>
    <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
      <div className="h-full rounded-full bg-[linear-gradient(90deg,#52616f,#aab5bf)]" style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  </div>
);

const FormTile: React.FC<{ match: TournamentMatch & { tournamentTitle?: string }; data: TeamProfileData }> = ({ match, data }) => {
  const isTeam1 = sameName(match.team1, data.matchName);
  const won = isTeam1 ? (match.score1 ?? 0) > (match.score2 ?? 0) : (match.score2 ?? 0) > (match.score1 ?? 0);
  const opponent = isTeam1 ? match.team2 : match.team1;
  return (
    <Link to={teamProfilePath(opponent)} className="min-h-28 rounded-2xl bg-white/[0.035] border border-white/10 flex flex-col items-center justify-center text-center p-3 hover:bg-white/[0.06] transition-colors">
      <div className="w-10 h-10 rounded-xl bg-[#10161d] border border-white/10 flex items-center justify-center text-white/25 font-black text-xl">?</div>
      <p className="text-white/76 font-black text-sm mt-2 truncate max-w-full">{opponent}</p>
      <span className={`rounded-md text-[10px] font-black mt-2 px-2 py-1 ${won ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>{won ? 'WON' : 'LOST'}</span>
    </Link>
  );
};

const InfoTab: React.FC<{ data: TeamProfileData }> = ({ data }) => {
  const recent = [...data.upcoming.slice(0, 2), ...data.finished.slice(0, 5)].slice(0, 6);
  const lastFive = data.finished.slice(0, 5);
  const mapRates = data.team.mapWinRates ?? [];

  return (
    <div className="space-y-5">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        <Panel title={`${data.team.name} statistics`} icon={<BarChart3 size={16} />}>
          <div className="grid sm:grid-cols-3 gap-3 mb-5">
            <HeroStat label="Win rate" value={data.winRate ? `${data.winRate}%` : '?'} highlight />
            <HeroStat label="Maps" value={data.maps || '?'} />
            <HeroStat label="Events" value={data.tournaments.length || '?'} />
          </div>
          <div className="space-y-3">
            <TeamStatBar label="Win rate" value={data.winRate ? `${data.winRate}%` : '?'} pct={data.winRate || 0} />
            <TeamStatBar label="Wins" value={data.wins} pct={data.maps ? (data.wins / data.maps) * 100 : 0} />
            <TeamStatBar label="Losses" value={data.losses} pct={data.maps ? (data.losses / data.maps) * 100 : 0} />
            <TeamStatBar label="Average age" value={data.team.averageAge ?? '?'} pct={data.team.averageAge ? Math.min(100, (data.team.averageAge / 35) * 100) : 0} />
            <TeamStatBar label="Roster" value={data.roster.length || '?'} pct={Math.min(100, (data.roster.length / 5) * 100)} />
          </div>
        </Panel>

        <Panel title="Upcoming & recent matches" icon={<Swords size={16} />}>
          {recent.length > 0 ? <div className="overflow-hidden rounded-2xl border border-white/10">{recent.map((match) => <MatchRow key={match.id} match={match} teamName={data.matchName} displayName={data.team.name} />)}</div> : <Empty />}
        </Panel>
      </div>

      <Panel title={`${data.team.name}'s last 5 matches`} icon={<Shield size={16} />}>
        {lastFive.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {lastFive.map((match) => <FormTile key={match.id} match={match} data={data} />)}
          </div>
        ) : <Empty />}
      </Panel>

      <Panel title="Map win statistics from FACEIT tournaments" icon={<Trophy size={16} />}>
        {mapRates.length > 0 ? (
          <div className="space-y-3">
            {mapRates.map((item) => (
              <TeamStatBar key={item.map} label={item.map} value={typeof item.winRate === 'number' ? `${item.winRate}%` : '?'} pct={item.winRate || 0} />
            ))}
          </div>
        ) : <Empty />}
      </Panel>
    </div>
  );
};

const RosterTab: React.FC<{ roster: TeamRosterMember[] }> = ({ roster }) => (
  <Panel title="Current roster" icon={<Users size={16} />}>
    {roster.length > 0 ? (
      <div className="overflow-hidden rounded-2xl border border-white/10">
        {roster.map((player, index) => (
          <Link key={player.playerId || player.id || player.nickname} to={playerProfilePath({ id: player.playerId || player.id || player.nickname, nickname: player.nickname })} className="grid grid-cols-[42px_1fr_auto] items-center gap-3 bg-white/[0.025] border-b last:border-b-0 border-white/10 px-4 py-3 hover:bg-white/[0.045] transition-colors">
            <span className="text-white/38 font-black">#{index + 1}</span>
            <div className="min-w-0 flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#10161d] border border-white/10 flex items-center justify-center overflow-hidden text-white/35 font-black">
                {player.avatar ? <img src={player.avatar} alt={player.nickname} className="w-full h-full object-cover" /> : '?'}
              </div>
              <div className="min-w-0">
                <p className="text-white/82 font-black truncate">{countryFlag(player.countryCode)} {player.nickname}</p>
                <p className="text-white/38 text-xs truncate mt-0.5">{player.realName || player.role || '?'}</p>
              </div>
            </div>
            <div className="text-right text-sm text-white/68">
              <p className="font-bold">FACEIT: {player.faceitRating ?? player.faceitElo ?? '?'}</p>
              <p className="text-white/35">lvl {player.faceitLevel ?? '?'}</p>
            </div>
          </Link>
        ))}
      </div>
    ) : <Empty />}
  </Panel>
);

const MatchesTab: React.FC<{ data: TeamProfileData }> = ({ data }) => (
  <div className="space-y-5">
    <div className="grid sm:grid-cols-3 gap-3">
      <HeroStat label="Wins" value={data.wins} highlight />
      <HeroStat label="Win rate" value={data.winRate ? `${data.winRate}%` : '?'} />
      <HeroStat label="Maps" value={data.maps || '?'} />
    </div>
    <Panel title={`Upcoming matches for ${data.team.name}`} icon={<Clock size={16} />}>
      {data.upcoming.length > 0 ? <div className="overflow-hidden rounded-2xl border border-white/10">{data.upcoming.map((match) => <MatchRow key={match.id} match={match} teamName={data.matchName} displayName={data.team.name} />)}</div> : <Empty />}
    </Panel>
    <Panel title={`Recent results for ${data.team.name}`} icon={<Radio size={16} />}>
      {data.finished.length > 0 ? <div className="overflow-hidden rounded-2xl border border-white/10">{data.finished.slice(0, 12).map((match) => <MatchRow key={match.id} match={match} teamName={data.matchName} displayName={data.team.name} />)}</div> : <Empty />}
    </Panel>
  </div>
);

const EventsTab: React.FC<{ tournaments: Tournament[] }> = ({ tournaments }) => (
  <Panel title="Events" icon={<Calendar size={16} />}>
    {tournaments.length > 0 ? (
      <div className="space-y-2">
        {tournaments.map((event) => (
          <Link key={event.id} to={`/tournaments/${event.id}`} className="grid grid-cols-[110px_1fr_auto] sm:grid-cols-[140px_1fr_auto] items-center gap-3 rounded-2xl bg-white/[0.025] border border-white/10 px-4 py-3 hover:bg-white/[0.045] transition-colors">
            <span className="text-white/38 text-sm font-bold">{formatDate(event.date)}</span>
            <span className="text-white/82 font-black truncate">{event.title}</span>
            <ExternalLink size={15} className="text-white/35" />
          </Link>
        ))}
      </div>
    ) : <Empty />}
  </Panel>
);

const StatsTab: React.FC<{ data: TeamProfileData }> = ({ data }) => (
  <div className="space-y-5">
    <div className="grid sm:grid-cols-3 gap-3">
      <HeroStat label="Wins" value={data.wins} highlight />
      <HeroStat label="Losses" value={data.losses} />
      <HeroStat label="Win rate" value={data.winRate ? `${data.winRate}%` : '?'} />
    </div>
    <Panel title="FACEIT tournament stats" icon={<BarChart3 size={16} />}>
      <div className="space-y-3">
        <TeamStatBar label="Win rate" value={data.winRate ? `${data.winRate}%` : '?'} pct={data.winRate || 0} />
        <TeamStatBar label="Maps played" value={data.maps || '?'} pct={Math.min(100, data.maps * 5)} />
        <TeamStatBar label="Events" value={data.tournaments.length || '?'} pct={Math.min(100, data.tournaments.length * 20)} />
        <TeamStatBar label="Roster filled" value={`${data.roster.length}/5`} pct={Math.min(100, (data.roster.length / 5) * 100)} />
      </div>
    </Panel>
  </div>
);

const TabNav: React.FC<{ activeTab: TeamTab; onChange: (tab: TeamTab) => void }> = ({ activeTab, onChange }) => (
  <div className="mt-5 overflow-x-auto rounded-2xl bg-[#111821] border border-white/10 p-1 flex gap-1">
    {tabs.map((tab) => (
      <button
        key={tab.id}
        onClick={() => onChange(tab.id)}
        className={`min-w-24 h-10 rounded-xl text-sm font-black transition-colors ${activeTab === tab.id ? 'bg-white text-black' : 'text-white/55 hover:text-white hover:bg-white/[0.06]'}`}
      >
        {tab.label}
      </button>
    ))}
  </div>
);

const TeamProfile: React.FC = () => {
  const { teamId } = useParams<{ teamId: string }>();
  const [data, setData] = useState<TeamProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TeamTab>('info');

  useEffect(() => {
    Promise.all([getTournaments(), getPlayers(), getTeamProfileOverrides()]).then(([tournaments, players, teamOverrides]) => {
      setData(findTeamProfile(teamId, tournaments as Tournament[], players as Player[], teamOverrides));
    }).finally(() => setLoading(false));
  }, [teamId]);

  if (loading) return <ProfileShell><div className="text-white/45 text-center py-20 font-bold">Загрузка команды...</div></ProfileShell>;
  if (!data) return <ProfileShell><Link to="/" className="inline-flex items-center gap-2 text-white/45 hover:text-white"><ArrowLeft size={16} /> Назад</Link><div className="mt-4"><Empty text="Профиль команды появится после первого завершённого FACEIT-матча." /></div></ProfileShell>;

  return (
    <ProfileShell>
      <Link to="/tournaments" className="inline-flex items-center gap-2 text-white/45 hover:text-white transition-colors mb-4 text-sm font-semibold"><ArrowLeft size={16} /> Назад</Link>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        <TeamHeader data={data} />
        <TabNav activeTab={activeTab} onChange={setActiveTab} />
        <div className="mt-5">
          {activeTab === 'info' && <InfoTab data={data} />}
          {activeTab === 'roster' && <RosterTab roster={data.roster} />}
          {activeTab === 'matches' && <MatchesTab data={data} />}
          {activeTab === 'events' && <EventsTab tournaments={data.tournaments} />}
          {activeTab === 'stats' && <StatsTab data={data} />}
        </div>
      </motion.div>
    </ProfileShell>
  );
};

export default TeamProfile;
