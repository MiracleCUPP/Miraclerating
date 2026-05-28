import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BarChart3, Calendar, ExternalLink, Shield, Swords, Trophy, User, Zap } from 'lucide-react';
import { motion } from 'framer-motion';
import { Player, PlayerMatchHistoryItem, PlayerTeamHistoryItem, Team, Tournament } from '../types';
import { calcRating, formatDate, getPlayers, getTournaments } from '../utils/storage';
import { countryFlag, teamProfilePath, unknown } from '../utils/profileLinks';
import { findPlayerProfile, PlayerProfileData } from '../utils/profileData';

type PlayerTab = 'info' | 'teams' | 'matches';

const tabs: Array<{ id: PlayerTab; label: string }> = [
  { id: 'info', label: 'Info' },
  { id: 'teams', label: 'Teams' },
  { id: 'matches', label: 'Matches' },
];

const isImage = (src?: string) => Boolean(src && (src.startsWith('http') || src.startsWith('data:')));

const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen bg-black pt-24 lg:pt-28 pb-14 relative overflow-hidden">
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.08),_transparent_38%)]" />
    <div className="site-shell max-w-[1120px] relative z-10">{children}</div>
  </div>
);

const Empty: React.FC<{ text?: string }> = ({ text = '?' }) => (
  <div className="rounded-2xl bg-white/[0.035] border border-white/10 p-8 text-center text-white/45 font-bold">{text}</div>
);

