import { useEffect, useMemo, useState } from 'react';
import { Play, Pause, RotateCcw, Info, AlertTriangle, BookOpen, Cpu } from 'lucide-react';
import { Locale } from '../types';
import { DISEASES } from '../data/biomedicalData';

interface SimulationViewProps {
  locale: Locale;
  diseaseId: string;
}

type TimeRange = '4h' | '24h' | '12w';

interface SimulationModelRecord {
  id: string;
  slug: string;
  name_uz: string;
  name_en: string;
  disease_id: string | null;
  scale_chain: string[];
  evidence_status: string;
  methodology_uz: string | null;
  methodology_en: string | null;
  limitations_uz: string | null;
  limitations_en: string | null;
  parameters_json: string[];
}

export function SimulationView({ locale, diseaseId }: SimulationViewProps) {
  const disease = DISEASES[diseaseId] || DISEASES.diabetes;
  const [selectedModelId, setSelectedModelId] = useState<'sim-glucose-insulin' | 'sim-raas-bp'>(
    diseaseId === 'hypertension' ? 'sim-raas-bp' : 'sim-glucose-insulin'
  );
  const [range, setRange] = useState<TimeRange>('4h');
  const [carbIntake, setCarbIntake] = useState(65); // g
  const [sensitivity, setSensitivity] = useState(42); // %
  const [activityLevel, setActivityLevel] = useState(30); // min
  const [medicationActive, setMedicationActive] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [cursorIndex, setCursorIndex] = useState(12);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [simModels, setSimModels] = useState<SimulationModelRecord[]>([]);

  useEffect(() => {
    fetch('/api/simulations/models')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Failed'))))
      .then((d: { items: SimulationModelRecord[] }) => setSimModels(d.items))
      .catch(() => {});
  }, []);

  const activeModel =
    simModels.find((m) => m.id === selectedModelId) ||
    simModels[0] ||
    null;

  const isGlucose = selectedModelId === 'sim-glucose-insulin';
  const totalPoints = 25;

  const series = useMemo(() => {
    const pts: { label: string; glucose: number; insulin: number }[] = [];
    const baseG = disease.simBaselineGlucose;
    const baseI = disease.simBaselineInsulin;
    const medFactor = medicationActive ? 0.72 : 1;
    const sensFactor = 1.35 - (sensitivity / 100) * 0.7;
    const actFactor = 1 - (activityLevel / 120) * 0.28;

    for (let i = 0; i < totalPoints; i++) {
      const t = i / (totalPoints - 1);
      let label = '';
      let g = baseG;
      let ins = baseI;

      if (range === '4h') {
        const mins = Math.round(t * 240);
        label = `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`;
        const spike = Math.sin(Math.pow(t, 0.7) * Math.PI) * (carbIntake / 18) * sensFactor;
        const decay = Math.exp(-t * 1.15);
        g = (baseG * 0.52 + baseG * 0.48 * decay + spike) * medFactor * actFactor;
        ins =
          baseI +
          Math.sin(Math.pow(t, 0.85) * Math.PI) *
            (10 + (sensitivity / 100) * 18) *
            (medicationActive ? 1.18 : 1);
      } else if (range === '24h') {
        const hrs = Math.round(t * 24);
        label = `${String(hrs).padStart(2, '0')}:00`;
        const meals =
          Math.exp(-Math.pow((t - 0.3) * 10, 2)) +
          Math.exp(-Math.pow((t - 0.55) * 9, 2)) +
          Math.exp(-Math.pow((t - 0.8) * 10, 2));
        g =
          (5.4 + (baseG - 5.4) * 0.55 + meals * (carbIntake / 22) * sensFactor) *
          medFactor *
          actFactor;
        ins = baseI * 0.9 + meals * (8 + (sensitivity / 100) * 16);
      } else {
        const week = Math.round(t * 12);
        label = locale === 'uz' ? `${week}-hafta` : `Wk ${week}`;
        const improvement = 1 - t * (medicationActive ? 0.44 : 0.18) * (0.6 + activityLevel / 150);
        g = Math.max(4.9, baseG * improvement * (0.85 + sensFactor * 0.15));
        ins = Math.max(4.0, baseI * (1 + t * (medicationActive ? 0.75 : 0.25)));
      }

      pts.push({
        label,
        glucose: +Math.max(3.6, Math.min(22, g)).toFixed(1),
        insulin: +Math.max(2.0, Math.min(35, ins)).toFixed(1),
      });
    }
    return pts;
  }, [range, carbIntake, sensitivity, activityLevel, medicationActive, disease, locale]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setCursorIndex((prev) => {
        if (prev >= totalPoints - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 180);
    return () => window.clearInterval(id);
  }, [playing]);

  const activeIdx = hoverIndex ?? cursorIndex;
  const activePoint = series[activeIdx] || series[0];

  const width = 760;
  const height = 280;
  const padL = 44;
  const padR = 44;
  const padT = 20;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxG = 22;
  const maxI = 35;

  const xOf = (i: number) => padL + (i / (totalPoints - 1)) * plotW;
  const yG = (val: number) => padT + plotH - (val / maxG) * plotH;
  const yI = (val: number) => padT + plotH - (val / maxI) * plotH;

  const glucosePath = series
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i)} ${yG(p.glucose)}`)
    .join(' ');
  const insulinPath = series
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i)} ${yI(p.insulin)}`)
    .join(' ');

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-4 p-4 max-w-[1920px] w-full mx-auto">
      {/* LEFT MODEL SELECTOR & PARAMETER CONTROLS */}
      <aside className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col gap-4">
        <div className="pb-2.5 border-b border-app-border/60 space-y-2">
          <h2 className="font-headline text-[16px] font-semibold text-app-text">
            {locale === 'uz' ? 'Simulyatsiya modellari' : 'Simulation Models'}
          </h2>
          <div className="grid grid-cols-1 gap-1.5">
            {(
              [
                {
                  id: 'sim-glucose-insulin' as const,
                  titleUz: 'Glyukoza–Insulin Gomeostaz',
                  titleEn: 'Glucose–Insulin Homeostasis',
                  statusUz: 'Ta’limiy model',
                  statusEn: 'Educational model',
                },
                {
                  id: 'sim-raas-bp' as const,
                  titleUz: 'RAAS va Qon Bosimi',
                  titleEn: 'RAAS & Blood Pressure',
                  statusUz: 'Konseptual qolip (kalibrlanmagan)',
                  statusEn: 'Conceptual scaffold',
                },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setSelectedModelId(opt.id);
                }}
                className={`text-left px-3 py-2 rounded border text-xs transition-colors ${
                  selectedModelId === opt.id
                    ? 'bg-electric-blue/15 border-electric-blue text-app-text'
                    : 'bg-app-surface-lowest border-app-border text-app-text-muted hover:text-app-text'
                }`}
              >
                <div className="font-semibold">
                  {locale === 'uz' ? opt.titleUz : opt.titleEn}
                </div>
                <div className="font-mono text-[10px] text-cyan-accent mt-0.5">
                  {locale === 'uz' ? opt.statusUz : opt.statusEn}
                </div>
              </button>
            ))}
          </div>
        </div>

        {isGlucose ? (
          <>
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-app-secondary-text">
                {locale === 'uz' ? "Vaqt oralig'i" : 'Time Horizon'}
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded bg-app-surface-lowest border border-app-border">
                {(
                  [
                    { id: '4h', label: '0h–4h' },
                    { id: '24h', label: '0h–24h' },
                    { id: '12w', label: locale === 'uz' ? '12 hafta' : '12 wks' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRange(opt.id)}
                    className={`py-1.5 rounded-sm text-xs font-semibold font-label transition-colors ${
                      range === opt.id
                        ? 'bg-electric-blue text-[#060E1F]'
                        : 'text-app-text-muted hover:text-app-text'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-app-text font-medium">
                  {locale === 'uz' ? 'Uglevod miqdori' : 'Carb Intake'}
                </span>
                <span className="font-mono text-app-secondary-text tabular-nums">
                  {carbIntake} g
                </span>
              </div>
              <input
                type="range"
                min={15}
                max={120}
                value={carbIntake}
                onChange={(e) => setCarbIntake(Number(e.target.value))}
                className="w-full accent-electric-blue"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-app-text font-medium">
                  {locale === 'uz' ? 'Insulin sezuvchanligi' : 'Insulin Sensitivity'}
                </span>
                <span className="font-mono text-app-secondary-text tabular-nums">
                  {sensitivity}%
                </span>
              </div>
              <input
                type="range"
                min={15}
                max={100}
                value={sensitivity}
                onChange={(e) => setSensitivity(Number(e.target.value))}
                className="w-full accent-cyan-accent"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-app-text font-medium">
                  {locale === 'uz' ? 'Jismoniy faollik' : 'Physical Activity'}
                </span>
                <span className="font-mono text-app-secondary-text tabular-nums">
                  {activityLevel} min
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={90}
                value={activityLevel}
                onChange={(e) => setActivityLevel(Number(e.target.value))}
                className="w-full accent-normal-bright"
              />
            </div>

            <label className="flex items-center justify-between gap-2 p-2.5 rounded bg-app-surface border border-app-border/60 cursor-pointer text-xs">
              <span className="font-medium text-app-text">
                {locale === 'uz' ? 'Terapiya koeffitsienti (simulyatsion)' : 'Therapy Coefficient (simulated)'}
              </span>
              <input
                type="checkbox"
                checked={medicationActive}
                onChange={(e) => setMedicationActive(e.target.checked)}
                className="rounded border-app-border text-electric-blue"
              />
            </label>

            <div className="mt-auto pt-3 border-t border-app-border/60 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (cursorIndex >= totalPoints - 1) setCursorIndex(0);
                  setPlaying((p) => !p);
                }}
                className="flex-1 py-2 px-3 rounded bg-electric-blue text-[#060E1F] text-xs font-semibold font-label flex items-center justify-center gap-1.5"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>
                  {playing
                    ? locale === 'uz'
                      ? 'Pauza'
                      : 'Pause'
                    : locale === 'uz'
                      ? 'Boshlash'
                      : 'Run'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setCarbIntake(65);
                  setSensitivity(42);
                  setActivityLevel(30);
                  setMedicationActive(false);
                  setCursorIndex(12);
                }}
                aria-label={locale === 'uz' ? 'Tiklash' : 'Reset'}
                className="p-2 rounded bg-app-surface border border-app-border text-app-text hover:border-app-border-active"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </>
        ) : (
          <div className="rounded bg-caution/10 border border-caution-bright/40 p-3 text-xs space-y-2">
            <div className="flex items-center gap-1.5 text-caution-bright font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {locale === 'uz' ? 'Parametrlar rejalashtirilgan' : 'Parameters Planned'}
              </span>
            </div>
            <p className="text-app-text-muted leading-relaxed">
              {locale === 'uz'
                ? 'Ushbu model uchun kalibrlangan differensial tenglamalar hali kiritilmagan. Tasdiqlanmagan raqamli simulyatsiya ko‘rsatilmaydi.'
                : 'Calibrated differential equations for RAAS are not yet loaded. No fabricated numerical output is rendered.'}
            </p>
            <ul className="space-y-1 font-mono text-[11px] text-app-secondary-text list-disc list-inside">
              {(activeModel?.parameters_json || ['Natriy iste’moli', 'Renin faolligi', 'Tomir qarshiligi']).map(
                (p) => (
                  <li key={p}>{p}</li>
                )
              )}
            </ul>
          </div>
        )}
      </aside>

      {/* MAIN STAGE */}
      <main className="rounded-md bg-app-surface-lowest border border-app-border p-5 flex flex-col gap-5 min-w-0">
        {isGlucose ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-app-border/60 pb-3">
              <div>
                <h1 className="font-headline text-[20px] font-bold text-app-text">
                  {locale === 'uz'
                    ? 'Glyukoza–Insulin dinamik simulyatsiyasi'
                    : 'Glucose–Insulin Dynamics Simulation'}
                </h1>
                <p className="text-xs text-app-text-muted">
                  {locale === 'uz'
                    ? 'Ta’limiy-analitik model (individual klinik kalibrlashsiz) — vaqt nuqtalarini tekshirish uchun egri chiziq ustida harakatlaning'
                    : 'Educational analytical model (uncalibrated for clinical dosing) — hover along the dual-axis chart'}
                </p>
              </div>
              <div className="flex items-center gap-5 font-mono text-sm tabular-nums">
                <div>
                  <div className="text-[11px] text-app-text-muted font-body">
                    {locale === 'uz' ? 'Glyukoza' : 'Glucose'} ({activePoint.label})
                  </div>
                  <div className="text-pathology-bright font-semibold">
                    {activePoint.glucose} <span className="text-xs">mmol/L</span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-app-text-muted font-body">Insulin</div>
                  <div className="text-cyan-accent font-semibold">
                    {activePoint.insulin} <span className="text-xs">µIU/mL</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="w-full h-auto min-w-[540px] cursor-crosshair"
                onMouseLeave={() => setHoverIndex(null)}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * width;
                  const idx = Math.round(((relX - padL) / plotW) * (totalPoints - 1));
                  setHoverIndex(Math.max(0, Math.min(totalPoints - 1, idx)));
                }}
              >
                {[0, 5, 10, 15, 20].map((v) => (
                  <g key={v}>
                    <line
                      x1={padL}
                      y1={yG(v)}
                      x2={width - padR}
                      y2={yG(v)}
                      stroke="rgba(30, 77, 140, 0.3)"
                      strokeDasharray="3 4"
                    />
                    <text x={padL - 8} y={yG(v) + 4} textAnchor="end" className="fill-[#FF4D5E] font-mono text-[10px]">
                      {v}
                    </text>
                  </g>
                ))}
                {[0, 10, 20, 30].map((v) => (
                  <text key={v} x={width - padR + 8} y={yI(v) + 4} textAnchor="start" className="fill-[#00D2FD] font-mono text-[10px]">
                    {v}
                  </text>
                ))}
                <rect x={padL} y={yG(7.8)} width={plotW} height={yG(3.9) - yG(7.8)} fill="rgba(34, 197, 94, 0.08)" />
                <path d={glucosePath} fill="none" stroke="#FF4D5E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d={insulinPath} fill="none" stroke="#00D2FD" strokeWidth="2.2" strokeDasharray="5 3" strokeLinecap="round" strokeLinejoin="round" />
                <line x1={xOf(activeIdx)} y1={padT} x2={xOf(activeIdx)} y2={padT + plotH} stroke="rgba(219, 226, 250, 0.35)" strokeWidth="1" />
                <circle cx={xOf(activeIdx)} cy={yG(activePoint.glucose)} r="4.5" fill="#FF4D5E" />
                <circle cx={xOf(activeIdx)} cy={yI(activePoint.insulin)} r="4" fill="#00D2FD" />
                {[0, 6, 12, 18, 24].map((i) => (
                  <text key={i} x={xOf(i)} y={height - 10} textAnchor="middle" className="fill-[#8B91A0] font-mono text-[10px]">
                    {series[i]?.label}
                  </text>
                ))}
              </svg>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-app-border/60">
              <div className="p-3 rounded bg-app-surface-low border border-app-border/60">
                <div className="text-[11px] text-app-text-muted">
                  {locale === 'uz' ? 'Maksimal glyukoza' : 'Peak Glucose'}
                </div>
                <div className="font-mono text-lg font-semibold text-pathology-bright tabular-nums mt-0.5">
                  {Math.max(...series.map((s) => s.glucose)).toFixed(1)}{' '}
                  <span className="text-xs font-normal">mmol/L</span>
                </div>
              </div>
              <div className="p-3 rounded bg-app-surface-low border border-app-border/60">
                <div className="text-[11px] text-app-text-muted">
                  {locale === 'uz' ? 'Yakuniy insulin' : 'End-Window Insulin'}
                </div>
                <div className="font-mono text-lg font-semibold text-cyan-accent tabular-nums mt-0.5">
                  {series[series.length - 1].insulin.toFixed(1)}{' '}
                  <span className="text-xs font-normal">µIU/mL</span>
                </div>
              </div>
              <div className="p-3 rounded bg-app-surface-low border border-app-border/60">
                <div className="text-[11px] text-app-text-muted">
                  {locale === 'uz' ? 'Holat bahosi (ta’limiy)' : 'Glycemic Interpretation'}
                </div>
                <div
                  className={`font-label text-sm font-semibold mt-1 ${
                    activePoint.glucose > 11
                      ? 'text-pathology-bright'
                      : activePoint.glucose > 7.8
                        ? 'text-caution-bright'
                        : 'text-normal-bright'
                  }`}
                >
                  {activePoint.glucose > 11
                    ? locale === 'uz'
                      ? 'Giperglikemiya'
                      : 'Hyperglycemia'
                    : activePoint.glucose > 7.8
                      ? locale === 'uz'
                        ? 'Chegaraviy yuqori'
                        : 'Elevated Range'
                      : locale === 'uz'
                        ? 'Maqsadli meʼyor'
                        : 'Target Range'}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <div className="border-b border-app-border/60 pb-3">
              <h1 className="font-headline text-[20px] font-bold text-app-text">
                {locale === 'uz'
                  ? 'RAAS va Qon Bosimi Modeli (Konseptual qolip)'
                  : 'RAAS & Blood Pressure Model (Conceptual Scaffold)'}
              </h1>
              <p className="text-xs text-app-text-muted mt-1">
                {locale === 'uz'
                  ? 'Status: Rejalashtirilgan / Eksperimental. Buyrak–yurak–tomir o‘qidagi mexanizmlar xaritasi; raqamli tenglamalar keyingi bosqichda tasdiqlangan fiziologik ma’lumotlar bilan kalibrlanadi.'
                  : 'Status: Planned / Experimental. Biological linkage scaffold connecting renal-vascular mechanisms to blood pressure; calibrated equations are deferred to the next validation phase.'}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {[
                {
                  step: '1. Molekulyar signal',
                  detail:
                    'Renin → Angiotenzinogen → Angiotenzin I → ACE → Angiotenzin II → Aldosteron',
                },
                {
                  step: '2. Hujayra va to‘qima',
                  detail:
                    'Jukstaglomerulyar apparat, tomir silliq mushaklari vazokonstriksiyasi, buyrak kanalchalarida Na⁺ reabsorbsiyasi',
                },
                {
                  step: '3. Organ va tizim natijasi',
                  detail:
                    'Periferik qarshilik va aylanma hajm ortishi → Arterial bosim (mmHg) o‘zgarishi',
                },
              ].map((card) => (
                <div key={card.step} className="rounded bg-app-surface-low border border-app-border p-3 space-y-1">
                  <div className="font-mono text-[11px] text-cyan-accent font-semibold">
                    {card.step}
                  </div>
                  <p className="text-app-text-muted leading-relaxed">{card.detail}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SCIENTIFIC DOCUMENTATION PANEL (MATH BASIS, ENGINE, SOURCES, VALIDATION STATUS) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="rounded bg-app-surface-low border border-app-border p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-app-text">
              <Cpu className="w-3.5 h-3.5 text-cyan-accent" />
              <span>
                {locale === 'uz'
                  ? 'Matematik asos va hisoblash dvigateli'
                  : 'Mathematical Basis & Engine'}
              </span>
            </div>
            {isGlucose ? (
              <div className="space-y-1 text-app-text-muted leading-relaxed">
                <p className="font-mono text-[11px] text-app-secondary-text">
                  4h: G(t) = (0.52·G₀ + 0.48·G₀·e^(-1.15t) + sin(t^0.7·π)·(C/18)·S) · M · A
                </p>
                <p>
                  {locale === 'uz'
                    ? 'Hisoblash dvigateli: Brauzer ichidagi deterministik yopiq-shaklli (closed-form) algebraik hisoblash; tashqi API yoki tasodifiy AI generatsiyasi ishlatilmaydi. Chegaralar: G ∈ [3.6, 22.0] mmol/L, I ∈ [2.0, 35.0] µIU/mL.'
                    : 'Engine: Deterministic client-side closed-form algebraic evaluation (no external API or stochastic generation). Clamped to G ∈ [3.6, 22.0] mmol/L, I ∈ [2.0, 35.0] µIU/mL.'}
                </p>
              </div>
            ) : (
              <p className="text-app-text-muted leading-relaxed">
                {locale === 'uz'
                  ? 'Hozircha faqat konseptual shkala bog‘lanishi mavjud. Tasdiqlanmagan differensial tenglamalar sun’iy ravishda yozilmagan.'
                  : 'Conceptual scale mapping only. Uncalibrated differential equations have intentionally not been fabricated.'}
              </p>
            )}
          </div>

          <div className="rounded bg-app-surface-low border border-app-border p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-app-text">
              <BookOpen className="w-3.5 h-3.5 text-cyan-accent" />
              <span>
                {locale === 'uz'
                  ? 'Ilmiy manba va validatsiya holati'
                  : 'Scientific Basis & Validation Status'}
              </span>
            </div>
            <p className="text-app-text-muted leading-relaxed">
              {isGlucose
                ? locale === 'uz'
                  ? 'Konseptual ilhom: Bergman Minimal Model (1979) glikemik fiziologiya tamoyillari. Validatsiya holati: educational_model (klinik sinovda kalibrlanmagan, individuallashtirilmagan).'
                  : 'Conceptual basis: Bergman Minimal Model glycemic physiology concepts. Validation status: educational_model (not clinically calibrated or patient-validated).'
                : locale === 'uz'
                  ? 'Validatsiya holati: experimental / scaffold (yetarli kalibrlangan tenglamalar yuklanmagan).'
                  : 'Validation status: experimental / scaffold (calibrated parameter sets pending).'}
            </p>
          </div>
        </div>

        {/* EXPLICIT BIOLOGICAL SCALE CHAIN & LIMITATION DISCLAIMER */}
        <div className="rounded bg-caution/10 border border-caution-bright/35 p-3 space-y-1.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-cyan-accent inline-flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0" />
              {(activeModel?.scale_chain?.length
                ? activeModel.scale_chain
                : ['Molekula', 'Hujayra', 'To‘qima', 'Organ', 'Organ tizimi', 'Butun organizm']
              ).join(' → ')}
            </span>
            <span className="text-[10px] font-mono text-caution-bright">
              {activeModel?.evidence_status || (isGlucose ? 'educational_model' : 'experimental')}
            </span>
          </div>
          <p className="text-app-text-muted leading-relaxed">
            {locale === 'uz'
              ? activeModel?.limitations_uz ||
                "Bu simulyatsiya ilmiy-ta'limiy model bo'lib, klinik tashxis yoki shaxsiy davolash tavsiyasi sifatida ishlatilmaydi."
              : activeModel?.limitations_en ||
                'This educational mathematical model is not a clinical diagnosis or personalized treatment recommendation.'}
          </p>
        </div>
      </main>
    </div>
  );
}
