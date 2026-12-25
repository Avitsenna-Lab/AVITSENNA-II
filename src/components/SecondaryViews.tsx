import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  RotateCcw,
  BookOpen,
  ExternalLink,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import { Locale } from '../types';
import { QUIZ_QUESTIONS } from '../data/biomedicalData';
import { apiFetch } from '../lib/api';
import { useI18n } from '../i18n';
import type { AdminUserSession } from './admin/AdminAuthGate';

/* ---------------- TAHLIL / LAB ANALYSIS ---------------- */
export function AnalysisView({ locale: _locale }: { locale: Locale }) {
  const { t, pick } = useI18n();
  const [glucose, setGlucose] = useState(16.7);
  const [hba1c, setHba1c] = useState(9.2);
  const [egfr, setEgfr] = useState(74);
  const [systolic, setSystolic] = useState(138);

  const items = [
    {
      name: pick({
        uz: 'Glyukoza (och qorin)',
        en: 'Fasting Glucose',
        ru: 'Глюкоза (натощак)',
      }),
      value: glucose,
      unit: 'mmol/L',
      ref: '3.9 – 5.5',
      status: glucose >= 11.1 ? 'pathology' : glucose >= 5.6 ? 'caution' : 'normal',
      label:
        glucose >= 11.1
          ? pick({ uz: 'Yuqori xavf', en: 'High', ru: 'Высокий риск' })
          : glucose >= 5.6
            ? pick({ uz: 'Chegaraviy', en: 'Elevated', ru: 'Повышенный' })
            : pick({ uz: 'Normal', en: 'Normal', ru: 'Норма' }),
    },
    {
      name: 'HbA1c',
      value: hba1c,
      unit: '%',
      ref: '< 5.7',
      status: hba1c >= 6.5 ? 'pathology' : hba1c >= 5.7 ? 'caution' : 'normal',
      label:
        hba1c >= 6.5
          ? pick({ uz: 'Diabet mezoni', en: 'Diabetes range', ru: 'Диапазон диабета' })
          : hba1c >= 5.7
            ? pick({ uz: 'Prediabet', en: 'Prediabetes', ru: 'Предиабет' })
            : pick({ uz: 'Normal', en: 'Normal', ru: 'Норма' }),
    },
    {
      name: t('secondary.egfrLabel'),
      value: egfr,
      unit: 'mL/min',
      ref: '≥ 90',
      status: egfr < 45 ? 'pathology' : egfr < 90 ? 'caution' : 'normal',
      label:
        egfr < 45
          ? pick({ uz: 'Pasaygan', en: 'Reduced', ru: 'Снижен' })
          : egfr < 90
            ? pick({ uz: 'Kuzatuv', en: 'Mild decline', ru: 'Умеренное снижение' })
            : pick({ uz: 'Normal', en: 'Optimal', ru: 'Оптимально' }),
    },
    {
      name: pick({
        uz: 'Sistolik qon bosimi',
        en: 'Systolic BP',
        ru: 'Систолическое АД',
      }),
      value: systolic,
      unit: 'mmHg',
      ref: '< 120',
      status: systolic >= 140 ? 'pathology' : systolic >= 120 ? 'caution' : 'normal',
      label:
        systolic >= 140
          ? pick({ uz: 'Gipertenziya', en: 'High BP', ru: 'Гипертензия' })
          : systolic >= 120
            ? pick({ uz: 'Oshgan', en: 'Elevated', ru: 'Повышенное' })
            : pick({ uz: 'Normal', en: 'Normal', ru: 'Норма' }),
    },
  ] as const;

  return (
    <div className="flex-1 p-4 max-w-[1440px] w-full mx-auto flex flex-col gap-4">
      <div className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-headline text-[20px] font-bold text-app-text">
            {pick({
              uz: 'Laboratoriya tahlili kalkulyatori',
              en: 'Lab Biomarker Analyzer',
              ru: 'Калькулятор лабораторных показателей',
            })}
          </h1>
          <p className="text-xs text-app-text-muted">
            {pick({
              uz: "Asosiy biomarker qiymatlarini kiriting va WHO me'yorlari bilan taqqoslang",
              en: 'Adjust biomarker measurements to evaluate against WHO clinical thresholds',
              ru: 'Измените значения биомаркеров для сравнения с референсами WHO',
            })}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4">
        <div className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col gap-4">
          {[
            {
              label: pick({
                uz: 'Glyukoza (mmol/L)',
                en: 'Glucose (mmol/L)',
                ru: 'Глюкоза (mmol/L)',
              }),
              val: glucose,
              set: setGlucose,
              min: 3,
              max: 22,
              step: 0.1,
            },
            { label: 'HbA1c (%)', val: hba1c, set: setHba1c, min: 4, max: 14, step: 0.1 },
            { label: 'eGFR (mL/min)', val: egfr, set: setEgfr, min: 15, max: 120, step: 1 },
            {
              label: pick({
                uz: 'Qon bosimi (mmHg)',
                en: 'Systolic BP (mmHg)',
                ru: 'Систолическое АД (mmHg)',
              }),
              val: systolic,
              set: setSystolic,
              min: 90,
              max: 200,
              step: 1,
            },
          ].map((ctrl) => (
            <div key={ctrl.label}>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-app-text">{ctrl.label}</span>
                <span className="font-mono text-app-secondary-text tabular-nums">{ctrl.val}</span>
              </div>
              <input
                type="range"
                min={ctrl.min}
                max={ctrl.max}
                step={ctrl.step}
                value={ctrl.val}
                onChange={(e) => ctrl.set(Number(e.target.value))}
                className="w-full accent-electric-blue"
              />
            </div>
          ))}
        </div>

        <div className="rounded-md bg-app-surface-lowest border border-app-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-app-surface-low border-b border-app-border text-xs text-app-secondary-text font-label">
                  <th className="py-3 px-4 font-semibold">
                    {pick({ uz: 'Biomarker', en: 'Biomarker', ru: 'Биомаркер' })}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {pick({ uz: 'Qiymat', en: 'Value', ru: 'Значение' })}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {pick({ uz: "Me'yor", en: 'Reference', ru: 'Референс' })}
                  </th>
                  <th className="py-3 px-4 font-semibold">{t('common.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-app-border/40 text-xs">
                {items.map((row) => (
                  <tr key={row.name} className="hover:bg-app-surface-low/50">
                    <td className="py-3.5 px-4 font-medium text-app-text">{row.name}</td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-app-text tabular-nums">
                      {row.value} <span className="text-app-text-muted font-normal">{row.unit}</span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-app-text-muted tabular-nums">
                      {row.ref}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`font-semibold font-label ${
                          row.status === 'pathology'
                            ? 'text-pathology-bright'
                            : row.status === 'caution'
                              ? 'text-caution-bright'
                              : 'text-normal-bright'
                        }`}
                      >
                        {row.label}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- INSON EGIZAGI / DIGITAL HUMAN TWIN ---------------- */
const TWIN_KEY = 'avitsenna_twin_profile_v1';

export function HumanTwinView({
  locale,
  session,
  onOpenAdmin,
}: {
  locale: Locale;
  session?: AdminUserSession | null;
  onOpenAdmin?: () => void;
}) {
  const { t, pick } = useI18n();
  const [metrics, setMetrics] = useState(() => {
    try {
      const saved = window.localStorage.getItem(TWIN_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return { sleepHours: 7, waterLiters: 2.1, steps: 6400, stress: 4 };
  });
  const [twins, setTwins] = useState<
    Array<{ id: string; display_label: string; birth_year: number | null; biological_sex: string | null; record_count?: number }>
  >([]);
  const [activeTwinId, setActiveTwinId] = useState<string>('');
  const [records, setRecords] = useState<
    Array<{ id: string; record_type: string; label: string; numeric_value: number | null; value_text: string | null; unit: string | null; recorded_at: string }>
  >([]);
  const [newTwinName, setNewTwinName] = useState('');
  const [newRecLabel, setNewRecLabel] = useState('');
  const [newRecValue, setNewRecValue] = useState('');
  const [newRecUnit, setNewRecUnit] = useState('');
  const [twinStatus, setTwinStatus] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(TWIN_KEY, JSON.stringify(metrics));
    } catch {
      // ignore storage errors
    }
  }, [metrics]);

  useEffect(() => {
    if (!session) {
      setTwins([]);
      setRecords([]);
      setActiveTwinId('');
      return;
    }
    apiFetch<{ items: typeof twins }>('/api/twin/profiles')
      .then((d) => {
        setTwins(d.items);
        if (d.items[0] && !activeTwinId) setActiveTwinId(d.items[0].id);
      })
      .catch(() => {});
  }, [session, activeTwinId]);

  useEffect(() => {
    if (!session || !activeTwinId) {
      setRecords([]);
      return;
    }
    apiFetch<{ items: typeof records }>(`/api/twin/profiles/${encodeURIComponent(activeTwinId)}/records`)
      .then((d) => setRecords(d.items))
      .catch(() => {});
  }, [session, activeTwinId]);

  const handleCreateTwin = async () => {
    if (!newTwinName.trim()) return;
    try {
      const res = await apiFetch<{ item: { id: string; display_label: string; birth_year: number | null; biological_sex: string | null } }>(
        '/api/twin/profiles',
        {
          method: 'POST',
          body: JSON.stringify({ display_label: newTwinName.trim() }),
        }
      );
      setTwins((prev) => [{ ...res.item, record_count: 0 }, ...prev]);
      setActiveTwinId(res.item.id);
      setNewTwinName('');
      setTwinStatus(
        pick({
          uz: 'Shaxsiy egizak profili yaratildi.',
          en: 'Twin profile created.',
          ru: 'Профиль двойника создан.',
        })
      );
    } catch (err) {
      setTwinStatus(err instanceof Error ? err.message : t('common.errorGeneric'));
    }
  };

  const handleAddRecord = async () => {
    if (!activeTwinId || !newRecLabel.trim()) return;
    try {
      const num = newRecValue.trim() !== '' && Number.isFinite(Number(newRecValue)) ? Number(newRecValue) : null;
      const res = await apiFetch<{ item: (typeof records)[number] }>(
        `/api/twin/profiles/${encodeURIComponent(activeTwinId)}/records`,
        {
          method: 'POST',
          body: JSON.stringify({
            record_type: 'biomarker',
            label: newRecLabel.trim(),
            numeric_value: num,
            value_text: num === null ? newRecValue.trim() || null : null,
            unit: newRecUnit.trim() || null,
          }),
        }
      );
      setRecords((prev) => [res.item, ...prev]);
      setNewRecLabel('');
      setNewRecValue('');
      setNewRecUnit('');
    } catch (err) {
      setTwinStatus(err instanceof Error ? err.message : t('common.errorGeneric'));
    }
  };

  const handleDeleteRecord = async (recordId: string) => {
    if (!activeTwinId) return;
    try {
      await apiFetch(`/api/twin/profiles/${encodeURIComponent(activeTwinId)}/records/${encodeURIComponent(recordId)}`, {
        method: 'DELETE',
      });
      setRecords((prev) => prev.filter((r) => r.id !== recordId));
    } catch {
      // ignore
    }
  };

  const organLoads = [
    {
      name: {
        uz: 'Pankreas (Metabolik)',
        en: 'Pancreas (Metabolic)',
        ru: 'Поджелудочная железа (метаболизм)',
      },
      pct: Math.min(95, Math.max(20, Math.round(55 - metrics.steps / 300 + metrics.stress * 4))),
    },
    {
      name: {
        uz: 'Yurak-qon tomir',
        en: 'Cardiovascular',
        ru: 'Сердечно-сосудистая система',
      },
      pct: Math.min(95, Math.max(18, Math.round(48 - metrics.sleepHours * 2 + metrics.stress * 6))),
    },
    {
      name: {
        uz: 'Buyraklar (Gidratatsiya)',
        en: 'Kidneys (Hydration)',
        ru: 'Почки (гидратация)',
      },
      pct: Math.min(95, Math.max(15, Math.round(78 - metrics.waterLiters * 18))),
    },
    {
      name: {
        uz: 'Nerv tizimi',
        en: 'Nervous System',
        ru: 'Нервная система',
      },
      pct: Math.min(95, Math.max(15, Math.round(68 - metrics.sleepHours * 5 + metrics.stress * 5))),
    },
  ];

  const sleepUnit = locale === 'uz' ? ' soat' : locale === 'ru' ? ' ч' : 'h';

  return (
    <div className="flex-1 p-4 max-w-[1440px] w-full mx-auto flex flex-col gap-4">
      <div className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[20px] font-bold text-app-text">
            {pick({
              uz: 'Inson Egizagi (Shaxsiy Profil)',
              en: 'Personal Human Twin',
              ru: 'Личный цифровой двойник',
            })}
          </h1>
          <p className="text-xs text-app-text-muted">
            {pick({
              uz: 'Shaxsiy kuzatuv yozuvlari ommaviy kasalliklar bazasidan to‘liq ajratilgan va faqat profil egasiga ko‘rinadi.',
              en: 'Personal twin records are strictly isolated from the public disease knowledge base and visible only to the authenticated owner.',
              ru: 'Личные записи строго изолированы от публичной базы заболеваний и доступны только владельцу профиля.',
            })}
          </p>
        </div>
        {!session && onOpenAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-app-surface border border-app-border-active text-xs font-semibold text-cyan-accent hover:bg-app-surface-high shrink-0"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>
              {pick({
                uz: 'Server profiliga kirish',
                en: 'Sign in for private sync',
                ru: 'Войти для личного профиля',
              })}
            </span>
          </button>
        )}
      </div>

      {session ? (
        <div className="rounded-md bg-app-surface-low border border-cyan-accent/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-cyan-accent flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>
                {pick({
                  uz: `Shaxsiy izolyatsiya qilingan egizak (${session.email})`,
                  en: `Owner-isolated Twin Profiles (${session.email})`,
                  ru: `Изолированный профиль двойника (${session.email})`,
                })}
              </span>
            </div>
            {twinStatus && <span className="text-[11px] text-normal-bright">{twinStatus}</span>}
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <input
              type="text"
              value={newTwinName}
              onChange={(e) => setNewTwinName(e.target.value)}
              placeholder={pick({
                uz: 'Yangi egizak profil nomi...',
                en: 'New twin profile label...',
                ru: 'Название нового профиля...',
              })}
              className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text"
            />
            <button
              type="button"
              onClick={handleCreateTwin}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-electric-blue text-[#060E1F] text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('common.create')}</span>
            </button>

            {twins.length > 0 && (
              <select
                value={activeTwinId}
                onChange={(e) => setActiveTwinId(e.target.value)}
                className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text ml-auto"
              >
                {twins.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.display_label}
                  </option>
                ))}
              </select>
            )}
          </div>

          {activeTwinId && (
            <div className="space-y-2.5 pt-2 border-t border-app-border/60">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px_100px_auto] gap-2">
                <input
                  type="text"
                  value={newRecLabel}
                  onChange={(e) => setNewRecLabel(e.target.value)}
                  placeholder={pick({
                    uz: 'Ko‘rsatkich (masalan: HbA1c, Pulse)',
                    en: 'Metric label (e.g., HbA1c)',
                    ru: 'Показатель (например: HbA1c)',
                  })}
                  className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text"
                />
                <input
                  type="text"
                  value={newRecValue}
                  onChange={(e) => setNewRecValue(e.target.value)}
                  placeholder={pick({ uz: 'Qiymat', en: 'Value', ru: 'Значение' })}
                  className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text"
                />
                <input
                  type="text"
                  value={newRecUnit}
                  onChange={(e) => setNewRecUnit(e.target.value)}
                  placeholder={pick({ uz: 'Birlik', en: 'Unit', ru: 'Единица' })}
                  className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text"
                />
                <button
                  type="button"
                  onClick={handleAddRecord}
                  className="px-3 py-1.5 rounded bg-app-surface border border-app-border-active text-xs font-semibold text-cyan-accent"
                >
                  {t('common.add')}
                </button>
              </div>
              {records.length === 0 ? (
                <p className="text-xs text-app-text-muted">
                  {pick({
                    uz: 'Hozircha shaxsiy kuzatuv yozuvlari yo‘q.',
                    en: 'No personal records logged yet.',
                    ru: 'Личные наблюдения пока не добавлены.',
                  })}
                </p>
              ) : (
                <ul className="divide-y divide-app-border/50 text-xs">
                  {records.map((r) => (
                    <li key={r.id} className="py-1.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-app-text">{r.label}</span>{' '}
                        <span className="font-mono text-cyan-accent">
                          {r.numeric_value !== null ? r.numeric_value : r.value_text} {r.unit || ''}
                        </span>
                        <span className="text-[11px] text-app-text-muted ml-2 font-mono">
                          {r.recorded_at}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteRecord(r.id)}
                        className="text-pathology-bright hover:opacity-80"
                        aria-label={t('secondary.deleteLabel')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded bg-app-surface border border-app-border/70 px-3.5 py-2 text-xs text-app-text-muted">
          {pick({
            uz: 'Quyidagi slayderlar faqat brauzerda mahalliy ko‘rish uchun ishlaydi (ommaviy bazaga yozilmaydi). Serverda shaxsiy himoyalangan egizak yaratish uchun tizimga kiring.',
            en: 'The sliders below run as a local browser preview only (never saved to the public KB). Sign in to create a server-isolated Personal Human Twin.',
            ru: 'Ползунки ниже работают только локально в браузере (не сохраняются в публичной базе). Войдите, чтобы создать защищённый серверный профиль.',
          })}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4">
        <div className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col gap-4">
          {[
            {
              key: 'sleepHours',
              label: pick({ uz: 'Uyqu davomiyligi', en: 'Sleep Duration', ru: 'Продолжительность сна' }),
              min: 4,
              max: 10,
              step: 0.5,
              unit: sleepUnit,
            },
            {
              key: 'waterLiters',
              label: pick({ uz: 'Suv isteʼmoli', en: 'Hydration', ru: 'Потребление воды' }),
              min: 0.5,
              max: 4,
              step: 0.1,
              unit: ' L',
            },
            {
              key: 'steps',
              label: pick({ uz: 'Kunlik qadamlar', en: 'Daily Steps', ru: 'Шаги в день' }),
              min: 1000,
              max: 15000,
              step: 500,
              unit: '',
            },
            {
              key: 'stress',
              label: pick({ uz: 'Stress darajasi', en: 'Stress Index', ru: 'Уровень стресса' }),
              min: 1,
              max: 10,
              step: 1,
              unit: '/10',
            },
          ].map((item) => (
            <div key={item.key}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-app-text font-medium">{item.label}</span>
                <span className="font-mono text-app-secondary-text tabular-nums">
                  {metrics[item.key as keyof typeof metrics]}
                  {item.unit}
                </span>
              </div>
              <input
                type="range"
                min={item.min}
                max={item.max}
                step={item.step}
                value={metrics[item.key as keyof typeof metrics]}
                onChange={(e) =>
                  setMetrics((prev: typeof metrics) => ({
                    ...prev,
                    [item.key]: Number(e.target.value),
                  }))
                }
                className="w-full accent-cyan-accent"
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {organLoads.map((org) => {
            const tone =
              org.pct > 70
                ? 'bg-pathology-bright'
                : org.pct > 45
                  ? 'bg-caution-bright'
                  : 'bg-normal-bright';
            const textTone =
              org.pct > 70
                ? 'text-pathology-bright'
                : org.pct > 45
                  ? 'text-caution-bright'
                  : 'text-normal-bright';
            return (
              <div
                key={org.name.en}
                className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-headline text-sm font-semibold text-app-text">
                    {pick(org.name)}
                  </span>
                  <span className={`font-mono text-sm font-semibold tabular-nums ${textTone}`}>
                    {org.pct}%
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-app-surface overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${tone}`}
                    style={{ width: `${org.pct}%` }}
                  />
                </div>
                <span className="text-xs text-app-text-muted">
                  {org.pct > 70
                    ? pick({
                        uz: 'Yuqori fiziologik yuklama',
                        en: 'High physiological load',
                        ru: 'Высокая физиологическая нагрузка',
                      })
                    : org.pct > 45
                      ? pick({
                          uz: "O'rtacha muvozanat",
                          en: 'Moderate balance',
                          ru: 'Умеренный баланс',
                        })
                      : pick({
                          uz: 'Optimal tiklanish',
                          en: 'Optimal recovery',
                          ru: 'Оптимальное восстановление',
                        })}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------------- TA'LIM / EDUCATION QUIZ ---------------- */
export function EducationView({ locale: _locale }: { locale: Locale }) {
  const { pick } = useI18n();
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const q = QUIZ_QUESTIONS[idx];

  const handleAnswer = (optIdx: number) => {
    if (selected !== null) return;
    setSelected(optIdx);
    if (optIdx === q.correctIndex) setScore((s) => s + 1);
  };

  const handleNext = () => {
    if (idx + 1 < QUIZ_QUESTIONS.length) {
      setIdx((i) => i + 1);
      setSelected(null);
    } else {
      setFinished(true);
    }
  };

  const handleReset = () => {
    setIdx(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
  };

  return (
    <div className="flex-1 p-4 max-w-3xl w-full mx-auto flex flex-col gap-4">
      <div className="rounded-md bg-app-surface-low border border-app-border p-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[20px] font-bold text-app-text">
            {pick({
              uz: "Ta'lim va bilimlarni tekshirish",
              en: 'Biomedical Knowledge Check',
              ru: 'Проверка биомедицинских знаний',
            })}
          </h1>
          <p className="text-xs text-app-text-muted">
            {pick({
              uz: 'Anatomiya va endokrinologiya bo‘yicha qisqa klinik test',
              en: 'Short clinical recall check across anatomy and endocrinology',
              ru: 'Короткий тест по анатомии и эндокринологии',
            })}
          </p>
        </div>
        <span className="font-mono text-xs text-app-secondary-text tabular-nums">
          {idx + 1} / {QUIZ_QUESTIONS.length}
        </span>
      </div>

      {finished ? (
        <div className="rounded-md bg-app-surface-low border border-app-border-active p-6 text-center flex flex-col items-center gap-3">
          <div className="font-headline text-2xl font-bold text-app-text tabular-nums">
            {score} / {QUIZ_QUESTIONS.length}
          </div>
          <p className="text-sm text-app-text-muted">
            {pick({
              uz: 'Natijangiz qayd etildi. Qayta urinib bilimlaringizni mustahkamlang.',
              en: 'Quiz complete. Retry anytime to reinforce clinical concepts.',
              ru: 'Тест завершён. Пройдите повторно для закрепления материала.',
            })}
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-electric-blue text-[#060E1F] text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>
              {pick({ uz: 'Qayta boshlash', en: 'Restart Quiz', ru: 'Начать заново' })}
            </span>
          </button>
        </div>
      ) : (
        <div className="rounded-md bg-app-surface-low border border-app-border p-5 flex flex-col gap-4">
          <h2 className="font-headline text-base font-semibold text-app-text leading-snug">
            {pick(q.question)}
          </h2>

          <div className="grid grid-cols-1 gap-2">
            {q.options.map((opt, optIdx) => {
              const isChosen = selected === optIdx;
              const isCorrect = optIdx === q.correctIndex;
              let classes =
                'bg-app-surface border-app-border text-app-text hover:border-app-border-active';
              if (selected !== null) {
                if (isCorrect) classes = 'bg-normal/20 border-normal-bright text-app-text';
                else if (isChosen) classes = 'bg-pathology/20 border-pathology-bright text-app-text';
              }
              return (
                <button
                  key={optIdx}
                  type="button"
                  onClick={() => handleAnswer(optIdx)}
                  className={`p-3 rounded border text-left text-xs font-medium flex items-center justify-between transition-colors ${classes}`}
                >
                  <span>{pick(opt)}</span>
                  {selected !== null && isCorrect && (
                    <CheckCircle2 className="w-4 h-4 text-normal-bright shrink-0" />
                  )}
                  {selected !== null && isChosen && !isCorrect && (
                    <XCircle className="w-4 h-4 text-pathology-bright shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <div className="pt-3 border-t border-app-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-app-text-muted leading-relaxed">
                {pick(q.explanation)}
              </p>
              <button
                type="button"
                onClick={handleNext}
                className="shrink-0 px-4 py-2 rounded bg-electric-blue text-[#060E1F] text-xs font-semibold whitespace-nowrap"
              >
                {idx + 1 < QUIZ_QUESTIONS.length
                  ? pick({ uz: 'Keyingi savol', en: 'Next Question', ru: 'Следующий вопрос' })
                  : pick({ uz: 'Natijani ko‘rish', en: 'See Score', ru: 'Показать результат' })}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- MA'LUMOTLAR / EVIDENCE HUB ---------------- */
interface LiveSourceRecord {
  id: string;
  title: string;
  authors: string | null;
  journal_or_source: string;
  identifier_type: string;
  identifier_value: string | null;
  publication_year: number | null;
  study_type: string | null;
  evidence_quality: string;
  limitations: string | null;
  url: string | null;
  verification_status: string;
}

export function EvidenceView({
  locale: _locale,
  initialFilter = '',
}: {
  locale: Locale;
  initialFilter?: string;
}) {
  const { t, pick, statusLabel } = useI18n();
  const [verif, setVerif] = useState<'all' | 'verified' | 'disputed' | 'outdated' | 'unreviewed'>('all');
  const [query, setQuery] = useState(initialFilter);
  const [records, setRecords] = useState<LiveSourceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (initialFilter) setQuery(initialFilter);
  }, [initialFilter]);

  useEffect(() => {
    const ctrl = new AbortController();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (verif !== 'all') params.set('verification', verif);
    setLoading(true);
    fetch(`/api/sources?${params}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Failed to load sources'))))
      .then((res: { items: LiveSourceRecord[] }) => setRecords(res.items))
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [query, verif]);

  return (
    <div className="flex-1 p-4 max-w-[1440px] w-full mx-auto flex flex-col gap-4">
      <div className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[20px] font-bold text-app-text">
            {pick({
              uz: "Ma'lumotlar va ilmiy dalillar markazi",
              en: 'Evidence & Citation Hub',
              ru: 'Центр научных источников и доказательств',
            })}
          </h1>
          <p className="text-xs text-app-text-muted">
            {pick({
              uz: "SQLite ilmiy manbalar reestridan jonli ma'lumotlar",
              en: 'Live registry of verified peer-reviewed publications, ontologies, and clinical guidelines',
              ru: 'Живой реестр рецензируемых публикаций, онтологий и клинических руководств из SQLite',
            })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={pick({
              uz: 'Manba yoki PMID qidirish...',
              en: 'Search source or PMID...',
              ru: 'Поиск источника или PMID...',
            })}
            className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text placeholder:text-app-text-muted focus:border-app-border-active focus:outline-none w-52"
          />
          <div className="flex items-center gap-1 p-1 rounded bg-app-surface-lowest border border-app-border">
            {(['all', 'verified', 'disputed', 'unreviewed'] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setVerif(id)}
                className={`px-2.5 py-1 rounded-sm text-xs font-semibold font-label whitespace-nowrap ${
                  verif === id
                    ? 'bg-electric-blue text-[#060E1F]'
                    : 'text-app-text-muted hover:text-app-text'
                }`}
              >
                {id === 'all' ? t('common.all') : statusLabel('ver', id)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading && records.length === 0 ? (
        <div className="p-8 text-center text-xs text-app-text-muted">
          {pick({
            uz: 'Ilmiy manbalar yuklanmoqda...',
            en: 'Loading scientific sources...',
            ru: 'Загрузка научных источников...',
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {records.map((rec) => (
            <article
              key={rec.id}
              className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono text-app-secondary-text">
                  {rec.identifier_type}
                  {rec.identifier_value ? `: ${rec.identifier_value}` : ''}
                </span>
                <span
                  className={`font-semibold font-label ${
                    rec.verification_status === 'verified'
                      ? 'text-normal-bright'
                      : rec.verification_status === 'disputed'
                        ? 'text-caution-bright'
                        : 'text-cyan-accent'
                  }`}
                >
                  {statusLabel('ver', rec.verification_status)}
                </span>
              </div>
              <h2 className="font-headline text-sm font-semibold text-app-text">
                {rec.title}
              </h2>
              {rec.limitations && (
                <p className="text-xs text-app-text-muted leading-relaxed">
                  {rec.limitations}
                </p>
              )}
              <div className="mt-auto pt-2 border-t border-app-border/50 flex items-center justify-between text-[11px] text-app-text-muted">
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5 text-app-secondary-text" />
                  {rec.journal_or_source} ({rec.publication_year || t('common.yearMissing')})
                </span>
                {rec.url ? (
                  <a
                    href={rec.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-cyan-accent hover:underline"
                  >
                    <span>{statusLabel('ev', rec.evidence_quality)}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span className="text-app-secondary-text">
                    {statusLabel('ev', rec.evidence_quality)}
                  </span>
                )}
              </div>
            </article>
          ))}
          {records.length === 0 && (
            <div className="col-span-full p-8 text-center text-xs text-app-text-muted rounded-md border border-dashed border-app-border">
              {pick({
                uz: 'Mos ilmiy manba topilmadi.',
                en: 'No matching citations found.',
                ru: 'Подходящие источники не найдены.',
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
