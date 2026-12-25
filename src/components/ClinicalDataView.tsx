import { useEffect, useState } from 'react';
import { Database, ShieldCheck, Layers, ExternalLink, AlertCircle, Activity } from 'lucide-react';
import { Locale } from '../types';
import { useI18n } from '../i18n';
import { ProgressiveGlossaryBox } from './ProgressiveGlossaryBox';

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

const ORIGIN_CLS: Record<ClinicalDataset['data_origin_type'], string> = {
  real_deidentified: 'border-normal-bright/50 bg-normal/10 text-normal-bright',
  synthetic: 'border-caution-bright/50 bg-caution/10 text-caution-bright',
  clinical_trial: 'border-cyan-accent/50 bg-cyan-accent/10 text-cyan-accent',
  biomarker_lab: 'border-electric-blue/50 bg-electric-blue/10 text-electric-blue',
};

export function ClinicalDataView({ locale }: { locale: Locale }) {
  const { t, pick, statusLabel } = useI18n();
  const [summary, setSummary] = useState<ClinicalSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    fetch('/api/clinical/summary')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(t('common.networkError')))))
      .then((d: ClinicalSummary) => {
        setSummary(d);
        setError('');
      })
      .catch((err) => setError(err instanceof Error ? err.message : t('common.errorGeneric')))
      .finally(() => setLoading(false));
  }, [t]);

  return (
    <div className="flex-1 p-4 max-w-[1440px] w-full mx-auto flex flex-col gap-4">
      <div className="rounded-md bg-app-surface-low border border-app-border p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono text-cyan-accent">
            <Database className="w-3.5 h-3.5" />
            <span>
              {pick({
                uz: 'KENGAYTIRILADIGAN KLINIK MAʼLUMOTLAR TIZIMI',
                en: 'LARGE-SCALE CLINICAL DATA INFRASTRUCTURE',
                ru: 'МАСШТАБИРУЕМАЯ ИНФРАСТРУКТУРА КЛИНИЧЕСКИХ ДАННЫХ',
              })}
            </span>
          </div>
          <h1 className="font-headline text-2xl font-bold text-app-text">
            {pick({
              uz: 'Klinik maʼlumotlar va bemor bazasi',
              en: 'Clinical Datasets & Patient Registry',
              ru: 'Клинические датасеты и реестр пациентов',
            })}
          </h1>
          <p className="text-xs text-app-text-muted max-w-3xl">
            {pick({
              uz: 'Tizim kamida 4 million bemor yozuvini indekslangan va partiyali (batch) import orqali qo‘llab-quvvatlashga mo‘ljallangan. Haqiqiy de-identifikatsiyalangan, sintetik, klinik tadqiqot va laboratoriya maʼlumotlari qatʼiy ajratib ko‘rsatiladi.',
              en: 'Architected for 4M+ patient records via indexed batched imports. Real de-identified, synthetic, clinical trial, and biomarker/lab cohorts are strictly separated.',
              ru: 'Архитектура рассчитана на 4 млн+ записей через пакетный импорт. Реальные обезличенные, синтетические, клинические и лабораторные когорты строго разделены.',
            })}
          </p>
        </div>
        <div className="rounded bg-app-surface border border-app-border px-4 py-3 text-right shrink-0">
          <div className="text-[11px] text-app-text-muted">
            {pick({ uz: 'Maqsadli sig‘im', en: 'Target Capacity', ru: 'Целевая ёмкость' })}
          </div>
          <div className="font-mono text-lg font-bold text-cyan-accent tabular-nums">
            {(summary?.targetCapacity || 4000000).toLocaleString()}+
          </div>
          <div className="text-[10px] text-app-text-muted">
            {pick({
              uz: 'Indekslangan arxitektura',
              en: 'Indexed architecture',
              ru: 'Индексированная архитектура',
            })}
          </div>
        </div>
      </div>

      <ProgressiveGlossaryBox
        termIds={['deidentification', 'synthetic-data', 'provenance']}
        summaryUz="Bu bo‘limdagi raqamlar haqiqiy SQLite bazasidagi import qilingan yozuvlarni ko‘rsatadi. Katalogga kiritilgan, ammo yuklanmagan tashqi datasetlar 0 yozuv sifatida alohida belgilanadi."
        summaryEn="Counts shown below reflect strictly what has been imported into the local SQLite database. Catalogued external datasets without local imports remain marked as 0 records."
        summaryRu="Показатели ниже отражают только реально импортированные записи в локальной базе SQLite. Внешние датасеты из каталога без импорта отмечаются как 0 записей."
      />

      <div className="rounded-md bg-caution/10 border border-caution-bright/40 px-4 py-3 flex items-start gap-2.5 text-xs text-app-text">
        <AlertCircle className="w-4 h-4 text-caution-bright shrink-0 mt-0.5" />
        <p>
          {pick({
            uz: 'Halol holat: 4 million bemor yozuvi hozircha bazaga yuklanmagan. Quyidagi raqamlar faqat serverdagi SQLite bazasida haqiqatan import qilingan yozuvlar sonini ko‘rsatadi. Ochiq va qonuniy datasetlarni (masalan, Synthea, PhysioNet) Admin panel → Klinik maʼlumotlar bo‘limidan CSV/JSON/JSONL formatida partiyalab yuklash mumkin.',
            en: 'Honest status: 4 million records are not pre-loaded. The counts below reflect only records actually imported into the database. Authorized public datasets (e.g., Synthea, PhysioNet) can be batch-imported via Admin CMS → Clinical Data.',
            ru: 'Фактический статус: 4 млн записей не предзагружены. Счётчики ниже отражают только реально импортированные данные в базе. Авторизованные открытые датасеты (например, Synthea, PhysioNet) можно импортировать через Админ-панель → Клинические данные.',
          })}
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
              key: 'real_deidentified' as const,
              value: summary?.totals.real_deidentified ?? 0,
              tone: 'text-normal-bright',
              desc: {
                uz: 'Ruxsatli klinik manbalar (MIMIC, eICU)',
                en: 'Credentialed clinical cohorts',
                ru: 'Авторизованные клинические когорты',
              },
            },
            {
              key: 'synthetic' as const,
              value: summary?.totals.synthetic ?? 0,
              tone: 'text-caution-bright',
              desc: {
                uz: 'Masalan, Synthea ochiq generatori',
                en: 'e.g., Synthea open-source generator',
                ru: 'Например, открытый генератор Synthea',
              },
            },
            {
              key: 'clinical_trial' as const,
              value: summary?.totals.clinical_trial ?? 0,
              tone: 'text-cyan-accent',
              desc: {
                uz: 'Tadqiqot kohortlari va protokollar',
                en: 'Structured trial cohorts',
                ru: 'Структурированные когорты исследований',
              },
            },
            {
              key: 'biomarker_lab' as const,
              value: summary?.totals.biomarker_lab ?? 0,
              tone: 'text-electric-blue',
              desc: {
                uz: 'Laboratoriya kuzatuv yozuvlari',
                en: 'Structured lab observations',
                ru: 'Лабораторные наблюдения',
              },
            },
          ]
        ).map((card) => (
          <div
            key={card.key}
            className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col gap-1"
          >
            <div className="text-xs text-app-text-muted">{statusLabel('origin', card.key)}</div>
            <div className={`font-mono text-2xl font-bold tabular-nums ${card.tone}`}>
              {loading ? '...' : card.value.toLocaleString()}
            </div>
            <div className="text-[11px] text-app-text-muted">{pick(card.desc)}</div>
          </div>
        ))}
      </div>

      {/* INFRASTRUCTURE SUMMARY */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="rounded-md bg-app-surface-low border border-app-border p-3.5 flex items-center gap-3">
          <Activity className="w-5 h-5 text-cyan-accent shrink-0" />
          <div>
            <div className="text-app-text-muted">
              {pick({
                uz: 'Import qilingan kuzatuvlar',
                en: 'Imported Observations',
                ru: 'Импортированные наблюдения',
              })}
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
              {pick({
                uz: 'Ro‘yxatdan o‘tgan datasetlar',
                en: 'Catalogued Datasets',
                ru: 'Датасетов в каталоге',
              })}
            </div>
            <div className="font-mono text-base font-semibold text-app-text tabular-nums">
              {summary?.totals.totalDatasets ?? 0} ({summary?.totals.activeDatasets ?? 0}{' '}
              {pick({ uz: 'faol', en: 'imported', ru: 'импорт.' })})
            </div>
          </div>
        </div>
        <div className="rounded-md bg-app-surface-low border border-app-border p-3.5 flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-normal-bright shrink-0" />
          <div className="min-w-0">
            <div className="text-app-text-muted">
              {pick({ uz: 'Saqlash dvigateli', en: 'Storage Engine', ru: 'Движок хранения' })}
            </div>
            <div className="text-[11px] font-medium text-app-text truncate">
              {summary?.storageEngine || 'SQLite WAL'}
            </div>
          </div>
        </div>
      </div>

      {/* DATASET CATALOG TABLE */}
      <div className="rounded-md bg-app-surface-low border border-app-border overflow-hidden">
        <div className="px-4 py-3 border-b border-app-border flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline text-sm font-semibold text-app-text">
            {pick({
              uz: 'Rasmiy va ochiq klinik dataset manbalari katalogi',
              en: 'Evaluated Public & Credentialed Clinical Dataset Sources',
              ru: 'Каталог открытых и авторизованных клинических источников',
            })}
          </h2>
          <span className="text-[11px] font-mono text-app-text-muted">
            Synthea · MIMIC-IV · eICU-CRD · PhysioNet
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-app-surface text-app-text-muted border-b border-app-border">
              <tr>
                <th className="py-2.5 px-3 font-semibold">{t('common.source')}</th>
                <th className="py-2.5 px-3 font-semibold">{t('common.type')}</th>
                <th className="py-2.5 px-3 font-semibold">
                  {pick({ uz: 'Litsenziya', en: 'License', ru: 'Лицензия' })}
                </th>
                <th className="py-2.5 px-3 font-semibold">
                  {pick({
                    uz: 'De-identifikatsiya',
                    en: 'De-identification',
                    ru: 'Обезличивание',
                  })}
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  {pick({ uz: 'Import qilingan', en: 'Imported', ru: 'Импортировано' })}
                </th>
                <th className="py-2.5 px-3 font-semibold">{t('common.status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-app-border/60">
              {(summary?.datasets || []).map((ds) => {
                const cls = ORIGIN_CLS[ds.data_origin_type] || ORIGIN_CLS.synthetic;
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
                        {locale === 'uz'
                          ? ds.notes_uz || ds.terms_summary
                          : ds.notes_en || ds.notes_uz || ds.terms_summary}
                      </div>
                      {ds.dataset_version && (
                        <div className="text-[10px] font-mono text-app-text-muted mt-0.5">
                          v{ds.dataset_version}
                          {ds.estimated_available_records
                            ? ` · ~${ds.estimated_available_records.toLocaleString()} ${pick({
                                uz: 'mavjud',
                                en: 'available',
                                ru: 'доступно',
                              })}`
                            : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-sm border text-[11px] font-semibold ${cls}`}>
                        {statusLabel('origin', ds.data_origin_type)}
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
                        {ds.imported_observation_count.toLocaleString()} {t('clinical.obsShort')}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`text-[11px] font-mono ${
                          ds.imported_record_count > 0 ? 'text-normal-bright' : 'text-app-text-muted'
                        }`}
                      >
                        {ds.imported_record_count > 0
                          ? pick({
                              uz: 'Qisman yuklangan',
                              en: 'Imported (partial)',
                              ru: 'Частично загружено',
                            })
                          : t('clinical.catalogOnly')}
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
