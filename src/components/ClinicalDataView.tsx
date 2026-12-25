import { useEffect, useState } from 'react';
import { Database, ShieldCheck, Layers, ExternalLink, AlertCircle, Activity } from 'lucide-react';
import { Locale } from '../types';

interface ClinicalDataset {
  id: string;
  slug: string;
  name: string;
  data_origin_type: 'real_deidentified' | 'synthetic' | 'clinical_trial' | 'biomarker_lab';
  source_name: string;
  source_url: string | null;
  license: string;
  terms_summary: string | null;
  dataset_version: string | null;
  access_status: string;
  deidentification_status: string;
  estimated_available_records: number | null;
  imported_record_count: number;
  imported_observation_count: number;
  last_import_at: string | null;
  notes_uz: string | null;
  notes_en: string | null;
}

interface ClinicalSummary {
  targetCapacity: number;
  storageEngine: string;
  totals: {
    real_deidentified: number;
    synthetic: number;
    clinical_trial: number;
    biomarker_lab: number;
    allPatients: number;
    allObservations: number;
    totalDatasets: number;
    activeDatasets: number;
  };
  datasets: ClinicalDataset[];
}

const ORIGIN_META: Record<
  ClinicalDataset['data_origin_type'],
  { uz: string; en: string; cls: string }
> = {
  real_deidentified: {
    uz: 'Haqiqiy (de-identifikatsiya)',
    en: 'Real (de-identified)',
    cls: 'border-normal-bright/50 bg-normal/10 text-normal-bright',
  },
  synthetic: {
    uz: 'Sintetik',
    en: 'Synthetic',
    cls: 'border-caution-bright/50 bg-caution/10 text-caution-bright',
  },
  clinical_trial: {
    uz: 'Klinik tadqiqot',
    en: 'Clinical Trial',
    cls: 'border-cyan-accent/50 bg-cyan-accent/10 text-cyan-accent',
  },
  biomarker_lab: {
    uz: 'Biomarker / Lab',
    en: 'Biomarker / Lab',
    cls: 'border-electric-blue/50 bg-electric-blue/10 text-electric-blue',
  },
};

