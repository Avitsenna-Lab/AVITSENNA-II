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
import type { AdminUserSession } from './admin/AdminAuthGate';

/* ---------------- TAHLIL / LAB ANALYSIS ---------------- */
export function AnalysisView({ locale }: { locale: Locale }) {
  const [glucose, setGlucose] = useState(16.7);
  const [hba1c, setHba1c] = useState(9.2);
  const [egfr, setEgfr] = useState(74);
  const [systolic, setSystolic] = useState(138);

  const items = [
    {
      name: locale === 'uz' ? 'Glyukoza (och qorin)' : 'Fasting Glucose',
      value: glucose,
      unit: 'mmol/L',
      ref: '3.9 – 5.5',
      status: glucose >= 11.1 ? 'pathology' : glucose >= 5.6 ? 'caution' : 'normal',
      label:
        glucose >= 11.1
          ? locale === 'uz'
            ? 'Yuqori xavf'
            : 'High'
          : glucose >= 5.6
            ? locale === 'uz'
              ? 'Chegaraviy'
              : 'Elevated'
            : locale === 'uz'
              ? 'Normal'
              : 'Normal',
    },
    {
      name: 'HbA1c',
      value: hba1c,
      unit: '%',
      ref: '< 5.7',
      status: hba1c >= 6.5 ? 'pathology' : hba1c >= 5.7 ? 'caution' : 'normal',
      label:
        hba1c >= 6.5
          ? locale === 'uz'
            ? 'Diabet mezoni'
            : 'Diabetes range'
          : hba1c >= 5.7
            ? locale === 'uz'
              ? 'Prediabet'
              : 'Prediabetes'
            : locale === 'uz'
              ? 'Normal'
              : 'Normal',
    },
    {
      name: 'eGFR (Buyrak)',
      value: egfr,
      unit: 'mL/min',
      ref: '≥ 90',
      status: egfr < 45 ? 'pathology' : egfr < 90 ? 'caution' : 'normal',
      label:
        egfr < 45
          ? locale === 'uz'
            ? 'Pasaygan'
            : 'Reduced'
          : egfr < 90
            ? locale === 'uz'
              ? 'Kuzatuv'
              : 'Mild decline'
            : locale === 'uz'
              ? 'Normal'
              : 'Optimal',
    },
    {
      name: locale === 'uz' ? 'Sistolik qon bosimi' : 'Systolic BP',
      value: systolic,
      unit: 'mmHg',
      ref: '< 120',
      status: systolic >= 140 ? 'pathology' : systolic >= 120 ? 'caution' : 'normal',
      label:
        systolic >= 140
          ? locale === 'uz'
            ? 'Gipertenziya'
            : 'High BP'
          : systolic >= 120
            ? locale === 'uz'
              ? 'Oshgan'
              : 'Elevated'
            : locale === 'uz'
              ? 'Normal'
              : 'Normal',
    },
  ] as const;

  return (
    <div className="flex-1 p-4 max-w-[1440px] w-full mx-auto flex flex-col gap-4">
      <div className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-headline text-[20px] font-bold text-app-text">
            {locale === 'uz' ? 'Laboratoriya tahlili kalkulyatori' : 'Lab Biomarker Analyzer'}
          </h1>
          <p className="text-xs text-app-text-muted">
            {locale === 'uz'
              ? "Asosiy biomarker qiymatlarini kiriting va WHO me'yorlari bilan taqqoslang"
              : 'Adjust biomarker measurements to evaluate against WHO clinical thresholds'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4">
        <div className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col gap-4">
          {[
            { label: 'Glyukoza (mmol/L)', val: glucose, set: setGlucose, min: 3, max: 22, step: 0.1 },
            { label: 'HbA1c (%)', val: hba1c, set: setHba1c, min: 4, max: 14, step: 0.1 },
            { label: 'eGFR (mL/min)', val: egfr, set: setEgfr, min: 15, max: 120, step: 1 },
            { label: locale === 'uz' ? 'Qon bosimi (mmHg)' : 'Systolic BP (mmHg)', val: systolic, set: setSystolic, min: 90, max: 200, step: 1 },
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
                    {locale === 'uz' ? 'Biomarker' : 'Biomarker'}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {locale === 'uz' ? 'Qiymat' : 'Value'}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {locale === 'uz' ? "Me'yor" : 'Reference'}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {locale === 'uz' ? 'Holat' : 'Status'}
                  </th>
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
      setTwinStatus(locale === 'uz' ? 'Shaxsiy egizak profili yaratildi.' : 'Twin profile created.');
    } catch (err) {
      setTwinStatus(err instanceof Error ? err.message : 'Error');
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
      setTwinStatus(err instanceof Error ? err.message : 'Error');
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
      name: { uz: 'Pankreas (Metabolik)', en: 'Pancreas (Metabolic)' },
      pct: Math.min(95, Math.max(20, Math.round(55 - metrics.steps / 300 + metrics.stress * 4))),
    },
    {
      name: { uz: 'Yurak-qon tomir', en: 'Cardiovascular' },
      pct: Math.min(95, Math.max(18, Math.round(48 - metrics.sleepHours * 2 + metrics.stress * 6))),
    },
    {
      name: { uz: 'Buyraklar (Gidratatsiya)', en: 'Kidneys (Hydration)' },
      pct: Math.min(95, Math.max(15, Math.round(78 - metrics.waterLiters * 18))),
    },
    {
      name: { uz: 'Nerv tizimi', en: 'Nervous System' },
      pct: Math.min(95, Math.max(15, Math.round(68 - metrics.sleepHours * 5 + metrics.stress * 5))),
    },
  ];

  return (
    <div className="flex-1 p-4 max-w-[1440px] w-full mx-auto flex flex-col gap-4">
      <div className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[20px] font-bold text-app-text">
            {locale === 'uz' ? 'Inson Egizagi (Shaxsiy Profil)' : 'Personal Human Twin'}
          </h1>
          <p className="text-xs text-app-text-muted">
            {locale === 'uz'
              ? "Shaxsiy kuzatuv yozuvlari ommaviy kasalliklar bazasidan to‘liq ajratilgan va faqat profil egasiga ko‘rinadi."
              : 'Personal twin records are strictly isolated from the public disease knowledge base and visible only to the authenticated owner.'}
          </p>
        </div>
        {!session && onOpenAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-app-surface border border-app-border-active text-xs font-semibold text-cyan-accent hover:bg-app-surface-high shrink-0"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{locale === 'uz' ? 'Server profiliga kirish' : 'Sign in for private sync'}</span>
          </button>
        )}
      </div>

      {/* AUTHENTICATED ISOLATED SERVER PROFILES */}
      {session ? (
        <div className="rounded-md bg-app-surface-low border border-cyan-accent/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-cyan-accent flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>
                {locale === 'uz'
                  ? `Shaxsiy izolyatsiya qilingan egizak (${session.email})`
                  : `Owner-isolated Twin Profiles (${session.email})`}
              </span>
            </div>
            {twinStatus && <span className="text-[11px] text-normal-bright">{twinStatus}</span>}
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <input
              type="text"
              value={newTwinName}
              onChange={(e) => setNewTwinName(e.target.value)}
              placeholder={locale === 'uz' ? 'Yangi egizak profil nomi...' : 'New twin profile label...'}
              className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text"
            />
            <button
              type="button"
              onClick={handleCreateTwin}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-electric-blue text-[#060E1F] text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{locale === 'uz' ? 'Yaratish' : 'Create'}</span>
            </button>

            {twins.length > 0 && (
              <select
                value={activeTwinId}
                onChange={(e) => setActiveTwinId(e.target.value)}
                className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text ml-auto"
              >
                {twins.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.display_label}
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
                  placeholder={locale === 'uz' ? 'Ko‘rsatkich (masalan: HbA1c, Pulse)' : 'Metric label (e.g., HbA1c)'}
                  className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text"
                />
                <input
                  type="text"
                  value={newRecValue}
                  onChange={(e) => setNewRecValue(e.target.value)}
                  placeholder={locale === 'uz' ? 'Qiymat' : 'Value'}
                  className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text"
                />
                <input
                  type="text"
                  value={newRecUnit}
                  onChange={(e) => setNewRecUnit(e.target.value)}
                  placeholder={locale === 'uz' ? 'Birlik' : 'Unit'}
                  className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text"
                />
                <button
                  type="button"
                  onClick={handleAddRecord}
                  className="px-3 py-1.5 rounded bg-app-surface border border-app-border-active text-xs font-semibold text-cyan-accent"
                >
                  {locale === 'uz' ? 'Qo‘shish' : 'Log'}
                </button>
              </div>
              {records.length === 0 ? (
                <p className="text-xs text-app-text-muted">
                  {locale === 'uz' ? 'Hozircha shaxsiy kuzatuv yozuvlari yo‘q.' : 'No personal records logged yet.'}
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
                        <span className="text-[11px] text-app-text-muted ml-2 font-mono">{r.recorded_at}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteRecord(r.id)}
                        className="text-pathology-bright hover:opacity-80"
                        aria-label="Delete"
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
          {locale === 'uz'
            ? "Quyidagi slayderlar faqat brauzerda mahalliy ko‘rish uchun ishlaydi (ommaviy bazaga yozilmaydi). Serverda shaxsiy himoyalangan egizak yaratish uchun tizimga kiring."
            : 'The sliders below run as a local browser preview only (never saved to the public KB). Sign in to create a server-isolated Personal Human Twin.'}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4">
        <div className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col gap-4">
          {[
            { key: 'sleepHours', label: locale === 'uz' ? 'Uyqu davomiyligi' : 'Sleep Duration', min: 4, max: 10, step: 0.5, unit: 'h' },
            { key: 'waterLiters', label: locale === 'uz' ? 'Suv isteʼmoli' : 'Hydration', min: 0.5, max: 4, step: 0.1, unit: 'L' },
            { key: 'steps', label: locale === 'uz' ? 'Kunlik qadamlar' : 'Daily Steps', min: 1000, max: 15000, step: 500, unit: '' },
            { key: 'stress', label: locale === 'uz' ? 'Stress darajasi' : 'Stress Index', min: 1, max: 10, step: 1, unit: '/10' },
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
                    {org.name[locale]}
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
                    ? locale === 'uz'
                      ? 'Yuqori fiziologik yuklama'
                      : 'High physiological load'
                    : org.pct > 45
                      ? locale === 'uz'
                        ? "O'rtacha muvozanat"
                        : 'Moderate balance'
                      : locale === 'uz'
                        ? 'Optimal tiklanish'
                        : 'Optimal recovery'}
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
export function EducationView({ locale }: { locale: Locale }) {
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
            {locale === 'uz' ? "Ta'lim va bilimlarni tekshirish" : 'Biomedical Knowledge Check'}
          </h1>
          <p className="text-xs text-app-text-muted">
            {locale === 'uz'
              ? 'Anatomiya va endokrinologiya bo‘yicha qisqa klinik test'
              : 'Short clinical recall check across anatomy and endocrinology'}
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
            {locale === 'uz'
              ? 'Natijangiz qayd etildi. Qayta urinib bilimlaringizni mustahkamlang.'
              : 'Quiz complete. Retry anytime to reinforce clinical concepts.'}
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-electric-blue text-[#060E1F] text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{locale === 'uz' ? 'Qayta boshlash' : 'Restart Quiz'}</span>
          </button>
        </div>
      ) : (
        <div className="rounded-md bg-app-surface-low border border-app-border p-5 flex flex-col gap-4">
          <h2 className="font-headline text-base font-semibold text-app-text leading-snug">
            {q.question[locale]}
          </h2>

          <div className="grid grid-cols-1 gap-2">
            {q.options.map((opt, optIdx) => {
              const isChosen = selected === optIdx;
              const isCorrect = optIdx === q.correctIndex;
              let classes =
                'bg-app-surface border-app-border text-app-text hover:border-app-border-active';
              if (selected !== null) {
                if (isCorrect)
                  classes = 'bg-normal/20 border-normal-bright text-app-text';
                else if (isChosen)
                  classes = 'bg-pathology/20 border-pathology-bright text-app-text';
              }
              return (
                <button
                  key={optIdx}
                  type="button"
                  onClick={() => handleAnswer(optIdx)}
                  className={`p-3 rounded border text-left text-xs font-medium flex items-center justify-between transition-colors ${classes}`}
                >
                  <span>{opt[locale]}</span>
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
                {q.explanation[locale]}
              </p>
              <button
                type="button"
                onClick={handleNext}
                className="shrink-0 px-4 py-2 rounded bg-electric-blue text-[#060E1F] text-xs font-semibold whitespace-nowrap"
              >
                {idx + 1 < QUIZ_QUESTIONS.length
                  ? locale === 'uz'
                    ? 'Keyingi savol'
                    : 'Next Question'
                  : locale === 'uz'
                    ? 'Natijani ko‘rish'
                    : 'See Score'}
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
  locale,
  initialFilter = '',
}: {
  locale: Locale;
  initialFilter?: string;
}) {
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
            {locale === 'uz' ? "Ma'lumotlar va ilmiy dalillar markazi" : 'Evidence & Citation Hub'}
          </h1>
          <p className="text-xs text-app-text-muted">
            {locale === 'uz'
              ? "SQLite ilmiy manbalar reestridan jonli ma'lumotlar"
              : 'Live registry of verified peer-reviewed publications, ontologies, and clinical guidelines'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={locale === 'uz' ? 'Manba yoki PMID qidirish...' : 'Search source or PMID...'}
            className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text placeholder:text-app-text-muted focus:border-app-border-active focus:outline-none w-52"
          />
          <div className="flex items-center gap-1 p-1 rounded bg-app-surface-lowest border border-app-border">
            {(
              [
                { id: 'all', uz: 'Barchasi', en: 'All' },
                { id: 'verified', uz: 'Tasdiqlangan', en: 'Verified' },
                { id: 'disputed', uz: 'Bahsli', en: 'Disputed' },
                { id: 'unreviewed', uz: 'Ko‘rilmagan', en: 'Unreviewed' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setVerif(btn.id)}
                className={`px-2.5 py-1 rounded-sm text-xs font-semibold font-label whitespace-nowrap ${
                  verif === btn.id
                    ? 'bg-electric-blue text-[#060E1F]'
                    : 'text-app-text-muted hover:text-app-text'
                }`}
              >
                {btn[locale]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading && records.length === 0 ? (
        <div className="p-8 text-center text-xs text-app-text-muted">
          {locale === 'uz' ? 'Ilmiy manbalar yuklanmoqda...' : 'Loading scientific sources...'}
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
                  {rec.identifier_type}{rec.identifier_value ? `: ${rec.identifier_value}` : ''}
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
                  {rec.verification_status}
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
                  {rec.journal_or_source} ({rec.publication_year || 'n.d.'})
                </span>
                {rec.url ? (
                  <a
                    href={rec.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-cyan-accent hover:underline"
                  >
                    <span>{rec.evidence_quality}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span className="text-app-secondary-text">{rec.evidence_quality}</span>
                )}
              </div>
            </article>
          ))}
          {records.length === 0 && (
            <div className="col-span-full p-8 text-center text-xs text-app-text-muted rounded-md border border-dashed border-app-border">
              {locale === 'uz' ? 'Mos ilmiy manba topilmadi.' : 'No matching citations found.'}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

