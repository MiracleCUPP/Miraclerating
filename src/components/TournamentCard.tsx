import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Trophy, Users, ArrowRight } from 'lucide-react';
import { Tournament, Team } from '../types';
import { formatDate } from '../utils/storage';
import { motion } from 'framer-motion';

interface TournamentCardProps {
  tournament: Tournament;
  index?: number;
}

const moneyOrDash = (value?: string) => value?.trim() || 'TBD';

const formatDateRange = (start?: string, end?: string) => {
  if (!start) return 'Дата не указана';
  const first = formatDate(start);
  return end ? `${first} — ${formatDate(end)}` : first;
};

const TeamLogo: React.FC<{ team: Team; size?: string }> = ({ team, size = 'w-5 h-5' }) => {
  if (!team.logo) {
    return <span className={`${size} rounded-full bg-[#313a44] flex items-center justify-center text-[10px] text-[#c6d0d8] font-black ring-1 ring-[#46515d]`}>{team.name.charAt(0)}</span>;
  }

  if (team.logo.startsWith('http') || team.logo.startsWith('data:')) {
    return <img src={team.logo} alt={team.name} className={`${size} rounded-full object-contain bg-[#11161b] ring-1 ring-[#46515d] p-0.5`} />;
  }

  return <span className={`${size} rounded-full bg-[#313a44] flex items-center justify-center text-sm ring-1 ring-[#46515d]`}>{team.logo}</span>;
};

const TournamentCard: React.FC<TournamentCardProps> = ({ tournament, index = 0 }) => {
  const shownTeams = (tournament.teams ?? []).slice(0, 6);
  const hiddenTeams = Math.max((tournament.teams ?? []).length - shownTeams.length, 0);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: index * 0.07 }}>
      <Link to={`/tournaments/${tournament.id}`} className="block group">
        <div className="overflow-hidden rounded-2xl bg-[linear-gradient(145deg,#1e252d,#13181e)] border border-[#2f3943] hover:border-[#5a6672] transition-all duration-500 hover:-translate-y-1 shadow-[0_18px_40px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.04)]">
          <div className="relative h-24 overflow-hidden bg-[#10151a]">
            {tournament.banner ? (
              <img src={tournament.banner} alt={tournament.title} className="w-full h-full object-cover opacity-75 grayscale-[35%] transition-transform duration-700 group-hover:scale-105 group-hover:grayscale-0" />
            ) : (
              <div className="w-full h-full bg-[linear-gradient(135deg,#2d3540,#161c22_55%,#0f1318)]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#1e252d] via-[#1e252d]/20 to-black/30" />
            <div className="absolute inset-x-0 bottom-0 px-4 pb-3 flex items-center justify-between gap-3">
              {tournament.game && (
                <span className="px-2.5 py-1 rounded-md bg-[#11161b]/85 text-[#d4dbe2] text-[11px] font-bold uppercase tracking-wider backdrop-blur-sm border border-[#46515d]">
                  {tournament.game}
                </span>
              )}
              {tournament.status === 'active' && (
                <span className="ml-auto px-2.5 py-1 rounded-md bg-[#7a1f1f] text-white text-[10px] font-black uppercase tracking-wider border border-red-400/30">
                  Live
                </span>
              )}
            </div>
          </div>

          <div className="p-4">
            <h3 className="text-lg font-black text-[#edf2f6] mb-1.5 group-hover:text-white transition-colors line-clamp-1">
              {tournament.title || 'Без названия'}
            </h3>

            <div className="flex items-center gap-1.5 text-[#8d9aa6] text-sm mb-3">
              <MapPin size={14} className="text-[#687682]" />
              <span className="truncate">{tournament.location || 'Онлайн'}</span>
            </div>

            <div className="flex items-center gap-1.5 mb-4 min-h-6">
              {shownTeams.map((team) => <TeamLogo key={team.id} team={team} />)}
              {hiddenTeams > 0 && (
                <span className="w-5 h-5 rounded-full bg-[#313a44] flex items-center justify-center text-[9px] text-[#c6d0d8] font-black ring-1 ring-[#46515d]">+{hiddenTeams}</span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-[#303a44] pt-4">
              <div>
                <div className="flex items-center gap-1 text-[#687682] text-[11px] uppercase tracking-wider mb-1"><Calendar size={12} /> Даты</div>
                <p className="text-[#bac7d0] text-xs font-semibold leading-snug">{formatDateRange(tournament.date, tournament.endDate)}</p>
              </div>
              <div>
                <div className="flex items-center gap-1 text-[#687682] text-[11px] uppercase tracking-wider mb-1"><Trophy size={12} /> Приз</div>
                <p className="text-[#e1e7ec] text-xs font-black leading-snug">{moneyOrDash(tournament.prizePool)}</p>
              </div>
              <div>
                <div className="flex items-center gap-1 text-[#687682] text-[11px] uppercase tracking-wider mb-1"><Users size={12} /> Команды</div>
                <p className="text-[#e1e7ec] text-xs font-black leading-snug">{(tournament.teams ?? []).length || 'TBD'}</p>
              </div>
            </div>

            <div className="flex items-center justify-between mt-4 pt-4 border-t border-[#303a44]">
              <span className="text-xs text-[#778692] uppercase tracking-wider line-clamp-1">{tournament.format || 'Турнир'}</span>
              <span className="flex items-center text-[#e8edf2] font-bold text-sm group-hover:translate-x-1 transition-transform duration-300">
                Подробнее<ArrowRight size={16} className="ml-1" />
              </span>
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
};

export default TournamentCard;