export function ClinicalDataView({ locale }: { locale: Locale }) {
  const [summary, setSummary] = useState<ClinicalSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    fetch('/api/clinical/summary')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Failed to load clinical data summary'))))
      .then((d: ClinicalSummary) => {
        setSummary(d);
        setError('');
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Error'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex-1 p-4 max-w-[1440px] w-full mx-auto flex flex-col gap-4">
      <div className="rounded-md bg-app-surface-low border border-app-border p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono text-cyan-accent">
            <Database className="w-3.5 h-3.5" />
            <span>
              {locale === 'uz'
                ? 'KENGAYTIRILADIGAN KLINIK MAʼLUMOTLAR TIZIMI'
                : 'LARGE-SCALE CLINICAL DATA INFRASTRUCTURE'}
            </span>
          </div>
          <h1 className="font-headline text-2xl font-bold text-app-text">
            {locale === 'uz'
              ? 'Klinik Maʼlumotlar va Bemor Bazasi'
              : 'Clinical Datasets & Patient Registry'}
          </h1>
          <p className="text-xs text-app-text-muted max-w-3xl">
            {locale === 'uz'
              ? "Tizim kamida 4 million bemor yozuvini indekslangan va partiyali (batch) import orqali qo‘llab-quvvatlashga mo‘ljallangan. Haqiqiy de-identifikatsiyalangan, sintetik, klinik tadqiqot va laboratoriya maʼlumotlari qatʼiy ajratib ko‘rsatiladi."
              : 'Architected for 4M+ patient records via indexed batched imports. Real de-identified, synthetic, clinical trial, and biomarker/lab cohorts are strictly separated.'}
          </p>
        </div>
        <div className="rounded bg-app-surface border border-app-border px-4 py-3 text-right shrink-0">
          <div className="text-[11px] text-app-text-muted">
            {locale === 'uz' ? 'Maqsadli sig‘im' : 'Target Capacity'}
          </div>
          <div className="font-mono text-lg font-bold text-cyan-accent tabular-nums">
            {(summary?.targetCapacity || 4000000).toLocaleString()}+
          </div>
          <div className="text-[10px] text-app-text-muted">
            {locale === 'uz' ? 'Indekslangan arxitektura' : 'Indexed architecture'}
          </div>
        </div>
      </div>

      <div className="rounded-md bg-caution/10 border border-caution-bright/40 px-4 py-3 flex items-start gap-2.5 text-xs text-app-text">
        <AlertCircle className="w-4 h-4 text-caution-bright shrink-0 mt-0.5" />
        <p>
          {locale === 'uz'
            ? "Halol holat: 4 million bemor yozuvi hozircha bazaga yuklanmagan. Quyidagi raqamlar faqat serverdagi SQLite bazasida haqiqatan import qilingan yozuvlar sonini ko‘rsatadi. Ochiq va qonuniy datasetlarni (masalan, Synthea, PhysioNet) Admin CMS → Klinik maʼlumotlar bo‘limidan CSV/JSON/JSONL formatida partiyalab yuklash mumkin."
            : 'Honest status: 4 million records are not pre-loaded. The counts below reflect only records actually imported into the database. Authorized public datasets (e.g., Synthea, PhysioNet) can be batch-imported via Admin CMS → Clinical Data.'}
        </p>
      </div>

      {error && (
        <div className="rounded bg-pathology/15 border border-pathology-bright/40 px-4 py-3 text-xs text-pathology-bright">
          {error}
        </div>
      )}

      {/* STRICTLY SEPARATED ORIGIN COUNTS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {(
          [
            {
              key: 'real_deidentified',
              label: locale === 'uz' ? 'Haqiqiy (de-identifikatsiya)' : 'Real (de-identified)',
              value: summary?.totals.real_deidentified ?? 0,
              tone: 'text-normal-bright',
              desc: locale === 'uz' ? 'Ruxsatli klinik manbalar (MIMIC, eICU)' : 'Credentialed clinical cohorts',
            },
            {
              key: 'synthetic',
              label: locale === 'uz' ? 'Sintetik bemorlar' : 'Synthetic Patients',
              value: summary?.totals.synthetic ?? 0,
              tone: 'text-caution-bright',
              desc: locale === 'uz' ? 'Masalan, Synthea ochiq generatori' : 'e.g., Synthea open-source',
            },
            {
              key: 'clinical_trial',
              label: locale === 'uz' ? 'Klinik tadqiqotlar' : 'Clinical Trials',
              value: summary?.totals.clinical_trial ?? 0,
              tone: 'text-cyan-accent',
              desc: locale === 'uz' ? 'Tadqiqot kohortlari va protokollar' : 'Structured trial cohorts',
            },
            {
              key: 'biomarker_lab',
              label: locale === 'uz' ? 'Biomarker / Laboratoriya' : 'Biomarker / Lab',
              value: summary?.totals.biomarker_lab ?? 0,
              tone: 'text-electric-blue',
              desc: locale === 'uz' ? 'Laboratoriya kuzatuv yozuvlari' : 'Structured lab observations',
            },
          ] as const
        ).map((card) => (
          <div
            key={card.key}
            className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col gap-1"
          >
            <div className="text-xs text-app-text-muted">{card.label}</div>
            <div className={`font-mono text-2xl font-bold tabular-nums ${card.tone}`}>
              {loading ? '...' : card.value.toLocaleString()}
            </div>
            <div className="text-[11px] text-app-text-muted">{card.desc}</div>
          </div>
        ))}
      </div>

      {/* INFRASTRUCTURE SUMMARY */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="rounded-md bg-app-surface-low border border-app-border p-3.5 flex items-center gap-3">
          <Activity className="w-5 h-5 text-cyan-accent shrink-0" />
          <div>
            <div className="text-app-text-muted">
              {locale === 'uz' ? 'Import qilingan kuzatuvlar' : 'Imported Observations'}
            </div>
            <div className="font-mono text-base font-semibold text-app-text tabular-nums">
              {summary?.totals.allObservations.toLocaleString() ?? 0}
            </div>
          </div>
        </div>
        <div className="rounded-md bg-app-surface-low border border-app-border p-3.5 flex items-center gap-3">
          <Layers className="w-5 h-5 text-electric-blue shrink-0" />
          <div>
            <div className="text-app-text-muted">
              {locale === 'uz' ? 'Ro‘yxatdan o‘tgan datasetlar' : 'Catalogued Datasets'}
            </div>
            <div className="font-mono text-base font-semibold text-app-text tabular-nums">
              {summary?.totals.totalDatasets ?? 0} ({summary?.totals.activeDatasets ?? 0}{' '}
              {locale === 'uz' ? 'faol' : 'imported'})
            </div>
          </div>
        </div>
        <div className="rounded-md bg-app-surface-low border border-app-border p-3.5 flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-normal-bright shrink-0" />
          <div className="min-w-0">
            <div className="text-app-text-muted">
              {locale === 'uz' ? 'Saqlash dvigateli' : 'Storage Engine'}
            </div>
            <div className="text-[11px] font-medium text-app-text truncate">
              {summary?.storageEngine || 'SQLite WAL'}
            </div>
          </div>
        </div>
      </div>

      {/* DATASET CATALOG TABLE */}
      <div className="rounded-md bg-app-surface-low border border-app-border overflow-hidden">
        <div className="px-4 py-3 border-b border-app-border flex items-center justify-between">
          <h2 className="font-headline text-sm font-semibold text-app-text">
            {locale === 'uz'
              ? 'Rasmiy va ochiq klinik dataset manbalari katalogi'
              : 'Evaluated Public & Credentialed Clinical Dataset Sources'}
          </h2>
          <span className="text-[11px] font-mono text-app-text-muted">
            Synthea · MIMIC-IV · eICU-CRD · PhysioNet
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-app-surface text-app-text-muted border-b border-app-border">
              <tr>
                <th className="py-2.5 px-3 font-semibold">{locale === 'uz' ? 'Manba' : 'Dataset'}</th>
                <th className="py-2.5 px-3 font-semibold">{locale === 'uz' ? 'Turi' : 'Origin Type'}</th>
                <th className="py-2.5 px-3 font-semibold">{locale === 'uz' ? 'Litsenziya' : 'License'}</th>
                <th className="py-2.5 px-3 font-semibold">{locale === 'uz' ? 'De-identifikatsiya' : 'De-identification'}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{locale === 'uz' ? 'Import qilingan' : 'Imported'}</th>
                <th className="py-2.5 px-3 font-semibold">{locale === 'uz' ? 'Holati' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-app-border/60">
              {(summary?.datasets || []).map((ds) => {
                const meta = ORIGIN_META[ds.data_origin_type] || ORIGIN_META.synthetic;
                return (
                  <tr key={ds.id} className="hover:bg-app-surface/40">
                    <td className="py-3 px-3">
                      <div className="font-semibold text-app-text flex items-center gap-1.5">
                        <span>{ds.name}</span>
                        {ds.source_url && (
                          <a
                            href={ds.source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-cyan-accent hover:underline"
                            aria-label={ds.name}
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <div className="text-[11px] text-app-text-muted mt-0.5 max-w-md">
                        {locale === 'uz' ? ds.notes_uz || ds.terms_summary : ds.notes_en || ds.terms_summary}
                      </div>
                      {ds.dataset_version && (
                        <div className="text-[10px] font-mono text-app-text-muted mt-0.5">
                          v{ds.dataset_version}
                          {ds.estimated_available_records
                            ? ` · ~${ds.estimated_available_records.toLocaleString()} ${locale === 'uz' ? 'mavjud' : 'available'}`
                            : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-sm border text-[11px] font-semibold ${meta.cls}`}>
                        {meta[locale]}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-app-secondary-text max-w-[200px]">
                      {ds.license}
                    </td>
                    <td className="py-3 px-3 text-app-text-muted max-w-[180px]">
                      {ds.deidentification_status}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      <div className="font-semibold text-app-text">
                        {ds.imported_record_count.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-app-text-muted">
                        {ds.imported_observation_count.toLocaleString()} obs
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`text-[11px] font-mono ${
                          ds.imported_record_count > 0 ? 'text-normal-bright' : 'text-app-text-muted'
                        }`}
                      >
                        {ds.imported_record_count > 0
                          ? locale === 'uz'
                            ? 'Qisman yuklangan'
                            : 'Imported (partial)'
                          : locale === 'uz'
                            ? 'Katalogda (0 yozuv)'
                            : 'Catalog only (0)'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
