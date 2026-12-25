import { useEffect, useState } from 'react';
import {
  FlaskConical,
  Search,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Activity,
  FileWarning,
  ShieldAlert,
  BookCheck,
} from 'lucide-react';
import { Locale } from '../types';

interface ResearchBucketItem {
  id?: string;
  title?: string;
  code?: string | null;
  summary: string;
  citation?: string | null;
  confidence_score?: number | null;
  verification_status?: string;
  relationship_type?: string;
  scale_chain?: string[];
  status?: string;
}

interface ResearchResult {
  engine: string;
  usesPaidApi: boolean;
  diagnosticDisclaimerUz: string;
  correlationDisclaimerUz: string;
  query: string;
  matchedDiseases: Array<{
    id: string;
    official_name: string;
    official_name_uz: string | null;
    icd10_code: string | null;
  }>;
  buckets: {
    established_evidence: ResearchBucketItem[];
    supporting_evidence: ResearchBucketItem[];
    conflicting_evidence: ResearchBucketItem[];
    hypothesis: ResearchBucketItem[];
    insufficient_evidence: ResearchBucketItem[];
  };
  model_simulations?: ResearchBucketItem[];
}

interface DiseaseOption {
  id: string;
  official_name: string;
  official_name_uz: string | null;
  icd10_code: string | null;
}

