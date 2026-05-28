import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Trash2 } from 'lucide-react';
import { AdStand, AdStandPlacement, SiteSettings } from '../../types';
import { generateId, getSettings, saveSettings } from '../../utils/storage';
import { useAuth } from '../../context/AuthContext';

const adPlacementOptions: { value: AdStandPlacement; label: string }[] = [
  { value: 'right-column', label: 'Правая колонка главной' },
  { value: 'left-edge', label: 'Левый край на всю страницу' },
  { value: 'right-edge', label: 'Правый край на всю страницу' },
];

const Settings = () => {
  const { isAdmin, isLoading } = useAuth();
  const navigate = useNavigate();
  const [settings, setSettings] = useState<SiteSettings>({
    logo: 'MIRACLE',
    logoType: 'text',
    organizationName: 'Miracle',
    adStands: []
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAdmin) navigate('/admin/login');
  }, [isAdmin, isLoading, navigate]);

  useEffect(() => {
    (async () => setSettings(await getSettings()))();
  }, []);

  const handleSave = async () => {
    try {
      await saveSettings(settings);
      setSaved(true);
      window.dispatchEvent(new Event('settingsUpdated'));
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error('Ошибка сохранения настроек:', err);
      alert('Ошибка сохранения. Проверь консоль.');
    }
  };

  const updateAdStand = (id: string, patch: Partial<AdStand>) => {
    setSettings(prev => ({
      ...prev,
      adStands: prev.adStands.map(ad => ad.id === id ? { ...ad, ...patch } : ad)
    }));
  };

  const addAdStand = () => {
    setSettings(prev => ({
      ...prev,
      adStands: [
        ...prev.adStands,
        { id: generateId(), title: '', description: '', buttonText: '', placement: 'right-column', isActive: true }
      ]
    }));
  };

  const removeAdStand = (id: string) => {
    setSettings(prev => ({ ...prev, adStands: prev.adStands.filter(ad => ad.id !== id) }));
  };

  const previewLogo = () => {
    switch (settings.logoType) {
      case 'image': return settings.logo ? <img src={settings.logo} alt="Logo" className="h-8 object-contain" /> : <span className="text-white/50">Введи URL</span>;
      case 'emoji': return <span className="text-3xl">{settings.logo}</span>;
      default: return <span className="text-white font-bold text-xl tracking-tight">{settings.logo}</span>;
    }
  };

  if (isLoading) return null;
  if (!isAdmin) return null;

  return (
    <div className="min-h-screen bg-black text-white p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8 flex items-center gap-4">
          <Link to="/admin" className="text-white/50 hover:text-white transition-colors">← Назад</Link>
          <h1 className="text-2xl font-bold">Настройки сайта</h1>
        </div>

        <div className="space-y-6">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-6">
            <h2 className="text-xl font-bold text-white">Основные настройки</h2>

            <div>
              <label className="block text-white font-medium mb-3">Тип логотипа</label>
              <div className="flex flex-wrap gap-3">
                {(['text', 'emoji', 'image'] as const).map(type => (
                  <button key={type} onClick={() => setSettings(prev => ({ ...prev, logoType: type }))} className={`px-4 py-2 rounded-lg border transition-all ${settings.logoType === type ? 'bg-white text-black border-white' : 'bg-white/5 text-white/60 border-white/10 hover:border-white/30'}`}>
                    {type === 'text' ? 'Текст' : type === 'emoji' ? 'Эмодзи' : 'Картинка'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-white font-medium mb-2">{settings.logoType === 'text' ? 'Название' : settings.logoType === 'emoji' ? 'Эмодзи' : 'URL картинки'}</label>
              <input type="text" value={settings.logo} onChange={e => setSettings(prev => ({ ...prev, logo: e.target.value }))} placeholder={settings.logoType === 'image' ? 'https://...' : settings.logoType === 'emoji' ? '🏆' : 'MIRACLE'} className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/40 focus:outline-none focus:border-white/30" />
            </div>

            <div>
              <label className="block text-white font-medium mb-2">Название организации</label>
              <input type="text" value={settings.organizationName} onChange={e => setSettings(prev => ({ ...prev, organizationName: e.target.value }))} placeholder="Miracle" className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/40 focus:outline-none focus:border-white/30" />
            </div>

            <div>
              <label className="block text-white font-medium mb-2">Предпросмотр</label>
              <div className="flex items-center gap-3 p-4 bg-black/50 rounded-xl border border-white/10">{previewLogo()}</div>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-white">Рекламные стенды</h2>
                <p className="text-white/50 text-sm mt-1">Картинку можно поставить в правую колонку или по краям страницы. Если заголовок, описание и кнопка пустые — будет показана только полная картинка в рамке.</p>
              </div>
              <button onClick={addAdStand} className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-white text-black font-bold rounded-xl hover:bg-white/90 transition-all">
                <Plus size={16} /> Добавить стенд
              </button>
            </div>

            {settings.adStands.length === 0 && <div className="p-6 text-center text-white/40 border border-white/10 rounded-2xl">Рекламных стендов пока нет</div>}

            <div className="space-y-4">
              {settings.adStands.map((ad, index) => (
                <div key={ad.id} className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="font-bold text-white">Стенд #{index + 1}</div>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-2 text-sm text-white/70">
                        <input type="checkbox" checked={ad.isActive} onChange={e => updateAdStand(ad.id, { isActive: e.target.checked })} />
                        Активен
                      </label>
                      <button onClick={() => removeAdStand(ad.id)} className="p-2 rounded-lg bg-red-500/10 text-red-300 hover:bg-red-500/20 transition-all" aria-label="Удалить стенд">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <Field label="Заголовок" value={ad.title} onChange={value => updateAdStand(ad.id, { title: value })} placeholder="Можно оставить пустым" />
                    <Field label="Текст кнопки" value={ad.buttonText ?? ''} onChange={value => updateAdStand(ad.id, { buttonText: value })} placeholder="Можно оставить пустым" />
                    <Field label="URL картинки" value={ad.image ?? ''} onChange={value => updateAdStand(ad.id, { image: value })} placeholder="https://..." />
                    <Field label="Ссылка" value={ad.link ?? ''} onChange={value => updateAdStand(ad.id, { link: value })} placeholder="https://..." />
                    <SelectField label="Расположение" value={ad.placement ?? 'right-column'} onChange={value => updateAdStand(ad.id, { placement: value })} options={adPlacementOptions} />
                  </div>

                  <div>
                    <label className="block text-white/70 text-sm mb-2">Описание</label>
                    <textarea value={ad.description} onChange={e => updateAdStand(ad.id, { description: e.target.value })} rows={3} placeholder="Можно оставить пустым" className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/40 focus:outline-none focus:border-white/30 resize-none" />
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          <button onClick={handleSave} className="w-full py-3 bg-white text-black font-medium rounded-xl hover:bg-white/90 transition-all">
            {saved ? '✓ Сохранено' : 'Сохранить'}
          </button>
        </div>
      </div>
    </div>
  );
};

const Field = ({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder: string }) => (
  <div>
    <label className="block text-white/70 text-sm mb-2">{label}</label>
    <input type="text" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/40 focus:outline-none focus:border-white/30" />
  </div>
);

const SelectField = ({ label, value, onChange, options }: { label: string; value: AdStandPlacement; onChange: (value: AdStandPlacement) => void; options: { value: AdStandPlacement; label: string }[] }) => (
  <div>
    <label className="block text-white/70 text-sm mb-2">{label}</label>
    <select value={value} onChange={e => onChange(e.target.value as AdStandPlacement)} className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-white/30">
      {options.map(option => <option key={option.value} value={option.value} className="bg-black text-white">{option.label}</option>)}
    </select>
  </div>
);

export default Settings;
