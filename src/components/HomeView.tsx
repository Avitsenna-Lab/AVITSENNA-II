import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Database,
  Dna,
  FlaskConical,
  GraduationCap,
  Layers,
  Microscope,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type { AudienceLevel, RouteId } from '../types';

interface LiveStats {
  publishedDiseases: number;
  categories: number;
  entities: number;
  sources: number;
  importedPatients: number;
  cataloguedDatasets: number;
}

interface HomeViewProps {
  onNavigate: (route: RouteId) => void;
}

const SCALE_CHAIN = [
  { key: 'molekula', uz: 'Molekula', en: 'Molecule', ru: 'Молекула' },
  { key: 'hujayra', uz: 'Hujayra', en: 'Cell', ru: 'Клетка' },
  { key: 'toqima', uz: 'To‘qima', en: 'Tissue', ru: 'Ткань' },
  { key: 'organ', uz: 'Organ', en: 'Organ', ru: 'Орган' },
  { key: 'tizim', uz: 'Organ tizimi', en: 'Organ System', ru: 'Система органов' },
  { key: 'organizm', uz: 'Organizm', en: 'Organism', ru: 'Организм' },
];

export function HomeView({ onNavigate }: HomeViewProps) {
  const { locale, t, pick, audience, setAudience } = useI18n();
  const [stats, setStats] = useState<LiveStats | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/diseases?limit=1').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/categories').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/biology/entities').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/sources').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/clinical/summary').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([d, c, e, s, cl]) => {
        if (!active) return;
        setStats({
          publishedDiseases: typeof d?.total === 'number' ? d.total : (Array.isArray(d?.items) ? d.items.length : 0),
          categories: Array.isArray(c?.categories) ? c.categories.length : 0,
          entities: Array.isArray(e?.items) ? e.items.length : 0,
          sources: Array.isArray(s?.items) ? s.items.length : 0,
          importedPatients: typeof cl?.totals?.allPatients === 'number' ? cl.totals.allPatients : 0,
          cataloguedDatasets: typeof cl?.totals?.totalDatasets === 'number' ? cl.totals.totalDatasets : (Array.isArray(cl?.datasets) ? cl.datasets.length : 0),
        });
      })
      .catch(() => {
        if (active) setStats(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const audienceCards: Array<{
    id: AudienceLevel;
    icon: typeof Users;
    title: string;
    desc: string;
    target: RouteId;
  }> = [
    { id: 'general', icon: Users, title: t('audience.general.title'), desc: t('audience.general.desc'), target: 'diseases' },
    { id: 'student', icon: GraduationCap, title: t('audience.student.title'), desc: t('audience.student.desc'), target: 'anatomy' },
    { id: 'clinician', icon: Stethoscope, title: t('audience.clinician.title'), desc: t('audience.clinician.desc'), target: 'clinical-data' },
    { id: 'researcher', icon: Microscope, title: t('audience.researcher.title'), desc: t('audience.researcher.desc'), target: 'biological-search' },
  ];

  const moduleCards: Array<{
    route: RouteId;
    icon: typeof Stethoscope;
    title: string;
    desc: string;
  }> = [
    {
      route: 'diseases',
      icon: Stethoscope,
      title: t('nav.diseases'),
      desc: pick({
        uz: 'ICD-10, ICD-11, MONDO va DOID kodlari asosida tuzilgan kasalliklar bilim bazasi.',
        en: 'Structured disease profiles indexed with ICD-10, ICD-11, MONDO, and DOID codes.',
        ru: 'База заболеваний со стандартными кодами ICD-10, ICD-11, MONDO и DOID.',
      }),
    },
    {
      route: 'anatomy',
      icon: Layers,
      title: t('nav.anatomy'),
      desc: pick({
        uz: 'Organ tizimlari, qon tomirlari, nervlar va hujayra darajasidagi interaktiv 2D atlas.',
        en: 'Interactive 2D atlas across organ systems, vessels, nerves, and cellular context.',
        ru: 'Интерактивный 2D-атлас систем органов, сосудов, нервов и клеточного уровня.',
      }),
    },
    {
      route: 'biological-search',
      icon: Dna,
      title: t('subnav.biologyTree'),
      desc: pick({
        uz: 'Gen, oqsil, biomarker va organlar orasidagi bog‘lanishlarni tekshiruvchi graf qidiruvi.',
        en: 'Live knowledge graph tracing gene, protein, biomarker, and organ relationships.',
        ru: 'Граф знаний, связывающий гены, белки, биомаркеры и органы.',
      }),
    },
    {
      route: 'simulation',
      icon: Activity,
      title: t('subnav.simulation'),
      desc: pick({
        uz: 'O‘quv darajasidagi fiziologik dinamika (glukoza–insulin) simulyatsiya moduli.',
        en: 'Deterministic educational physiology models such as glucose–insulin dynamics.',
        ru: 'Учебные детерминированные физиологические модели (глюкоза–инсулин).',
      }),
    },
    {
      route: 'clinical-data',
      icon: Database,
      title: t('nav.clinical'),
      desc: pick({
        uz: 'Klinik datasetlar katalogi, sintetik va haqiqiy ma’lumotlarni ajratish hamda laboratoriya tahlili.',
        en: 'Clinical dataset registry separating synthetic and de-identified cohorts plus lab tools.',
        ru: 'Реестр клинических датасетов с разделением синтетических и реальных данных.',
      }),
    },
    {
      route: 'research',
      icon: FlaskConical,
      title: t('nav.research'),
      desc: pick({
        uz: 'Virtual tadqiqot, shaxsiy egizak va tibbiy bilim testlari yagona bo‘limda.',
        en: 'Virtual patient research, personal human twin tracker, and education quizzes.',
        ru: 'Виртуальные исследования, личный двойник и образовательные тесты.',
      }),
    },
  ];

  const kpiItems = [
    { label: t('home.statDiseases'), value: stats?.publishedDiseases ?? '—', route: 'diseases' as RouteId },
    { label: t('home.statCategories'), value: stats?.categories ?? '—', route: 'diseases' as RouteId },
    { label: t('home.statEntities'), value: stats?.entities ?? '—', route: 'biological-search' as RouteId },
    { label: t('home.statSources'), value: stats?.sources ?? '—', route: 'data' as RouteId },
    { label: t('home.statPatients'), value: stats?.importedPatients ?? '—', route: 'clinical-data' as RouteId },
    { label: t('home.statDatasets'), value: stats?.cataloguedDatasets ?? '—', route: 'clinical-data' as RouteId },
  ];

  return (
    <main className="flex-1 bg-app-bg text-app-text">
      {/* Hero section */}
      <section className="border-b border-app-border bg-app-surface-lowest">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 lg:py-14 space-y-6">
          <div className="max-w-3xl space-y-4">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-cyan-accent">
              {t('home.eyebrow')}
            </div>
            <h1 className="font-headline text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.12] text-app-text">
              {t('home.title')}
            </h1>
            <p className="text-sm sm:text-base text-app-text-muted leading-relaxed">
              {t('home.subtitle')}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('diseases')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-electric-blue text-[#060E1F] text-sm font-semibold font-label hover:opacity-90 transition-opacity"
              >
                <Stethoscope className="w-4 h-4" />
                <span>{t('home.ctaDiseases')}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('anatomy')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-app-surface border border-app-border-active text-app-text text-sm font-semibold font-label hover:bg-app-surface-high transition-colors"
              >
                <Layers className="w-4 h-4 text-cyan-accent" />
                <span>{t('home.ctaAnatomy')}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded border border-app-border text-app-text-muted hover:text-app-text text-sm font-medium transition-colors"
              >
                <BookOpen className="w-4 h-4" />
                <span>{t('home.ctaAbout')}</span>
              </button>
            </div>
          </div>

          {/* Live SQLite stats bar */}
          <div className="pt-4 border-t border-app-border/70 space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {kpiItems.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  className="text-left rounded border border-app-border bg-app-surface-low hover:border-app-border-active px-3.5 py-3 transition-colors"
                >
                  <div className="font-mono text-2xl font-bold text-app-text tabular-nums leading-none">
                    {item.value}
                  </div>
                  <div className="text-[11px] text-app-text-muted mt-1.5 leading-snug">
                    {item.label}
                  </div>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-app-text-muted">{t('home.statsNote')}</p>
          </div>
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-10">
        {/* Biological Scale Chain */}
        <section className="space-y-3">
          <h2 className="font-headline text-base font-semibold text-app-text">
            {t('home.scaleHeading')}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {SCALE_CHAIN.map((step, i) => (
              <div key={step.key} className="flex items-center gap-2">
                <span className="px-3 py-1.5 rounded border border-app-border bg-app-surface-low text-xs font-mono text-app-text">
                  {locale === 'ru' ? step.ru : locale === 'en' ? step.en : step.uz}
                </span>
                {i < SCALE_CHAIN.length - 1 && (
                  <ArrowRight className="w-3.5 h-3.5 text-cyan-accent shrink-0" aria-hidden="true" />
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Audience Entry Levels */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-headline text-lg font-semibold text-app-text">
                {t('home.audienceHeading')}
              </h2>
              <p className="text-xs text-app-text-muted mt-0.5">{t('home.audienceSub')}</p>
            </div>
            <span className="text-[11px] text-cyan-accent inline-flex items-center gap-1">
              <UserCheck className="w-3.5 h-3.5" />
              <span>{t('audience.hint')}</span>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {audienceCards.map((card) => {
              const Icon = card.icon;
              const selected = audience === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    setAudience(card.id);
                    onNavigate(card.target);
                  }}
                  className={`text-left rounded-md border p-4 flex flex-col gap-2.5 transition-colors ${
                    selected
                      ? 'bg-app-surface border-app-border-active'
                      : 'bg-app-surface-low border-app-border hover:border-app-border-active'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon className={`w-5 h-5 ${selected ? 'text-cyan-accent' : 'text-app-secondary-text'}`} />
                    <ArrowRight className="w-4 h-4 text-app-text-muted" />
                  </div>
                  <div className="font-headline text-sm font-semibold text-app-text">{card.title}</div>
                  <p className="text-xs text-app-text-muted leading-relaxed">{card.desc}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Core Modules */}
        <section className="space-y-3">
          <h2 className="font-headline text-lg font-semibold text-app-text">
            {t('home.modulesHeading')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {moduleCards.map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.route}
                  type="button"
                  onClick={() => onNavigate(m.route)}
                  className="text-left rounded-md border border-app-border bg-app-surface-low hover:border-app-border-active p-4 space-y-2 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-2">
                      <Icon className="w-4 h-4 text-cyan-accent" />
                      <span className="font-headline text-sm font-semibold text-app-text">
                        {m.title}
                      </span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-app-text-muted" />
                  </div>
                  <p className="text-xs text-app-text-muted leading-relaxed">{m.desc}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Scientific Disclaimer & Glossary Link */}
        <section className="rounded-md border border-app-border bg-app-surface-low p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 max-w-3xl">
            <ShieldCheck className="w-5 h-5 text-cyan-accent shrink-0 mt-0.5" />
            <p className="text-xs text-app-text-muted leading-relaxed">{t('home.disclaimer')}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-app-border-active text-xs font-semibold text-cyan-accent hover:bg-app-surface shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{t('home.glossaryCta')}</span>
          </button>
        </section>
      </div>
    </main>
  );
}
