import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Database, Globe, Search, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n';
import { GLOSSARY_ENTRIES } from '../data/glossary';

export function AboutView() {
  const { t, pick } = useI18n();
  const [glossaryQ, setGlossaryQ] = useState('');
  const [live, setLive] = useState<{
    diseases: number;
    sources: number;
    patients: number;
    datasets: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/diseases?limit=1').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/sources').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/clinical/summary').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([d, s, cl]) => {
        if (!active) return;
        setLive({
          diseases: typeof d?.total === 'number' ? d.total : 0,
          sources: Array.isArray(s?.items) ? s.items.length : 0,
          patients: typeof cl?.totals?.allPatients === 'number' ? cl.totals.allPatients : 0,
          datasets: typeof cl?.totals?.totalDatasets === 'number' ? cl.totals.totalDatasets : (Array.isArray(cl?.datasets) ? cl.datasets.length : 0),
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const pillars = [
    { t: t('about.pillar1.t'), d: t('about.pillar1.d') },
    { t: t('about.pillar2.t'), d: t('about.pillar2.d') },
    { t: t('about.pillar3.t'), d: t('about.pillar3.d') },
    { t: t('about.pillar4.t'), d: t('about.pillar4.d') },
    { t: t('about.pillar5.t'), d: t('about.pillar5.d') },
    { t: t('about.pillar6.t'), d: t('about.pillar6.d') },
    { t: t('about.pillar7.t'), d: t('about.pillar7.d') },
  ];

  const filteredGlossary = useMemo(() => {
    const q = glossaryQ.trim().toLowerCase();
    if (!q) return GLOSSARY_ENTRIES;
    return GLOSSARY_ENTRIES.filter(
      (g) =>
        g.term.toLowerCase().includes(q) ||
        pick(g.short).toLowerCase().includes(q) ||
        pick(g.detail).toLowerCase().includes(q)
    );
  }, [glossaryQ, pick]);

  return (
    <main className="flex-1 bg-app-bg text-app-text">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-8">
        <header className="space-y-3 border-b border-app-border pb-6">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-cyan-accent">
            {t('about.eyebrow')}
          </div>
          <h1 className="font-headline text-3xl font-bold text-app-text">{t('about.title')}</h1>
          <p className="text-sm sm:text-base text-app-text-muted max-w-3xl leading-relaxed">
            {t('about.lead')}
          </p>
        </header>

        {/* Honest Current State & Open Access */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-md border border-app-border bg-app-surface-low p-5 space-y-3">
            <div className="flex items-center gap-2 text-cyan-accent">
              <Database className="w-4 h-4" />
              <h2 className="font-headline text-sm font-semibold text-app-text">
                {t('about.honestyTitle')}
              </h2>
            </div>
            <p className="text-xs text-app-text-muted leading-relaxed">{t('about.honestyDesc')}</p>
            <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
              <div className="rounded border border-app-border bg-app-surface-lowest p-3">
                <div className="font-mono text-xl font-bold text-app-text tabular-nums">{live?.diseases ?? '—'}</div>
                <div className="text-app-text-muted">{t('home.statDiseases')}</div>
              </div>
              <div className="rounded border border-app-border bg-app-surface-lowest p-3">
                <div className="font-mono text-xl font-bold text-app-text tabular-nums">{live?.sources ?? '—'}</div>
                <div className="text-app-text-muted">{t('home.statSources')}</div>
              </div>
              <div className="rounded border border-app-border bg-app-surface-lowest p-3">
                <div className="font-mono text-xl font-bold text-app-text tabular-nums">{live?.patients ?? '—'}</div>
                <div className="text-app-text-muted">{t('home.statPatients')}</div>
              </div>
              <div className="rounded border border-app-border bg-app-surface-lowest p-3">
                <div className="font-mono text-xl font-bold text-app-text tabular-nums">{live?.datasets ?? '—'}</div>
                <div className="text-app-text-muted">{t('home.statDatasets')}</div>
              </div>
            </div>
          </div>

          <div className="rounded-md border border-app-border bg-app-surface-low p-5 space-y-3">
            <div className="flex items-center gap-2 text-cyan-accent">
              <Globe className="w-4 h-4" />
              <h2 className="font-headline text-sm font-semibold text-app-text">
                {t('about.openAccessTitle')}
              </h2>
            </div>
            <p className="text-xs text-app-text-muted leading-relaxed">{t('about.openAccessDesc')}</p>
            <div className="flex items-start gap-2 rounded border border-app-border bg-app-surface-lowest p-3 text-xs text-app-text-muted">
              <ShieldCheck className="w-4 h-4 text-normal-bright shrink-0 mt-0.5" />
              <span>{t('home.disclaimer')}</span>
            </div>
          </div>
        </section>

        {/* 7 Pillars */}
        <section className="space-y-3">
          <h2 className="font-headline text-lg font-semibold text-app-text">
            {t('about.pillarsTitle')}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {pillars.map((p, idx) => (
              <div key={p.t} className="rounded-md border border-app-border bg-app-surface-low p-4 space-y-1.5">
                <div className="font-mono text-[11px] text-cyan-accent tabular-nums">0{idx + 1}</div>
                <div className="font-headline text-sm font-semibold text-app-text">{p.t}</div>
                <p className="text-xs text-app-text-muted leading-relaxed">{p.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Searchable Scientific Glossary */}
        <section id="glossary" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-cyan-accent" />
              <h2 className="font-headline text-lg font-semibold text-app-text">
                {t('about.glossaryTitle')} ({filteredGlossary.length})
              </h2>
            </div>
            <div className="relative w-full sm:w-80">
              <Search className="w-3.5 h-3.5 text-app-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={glossaryQ}
                onChange={(e) => setGlossaryQ(e.target.value)}
                placeholder={t('about.glossarySearch')}
                className="w-full pl-8 pr-3 py-1.5 rounded border border-app-border bg-app-surface-lowest text-xs text-app-text placeholder:text-app-text-muted focus:border-app-border-active focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredGlossary.map((g) => (
              <article key={g.id} className="rounded-md border border-app-border bg-app-surface-low p-4 space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-headline text-sm font-semibold text-app-text">{g.term}</h3>
                  <span className="font-mono text-[10px] uppercase text-app-text-muted">{g.category}</span>
                </div>
                <p className="text-xs text-app-text leading-relaxed">{pick(g.short)}</p>
                <p className="text-[11px] text-app-text-muted leading-relaxed">{pick(g.detail)}</p>
              </article>
            ))}
            {filteredGlossary.length === 0 && (
              <p className="text-xs text-app-text-muted col-span-full">{t('common.noResults')}</p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
