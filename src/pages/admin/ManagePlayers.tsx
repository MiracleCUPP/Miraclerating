import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Save, X, Search, Edit2, Lock } from 'lucide-react';
import { Player } from '../../types';
import { getPlayers, savePlayer, deletePlayer, calcRating, generateId } from '../../utils/storage';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

type PlayerInfoForm = {
  nickname: string;
  realName: string;
  country: string;
  countryCode: string;
  age: number;
  currentTeam: string;
  role: string;
  prizeMoney: string;
  avatar: string;
  image: string;
  faceitNickname: string;
};

const EMPTY: PlayerInfoForm = {
  nickname: '',
  realName: '',
  country: '',
  countryCode: '',
  age: 0,
  currentTeam: '',
  role: '',
  prizeMoney: '',
  avatar: '',
  image: '',
  faceitNickname: '',
};

const num = (v: unknown) => Math.max(0, Number(v) || 0);
const text = (v: string) => v.trim() || undefined;

const StatPreview: React.FC<{ player?: Player | null }> = ({ player }) => {
  const rating = player ? calcRating(player) : 0;
  const kd = player ? (player.kdRatio ?? (player.kills / Math.max(player.deaths, 1))) : 0;
  const hsPercent = player ? (player.hsPercent ?? (player.kills > 0 ? (player.headshots / player.kills) * 100 : 0)) : 0;
  const items = [
    { label: 'Рейтинг', value: rating || '?' },
    { label: 'Матчи', value: player?.matches ?? 0 },
    { label: 'K', value: player?.kills ?? 0 },
    { label: 'D', value: player?.deaths ?? 0 },
    { label: 'A', value: player?.assists ?? 0 },
    { label: 'K/D', value: player ? kd.toFixed(2) : '0.00' },
    { label: 'HS %', value: player ? `${hsPercent.toFixed(1)}%` : '0.0%' },
    { label: 'FACEIT Elo', value: player?.faceitElo ?? '?' },
  ];

  return (
    <div className="sm:col-span-2 lg:col-span-3 bg-white/[0.03] rounded-2xl border border-white/10 p-4">
      <div className="flex items-center gap-2 text-white/70 font-semibold mb-3">
        <Lock size={16} />
        <span>Статистика только для просмотра</span>
      </div>
      <p className="text-white/35 text-sm mb-4">Эти цифры берутся из FACEIT sync и в админке профилей не редактируются.</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {items.map(item => (
          <div key={item.label} className="rounded-xl bg-black/20 border border-white/5 p-3">
            <div className="text-white/35 text-xs mb-1">{item.label}</div>
            <div className="text-white font-black">{item.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

const ManagePlayers: React.FC = () => {
  const { isAdmin, isLoading } = useAuth();
  const navigate = useNavigate();

  const [players, setPlayers] = useState<Player[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Player | null>(null);
  const [form, setForm] = useState<PlayerInfoForm>({ ...EMPTY });
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAdmin) navigate('/admin/login');
  }, [isAdmin, isLoading, navigate]);

  useEffect(() => { load(); }, []);

  const load = () =>
    getPlayers().then(data =>
      setPlayers([...data].sort((a, b) => calcRating(b) - calcRating(a)))
    );

  const openNew = () => {
    setEditing(null);
    setForm({ ...EMPTY });
    setShowForm(true);
  };

  const openEdit = (p: Player) => {
    setEditing(p);
    setForm({
      nickname: p.nickname || '',
      realName: p.realName || '',
      country: p.country || '',
      countryCode: p.countryCode || '',
      age: p.age || 0,
      currentTeam: p.currentTeam || '',
      role: p.role || '',
      prizeMoney: p.prizeMoney || '',
      avatar: p.avatar || '',
      image: p.image || '',
      faceitNickname: p.faceitNickname || '',
    });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditing(null);
    setForm({ ...EMPTY });
  };

  const handleSave = async () => {
    if (!form.nickname.trim()) return;
    setSaving(true);

    const base: Player = editing ?? {
      id: generateId(),
      nickname: form.nickname.trim(),
      kills: 0,
      deaths: 0,
      assists: 0,
      headshots: 0,
      matches: 0,
      createdAt: new Date().toISOString(),
      source: 'manual',
      statsSource: 'manual',
    };

    const player: Player = {
      ...base,
      nickname: form.nickname.trim(),
      realName: text(form.realName),
      country: text(form.country),
      countryCode: text(form.countryCode),
      age: num(form.age) || undefined,
      currentTeam: text(form.currentTeam),
      role: text(form.role),
      prizeMoney: text(form.prizeMoney),
      avatar: text(form.avatar),
      image: text(form.image),
      faceitNickname: text(form.faceitNickname),
    };

    await savePlayer(player);
    await load();
    closeForm();
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    await deletePlayer(id);
    await load();
    setDeleteId(null);
  };

  const filtered = players.filter(p =>
    [p.nickname, p.realName, p.currentTeam, p.faceitNickname].some(value =>
      (value || '').toLowerCase().includes(search.toLowerCase())
    )
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Профили игроков</h1>
          <p className="text-white/50">Редактируется только основная информация. Статистика закрыта от ручного изменения.</p>
        </div>
        <button onClick={openNew}
          className="flex items-center space-x-2 px-4 py-2 bg-white text-black font-semibold rounded-xl hover:bg-gray-100 transition-colors">
          <Plus size={18} /><span>Добавить профиль</span>
        </button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-bold text-white">{editing ? 'Редактировать профиль игрока' : 'Новый профиль игрока'}</h2>
                  <p className="text-white/35 text-sm mt-1">Можно менять ник, имя, возраст, страну, команду, роль, аватар и изображения.</p>
                </div>
                <button onClick={closeForm} className="text-white/40 hover:text-white transition-colors"><X size={20} /></button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-white/60 text-sm mb-2">Ник игрока *</label>
                  <input type="text" value={form.nickname} autoFocus
                    onChange={e => setForm(f => ({ ...f, nickname: e.target.value }))}
                    placeholder="NickName"
                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/30 focus:outline-none focus:border-white/40" />
                </div>

                {[
                  { key: 'realName', label: 'Имя / фамилия' },
                  { key: 'country', label: 'Страна' },
                  { key: 'countryCode', label: 'Код страны (FI, RU, KZ)' },
                  { key: 'currentTeam', label: 'Текущая команда' },
                  { key: 'role', label: 'Роль' },
                  { key: 'prizeMoney', label: 'Призовые / описание' },
                  { key: 'avatar', label: 'Avatar URL / Data URL' },
                  { key: 'image', label: 'Player image URL / Data URL' },
                  { key: 'faceitNickname', label: 'FACEIT nickname' },
                ].map(({ key, label }) => (
                  <div key={key}>
                    <label className="block text-white/60 text-sm mb-2">{label}</label>
                    <input type="text" value={(form as any)[key]}
                      onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                      className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/30 focus:outline-none focus:border-white/40" />
                  </div>
                ))}

                <div>
                  <label className="block text-white/60 text-sm mb-2">Возраст</label>
                  <input type="number" min="0" value={form.age}
                    onChange={e => setForm(f => ({ ...f, age: num(e.target.value) }))}
                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-white/40" />
                </div>

                <StatPreview player={editing} />
              </div>

              <div className="flex items-center gap-3 mt-6">
                <button onClick={handleSave} disabled={saving || !form.nickname.trim()}
                  className="flex items-center space-x-2 px-6 py-2.5 bg-white text-black font-semibold rounded-xl hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                  <Save size={16} /><span>{saving ? 'Сохранение...' : 'Сохранить основную информацию'}</span>
                </button>
                <button onClick={closeForm}
                  className="px-6 py-2.5 border border-white/20 text-white/70 rounded-xl hover:bg-white/5 transition-colors">
                  Отмена
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
        <input type="text" placeholder="Поиск игроков..." value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/40 focus:outline-none focus:border-white/30" />
      </div>

      <div className="bg-white/5 rounded-2xl border border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/10">
                <th className="text-left py-4 px-6 text-white/50 text-sm font-medium w-12">#</th>
                <th className="text-left py-4 px-4 text-white/50 text-sm font-medium">Профиль</th>
                <th className="text-left py-4 px-4 text-white/50 text-sm font-medium">Команда</th>
                <th className="text-center py-4 px-4 text-white/50 text-sm font-medium">Возраст</th>
                <th className="text-center py-4 px-4 text-white/50 text-sm font-medium">Рейтинг</th>
                <th className="text-center py-4 px-4 text-white/50 text-sm font-medium">Матчей</th>
                <th className="text-center py-4 px-4 text-white/50 text-sm font-medium">K/D</th>
                <th className="text-right py-4 px-6 text-white/50 text-sm font-medium">Действия</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="py-12 text-center text-white/30">
                  {search ? 'Игроки не найдены' : 'Нет игроков. Нажмите «Добавить профиль»!'}
                </td></tr>
              )}
              {filtered.map((p, idx) => {
                const rating = calcRating(p);
                const kd = (p.kdRatio ?? (p.kills / Math.max(p.deaths, 1))).toFixed(2);
                return (
                  <tr key={p.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                    <td className="py-3 px-6 text-white/40 text-sm">{idx + 1}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-white text-xs font-bold flex-shrink-0 overflow-hidden">
                          {p.avatar || p.image ? <img src={p.avatar || p.image} alt={p.nickname} className="w-full h-full object-cover" /> : p.nickname.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <span className="block text-white font-medium truncate">{p.nickname}</span>
                          <span className="block text-white/40 text-xs truncate">{p.realName || p.faceitNickname || '—'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-white/60">{p.currentTeam || '—'}</td>
                    <td className="py-3 px-4 text-center text-white/60">{p.age || '—'}</td>
                    <td className="py-3 px-4 text-center font-bold text-white">{rating || '—'}</td>
                    <td className="py-3 px-4 text-center text-white/60">{p.matches}</td>
                    <td className="py-3 px-4 text-center text-white/60">{kd}</td>
                    <td className="py-3 px-6">
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => openEdit(p)}
                          className="p-2 text-white/40 hover:text-white hover:bg-white/10 rounded-lg transition-colors" title="Редактировать основную информацию">
                          <Edit2 size={16} />
                        </button>
                        <button onClick={() => setDeleteId(p.id)}
                          className="p-2 text-white/40 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors" title="Удалить профиль">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {deleteId && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="bg-gray-900 border border-white/10 rounded-2xl p-6 max-w-sm w-full">
              <h3 className="text-white font-bold text-lg mb-2">Удалить профиль игрока?</h3>
              <p className="text-white/50 mb-6">Это действие нельзя отменить.</p>
              <div className="flex gap-3">
                <button onClick={() => handleDelete(deleteId)}
                  className="flex-1 py-2.5 bg-red-500 text-white font-semibold rounded-xl hover:bg-red-600 transition-colors">
                  Удалить
                </button>
                <button onClick={() => setDeleteId(null)}
                  className="flex-1 py-2.5 border border-white/20 text-white rounded-xl hover:bg-white/5 transition-colors">
                  Отмена
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ManagePlayers;
