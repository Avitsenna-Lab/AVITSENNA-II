import { useEffect, useState } from 'react';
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
  Search,
  ExternalLink,
} from 'lucide-react';
import { Locale } from '../types';
import { DIAGNOSTIC_PANELS, ORGANS } from '../data/biomedicalData';
import { ASSETS } from '../data/assets';
import { SafeImage } from './SafeImage';
import { ProgressiveGlossaryBox } from './ProgressiveGlossaryBox';
import { useI18n } from '../i18n';

interface DiseasesViewProps {
  locale: Locale;
  selectedDiseaseId: string;
  onSelectDisease: (id: string) => void;
  onOpenSimulation: (diseaseId: string) => void;
  onOpenEvidence: (filter?: string) => void;
  onOpenOrganInAnatomy: (organId: string) => void;
  bookmarks: string[];
  onToggleBookmark: (label: string) => void;
}

interface ApiCategory {
  id: string;
  name_en: string;
  name_uz: string;
  published_count: number;
}

interface ApiDisease {
  id: string;
  slug: string;
  official_name: string;
  official_name_uz: string | null;
  latin_name: string | null;
  alternative_names: string[];
  medical_terminology: string[];
  icd10_code: string | null;
  icd11_code: string | null;
  mondo_id: string | null;
  doid: string | null;
  category_id: string;
  category_name_en?: string;
  category_name_uz?: string;
  definition: string | null;
  definition_uz: string | null;
  classification: string | null;
  etiology: string | null;
  risk_factors: string | null;
  pathogenesis: string | null;
  pathophysiology: string | null;
  genetics: string | null;
  molecular_mechanisms: string | null;
  cellular_changes: string | null;
  tissue_changes: string | null;
  organ_effects: string | null;
  symptoms: string[];
  clinical_manifestations: string | null;
  diagnostic_methods: string[];
  laboratory_biomarkers: string[];
  disease_stages: string[];
  complications: string | null;
  treatment_approaches: string[];
  prevention: string | null;
  prognosis: string | null;
  publication_status: string;
  verification_status: string;
  badge_label: string | null;
  badge_variant: 'pathology' | 'caution' | 'normal';
  primary_organ_id: string | null;
  impact_percent: number | null;
  primary_marker_label: string | null;
  primary_marker_value: string | null;
}

interface ApiSource {
  id: string;
  title: string;
  authors: string | null;
  journal_or_source: string;
  identifier_type: string;
  identifier_value: string | null;
  publication_year: number | null;
  evidence_quality: string;
  limitations: string | null;
  verification_status: string;
}

interface ApiRelationship {
  id: string;
  source_kind: string;
  source_id: string;
  source_name: string | null;
  source_name_uz: string | null;
  source_entity_type: string | null;
  target_kind: string;
  target_id: string;
  target_name: string | null;
  target_name_uz: string | null;
  target_entity_type: string | null;
  relationship_type: string;
  effect_mode: string;
  evidence_class: string;
}

