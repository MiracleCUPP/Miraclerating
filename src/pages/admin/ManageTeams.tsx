import React, { useEffect, useMemo, useState } from 'react';
import { Edit2, Lock, RotateCcw, Save, Search, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Team, TeamProfileOverride, Tournament } from '../../types';
import { deleteTeamProfileOverride, getTeamProfileOverrides, getTournaments, saveTeamProfileOverride } from '../../utils/storage';
import { useAuth } from '../../context/AuthContext';
import { slugify, teamProfilePath } from '../../utils/profileLinks';

type TeamRow = Team & {
  profileId: string;
  tournamentCount: number;
  isEdited: boolean;
};

type TeamForm = {
  name: string;
  logo: string;
  banner: string;
  country: string;
  countryCode: string;
  region: string;
  averageAge: number;
  coach: string;
  coachCountryCode: string;
};

const EMPTY: TeamForm = {
  name: '',
  logo: '',
  banner: '',
  country: '',
  countryCode: '',
  region: '',
  averageAge: 0,
  coach: '',
  coachCountryCode: '',
};

const num = (value: unknown) => Math.max(0, Number(value) || 0);
const clean = (value: string) => value.trim() || undefined;

const isFaceitTournament = (tournament: Tournament) =>
  tournament.source === 'faceit' || Boolean(tournament.faceitTournamentId || tournament.faceitChampionshipId || tournament.syncEnabled);

const teamStableId = (team: Team) => String(team.faceitTeamId || team.id || team.name);

const mergeTeamsFromTournaments = (tournaments: Tournament[]): Array<Team & { profileId: string; tournamentCount: number }> => {
  const map = new Map<string, Team & { profileId: string; tournamentCount: number }>();

  tournaments.filter(isFaceitTournament).forEach((tournament) => {
    (tournament.teams ?? []).forEach((team) => {
      if (!team?.name) return;
      const profileId = teamStableId(team);
      const key = slugify(profileId || team.name);
      const byName = slugify(team.name);
      const existing = map.get(key) || map.get(byName);
      const merged = {
        ...(existing ?? {}),
        ...team,
        id: team.id || existing?.id || profileId,
        profileId: existing?.profileId || profileId,
        tournamentCount: (existing?.tournamentCount ?? 0) + 1,
        roster: [...(existing?.roster ?? []), ...(team.roster ?? [])],
      } as Team & { profileId: string; tournamentCount: number };
      map.set(key, merged);
      map.set(byName, merged);
    });
  });

  return Array.from(new Set(map.values())).sort((a, b) => a.name.localeCompare(b.name));
};

const overrideForTeam = (team: TeamRow | Team, overrides: TeamProfileOverride[]) => {
  const keys = [teamStableId(team), team.id, team.name, team.faceitTeamId].map(value => slugify(value || '')).filter(Boolean);
  return overrides.find(override => [override.id, override.name, override.faceitTeamId].map(value => slugify(value || '')).some(key => key && keys.includes(key)));
};

const applyOverride = (team: Team & { profileId: string; tournamentCount: number }, overrides: TeamProfileOverride[]): TeamRow => {
  const override = overrideForTeam(team, overrides);
  return {
    ...team,
    name: override?.name || team.name,
    logo: override?.logo || team.logo,
    banner: override?.banner || team.banner,
    country: override?.country || team.country,
    countryCode: override?.countryCode || team.countryCode,
    region: override?.region || team.region,
    averageAge: override?.averageAge ?? team.averageAge,
    coach: override?.coach || team.coach,
    coachCountryCode: override?.coachCountryCode || team.coachCountryCode,
    faceitTeamId: override?.faceitTeamId || team.faceitTeamId,
    isEdited: Boolean(override),
  };
};

const TeamLogo: React.FC<{ team: Team }> = ({ team }) => {
  const logo = team.logo;
  if (logo && (logo.startsWith('http') || logo.startsWith('data:'))) {
    return <img src={logo} alt={team.name} className="w-full h-full object-contain" />;
  }
  return <span>{logo || team.name?.charAt(0) || '?'}</span>;
};

