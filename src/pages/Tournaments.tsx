import { useState, useEffect } from 'react';
import { Search, Trophy, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { Tournament } from '../types';
import { getActiveTournaments, getCompletedTournaments } from '../utils/storage';
import TournamentCard from '../components/TournamentCard';
import AnimatedSection from '../components/AnimatedSection';
import { motion } from 'framer-motion';

const Tournaments: React.FC = () => {
  const [activeTournaments, setActiveTournaments] = useState<Tournament[]>([]);
  const [completedTournaments, setCompletedTournaments] = useState<Tournament[]>([]);
  const [filteredTournaments, setFilteredTournaments] = useState<Tournament[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [tab, setTab] = useState<'active' | 'completed'>('active');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const tournaments = tab === 'active' ? activeTournaments : completedTournaments;

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      setError('');
      try {
        const [active, completed] = await Promise.all([
          getActiveTournaments(),
          getCompletedTournaments(),
        ]);
        setActiveTournaments(active);
        setCompletedTournaments(completed);
      } catch (err) {
        console.error(err);
        setError('Не удалось загрузить турниры. Проверьте подключение к базе данных.');
        setActiveTournaments([]);
        setCompletedTournaments([]);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  useEffect(() => {
    let result = tournaments;

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(t =>
        (t.title ?? '').toLowerCase().includes(query) ||
        (t.description ?? '').toLowerCase().includes(query) ||
        (t.game ?? '').toLowerCase().includes(query) ||
        (t.location ?? '').toLowerCase().includes(query)
      );
    }

    setFilteredTournaments(result);
  }, [searchQuery, tournaments]);

  const tabs = [
    { value: 'active', label: 'Активные', count: activeTournaments.length, icon: Trophy },
    { value: 'completed', label: 'Завершено', count: completedTournaments.length, icon: CheckCircle2 },
  ] as const;

  return (
    <div className="min-h-screen bg-black pt-24 lg:pt-28">
      <section className="site-shell pb-8">
        <div className="rounded-3xl border border-white/10 bg-[#111821] p-6 sm:p-8 mb-6">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div>
              <p className="text-white/45 uppercase tracking-[0.22em] text-xs sm:text-sm mb-3">Tournament Center</p>
              <h1 className="text-4xl lg:text-6xl font-black text-white mb-3 tracking-tight">Турниры</h1>
              <p className="text-white/60 max-w-2xl">
                Список турниров теперь оформлен ближе к стилю киберспортивных страниц: карточки с датами, призовым фондом, количеством команд и локацией.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:min-w-[240px]">
              <div className="rounded-2xl bg-white/5 border border-white/10 p-4 text-center">
                <div className="text-3xl font-black text-white">{activeTournaments.length}</div>
                <div className="text-white/45 text-sm">Активных</div>
              </div>
              <div className="rounded-2xl bg-white/5 border border-white/10 p-4 text-center">
                <div className="text-3xl font-black text-white">{completedTournaments.length}</div>
                <div className="text-white/45 text-sm">Завершено</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="pb-6 sticky top-16 lg:top-24 bg-black/95 backdrop-blur-xl z-40 border-b border-white/5">
        <div className="site-shell py-5">
          <div className="flex flex-col gap-4">
            <div className="flex gap-2 flex-wrap">
              {tabs.map((item) => {
                const Icon = item.icon;
                const isActive = tab === item.value;
                return (
                  <motion.button
                    key={item.value}
                    onClick={() => setTab(item.value)}
                    className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-bold transition-all duration-300 ${
                      isActive
                        ? 'bg-white text-black'
                        : 'bg-white/5 text-white/60 border border-white/10 hover:bg-white/10 hover:text-white'
                    }`}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${isActive ? 'bg-black/10' : 'bg-white/10'}`}>{item.count}</span>
                  </motion.button>
                );
              })}
            </div>

            <div className="relative w-full lg:max-w-md">
              <Search size={18} className="absolute left-4 top-1/2 transform -translate-y-1/2 text-white/40" />
              <input
                type="text"
                placeholder="Поиск турниров..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-3.5 bg-white/5 border border-white/10 rounded-2xl text-white placeholder-white/40 focus:outline-none focus:border-white/30 focus:bg-white/10 transition-all duration-300"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="py-10 lg:py-12">
        <div className="site-shell">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20">
              <Loader2 size={40} className="animate-spin text-white/50 mb-4" />
              <p className="text-white/50">Загрузка турниров...</p>
            </div>
          ) : error ? (
            <AnimatedSection className="text-center py-20">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-red-500/10 text-red-300 mb-4 border border-red-500/20">
                <AlertCircle size={32} />
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Ошибка загрузки</h3>
              <p className="text-white/50">{error}</p>
            </AnimatedSection>
          ) : filteredTournaments.length > 0 ? (
            <>
              <div className="mb-6 text-white/50 text-sm">
                Найдено турниров: {filteredTournaments.length}
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredTournaments.map((tournament, index) => (
                  <TournamentCard key={tournament.id} tournament={tournament} index={index} />
                ))}
              </div>
            </>
          ) : (
            <AnimatedSection className="text-center py-20">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white/5 text-white/40 mb-4">
                <Trophy size={32} />
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Турниры не найдены</h3>
              <p className="text-white/50">
                {searchQuery
                  ? 'Попробуйте изменить параметры поиска'
                  : tab === 'completed'
                  ? 'Пока нет завершённых турниров.'
                  : 'Пока нет активных турниров. Загляните позже!'}
              </p>
            </AnimatedSection>
          )}
        </div>
      </section>
    </div>
  );
};

export default Tournaments;