type DiseaseTab = 'overview' | 'symptoms' | 'causes' | 'treatment';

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
  onOpenOrganInAnatomy,
  bookmarks,
  onToggleBookmark,
}: DiseasesViewProps) {
  const { t, pick, statusLabel } = useI18n();
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [diseaseList, setDiseaseList] = useState<ApiDisease[]>([]);
  const [listError, setListError] = useState('');

  const [detail, setDetail] = useState<{
    disease: ApiDisease;
    sources: ApiSource[];
    relationships: ApiRelationship[];
  } | null>(null);
  const [detailLoading, setDetailLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<DiseaseTab>('overview');
  const [activeDiagId, setActiveDiagId] = useState<string | null>(null);
  const [fullInfoOpen, setFullInfoOpen] = useState(false);

  const resolvedId = selectedDiseaseId || 'diabetes';

  useEffect(() => {
    fetch('/api/categories')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Categories unavailable'))))
      .then((d: { categories: ApiCategory[] }) => setCategories(d.categories))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    const params = new URLSearchParams({
      page: String(page),
      limit: '12',
    });
    if (selectedCategory !== 'all') params.set('category', selectedCategory);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());

    fetch(`/api/diseases?${params}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Failed to load diseases'))))
      .then((res: { items: ApiDisease[]; totalPages: number }) => {
        setListError('');
        setDiseaseList(res.items);
        setTotalPages(res.totalPages);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setListError(err.message);
      });
    return () => ctrl.abort();
  }, [selectedCategory, searchQuery, page]);

  useEffect(() => {
    let active = true;
    setDetailLoading(true);
    fetch(`/api/diseases/${encodeURIComponent(resolvedId)}`)
      .then(async (r) => {
        if (!r.ok) {
          // Fallback to first available published disease
          const listRes = await fetch('/api/diseases?limit=1');
          if (listRes.ok) {
            const listJson = (await listRes.json()) as { items: ApiDisease[] };
            if (listJson.items[0]) {
              const fb = await fetch(`/api/diseases/${encodeURIComponent(listJson.items[0].id)}`);
              if (fb.ok) return fb.json();
            }
          }
          throw new Error('Disease record not found');
        }
        return r.json();
      })
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch(() => {
        if (active) setDetail(null);
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [resolvedId]);

  const disease = detail?.disease || null;
  const sources = detail?.sources || [];
  const relationships = detail?.relationships || [];

  const linkedByType = (type: string) =>
    relationships
      .filter((r) => r.target_entity_type === type || r.source_entity_type === type)
      .map((r) => {
        const isTarget = r.target_entity_type === type;
        return {
          name: locale === 'uz'
            ? (isTarget ? r.target_name_uz || r.target_name : r.source_name_uz || r.source_name)
            : (isTarget ? r.target_name : r.source_name),
          effect: r.effect_mode,
          evidence: r.evidence_class,
        };
      })
      .filter((x) => Boolean(x.name));

  const linkedOrgans = linkedByType('organ');
  const primaryOrgan = (disease?.primary_organ_id && ORGANS[disease.primary_organ_id]) || ORGANS.pancreas;
  const displayName = disease
    ? locale === 'uz' && disease.official_name_uz
      ? disease.official_name_uz
      : disease.official_name
    : '';
  const displayDefinition = disease
    ? (locale === 'uz' && disease.definition_uz ? disease.definition_uz : disease.definition)
    : null;
  const missingLabel = pick({
    uz: 'Hozircha yetarli ilmiy ma’lumot mavjud emas',
    en: 'Insufficient scientific evidence available yet',
    ru: 'Пока недостаточно научных данных',
  });

  const badgeClass =
    disease?.badge_variant === 'pathology'
      ? 'bg-pathology text-on-pathology'
      : disease?.badge_variant === 'normal'
        ? 'bg-normal text-on-normal'
        : 'bg-caution text-on-caution';

  const bookmarkKey = disease ? `${displayName} (${disease.latin_name || disease.icd10_code || disease.id})` : '';
  const isBookmarked = Boolean(bookmarkKey && bookmarks.includes(bookmarkKey));
  const activeDiag = activeDiagId ? DIAGNOSTIC_PANELS[activeDiagId] : null;

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-[240px_380px_1fr_320px] gap-3 p-4 max-w-[1920px] w-full mx-auto">
      {/* LEFT SIDEBAR: SEARCH + 19 MEDICAL CATEGORIES */}
      <aside className="rounded-md bg-app-surface-low border border-app-border p-3 flex flex-col gap-3">
        <h2 className="font-headline text-[15px] font-semibold text-app-text pb-2 border-b border-app-border/60">
          {locale === 'uz' ? 'Kasalliklar bazasi' : 'Disease Catalog'}
        </h2>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-app-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder={locale === 'uz' ? 'Nom, ICD-10...' : 'Name, ICD-10...'}
            className="w-full pl-8 pr-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text focus:border-app-border-active focus:outline-none"
          />
        </div>

        {/* Matching published records */}
        <div className="flex flex-col gap-1 max-h-44 overflow-y-auto pr-0.5">
          {listError && <div className="text-[11px] text-pathology-bright px-1">{listError}</div>}
          {diseaseList.map((item) => {
            const active = disease?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectDisease(item.id);
                  setActiveTab('overview');
                }}
                className={`px-2.5 py-1.5 rounded text-left text-xs transition-colors flex items-center justify-between gap-2 ${
                  active
                    ? 'bg-electric-blue text-[#060E1F] font-semibold'
                    : 'bg-app-surface border border-app-border/60 text-app-text hover:border-app-border-active'
                }`}
              >
                <span className="truncate">
                  {locale === 'uz' && item.official_name_uz ? item.official_name_uz : item.official_name}
                </span>
                {item.icd10_code && (
                  <span className={`font-mono text-[10px] shrink-0 ${active ? 'text-[#060E1F]/80' : 'text-app-text-muted'}`}>
                    {item.icd10_code}
                  </span>
                )}
              </button>
            );
          })}
          {diseaseList.length === 0 && (
            <div className="text-[11px] text-app-text-muted px-2 py-2 border border-dashed border-app-border/60 rounded">
              {locale === 'uz' ? 'Nashr etilgan kasallik topilmadi.' : 'No published diseases match.'}
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between text-[11px] text-app-text-muted font-mono">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="disabled:opacity-40 hover:text-app-text">{t('diseases.prev')}</button>
            <span>{page}/{totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="disabled:opacity-40 hover:text-app-text">{t('diseases.next')}</button>
          </div>
        )}

        <div className="pt-2 border-t border-app-border/60 flex-1 flex flex-col min-h-0">
          <div className="font-label text-[11px] font-semibold text-app-secondary-text mb-1.5">
            {locale === 'uz' ? 'Toifalar (19)' : 'Categories (19)'}
          </div>
          <nav
            aria-label={locale === 'uz' ? 'Kasallik toifalari' : 'Disease categories'}
            className="flex flex-col gap-0.5 overflow-y-auto max-h-60 pr-0.5"
          >
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setPage(1);
              }}
              className={`px-2 py-1 rounded text-left text-[11px] flex items-center justify-between ${
                selectedCategory === 'all'
                  ? 'bg-app-surface-high border border-app-border-active font-semibold text-app-text'
                  : 'text-app-text-muted hover:bg-app-surface hover:text-app-text'
              }`}
            >
              <span>{locale === 'uz' ? 'Barcha toifalar' : 'All Categories'}</span>
            </button>
            {categories.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    setPage(1);
                  }}
                  className={`px-2 py-1 rounded text-left text-[11px] flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? 'bg-app-surface-high border border-app-border-active font-semibold text-app-text'
                      : 'border border-transparent text-app-text-muted hover:bg-app-surface hover:text-app-text'
                  }`}
                >
                  <span className="truncate">{locale === 'uz' ? cat.name_uz : cat.name_en}</span>
                  <span className="font-mono text-[10px] opacity-70 tabular-nums">{cat.published_count}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* SECOND COLUMN: STANDARDIZED DISEASE DETAIL CARD */}
      <section className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col gap-3">
        {detailLoading || !disease ? (
          <div className="flex-1 flex items-center justify-center text-xs text-app-text-muted">
            {detailLoading
              ? locale === 'uz' ? 'Yuklanmoqda...' : 'Loading record...'
              : locale === 'uz' ? 'Nashr etilgan kasallik mavjud emas.' : 'No published disease available.'}
          </div>
        ) : (
          <>
            <div className="text-xs text-app-text-muted truncate">
              {locale === 'uz' ? 'Kasalliklar' : 'Diseases'} &gt; {locale === 'uz' ? disease.category_name_uz || disease.category_id : disease.category_name_en || disease.category_id}
            </div>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-md bg-app-surface border border-pathology-bright/60 flex items-center justify-center text-pathology-bright shrink-0">
                <Droplet className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h1 className="font-headline text-[21px] font-bold text-app-text leading-tight truncate">
                    {displayName}
                  </h1>
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(bookmarkKey)}
                    aria-label={locale === 'uz' ? "Xatcho'p" : 'Bookmark'}
                    className={isBookmarked ? 'text-cyan-accent' : 'text-app-text-muted hover:text-app-text'}
                  >
                    <Bookmark className="w-4 h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  {disease.latin_name && (
                    <span className="text-xs text-app-text-muted">{disease.latin_name}</span>
                  )}
                  <span role="status" className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold font-label ${badgeClass}`}>
                    {disease.badge_label || statusLabel('ver', disease.verification_status)}
                  </span>
                </div>
              </div>
            </div>

            {/* Standard Codes Strip */}
            <div className="flex flex-wrap gap-1.5 font-mono text-[10px] text-app-secondary-text">
              {disease.icd10_code && <span className="px-1.5 py-0.5 rounded bg-app-surface border border-app-border/60">ICD-10: {disease.icd10_code}</span>}
              {disease.icd11_code && <span className="px-1.5 py-0.5 rounded bg-app-surface border border-app-border/60">ICD-11: {disease.icd11_code}</span>}
              {disease.mondo_id && <span className="px-1.5 py-0.5 rounded bg-app-surface border border-app-border/60">{disease.mondo_id}</span>}
              {disease.doid && <span className="px-1.5 py-0.5 rounded bg-app-surface border border-app-border/60">{disease.doid}</span>}
            </div>

            {/* TABS */}
            <div
              role="tablist"
              aria-label={locale === 'uz' ? "Kasallik bo'limlari" : 'Disease tabs'}
              className="flex items-center gap-1 p-1 rounded bg-app-surface-lowest border border-app-border"
            >
              {(
                [
                  { id: 'overview', label: t('diseases.tabs.overview') },
                  { id: 'symptoms', label: pick({ uz: 'Simptomlar', en: 'Symptoms', ru: 'Симптомы' }) },
                  { id: 'causes', label: pick({ uz: 'Sabablari', en: 'Causes', ru: 'Причины' }) },
                  { id: 'treatment', label: pick({ uz: 'Davolash', en: 'Treatment', ru: 'Лечение' }) },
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
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TAB CONTENT */}
            <div className="flex flex-col gap-3 flex-1 overflow-y-auto">
              {activeTab === 'overview' && (
                <>
                  <div>
                    <h3 className="font-headline text-[13px] font-semibold text-caution-bright mb-0.5">
                      {locale === 'uz' ? "Ta'rif:" : 'Definition:'}
                    </h3>
                    <p className="text-xs leading-relaxed text-app-text-muted">
                      {displayDefinition || missingLabel}
                    </p>
                  </div>

                  <div>
                    <h3 className="font-headline text-[13px] font-semibold text-caution-bright mb-0.5">
                      {locale === 'uz' ? 'Tasnifi:' : 'Classification:'}
                    </h3>
                    <p className="text-xs text-app-text-muted">{disease.classification || missingLabel}</p>
                  </div>

                  <div className="grid grid-cols-[1fr_96px] gap-2.5 items-center p-2.5 rounded bg-app-surface border border-app-border/60">
                    <div>
                      <h3 className="font-headline text-[13px] font-semibold text-pathology-bright mb-1">
                        {locale === 'uz' ? 'Asosiy simptomlar:' : 'Key Symptoms:'}
                      </h3>
                      {disease.symptoms.length > 0 ? (
                        <ul className="text-xs text-app-text-muted space-y-0.5">
                          {disease.symptoms.slice(0, 4).map((sym, i) => (
                            <li key={i}>• {sym}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-app-text-muted italic">{missingLabel}</p>
                      )}
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <SafeImage
                        src={ASSETS.glucometerMacro}
                        alt={disease.primary_marker_label || displayName}
                        className="w-20 h-20 object-cover rounded border border-pathology-bright/60"
                      />
                      <span className="font-mono text-[11px] font-medium text-pathology-bright tabular-nums text-center">
                        {disease.primary_marker_value || '—'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-headline text-[13px] font-semibold text-normal-bright mb-1">
                      {locale === 'uz' ? "Ta'sirlangan organlar" : 'Linked Organs'}
                    </h3>
                    {linkedOrgans.length > 0 ? (
                      <div className="grid grid-cols-2 gap-1.5 text-xs text-app-text">
                        {linkedOrgans.map((org, i) => (
                          <span key={i} className="flex items-start gap-1">
                            <Check className="w-3.5 h-3.5 text-normal-bright shrink-0 mt-0.5" />
                            <span>{org.name}</span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-app-text-muted">{disease.organ_effects || missingLabel}</p>
                    )}
                  </div>

                  <div>
                    <h3 className="font-headline text-[13px] font-semibold text-pathology-bright mb-0.5">
                      {locale === 'uz' ? 'Asoratlari:' : 'Complications:'}
                    </h3>
                    <p className="text-xs text-app-text-muted">{disease.complications || missingLabel}</p>
                  </div>
                </>
              )}

              {activeTab === 'symptoms' && (
                <div className="flex flex-col gap-2">
                  {disease.clinical_manifestations && (
                    <p className="text-xs text-app-text-muted leading-relaxed">{disease.clinical_manifestations}</p>
                  )}
                  {disease.symptoms.length > 0 ? (
                    disease.symptoms.map((sym, idx) => (
                      <div key={idx} className="p-2.5 rounded bg-app-surface border border-app-border/60 flex items-center justify-between text-xs">
                        <span className="text-app-text font-medium">{sym}</span>
                        <span className="font-mono text-[11px] text-pathology-bright">0{idx + 1}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-app-text-muted italic">{missingLabel}</p>
                  )}
                </div>
              )}

              {activeTab === 'causes' && (
                <div className="flex flex-col gap-2.5 text-xs">
                  <div className="p-2.5 rounded bg-app-surface border border-app-border/60">
                    <div className="font-semibold text-caution-bright mb-0.5">{locale === 'uz' ? 'Etiologiya' : 'Etiology'}</div>
                    <p className="text-app-text-muted leading-relaxed">{disease.etiology || missingLabel}</p>
                  </div>
                  <div className="p-2.5 rounded bg-app-surface border border-app-border/60">
                    <div className="font-semibold text-caution-bright mb-0.5">{locale === 'uz' ? 'Patogenez' : 'Pathogenesis'}</div>
                    <p className="text-app-text-muted leading-relaxed">{disease.pathogenesis || missingLabel}</p>
                  </div>
                  {disease.risk_factors && (
                    <div className="p-2.5 rounded bg-app-surface border border-app-border/60">
                      <div className="font-semibold text-app-secondary-text mb-0.5">{locale === 'uz' ? 'Xavf omillari' : 'Risk Factors'}</div>
                      <p className="text-app-text-muted leading-relaxed">{disease.risk_factors}</p>
                    </div>
                  )}
                  {disease.genetics && (
                    <div className="p-2.5 rounded bg-app-surface border border-app-border/60">
                      <div className="font-semibold text-cyan-accent mb-0.5">{locale === 'uz' ? 'Genetika' : 'Genetics'}</div>
                      <p className="text-app-text-muted leading-relaxed">{disease.genetics}</p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'treatment' && (
                <div className="flex flex-col gap-2">
                  {disease.treatment_approaches.length > 0 ? (
                    disease.treatment_approaches.map((tx, idx) => (
                      <div key={idx} className="p-2.5 rounded bg-app-surface border border-normal-bright/40 text-xs text-app-text leading-relaxed flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-normal-bright shrink-0 mt-0.5" />
                        <span>{tx}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-app-text-muted italic">{missingLabel}</p>
                  )}
                  {disease.prevention && (
                    <div className="p-2.5 rounded bg-app-surface border border-app-border/60 text-xs">
                      <div className="font-semibold text-app-secondary-text mb-0.5">{locale === 'uz' ? 'Profilaktika' : 'Prevention'}</div>
                      <p className="text-app-text-muted">{disease.prevention}</p>
                    </div>
                  )}
                  {disease.prognosis && (
                    <div className="p-2.5 rounded bg-app-surface border border-app-border/60 text-xs">
                      <div className="font-semibold text-app-secondary-text mb-0.5">{locale === 'uz' ? 'Prognoz' : 'Prognosis'}</div>
                      <p className="text-app-text-muted">{disease.prognosis}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="pt-2.5 border-t border-app-border/60 flex items-center justify-between gap-2">
              <span className="text-[11px] text-app-text-muted truncate">
                {locale === 'uz' ? 'Manbalar' : 'Sources'}: {sources.length > 0 ? sources.map((s) => s.journal_or_source).join(', ') : missingLabel}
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
          </>
        )}
      </section>

      {/* CENTER: ORGAN IMPACT VISUALIZATION + AFFECTED REGIONS */}
      <main className="rounded-md bg-app-surface-lowest border border-app-border p-4 flex flex-col justify-between gap-3 min-w-0">
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_240px] gap-4 items-center flex-1">
          <div className="flex flex-col items-center justify-center relative">
            <SafeImage
              src={ASSETS.anatomyFullBodyPathology}
              alt={displayName || 'Systemic organ impact'}
              className="max-h-[450px] w-auto object-contain rounded bg-[#060E1F]"
            />
          </div>

          <div className="rounded-md bg-app-surface-low border border-app-border-active p-3 flex flex-col gap-2.5">
            <h2 className="font-headline text-[15px] font-semibold text-app-text">
              {locale === 'uz' ? "Ta'sirlangan hududlar" : 'Affected Regions'}
            </h2>
            <SafeImage
              src={primaryOrgan.image}
              alt={pick(primaryOrgan.name)}
              className="w-full h-28 object-cover rounded border border-pathology-bright/60"
            />
            <div>
              <div className="flex items-center gap-1.5 text-pathology-bright font-headline text-[15px] font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{pick(primaryOrgan.name)}</span>
              </div>
              <p className="text-xs text-app-text-muted mt-1 leading-relaxed">
                {disease?.organ_effects || pick(primaryOrgan.calloutSubtitle)}
              </p>
            </div>
            {disease?.impact_percent !== null && disease?.impact_percent !== undefined && (
              <div>
                <div className="flex items-center justify-between font-label text-xs font-semibold mb-1">
                  <span className="text-app-text-muted">
                    {locale === 'uz' ? "Ta'sir darajasi" : 'Impact Severity'}
                  </span>
                  <span className="font-mono text-pathology-bright tabular-nums">
                    {disease.impact_percent}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-app-surface overflow-hidden">
                  <div
                    className="h-full bg-pathology-bright rounded-full transition-all duration-300"
                    style={{ width: `${disease.impact_percent}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => onOpenOrganInAnatomy(disease?.primary_organ_id || 'pancreas')}
              className="w-full py-1.5 px-2.5 rounded bg-app-surface border border-app-border-active text-cyan-accent text-[11px] font-semibold font-label hover:bg-app-surface-high flex items-center justify-center gap-1"
            >
              <span>{locale === 'uz' ? 'Anatomiyada ko‘rish' : 'Inspect in Anatomy'}</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* DIAGNOSTIKA VA TAHLIL BOTTOM BAR */}
        <div className="pt-3 border-t border-app-border/60 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-headline text-[13px] font-semibold text-app-text">
              {locale === 'uz' ? 'Diagnostika va biomarkerlar' : 'Diagnostics & Biomarkers'}
            </span>
            <span className="text-xs text-app-secondary-text">
              {disease?.laboratory_biomarkers.length
                ? disease.laboratory_biomarkers.join(', ')
                : disease?.diagnostic_methods.join(', ') || missingLabel}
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
                    {pick(info.label)}
                  </span>
                </button>
              );
            })}
          </div>
          <ProgressiveGlossaryBox
            termIds={['icd', 'mondo', 'pathogenesis', 'biomarker']}
            summaryUz="Har bir kasallik xalqaro kodlar (ICD-10, ICD-11, MONDO, DOID), ta’sirlangan organlar va tekshirilgan manbalar bilan bog‘lanadi."
            summaryEn="Each disease links international codes (ICD-10, ICD-11, MONDO, DOID), affected organs, and verifiable sources."
            summaryRu="Каждое заболевание связано с международными кодами (ICD-10, ICD-11, MONDO, DOID), органами и проверенными источниками."
          />
        </div>
      </main>

      {/* RIGHT SIDEBAR: CELLULAR, MOLECULAR, SOURCES, SIMULATION */}
      <aside className="flex flex-col gap-3">
        <article className="rounded-md bg-app-surface-low border border-app-border p-3 flex flex-col gap-2">
          <header className="flex items-center justify-between gap-2">
            <h3 className="font-headline text-[15px] font-semibold text-app-text">
              {locale === 'uz' ? 'Hujayra va to‘qima' : 'Cellular & Tissue'}
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-caution text-on-caution font-label text-[10px] font-semibold">
              {linkedByType('cell_type').length} {locale === 'uz' ? 'bog‘lanish' : 'links'}
            </span>
          </header>
          <SafeImage
            src={ASSETS.cellularInsulin}
            alt="Cellular scale mechanisms"
            className="w-full h-24 object-cover rounded border border-app-border/60"
          />
          <p className="text-xs text-app-text-muted leading-relaxed">
            {disease?.cellular_changes || disease?.tissue_changes || missingLabel}
          </p>
        </article>

        <article className="rounded-md bg-app-surface-low border border-app-border p-3 flex flex-col gap-2">
          <header className="flex items-center justify-between gap-2">
            <h3 className="font-headline text-[15px] font-semibold text-app-text">
              {locale === 'uz' ? 'Molekulyar daraja' : 'Molecular Scale'}
            </h3>
            <span className="font-mono text-[10px] text-cyan-accent">
              {linkedByType('gene').length}G · {linkedByType('protein').length}P
            </span>
          </header>
          <SafeImage
            src={ASSETS.molecularDna}
            alt="Molecular mechanisms"
            className="w-full h-24 object-cover rounded border border-app-border/60"
          />
          <p className="text-xs text-app-text-muted leading-relaxed">
            {disease?.molecular_mechanisms || disease?.genetics || missingLabel}
          </p>
        </article>

        <article className="rounded-md bg-app-surface-low border border-app-border p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h3 className="font-headline text-[15px] font-semibold text-app-text">
              {locale === 'uz' ? 'Simulyatsiya' : 'Simulation'}
            </h3>
            <span className="font-mono text-xs text-app-secondary-text">
              {disease?.primary_marker_value || '—'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenSimulation(disease?.id || 'diabetes')}
            className="w-full py-2 px-3 rounded bg-electric-blue text-[#060E1F] font-label text-xs font-semibold hover:bg-dark-primary-container transition-colors flex items-center justify-center gap-1.5"
          >
            <span>{locale === 'uz' ? 'Simulyatsiyani boshlash' : 'Launch Simulation'}</span>
            <Play className="w-3.5 h-3.5 fill-current" />
          </button>
        </article>

        <button
          type="button"
          onClick={() => onOpenEvidence(disease?.official_name || '')}
          className="mt-auto text-left rounded-md bg-app-surface-low border border-app-border hover:border-app-border-active p-3 flex flex-col gap-1 transition-colors"
        >
          <div className="font-headline text-xs font-semibold text-app-text">
            {locale === 'uz' ? 'Ilmiy dalillar va manbalar' : 'Linked Scientific Evidence'}
          </div>
          <div className="font-mono text-xs text-normal-bright tabular-nums">
            {sources.length} {pick({ uz: 'manba biriktirilgan', en: 'source(s) linked', ru: 'источников' })} · {statusLabel('ver', disease?.verification_status)}
          </div>
        </button>
      </aside>

      {/* DIAGNOSTIC MODAL */}
      {activeDiag && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setActiveDiagId(null)}>
          <div className="w-full max-w-lg rounded-md bg-app-surface-low border border-app-border-active p-5 shadow-2xl flex flex-col gap-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between border-b border-app-border/60 pb-2.5">
              <div>
                <h2 className="font-headline text-base font-semibold text-app-text">{pick(activeDiag.label)}</h2>
                <p className="text-xs text-app-secondary-text">{pick(activeDiag.subtitle)}</p>
              </div>
              <button type="button" onClick={() => setActiveDiagId(null)} aria-label={t('common.close')} className="p-1 rounded bg-app-surface border border-app-border text-app-text">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-app-border/40 border border-app-border/60 rounded overflow-hidden">
              {activeDiag.metrics.map((m) => (
                <div key={m.name} className="px-3 py-2 flex items-center justify-between gap-2 bg-app-surface-lowest/60 text-xs">
                  <div>
                    <div className="font-medium text-app-text">{m.name}</div>
                    <div className="text-[11px] text-app-text-muted">{pick({ uz: 'Me’yor', en: 'Ref', ru: 'Норма' })}: {m.reference}</div>
                  </div>
                  <span className={`font-mono font-semibold tabular-nums ${m.state === 'pathology' ? 'text-pathology-bright' : m.state === 'caution' ? 'text-caution-bright' : 'text-normal-bright'}`}>
                    {m.value}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-xs text-app-text-muted leading-relaxed">{pick(activeDiag.clinicalNote)}</p>
          </div>
        </div>
      )}

      {/* FULL STANDARDIZED DISEASE PROFILE MODAL */}
      {fullInfoOpen && disease && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setFullInfoOpen(false)}>
          <div className="w-full max-w-3xl max-h-[88vh] rounded-md bg-app-surface-low border border-app-border-active shadow-2xl flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-3.5 border-b border-app-border/60 flex items-start justify-between gap-3">
              <div>
                <h2 className="font-headline text-lg font-bold text-app-text">{displayName}</h2>
                <p className="font-mono text-[11px] text-app-secondary-text">
                  {[disease.latin_name, disease.icd10_code && `ICD-10:${disease.icd10_code}`, disease.icd11_code && `ICD-11:${disease.icd11_code}`, disease.mondo_id, disease.doid].filter(Boolean).join(' · ') || disease.id}
                </p>
              </div>
              <button type="button" onClick={() => setFullInfoOpen(false)} aria-label={t('common.close')} className="p-1.5 rounded bg-app-surface border border-app-border text-app-text">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <p className="text-app-text leading-relaxed">{displayDefinition || missingLabel}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[
                  { label: t('diseases.fields.etiology'), val: disease.etiology },
                  { label: t('diseases.fields.riskFactors'), val: disease.risk_factors },
                  { label: t('diseases.fields.pathogenesis'), val: disease.pathogenesis },
                  { label: t('diseases.fields.pathophysiology'), val: disease.pathophysiology },
                  { label: t('diseases.fields.genetics'), val: disease.genetics },
                  { label: t('diseases.fields.molecular'), val: disease.molecular_mechanisms },
                  { label: t('diseases.fields.cellular'), val: disease.cellular_changes },
                  { label: t('diseases.fields.tissue'), val: disease.tissue_changes },
                  { label: t('diseases.fields.diagnostics'), val: disease.diagnostic_methods.join('; ') },
                  { label: t('diseases.fields.biomarkers'), val: disease.laboratory_biomarkers.join('; ') },
                  { label: t('diseases.fields.stages'), val: disease.disease_stages.join('; ') },
                  { label: `${t('diseases.fields.prevention')} / ${t('diseases.fields.prognosis')}`, val: [disease.prevention, disease.prognosis].filter(Boolean).join(' — ') },
                ].map((f) => (
                  <div key={f.label} className="p-3 rounded bg-app-surface border border-app-border/60">
                    <div className="font-semibold text-caution-bright mb-1">{f.label}</div>
                    <p className="text-app-text-muted leading-relaxed">{f.val || missingLabel}</p>
                  </div>
                ))}
              </div>

              {sources.length > 0 && (
                <div className="pt-3 border-t border-app-border/60 space-y-2">
                  <div className="font-semibold text-app-text">{t('nav.sources')}</div>
                  {sources.map((s) => (
                    <div key={s.id} className="p-2.5 rounded bg-app-surface-lowest border border-app-border/60">
                      <div className="font-medium text-app-text">{s.title}</div>
                      <div className="text-[11px] text-app-secondary-text">
                        {s.journal_or_source} ({s.publication_year || t('common.dateMissing')}) · {s.identifier_type}: {s.identifier_value || '—'} · {statusLabel('ev', s.evidence_quality)}
                      </div>
                      {s.limitations && <div className="text-[11px] text-app-text-muted mt-0.5">{s.limitations}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