export function VirtualResearchView({ locale }: { locale: Locale }) {
  const [query, setQuery] = useState('');
  const [diseaseId, setDiseaseId] = useState('');
  const [diseases, setDiseases] = useState<DiseaseOption[]>([]);
  const [result, setResult] = useState<ResearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/diseases?limit=50')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Failed'))))
      .then((d: { items: DiseaseOption[] }) => setDiseases(d.items))
      .catch(() => {});
  }, []);

  const runAnalysis = async (overrideDiseaseId?: string) => {
    const targetId = overrideDiseaseId !== undefined ? overrideDiseaseId : diseaseId;
    if (!query.trim() && !targetId) {
      setError(
        locale === 'uz'
          ? 'Tadqiqot savoli yoki kasallikni tanlang.'
          : 'Enter a query or choose a disease.'
      );
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/research/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: query.trim() || undefined,
          disease_id: targetId || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Analysis failed');
      setResult(json as ResearchResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runAnalysis('diabetes');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bucketDefs: Array<{
    key: keyof ResearchResult['buckets'];
    titleUz: string;
    titleEn: string;
    icon: typeof CheckCircle2;
    cls: string;
    badgeCls: string;
  }> = [
    {
      key: 'established_evidence',
      titleUz: '1. O‘rnatilgan (tasdiqlangan) dalillar',
      titleEn: '1. Established Evidence',
      icon: CheckCircle2,
      cls: 'border-normal-bright/40',
      badgeCls: 'text-normal-bright',
    },
    {
      key: 'supporting_evidence',
      titleUz: '2. Qo‘llab-quvvatlovchi dalillar',
      titleEn: '2. Supporting Evidence',
      icon: BookCheck,
      cls: 'border-cyan-accent/40',
      badgeCls: 'text-cyan-accent',
    },
    {
      key: 'conflicting_evidence',
      titleUz: '3. Ziddiyatli dalillar',
      titleEn: '3. Conflicting Evidence',
      icon: AlertTriangle,
      cls: 'border-caution-bright/40',
      badgeCls: 'text-caution-bright',
    },
    {
      key: 'hypothesis',
      titleUz: '4. Ilmiy gipoteza va muqobil yo‘llar',
      titleEn: '4. Hypothesis',
      icon: HelpCircle,
      cls: 'border-electric-blue/40',
      badgeCls: 'text-electric-blue',
    },
    {
      key: 'insufficient_evidence',
      titleUz: '5. Yetarli dalil mavjud emas',
      titleEn: '5. Insufficient Evidence',
      icon: FileWarning,
      cls: 'border-pathology-bright/40',
      badgeCls: 'text-pathology-bright',
    },
  ];

  return (
    <div className="flex-1 p-4 max-w-[1440px] w-full mx-auto flex flex-col gap-4">
      <div className="rounded-md bg-app-surface-low border border-app-border p-5 space-y-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-mono text-cyan-accent">
          <FlaskConical className="w-3.5 h-3.5" />
          <span>
            {locale === 'uz'
              ? 'AI VIRTUAL BEMOR TADQIQOTI · MAHALLIY DETERMINISTIK DVIGATEL'
              : 'AI VIRTUAL PATIENT RESEARCH · LOCAL DETERMINISTIC ENGINE'}
          </span>
        </div>
        <h1 className="font-headline text-2xl font-bold text-app-text">
          {locale === 'uz'
            ? 'Virtual Biologik Tadqiqot va Dalillar Tahlili'
            : 'Virtual Biological Research & Evidence Separation'}
        </h1>
        <p className="text-xs text-app-text-muted max-w-3xl">
          {locale === 'uz'
            ? 'Ushbu bo‘lim tashxis qo‘yuvchi AI chatbot emas va pullik tashqi API ishlatmaydi. U mahalliy SQLite bilimlar grafigi bo‘yicha dalillarni 5 qat’iy darajaga ajratadi: o‘rnatilgan, qo‘llab-quvvatlovchi, ziddiyatli, gipoteza va yetarli dalil bo‘lmagan sohalar.'
            : 'This tool is NOT a diagnostic AI chatbot and uses zero paid external APIs. It deterministically queries the local SQLite knowledge graph and separates findings into 5 strict evidence tiers.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-md bg-caution/10 border border-caution-bright/40 px-4 py-2.5 flex items-center gap-2 text-xs text-app-text">
          <ShieldAlert className="w-4 h-4 text-caution-bright shrink-0" />
          <span>
            {result?.diagnosticDisclaimerUz ||
              'Bu tizim tashxis qo‘yuvchi dastur emas. Natijalar faqat ilmiy tadqiqot va ta’lim uchun mo‘ljallangan.'}
          </span>
        </div>
        <div className="rounded-md bg-electric-blue/10 border border-electric-blue/40 px-4 py-2.5 flex items-center gap-2 text-xs text-app-text">
          <AlertTriangle className="w-4 h-4 text-electric-blue shrink-0" />
          <span className="font-medium">
            {result?.correlationDisclaimerUz ||
              'Korrelyatsiya sababiy bog‘lanishni anglatmaydi (Correlation ≠ Causation).'}
          </span>
        </div>
      </div>

      {/* SEARCH FORM */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runAnalysis();
        }}
        className="rounded-md bg-app-surface-low border border-app-border p-4 grid grid-cols-1 md:grid-cols-[1fr_260px_auto] gap-3 items-end"
      >
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-app-text">
            {locale === 'uz' ? 'Tadqiqot so‘rovi / biomarker / mexanizm' : 'Research Query / Biomarker'}
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-app-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                locale === 'uz'
                  ? 'Masalan: insulin, HbA1c, gipertoniya, buyrak...'
                  : 'e.g., insulin, HbA1c, hypertension, kidney...'
              }
              className="w-full pl-9 pr-3 py-2 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text focus:border-app-border-active focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-app-text">
            {locale === 'uz' ? 'Kasallik bo‘yicha filtrlash' : 'Filter by Disease'}
          </label>
          <select
            value={diseaseId}
            onChange={(e) => setDiseaseId(e.target.value)}
            className="w-full px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text focus:border-app-border-active focus:outline-none"
          >
            <option value="">{locale === 'uz' ? 'Barcha nashr qilinganlar' : 'All published'}</option>
            {diseases.map((d) => (
              <option key={d.id} value={d.id}>
                {locale === 'uz' && d.official_name_uz ? d.official_name_uz : d.official_name}
                {d.icd10_code ? ` (${d.icd10_code})` : ''}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2 rounded bg-electric-blue text-[#060E1F] text-xs font-semibold font-label hover:opacity-90 disabled:opacity-50"
        >
          {loading
            ? locale === 'uz'
              ? 'Tahlil...'
              : 'Analyzing...'
            : locale === 'uz'
              ? 'Dalillarni ajratish'
              : 'Analyze Evidence'}
        </button>
      </form>

      {error && (
        <div className="rounded bg-pathology/15 border border-pathology-bright/40 px-4 py-2.5 text-xs text-pathology-bright">
          {error}
        </div>
      )}

      {/* 5 STRICT EVIDENCE BUCKETS */}
      {result && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {bucketDefs.map((def) => {
              const Icon = def.icon;
              const items = result.buckets[def.key] || [];
              return (
                <div
                  key={def.key}
                  className={`rounded-md bg-app-surface-low border ${def.cls} p-4 flex flex-col gap-3`}
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-app-border/60">
                    <div className={`flex items-center gap-2 font-headline text-sm font-semibold ${def.badgeCls}`}>
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{locale === 'uz' ? def.titleUz : def.titleEn}</span>
                    </div>
                    <span className="font-mono text-xs text-app-text-muted tabular-nums">
                      {items.length}
                    </span>
                  </div>

                  {items.length === 0 ? (
                    <p className="text-xs text-app-text-muted">
                      {locale === 'uz'
                        ? 'Ushbu toifada mos yozuv topilmadi.'
                        : 'No matching entries in this tier.'}
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {items.map((it, idx) => (
                        <li
                          key={it.id || `${def.key}-${idx}`}
                          className="rounded bg-app-surface border border-app-border/60 p-3 space-y-1"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs font-semibold text-app-text">
                              {it.title || it.relationship_type || 'Entry'}
                            </div>
                            {it.code && (
                              <span className="font-mono text-[10px] text-cyan-accent shrink-0">
                                {it.code}
                              </span>
                            )}
                            {typeof it.confidence_score === 'number' && (
                              <span className="font-mono text-[10px] text-app-text-muted shrink-0">
                                {it.confidence_score}%
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-app-text-muted leading-relaxed">
                            {it.summary}
                          </p>
                          {it.citation && (
                            <div className="text-[10px] font-mono text-app-secondary-text pt-0.5">
                              {it.citation}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>

          {/* SEPARATE MODEL SIMULATIONS PANEL (NEVER MIXED WITH CLINICAL EVIDENCE) */}
          {result.model_simulations && result.model_simulations.length > 0 && (
            <div className="rounded-md bg-app-surface-low border border-cyan-accent/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-app-border/60">
                <div className="flex items-center gap-2 font-headline text-sm font-semibold text-cyan-accent">
                  <Activity className="w-4 h-4 shrink-0" />
                  <span>
                    {locale === 'uz'
                      ? 'Bog‘langan hisoblash modellari (klinik dalil emas)'
                      : 'Linked Computational Models (not clinical evidence)'}
                  </span>
                </div>
                <span className="font-mono text-xs text-app-text-muted tabular-nums">
                  {result.model_simulations.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {result.model_simulations.map((m, idx) => (
                  <div key={m.id || idx} className="rounded bg-app-surface border border-app-border/60 p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-app-text">{m.title}</span>
                      <span className="font-mono text-[10px] text-caution-bright">{m.status}</span>
                    </div>
                    <p className="text-xs text-app-text-muted">{m.summary}</p>
                    {m.scale_chain && m.scale_chain.length > 0 && (
                      <div className="text-[10px] font-mono text-cyan-accent pt-1">
                        {m.scale_chain.join(' → ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