const Panel: React.FC<{ title: string; icon?: React.ReactNode; children: React.ReactNode; action?: React.ReactNode }> = ({ title, icon, children, action }) => (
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

const MiniLogo: React.FC<{ team?: Team; logo?: string; name?: string; className?: string }> = ({ team, logo, name, className = 'w-7 h-7' }) => {
  const mark = team?.logo || logo;
  const title = team?.name || name || '?';
  if (isImage(mark)) {
    return <img src={mark} alt={title} className={`${className} object-contain rounded-lg bg-[#10161d] border border-white/10 p-0.5`} />;
  }
  return <span className={`${className} flex items-center justify-center rounded-lg bg-white/5 border border-white/10 text-white/55 font-black text-xs`}>{mark || title.charAt(0)}</span>;
};

const faceitProfileUrl = (player: Player) => {
  const nickname = player.faceitNickname || player.nickname;
  return nickname ? `https://www.faceit.com/en/players/${encodeURIComponent(nickname)}` : undefined;
};

const FaceitWidget: React.FC<{ player: Player }> = ({ player }) => {
  const url = faceitProfileUrl(player);
  const content = (
    <>
      <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#ff6a00]">FACEIT</span>
      <span className="text-xs font-bold text-white/80 leading-none">lvl {player.faceitLevel ?? '?'}</span>
      <ExternalLink size={13} className="text-white/35" />
    </>
  );

  if (!url) {
    return <div className="h-10 px-3 rounded-xl bg-[#111821] border border-white/10 flex items-center gap-2 opacity-70">{content}</div>;
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="h-10 px-3 rounded-xl bg-[#ff6a00]/10 border border-[#ff6a00]/30 hover:border-[#ff6a00]/70 hover:bg-[#ff6a00]/15 flex items-center gap-2 transition-colors"
      title="Открыть FACEIT профиль"
    >
      {content}
    </a>
  );
};

const InfoLine: React.FC<{ label: string; value?: React.ReactNode }> = ({ label, value }) => (
  <div className="flex items-center justify-between gap-4 py-2.5 border-b border-white/10 last:border-b-0 text-sm">
    <span className="text-white/42 font-bold">{label}</span>
    <span className="text-white/78 font-bold text-right min-w-0">{value ?? '?'}</span>
  </div>
);

const PlayerPortrait: React.FC<{ player: Player }> = ({ player }) => {
  const image = player.image || player.avatar;
  return (
    <div className="relative h-64 sm:h-72 rounded-2xl overflow-hidden bg-[#10161d] border border-white/10 shadow-inner">
      {image ? (
        <img src={image} alt={player.nickname} className="absolute inset-0 w-full h-full object-cover object-top grayscale-[18%]" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-8xl font-black text-white/8">?</div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
        <span className="rounded-xl bg-black/45 border border-white/10 px-3 py-1.5 text-xs font-black text-white/70 backdrop-blur">{countryFlag(player.countryCode)} {unknown(player.country || 'Player')}</span>
      </div>
    </div>
  );
};

const HeroStat: React.FC<{ label: string; value: React.ReactNode; highlight?: boolean }> = ({ label, value, highlight }) => (
  <div className="rounded-2xl bg-white/[0.035] border border-white/10 p-4 min-h-20">
    <p className="text-white/35 text-[11px] uppercase tracking-[0.18em] font-black mb-2">{label}</p>
    <p className={`text-2xl font-black ${highlight ? 'text-emerald-400' : 'text-[#edf2f6]'}`}>{value}</p>
  </div>
);

const PlayerHeader: React.FC<{ data: PlayerProfileData; rating: number }> = ({ data, rating }) => {
  const { player, currentTeam } = data;
  return (
    <div className="overflow-hidden rounded-3xl bg-[linear-gradient(145deg,#151d26,#0d1218)] border border-white/10 shadow-[0_24px_70px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)]">
      <div className="relative p-5 sm:p-6">
        <div className="absolute inset-0 opacity-[0.08]" style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.12) 1px, transparent 1px)',
          backgroundSize: '34px 34px'
        }} />
        <div className="relative grid lg:grid-cols-[230px_1fr] gap-5">
          <PlayerPortrait player={player} />
          <div className="min-w-0 flex flex-col justify-between gap-5">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="min-w-0">
                <p className="text-white/35 uppercase tracking-[0.24em] text-xs font-black mb-2">Miracle player profile</p>
                <h1 className="text-4xl sm:text-5xl font-black text-white leading-none truncate">{player.nickname}</h1>
                <p className="text-white/55 font-semibold mt-3 truncate">{countryFlag(player.countryCode)} {unknown(player.realName || player.country)}</p>
              </div>
              <FaceitWidget player={player} />
            </div>

            <div className="grid sm:grid-cols-2 gap-x-6 rounded-2xl bg-black/18 border border-white/10 px-4 py-2">
              <InfoLine label="Возраст" value={player.age ? `${player.age}` : '?'} />
              <InfoLine label="Команда" value={currentTeam || player.currentTeam ? <Link to={teamProfilePath(currentTeam || player.currentTeam || '')} className="inline-flex items-center justify-end gap-2 hover:text-white min-w-0"><MiniLogo team={currentTeam} name={player.currentTeam} className="w-6 h-6" /> <span className="truncate">{player.currentTeam || currentTeam?.name}</span></Link> : '?'} />
              <InfoLine label="Призовые" value={player.prizeMoney || '?'} />
              <InfoLine label="FACEIT ник" value={player.faceitNickname || player.nickname || '?'} />
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

const statText = (value?: number, digits = 0, suffix = '') => {
  if (value === undefined || value === null || Number.isNaN(Number(value))) return '?';
  return `${Number(value).toFixed(digits)}${suffix}`;
};

const getPlayerStatCells = (player: Player, rating: number) => [
  { label: 'Рейтинг', value: rating ? statText(rating, 2) : '?', highlight: true },
  { label: 'Swing', value: player.swing !== undefined ? statText(player.swing, 1, '%') : '?' },
  { label: 'K', value: statText(player.kills) },
  { label: 'D', value: statText(player.deaths) },
  { label: 'A', value: statText(player.assists) },
  { label: 'СУ/Р', value: player.adr !== undefined ? statText(player.adr, 1) : '?' },
  { label: 'У/С', value: player.kdRatio !== undefined ? statText(player.kdRatio, 2) : player.deaths > 0 ? statText(player.kills / player.deaths, 2) : '?' },
  { label: 'У/Р', value: player.krRatio !== undefined ? statText(player.krRatio, 2) : player.rounds ? statText(player.kills / player.rounds, 2) : '?' },
  { label: 'HS', value: statText(player.headshots) },
  { label: 'HS %', value: player.hsPercent !== undefined ? statText(player.hsPercent, 1, '%') : player.kills > 0 ? statText((player.headshots / player.kills) * 100, 1, '%') : '?' },
];

const metricValue = (value?: number | null, digits = 0, suffix = '') => {
  if (value === undefined || value === null || Number.isNaN(Number(value))) return '?';
  return `${Number(value).toFixed(digits)}${suffix}`;
};

const clampPct = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));

