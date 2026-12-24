import { useState } from 'react';
import {
  Droplet,
  AlertTriangle,
  FlaskConical,
  Activity,
  Radar,
  Scan,
  Play,
  Check,
  X,
  ArrowRight,
  Bookmark,
} from 'lucide-react';
import { Locale } from '../types';
import {
  DIAGNOSTIC_PANELS,
  DISEASES,
  DISEASE_CATEGORIES,
  ORGANS,
} from '../data/biomedicalData';
import { ASSETS } from '../data/assets';
import { SafeImage } from './SafeImage';

interface DiseasesViewProps {
  locale: Locale;
  selectedDiseaseId: string;
  onSelectDisease: (id: string) => void;
  onOpenSimulation: (diseaseId: string) => void;
  onOpenEvidence: () => void;
  bookmarks: string[];
  onToggleBookmark: (label: string) => void;
}

type DiseaseTab = 'overview' | 'symptoms' | 'causes' | 'treatment';
type SimRange = 'short' | 'medium' | 'long';

const DIAGNOSTIC_ITEMS = [
  { id: 'blood', icon: Droplet },
  { id: 'urine', icon: FlaskConical },
  { id: 'gtt', icon: Activity },
  { id: 'ultrasound', icon: Radar },
  { id: 'imaging', icon: Scan },
] as const;