const ManageTeams: React.FC = () => {
  const { isAdmin, isLoading } = useAuth();
  const navigate = useNavigate();
  const [baseTeams, setBaseTeams] = useState<Array<Team & { profileId: string; tournamentCount: number }>>([]);
  const [overrides, setOverrides] = useState<TeamProfileOverride[]>([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<TeamRow | null>(null);
  const [form, setForm] = useState<TeamForm>({ ...EMPTY });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAdmin) navigate('/admin/login');
  }, [isAdmin, isLoading, navigate]);

  const load = async () => {
    const [tournaments, savedOverrides] = await Promise.all([getTournaments(), getTeamProfileOverrides()]);
    setBaseTeams(mergeTeamsFromTournaments(tournaments));
    setOverrides(savedOverrides);
  };

  useEffect(() => { load(); }, []);

  const teams = useMemo(() => baseTeams.map(team => applyOverride(team, overrides)), [baseTeams, overrides]);
  const filtered = teams.filter(team =>
    [team.name, team.country, team.region, team.coach, team.faceitTeamId].some(value =>
      (value || '').toLowerCase().includes(search.toLowerCase())
    )
  );

  const openEdit = (team: TeamRow) => {
    setEditing(team);
    setForm({
      name: team.name || '',
      logo: team.logo || '',
      banner: team.banner || '',
      country: team.country || '',
      countryCode: team.countryCode || '',
      region: team.region || '',
      averageAge: team.averageAge || 0,
      coach: team.coach || '',
      coachCountryCode: team.coachCountryCode || '',
    });
  };

  const closeForm = () => {
    setEditing(null);
    setForm({ ...EMPTY });
  };

  const handleSave = async () => {
    if (!editing || !form.name.trim()) return;
    setSaving(true);
    await saveTeamProfileOverride({
      id: editing.profileId,
      name: form.name.trim(),
      logo: clean(form.logo),
      banner: clean(form.banner),
      country: clean(form.country),
      countryCode: clean(form.countryCode),
      region: clean(form.region),
      averageAge: num(form.averageAge) || undefined,
      coach: clean(form.coach),
      coachCountryCode: clean(form.coachCountryCode),
      faceitTeamId: editing.faceitTeamId,
    });
    await load();
    closeForm();
    setSaving(false);
  };

  const handleReset = async (team: TeamRow) => {
    await deleteTeamProfileOverride(team.profileId);
    await load();
    if (editing?.profileId === team.profileId) closeForm();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Профили команд</h1>
          <p className="text-white/50">Редактируется только основная информация: название, лого, страна, регион, тренер и средний возраст.</p>
        </div>
      </div>

      <AnimatePresence>
        {editing && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-bold text-white">Редактировать профиль команды</h2>
                  <p className="text-white/35 text-sm mt-1">Статистика, победы, поражения, матчи и состав не меняются вручную.</p>
                </div>
                <button onClick={closeForm} className="text-white/40 hover:text-white transition-colors"><X size={20} /></button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-white/60 text-sm mb-2">Название команды *</label>
                  <input value={form.name} autoFocus onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/30 focus:outline-none focus:border-white/40" />
                </div>

                {[
                  { key: 'logo', label: 'Logo URL / Data URL' },
                  { key: 'banner', label: 'Banner URL / Data URL' },
                  { key: 'country', label: 'Страна' },
                  { key: 'countryCode', label: 'Код страны (FI, RU, KZ)' },
                  { key: 'region', label: 'Регион' },
                  { key: 'coach', label: 'Тренер' },
                  { key: 'coachCountryCode', label: 'Код страны тренера' },
                ].map(({ key, label }) => (
                  <div key={key}>
                    <label className="block text-white/60 text-sm mb-2">{label}</label>
                    <input value={(form as any)[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                      className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/30 focus:outline-none focus:border-white/40" />
                  </div>
                ))}

                <div>
                  <label className="block text-white/60 text-sm mb-2">Средний возраст</label>
                  <input type="number" min="0" value={form.averageAge} onChange={e => setForm(f => ({ ...f, averageAge: num(e.target.value) }))}
                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-white/40" />
                </div>

                <div className="sm:col-span-2 lg:col-span-3 bg-white/[0.03] rounded-2xl border border-white/10 p-4">
                  <div className="flex items-center gap-2 text-white/70 font-semibold mb-3"><Lock size={16} /> <span>Статистика заблокирована</span></div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="rounded-xl bg-black/20 border border-white/5 p-3"><div className="text-white/35 text-xs mb-1">Матчей</div><div className="text-white font-black">{editing.matchesPlayed ?? 0}</div></div>
                    <div className="rounded-xl bg-black/20 border border-white/5 p-3"><div className="text-white/35 text-xs mb-1">Победы</div><div className="text-white font-black">{editing.wins ?? 0}</div></div>
                    <div className="rounded-xl bg-black/20 border border-white/5 p-3"><div className="text-white/35 text-xs mb-1">Поражения</div><div className="text-white font-black">{editing.losses ?? 0}</div></div>
                    <div className="rounded-xl bg-black/20 border border-white/5 p-3"><div className="text-white/35 text-xs mb-1">Турниров</div><div className="text-white font-black">{editing.tournamentCount}</div></div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 mt-6">
                <button onClick={handleSave} disabled={saving || !form.name.trim()}
                  className="flex items-center space-x-2 px-6 py-2.5 bg-white text-black font-semibold rounded-xl hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                  <Save size={16} /><span>{saving ? 'Сохранение...' : 'Сохранить основную информацию'}</span>
                </button>
                {editing.isEdited && (
                  <button onClick={() => handleReset(editing)}
                    className="flex items-center space-x-2 px-5 py-2.5 border border-orange-400/30 text-orange-300 rounded-xl hover:bg-orange-400/10 transition-colors">
                    <RotateCcw size={16} /><span>Сбросить изменения</span>
                  </button>
                )}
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
        <input type="text" placeholder="Поиск команд..." value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/40 focus:outline-none focus:border-white/30" />
      </div>

      <div className="bg-white/5 rounded-2xl border border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/10">
                <th className="text-left py-4 px-6 text-white/50 text-sm font-medium w-12">#</th>
                <th className="text-left py-4 px-4 text-white/50 text-sm font-medium">Команда</th>
                <th className="text-left py-4 px-4 text-white/50 text-sm font-medium">Страна / регион</th>
                <th className="text-center py-4 px-4 text-white/50 text-sm font-medium">Возраст</th>
                <th className="text-center py-4 px-4 text-white/50 text-sm font-medium">Турниров</th>
                <th className="text-center py-4 px-4 text-white/50 text-sm font-medium">Статус</th>
                <th className="text-right py-4 px-6 text-white/50 text-sm font-medium">Действия</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="py-12 text-center text-white/30">
                  {search ? 'Команды не найдены' : 'Команды появятся после синхронизации FACEIT-турниров.'}
                </td></tr>
              )}
              {filtered.map((team, index) => (
                <tr key={team.profileId} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                  <td className="py-3 px-6 text-white/40 text-sm">{index + 1}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white font-bold overflow-hidden"><TeamLogo team={team} /></div>
                      <div className="min-w-0">
                        <Link to={teamProfilePath({ id: team.profileId, name: team.name, logo: team.logo })} className="block text-white font-medium truncate hover:text-white/75">{team.name}</Link>
                        <span className="block text-white/35 text-xs truncate">{team.faceitTeamId || team.id || 'FACEIT team'}</span>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-white/60">{team.country || team.region || '—'}</td>
                  <td className="py-3 px-4 text-center text-white/60">{team.averageAge || '—'}</td>
                  <td className="py-3 px-4 text-center text-white/60">{team.tournamentCount}</td>
                  <td className="py-3 px-4 text-center">
                    <span className={`inline-flex items-center rounded-lg px-2 py-1 text-xs font-bold ${team.isEdited ? 'bg-green-400/10 text-green-300 border border-green-400/20' : 'bg-white/5 text-white/40 border border-white/10'}`}>
                      {team.isEdited ? 'изменено' : 'FACEIT'}
                    </span>
                  </td>
                  <td className="py-3 px-6">
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={() => openEdit(team)} className="p-2 text-white/40 hover:text-white hover:bg-white/10 rounded-lg transition-colors" title="Редактировать основную информацию">
                        <Edit2 size={16} />
                      </button>
                      {team.isEdited && (
                        <button onClick={() => handleReset(team)} className="p-2 text-white/40 hover:text-orange-300 hover:bg-orange-400/10 rounded-lg transition-colors" title="Сбросить изменения">
                          <RotateCcw size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ManageTeams;