const PlayerStatsShowcase: React.FC<{ player: Player; rating: number }> = ({ player, rating }) => {
  const ratingValue = Number.isFinite(rating) ? rating : 0;
  const arcPct = clampPct((ratingValue / 1.5) * 100);

  const stats = [
    { label: 'Swing', value: metricValue(player.swing, 1, '%'), raw: player.swing ?? null, min: -10, max: 10, thresholds: [-2, 2], higherIsBetter: true },
    { label: 'K', value: metricValue(player.kills), raw: player.kills ?? null, min: 0, max: 30, thresholds: [12, 18], higherIsBetter: true },
    { label: 'D', value: metricValue(player.deaths), raw: player.deaths ?? null, min: 0, max: 30, thresholds: [12, 18], higherIsBetter: false },
    { label: 'A', value: metricValue(player.assists), raw: player.assists ?? null, min: 0, max: 15, thresholds: [4, 7], higherIsBetter: true },
    { label: 'СУ/Р', value: player.adr !== undefined ? metricValue(player.adr, 1) : '?', raw: player.adr ?? null, min: 0, max: 150, thresholds: [65, 85], higherIsBetter: true },
    { label: 'У/С', value: player.kdRatio !== undefined ? metricValue(player.kdRatio, 2) : player.deaths > 0 ? metricValue(player.kills / player.deaths, 2) : '?', raw: player.kdRatio ?? (player.deaths > 0 ? player.kills / player.deaths : null), min: 0, max: 2, thresholds: [0.95, 1.15], higherIsBetter: true },
    { label: 'У/Р', value: player.krRatio !== undefined ? metricValue(player.krRatio, 2) : player.rounds ? metricValue(player.kills / player.rounds, 2) : '?', raw: player.krRatio ?? (player.rounds ? player.kills / player.rounds : null), min: 0, max: 1.5, thresholds: [0.6, 0.8], higherIsBetter: true },
    { label: 'HS', value: metricValue(player.headshots), raw: player.headshots ?? null, min: 0, max: 25, thresholds: [8, 14], higherIsBetter: true },
    { label: 'HS %', value: player.hsPercent !== undefined ? metricValue(player.hsPercent, 1, '%') : player.kills > 0 ? metricValue((player.headshots / player.kills) * 100, 1, '%') : '?', raw: player.hsPercent ?? (player.kills > 0 ? (player.headshots / player.kills) * 100 : null), min: 0, max: 100, thresholds: [40, 55], higherIsBetter: true },
  ].map((stat) => {
    const range = stat.max - stat.min || 1;
    const raw = stat.raw;
    const valuePct = raw === null ? 0 : clampPct(((raw - stat.min) / range) * 100);
    const [t1, t2] = stat.thresholds;
    const t1Pct = clampPct(((t1 - stat.min) / range) * 100);
    const t2Pct = clampPct(((t2 - stat.min) / range) * 100);
    let quality: 'GOOD' | 'AVG' | 'LOW' = 'LOW';
    if (raw !== null) {
      if (stat.higherIsBetter) {
        if (raw >= t2) quality = 'GOOD';
        else if (raw >= t1) quality = 'AVG';
      } else {
        if (raw <= t1) quality = 'GOOD';
        else if (raw <= t2) quality = 'AVG';
      }
    }
    return { ...stat, valuePct, t1Pct, t2Pct, quality };
  });

  return (
    <div className="rounded-2xl border border-white/10 bg-[linear-gradient(180deg,#0f1720,#0a1118)] p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2 mb-6 text-xs font-bold text-white/38">
        <span className="rounded-md bg-white/[0.04] border border-white/10 px-2.5 py-1">FACEIT tournaments</span>
        <span className="rounded-md bg-white/[0.04] border border-white/10 px-2.5 py-1">{player.maps ?? player.matches ?? '?'} maps</span>
      </div>

      <div className="flex justify-center mb-8">
        <div className="relative w-[210px] h-[132px]">
          <svg viewBox="0 0 210 124" className="absolute inset-x-0 top-0 w-full h-[124px]">
            <path d="M 25 102 A 80 80 0 0 1 185 102" fill="none" stroke="#2b3946" strokeWidth="7" strokeLinecap="round" pathLength="100" />
            <path d="M 25 102 A 80 80 0 0 1 185 102" fill="none" stroke="#22c55e" strokeWidth="7" strokeLinecap="round" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - arcPct} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center text-center">
            <span className="mt-5 text-[10px] uppercase tracking-[0.18em] font-black text-[#26d56f]">STATS</span>
            <span className="mt-1 text-[48px] leading-[0.92] font-black text-white">{rating ? rating.toFixed(2) : '?'}</span>
            <span className="mt-2 text-[12px] uppercase tracking-[0.2em] font-black text-[#6f85a0]">RATING</span>
          </div>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-6">
        {stats.map((stat) => {
          const qualityColor = stat.quality === 'GOOD' ? 'text-[#22c55e]' : stat.quality === 'AVG' ? 'text-[#facc15]' : 'text-[#ef4444]';
          const markerStyle = { left: `calc(${stat.valuePct}% - 6px)` };
          const redStyle = stat.higherIsBetter
            ? { left: '0%', width: `${stat.t1Pct}%` }
            : { left: `${stat.t2Pct}%`, width: `${100 - stat.t2Pct}%` };
          const yellowStyle = stat.higherIsBetter
            ? { left: `${stat.t1Pct}%`, width: `${stat.t2Pct - stat.t1Pct}%` }
            : { left: `${stat.t1Pct}%`, width: `${stat.t2Pct - stat.t1Pct}%` };
          const greenStyle = stat.higherIsBetter
            ? { left: `${stat.t2Pct}%`, width: `${100 - stat.t2Pct}%` }
            : { left: '0%', width: `${stat.t1Pct}%` };

          return (
            <div key={stat.label}>
              <div className="flex items-end justify-between gap-4 mb-2">
                <span className="text-[12px] uppercase tracking-[0.18em] font-black text-[#7f95ab]">{stat.label}</span>
                <span className="text-[24px] sm:text-[28px] leading-none font-black text-white">{stat.value}</span>
              </div>
              <div className="relative h-[4px] rounded-full bg-[#33414d] overflow-visible">
                <div className="absolute inset-y-0 rounded-full bg-[#ff4757]" style={redStyle} />
                <div className="absolute inset-y-0 rounded-full bg-[#f3c623]" style={yellowStyle} />
                <div className="absolute inset-y-0 rounded-full bg-[#17d68f]" style={greenStyle} />
                <div className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border border-white bg-[#16202a] shadow-[0_0_0_1px_rgba(0,0,0,0.25)]" style={markerStyle} />
              </div>
              <div className="flex items-center justify-end mt-1.5 text-[11px] uppercase tracking-[0.16em] font-black">
                <span className={qualityColor}>{stat.quality}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const PlayerMatchRow: React.FC<{ match: PlayerMatchHistoryItem }> = ({ match }) => (
  <div className={`grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-3 border-b last:border-b-0 border-white/10 bg-white/[0.025] hover:bg-white/[0.045] transition-colors ${match.result === 'win' ? 'border-r-4 border-r-emerald-500' : match.result === 'loss' ? 'border-r-4 border-r-red-500' : ''}`}>
    <div className="min-w-0">
      <p className="text-white/82 font-black truncate">vs {match.opponent || '?'}</p>
      <p className="text-white/38 text-xs truncate mt-0.5">{match.event || '?'} {match.map ? `• ${match.map}` : ''}</p>
    </div>
    <div className="text-right">
      <p className="text-white/82 font-black">{match.score1 ?? '-'} : {match.score2 ?? '-'}</p>
      <p className="text-white/38 text-xs mt-0.5">{match.date ? formatDate(match.date) : '?'}</p>
    </div>
  </div>
);

const PlayerStatBars: React.FC<{ player: Player; rating: number }> = ({ player, rating }) => {
  const rows = [
    { label: 'Rating', value: rating ? rating.toFixed(2) : '?', pct: Math.min(100, Math.max(0, (rating / 2) * 100)) },
    { label: 'K/D', value: player.kdRatio !== undefined ? player.kdRatio.toFixed(2) : player.deaths > 0 ? (player.kills / player.deaths).toFixed(2) : '?', pct: Math.min(100, Math.max(0, ((player.kdRatio ?? (player.deaths > 0 ? player.kills / player.deaths : 0)) / 2) * 100)) },
    { label: 'ADR', value: player.adr !== undefined ? player.adr.toFixed(1) : '?', pct: Math.min(100, Math.max(0, (player.adr ?? 0))) },
    { label: 'HS %', value: player.hsPercent !== undefined ? `${player.hsPercent.toFixed(1)}%` : player.kills > 0 ? `${((player.headshots / player.kills) * 100).toFixed(1)}%` : '?', pct: Math.min(100, Math.max(0, player.hsPercent ?? (player.kills > 0 ? (player.headshots / player.kills) * 100 : 0))) },
    { label: 'Swing', value: player.swing !== undefined ? `${player.swing.toFixed(1)}%` : '?', pct: Math.min(100, Math.max(0, 50 + (player.swing ?? 0))) },
  ];

  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="flex items-center justify-between text-sm mb-1.5">
            <span className="text-white/58 font-bold">{row.label}</span>
            <span className="text-white/78 font-black">{row.value}</span>
          </div>
          <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
            <div className="h-full rounded-full bg-[linear-gradient(90deg,#52616f,#aab5bf)]" style={{ width: `${row.pct}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
};

const InfoTab: React.FC<{ data: PlayerProfileData; rating: number }> = ({ data, rating }) => {
  const p = data.player;
  const recent = data.matches.slice(0, 6);
  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
      <Panel title="STATS" icon={<BarChart3 size={16} />}>
        <PlayerStatsShowcase player={p} rating={rating} />
      </Panel>
      <Panel title="Upcoming & recent matches" icon={<Swords size={16} />}>
        {recent.length > 0 ? <div className="overflow-hidden rounded-2xl border border-white/10">{recent.map((match) => <PlayerMatchRow key={match.id} match={match} />)}</div> : <Empty />}
      </Panel>
    </div>
  );
};

const TeamsTab: React.FC<{ history: PlayerTeamHistoryItem[]; currentTeam?: Team }> = ({ history, currentTeam }) => (
  <Panel title="Team history" icon={<Shield size={16} />}>
    <div className="grid sm:grid-cols-3 gap-3 mb-5">
      <HeroStat label="Команд" value={history.length || '?'} />
      <HeroStat label="Текущая" value={currentTeam?.name || history.find((item) => !item.to)?.team || '?'} />
      <HeroStat label="Источник" value="FACEIT" />
    </div>
    {history.length > 0 ? (
      <div className="overflow-hidden rounded-2xl border border-white/10">
        {history.map((item) => (
          <Link key={item.id || item.team} to={teamProfilePath({ id: item.teamId || item.team, name: item.team, logo: item.logo })} className="grid sm:grid-cols-[150px_1fr_auto] items-center gap-3 bg-white/[0.025] border-b last:border-b-0 border-white/10 px-4 py-3 hover:bg-white/[0.045] transition-colors">
            <span className="text-white/38 text-sm font-bold">{item.from || '?'} — {item.to || 'Present'}</span>
            <span className="inline-flex items-center gap-2 text-white/82 font-black min-w-0"><MiniLogo team={currentTeam && currentTeam.name === item.team ? currentTeam : undefined} logo={item.logo} name={item.team} /> <span className="truncate">{item.team}</span></span>
            <span className="rounded-lg bg-white/[0.06] border border-white/10 px-3 py-1.5 text-white/70 font-black text-xs">Профиль</span>
          </Link>
        ))}
      </div>
    ) : <Empty />}
  </Panel>
);

const MatchesTab: React.FC<{ matches: PlayerMatchHistoryItem[]; player: Player }> = ({ matches, player }) => (
  <Panel title={`Latest results for ${player.nickname}`} icon={<Calendar size={16} />}>
    {matches.length > 0 ? <div className="overflow-hidden rounded-2xl border border-white/10">{matches.map((match) => <PlayerMatchRow key={match.id} match={match} />)}</div> : <Empty />}
  </Panel>
);

const FaceitTab: React.FC<{ player: Player; rating: number }> = ({ player, rating }) => (
  <div className="space-y-5">
    <Panel title="FACEIT" icon={<Zap size={16} />} action={<FaceitWidget player={player} />}>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <HeroStat label="Nickname" value={player.faceitNickname || player.nickname || '?'} />
        <HeroStat label="Level" value={player.faceitLevel ?? '?'} />
        <HeroStat label="Elo" value={player.faceitElo ?? '?'} />
        <HeroStat label="Rating" value={rating || '?'} highlight />
      </div>
      <PlayerStatsShowcase player={player} rating={rating} />
    </Panel>
  </div>
);

const StatsTab: React.FC<{ player: Player; rating: number }> = ({ player, rating }) => (
  <div className="space-y-5">
    <div className="grid sm:grid-cols-3 gap-3">
      <HeroStat label="Matches" value={player.matches || '?'} />
      <HeroStat label="Rounds" value={player.rounds ?? '?'} />
      <HeroStat label="Win rate" value={player.winRate !== undefined ? `${player.winRate}%` : '?'} />
    </div>
    <Panel title="Match-room stats" icon={<BarChart3 size={16} />}>
      <PlayerStatsShowcase player={player} rating={rating} />
    </Panel>
  </div>
);

const TabNav: React.FC<{ activeTab: PlayerTab; player: Player; onChange: (tab: PlayerTab) => void }> = ({ activeTab, player, onChange }) => (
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

const PlayerProfile: React.FC = () => {
  const { playerId } = useParams<{ playerId: string }>();
  const [data, setData] = useState<PlayerProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<PlayerTab>('info');

  useEffect(() => {
    Promise.all([getTournaments(), getPlayers()]).then(([tournaments, players]: [Tournament[], Player[]]) => {
      setData(findPlayerProfile(playerId, tournaments, players));
    }).finally(() => setLoading(false));
  }, [playerId]);

  if (loading) return <Shell><div className="text-white/45 text-center py-20 font-bold">Загрузка игрока...</div></Shell>;
  if (!data) return <Shell><Link to="/stats" className="inline-flex items-center gap-2 text-white/45 hover:text-white"><ArrowLeft size={16} /> Назад</Link><div className="mt-4"><Empty text="Профиль игрока появится после первого завершённого FACEIT-матча." /></div></Shell>;

  const p = data.player;
  const rating = calcRating(p);

  return (
    <Shell>
      <Link to="/stats" className="inline-flex items-center gap-2 text-white/45 hover:text-white transition-colors mb-4 text-sm font-semibold"><ArrowLeft size={16} /> Назад</Link>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        <PlayerHeader data={data} rating={rating} />
        <TabNav activeTab={activeTab} player={p} onChange={setActiveTab} />
        <div className="mt-5">
          {activeTab === 'info' && <InfoTab data={data} rating={rating} />}
          {activeTab === 'teams' && <TeamsTab history={data.teamHistory} currentTeam={data.currentTeam} />}
          {activeTab === 'matches' && <MatchesTab matches={data.matches} player={p} />}
        </div>
      </motion.div>
    </Shell>
  );
};

export default PlayerProfile;