export function DiseasesView({
  locale,
  selectedDiseaseId,
  onSelectDisease,
  onOpenSimulation,
  onOpenEvidence,
  bookmarks,
  onToggleBookmark,
}: DiseasesViewProps) {
  const disease = DISEASES[selectedDiseaseId] || DISEASES.diabetes;
  const primaryOrgan = ORGANS[disease.primaryOrganId] || ORGANS.pancreas;
  const [activeTab, setActiveTab] = useState<DiseaseTab>('overview');
  const [simRange, setSimRange] = useState<SimRange>('short');
  const [activeDiagId, setActiveDiagId] = useState<string | null>(null);
  const [fullInfoOpen, setFullInfoOpen] = useState(false);

  const badgeClass =
    disease.badgeVariant === 'pathology'
      ? 'bg-pathology text-on-pathology'
      : disease.badgeVariant === 'caution'
        ? 'bg-caution text-on-caution'
        : 'bg-normal text-on-normal';

  const simReadout =
    simRange === 'short'
      ? {
          span: '0h – 4h',
          glucose: disease.simBaselineGlucose.toFixed(1),
          insulin: disease.simBaselineInsulin.toFixed(1),
        }
      : simRange === 'medium'
        ? {
            span: '0h – 24h',
            glucose: (disease.simBaselineGlucose * 0.78).toFixed(1),
            insulin: (disease.simBaselineInsulin * 1.45).toFixed(1),
          }
        : {
            span: '12 hafta',
            glucose: (disease.simBaselineGlucose * 0.56).toFixed(1),
            insulin: (disease.simBaselineInsulin * 1.85).toFixed(1),
          };

  const bookmarkKey = `${disease.name[locale]} (${disease.latinName})`;
  const isBookmarked = bookmarks.includes(bookmarkKey);
  const activeDiag = activeDiagId ? DIAGNOSTIC_PANELS[activeDiagId] : null;

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-[220px_360px_1fr_320px] gap-3 p-4 max-w-[1920px] w-full mx-auto">
      {/* LEFT SIDEBAR: DISEASE CATEGORIES */}
      <aside className="rounded-md bg-app-surface-low border border-app-border p-3 flex flex-col gap-3">
        <h2 className="font-headline text-[15px] font-semibold text-app-text pb-2 border-b border-app-border/60">
          {locale === 'uz' ? 'Kasallik toifalari' : 'Disease Categories'}
        </h2>
        <nav
          aria-label={locale === 'uz' ? 'Kasallik toifalari' : 'Disease categories'}
          className="flex flex-col gap-1"
        >
          {DISEASE_CATEGORIES.map((cat) => {
            const active = disease.categoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-current={active ? 'true' : undefined}
                onClick={() => {
                  onSelectDisease(cat.diseaseId);
                  setActiveTab('overview');
                }}
                className={`px-2.5 py-1.5 rounded text-left text-xs transition-colors ${
                  active
                    ? 'bg-app-surface-high border border-app-border-active font-semibold font-label text-app-text'
                    : 'border border-transparent text-app-text-muted hover:bg-app-surface hover:text-app-text'
                }`}
              >
                {cat.name[locale]}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto pt-3 border-t border-app-border/60 flex flex-col gap-1.5">
          <div className="font-label text-xs font-semibold text-app-text-muted">
            {locale === 'uz' ? "Ta'sir ko'rsatkichlari" : 'Impact Legend'}
          </div>
          <div className="flex items-center gap-2 text-xs text-app-text-muted">
            <span className="w-2.5 h-2.5 rounded-full bg-pathology-bright shrink-0" />
            <span>
              {locale === 'uz'
                ? "To'g'ridan-to'g'ri patologik"
                : 'Direct pathological'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-app-text-muted">
            <span className="w-2.5 h-2.5 rounded-full bg-caution-bright shrink-0" />
            <span>
              {locale === 'uz' ? 'Bilvosita biologik' : 'Indirect biological'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-app-text-muted">
            <span className="w-2.5 h-2.5 rounded-full bg-electric-blue shrink-0" />
            <span>
              {locale === 'uz' ? 'Ikkilamchi asorat' : 'Secondary complication'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-app-text-muted">
            <span className="w-2.5 h-2.5 rounded-full bg-dark-outline shrink-0" />
            <span>
              {locale === 'uz' ? "Noaniq bog'liqlik" : 'Uncertain link'}
            </span>
          </div>
        </div>
      </aside>

      {/* SECOND COLUMN: DISEASE DETAIL CARD */}
      <section className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col gap-3">
        <div className="text-xs text-app-text-muted">
          {locale === 'uz' ? 'Kasalliklar' : 'Diseases'} &gt;{' '}
          {disease.name[locale]} ({disease.latinName})
        </div>

        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-md bg-app-surface border border-pathology-bright/60 flex items-center justify-center text-pathology-bright shrink-0">
            <Droplet className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h1 className="font-headline text-[22px] font-bold text-app-text leading-tight truncate">
                {disease.name[locale]}
              </h1>
              <button
                type="button"
                onClick={() => onToggleBookmark(bookmarkKey)}
                aria-label={locale === 'uz' ? "Xatcho'p" : 'Bookmark'}
                className={
                  isBookmarked
                    ? 'text-cyan-accent'
                    : 'text-app-text-muted hover:text-app-text'
                }
              >
                <Bookmark
                  className="w-4 h-4"
                  fill={isBookmarked ? 'currentColor' : 'none'}
                />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className="text-xs text-app-text-muted">
                {disease.latinName}
              </span>
              <span
                role="status"
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold font-label ${badgeClass}`}
              >
                {disease.badge[locale]}
              </span>
            </div>
          </div>
        </div>

        {/* TABS */}
        <div
          role="tablist"
          aria-label={locale === 'uz' ? "Kasallik bo'limlari" : 'Disease tabs'}
          className="flex items-center gap-1 p-1 rounded bg-app-surface-lowest border border-app-border"
        >
          {(
            [
              { id: 'overview', uz: 'Umumiy', en: 'Overview' },
              { id: 'symptoms', uz: 'Simptomlar', en: 'Symptoms' },
              { id: 'causes', uz: 'Sabablari', en: 'Causes' },
              { id: 'treatment', uz: 'Davolash', en: 'Treatment' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-1.5 px-1.5 rounded-sm text-xs font-semibold font-label transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-electric-blue text-[#060E1F]'
                  : 'text-app-text-muted hover:text-app-text'
              }`}
            >
              {tab[locale]}
            </button>
          ))}
        </div>

        {/* TAB CONTENT */}
        <div className="flex flex-col gap-3 flex-1">
          {activeTab === 'overview' && (
            <>
              <div>
                <h3 className="font-headline text-[13px] font-semibold text-caution-bright mb-0.5">
                  {locale === 'uz' ? "Ta'rif:" : 'Definition:'}
                </h3>
                <p className="text-xs leading-relaxed text-app-text-muted">
                  {disease.definition[locale]}
                </p>
              </div>

              <div>
                <h3 className="font-headline text-[13px] font-semibold text-caution-bright mb-0.5">
                  {locale === 'uz' ? 'Tasnifi:' : 'Classification:'}
                </h3>
                <p className="text-xs text-app-text-muted">
                  {disease.classification[locale]}
                </p>
              </div>

              <div className="grid grid-cols-[1fr_104px] gap-2.5 items-center p-2.5 rounded bg-app-surface border border-app-border/60">
                <div>
                  <h3 className="font-headline text-[13px] font-semibold text-pathology-bright mb-1">
                    {locale === 'uz' ? 'Asosiy simptomlar:' : 'Key Symptoms:'}
                  </h3>
                  <ul className="text-xs text-app-text-muted space-y-0.5">
                    {disease.symptoms.map((sym, i) => (
                      <li key={i}>• {sym[locale]}</li>
                    ))}
                  </ul>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <SafeImage
                    src={ASSETS.glucometerMacro}
                    alt={disease.primaryMarkerLabel[locale]}
                    className="w-24 h-24 object-cover rounded border border-pathology-bright/60"
                  />
                  <span className="font-mono text-xs font-medium text-pathology-bright tabular-nums text-center">
                    {disease.primaryMarkerValue}
                  </span>
                </div>
              </div>

              <div>
                <h3 className="font-headline text-[13px] font-semibold text-normal-bright mb-1">
                  {locale === 'uz'
                    ? "Qaysi joylarga ta'sir qiladi?"
                    : 'Primary Affected Organs'}
                </h3>
                <div className="grid grid-cols-2 gap-1.5 text-xs text-app-text">
                  {disease.affectedOrgans.map((org, i) => (
                    <span key={i} className="flex items-start gap-1">
                      <Check className="w-3.5 h-3.5 text-normal-bright shrink-0 mt-0.5" />
                      <span>{org[locale]}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-headline text-[13px] font-semibold text-pathology-bright mb-0.5">
                  {locale === 'uz' ? 'Asoratlari:' : 'Complications:'}
                </h3>
                <p className="text-xs text-app-text-muted">
                  {disease.complications[locale]}
                </p>
              </div>
            </>
          )}

          {activeTab === 'symptoms' && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-app-text-muted">
                {locale === 'uz'
                  ? "Eng ko'p uchraydigan klinik belgilar:"
                  : 'Most prevalent clinical manifestations:'}
              </p>
              {disease.symptoms.map((sym, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded bg-app-surface border border-app-border/60 flex items-center justify-between text-xs"
                >
                  <span className="text-app-text font-medium">{sym[locale]}</span>
                  <span className="font-mono text-[11px] text-pathology-bright">
                    0{idx + 1}
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'causes' && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-app-text-muted">
                {locale === 'uz'
                  ? 'Asosiy patogenetik mexanizmlar va xavf omillari:'
                  : 'Core pathogenic mechanisms and risk drivers:'}
              </p>
              {disease.causes.map((cause, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded bg-app-surface border border-app-border/60 text-xs text-app-text leading-relaxed"
                >
                  {cause[locale]}
                </div>
              ))}
            </div>
          )}

          {activeTab === 'treatment' && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-app-text-muted">
                {locale === 'uz'
                  ? 'Xalqaro klinik protokollar asosidagi davolash strategiyasi:'
                  : 'Guideline-directed therapeutic interventions:'}
              </p>
              {disease.treatments.map((tx, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded bg-app-surface border border-normal-bright/40 text-xs text-app-text leading-relaxed flex items-start gap-2"
                >
                  <Check className="w-3.5 h-3.5 text-normal-bright shrink-0 mt-0.5" />
                  <span>{tx[locale]}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-2.5 border-t border-app-border/60 flex items-center justify-between gap-2">
          <span className="text-[11px] text-app-text-muted truncate">
            {locale === 'uz' ? 'Manbalar' : 'Sources'}: {disease.sources}
          </span>
          <button
            type="button"
            onClick={() => setFullInfoOpen(true)}
            className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded bg-electric-blue text-[#060E1F] text-xs font-semibold font-label hover:bg-dark-primary-container transition-colors whitespace-nowrap"
          >
            {locale === 'uz' ? "To'liq ma'lumot" : 'Full Profile'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* CENTER: ORGAN IMPACT VISUALIZATION + AFFECTED REGIONS */}
      <main className="rounded-md bg-app-surface-lowest border border-app-border p-4 flex flex-col justify-between gap-3 min-w-0">
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_240px] gap-4 items-center flex-1">
          <div className="flex flex-col items-center justify-center relative">
            <SafeImage
              src={ASSETS.anatomyFullBodyPathology}
              alt={
                locale === 'uz'
                  ? `${disease.name.uz} a'zolarga ta'siri modeli`
                  : `${disease.name.en} systemic organ impact`
              }
              className="max-h-[450px] w-auto object-contain rounded bg-[#060E1F]"
            />
          </div>

          {/* TA'SIRLANGAN HUDUDLAR CALLOUT */}
          <div className="rounded-md bg-app-surface-low border border-app-border-active p-3 flex flex-col gap-2.5">
            <h2 className="font-headline text-[15px] font-semibold text-app-text">
              {locale === 'uz' ? "Ta'sirlangan hududlar" : 'Affected Regions'}
            </h2>
            <SafeImage
              src={primaryOrgan.image}
              alt={disease.organImpactTitle[locale]}
              className="w-full h-28 object-cover rounded border border-pathology-bright/60"
            />
            <div>
              <div className="flex items-center gap-1.5 text-pathology-bright font-headline text-[15px] font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{disease.organImpactTitle[locale]}</span>
              </div>
              <p className="text-xs text-app-text-muted mt-1 leading-relaxed">
                {disease.organImpactDescription[locale]}
              </p>
            </div>
            <div>
              <div className="flex items-center justify-between font-label text-xs font-semibold mb-1">
                <span className="text-app-text-muted">
                  {locale === 'uz' ? "Ta'sir darajasi" : 'Impact Severity'}
                </span>
                <span className="font-mono text-pathology-bright tabular-nums">
                  {disease.impactPercent}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-app-surface overflow-hidden">
                <div
                  className="h-full bg-pathology-bright rounded-full transition-all duration-300"
                  style={{ width: `${disease.impactPercent}%` }}
                />
              </div>
            </div>
            <div className="pt-2 border-t border-app-border/60 flex flex-col gap-1">
              <div className="font-label text-xs font-semibold text-app-text-muted mb-0.5">
                {locale === 'uz'
                  ? "Boshqa organlarga ta'siri:"
                  : 'Secondary organ impact:'}
              </div>
              {disease.secondaryImpacts.map((imp, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-xs text-app-text"
                >
                  <span>{imp.organ[locale]}</span>
                  <span
                    className={
                      imp.severity === 'direct'
                        ? 'text-pathology-bright font-mono'
                        : 'text-caution-bright font-mono'
                    }
                  >
                    {imp.direction === 'up' ? '↑' : '↓'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* DIAGNOSTIKA VA TAHLIL BOTTOM BAR */}
        <div className="pt-3 border-t border-app-border/60 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-headline text-[13px] font-semibold text-app-text">
              {locale === 'uz' ? 'Diagnostika va tahlil' : 'Diagnostics & Workup'}
            </span>
            <span className="text-xs text-app-secondary-text">
              {disease.diagnostics.join(', ')}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {DIAGNOSTIC_ITEMS.map(({ id, icon: Icon }) => {
              const info = DIAGNOSTIC_PANELS[id];
              const isSelected = activeDiagId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveDiagId(isSelected ? null : id)}
                  className={`p-2 rounded flex flex-col items-center gap-1 transition-colors ${
                    isSelected
                      ? 'bg-app-surface-high border border-app-border-active'
                      : 'bg-app-surface-low border border-app-border hover:border-app-border-active'
                  }`}
                >
                  <Icon className="w-4 h-4 text-app-secondary-text" aria-hidden="true" />
                  <span className="font-label text-[11px] font-semibold text-app-text whitespace-nowrap">
                    {info.label[locale]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </main>

      {/* RIGHT SIDEBAR: CELLULAR, MOLECULAR, SIMULATION, TREATMENT */}
      <aside className="flex flex-col gap-3">
        <article className="rounded-md bg-app-surface-low border border-app-border p-3 flex flex-col gap-2">
          <header className="flex items-center justify-between gap-2">
            <h3 className="font-headline text-[15px] font-semibold text-app-text">
              {locale === 'uz' ? 'Hujayra darajasida' : 'Cellular Scale'}
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-caution text-on-caution font-label text-[11px] font-semibold">
              {disease.cellularTag[locale]}
            </span>
          </header>
          <SafeImage
            src={ASSETS.cellularInsulin}
            alt="Beta-hujayralar va insulin retseptorlari"
            className="w-full h-24 object-cover rounded border border-app-border/60"
          />
          <p className="text-xs text-app-text-muted leading-relaxed">
            {disease.cellularDescription[locale]}
          </p>
        </article>

        <article className="rounded-md bg-app-surface-low border border-app-border p-3 flex flex-col gap-2">
          <header>
            <h3 className="font-headline text-[15px] font-semibold text-app-text">
              {locale === 'uz' ? 'Molekulyar daraja' : 'Molecular Scale'}
            </h3>
          </header>
          <SafeImage
            src={ASSETS.molecularDna}
            alt="Genetik va molekulyar mexanizmlar"
            className="w-full h-24 object-cover rounded border border-app-border/60"
          />
          <p className="text-xs text-app-text-muted leading-relaxed">
            {disease.molecularDescription[locale]}
          </p>
        </article>

        <article className="rounded-md bg-app-surface-low border border-app-border p-3 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-headline text-[15px] font-semibold text-app-text">
              {locale === 'uz' ? 'Simulyatsiya' : 'Simulation'}
            </h3>
            <span className="font-mono text-xs text-app-secondary-text tabular-nums">
              {simReadout.span}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'short', uz: 'Qisqa muddat', en: 'Short' },
                { id: 'medium', uz: "O'rta", en: 'Medium' },
                { id: 'long', uz: 'Uzoq', en: 'Long' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSimRange(opt.id)}
                className={`px-2 py-1 rounded-sm text-[11px] font-semibold font-label transition-colors whitespace-nowrap ${
                  simRange === opt.id
                    ? 'bg-electric-blue text-[#060E1F]'
                    : 'bg-app-surface text-app-text-muted hover:text-app-text'
                }`}
              >
                {opt[locale]}
              </button>
            ))}
          </div>
          <div className="p-2.5 rounded bg-app-surface-lowest border border-app-border/60 flex items-center justify-between font-mono text-xs tabular-nums">
            <span className="text-pathology-bright">
              {locale === 'uz' ? 'Qand' : 'Glucose'}: {simReadout.glucose}
            </span>
            <span className="text-app-secondary-text">
              Insulin: {simReadout.insulin}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenSimulation(disease.id)}
            className="w-full py-2 px-3 rounded bg-electric-blue text-[#060E1F] font-label text-xs font-semibold hover:bg-dark-primary-container transition-colors flex items-center justify-center gap-1.5"
          >
            <span>
              {locale === 'uz' ? 'Simulyatsiyani boshlash' : 'Launch Simulation'}
            </span>
            <Play className="w-3.5 h-3.5 fill-current" />
          </button>
        </article>

        <div className="grid grid-cols-2 gap-2.5 mt-auto">
          <div className="rounded-md bg-app-surface-low border border-normal-bright/60 p-2.5 flex flex-col justify-between gap-2">
            <div className="font-headline text-xs font-semibold text-normal-bright">
              {locale === 'uz' ? 'Davolash usullari' : 'Treatment Plan'}
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('treatment')}
              className="w-full py-1.5 px-2 rounded bg-normal text-on-normal font-label text-[11px] font-semibold hover:opacity-90 transition-opacity"
            >
              {locale === 'uz' ? 'Davolash rejasi' : 'View Protocol'}
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenEvidence}
            className="text-left rounded-md bg-app-surface-low border border-app-border hover:border-app-border-active p-2.5 flex flex-col justify-between gap-2 transition-colors"
          >
            <div className="font-headline text-xs font-semibold text-app-text">
              {locale === 'uz' ? 'Tizim yangilanishi' : 'Clinical Data'}
            </div>
            <div className="font-mono text-xs text-normal-bright tabular-nums">
              ✓ 12.2026 WHO
            </div>
          </button>
        </div>
      </aside>

      {/* DIAGNOSTIC MODAL */}
      {activeDiag && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveDiagId(null)}
        >
          <div
            className="w-full max-w-lg rounded-md bg-app-surface-low border border-app-border-active p-5 shadow-2xl flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-app-border/60 pb-2.5">
              <div>
                <h2 className="font-headline text-base font-semibold text-app-text">
                  {activeDiag.label[locale]}
                </h2>
                <p className="text-xs text-app-secondary-text">
                  {activeDiag.subtitle[locale]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveDiagId(null)}
                aria-label={locale === 'uz' ? 'Yopish' : 'Close'}
                className="p-1 rounded bg-app-surface border border-app-border text-app-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="divide-y divide-app-border/40 border border-app-border/60 rounded overflow-hidden">
              {activeDiag.metrics.map((m) => (
                <div
                  key={m.name}
                  className="px-3 py-2 flex items-center justify-between gap-2 bg-app-surface-lowest/60 text-xs"
                >
                  <div>
                    <div className="font-medium text-app-text">{m.name}</div>
                    <div className="text-[11px] text-app-text-muted">
                      {locale === 'uz' ? 'Meʼyor' : 'Ref'}: {m.reference}
                    </div>
                  </div>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      m.state === 'pathology'
                        ? 'text-pathology-bright'
                        : m.state === 'caution'
                          ? 'text-caution-bright'
                          : 'text-normal-bright'
                    }`}
                  >
                    {m.value}
                  </span>
                </div>
              ))}
            </div>

            <p className="text-xs text-app-text-muted leading-relaxed">
              {activeDiag.clinicalNote[locale]}
            </p>
          </div>
        </div>
      )}

      {/* FULL CLINICAL SUMMARY MODAL */}
      {fullInfoOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setFullInfoOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-md bg-app-surface-low border border-app-border-active p-5 shadow-2xl flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-app-border/60 pb-2.5">
              <div>
                <h2 className="font-headline text-lg font-semibold text-app-text">
                  {disease.name[locale]} ({disease.latinName})
                </h2>
                <p className="text-xs text-app-text-muted">{disease.sources}</p>
              </div>
              <button
                type="button"
                onClick={() => setFullInfoOpen(false)}
                aria-label={locale === 'uz' ? 'Yopish' : 'Close'}
                className="p-1 rounded bg-app-surface border border-app-border text-app-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-app-text leading-relaxed">
              {disease.definition[locale]}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded bg-app-surface border border-app-border/60">
                <div className="font-semibold text-caution-bright mb-1">
                  {locale === 'uz' ? 'Patogenez va sabablar' : 'Pathogenesis'}
                </div>
                <ul className="space-y-1 text-app-text-muted">
                  {disease.causes.map((c, i) => (
                    <li key={i}>• {c[locale]}</li>
                  ))}
                </ul>
              </div>
              <div className="p-3 rounded bg-app-surface border border-app-border/60">
                <div className="font-semibold text-normal-bright mb-1">
                  {locale === 'uz' ? 'Davolash yoʻnalishlari' : 'Management'}
                </div>
                <ul className="space-y-1 text-app-text-muted">
                  {disease.treatments.map((t, i) => (
                    <li key={i}>• {t[locale]}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
