import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Brain,
  Search,
  Sun,
  Moon,
  User,
  Bookmark,
  X,
  ArrowRight,
  Menu,
  Shield,
} from 'lucide-react';
import { RouteId } from '../types';
import { ORGANS } from '../data/biomedicalData';
import { SUPPORTED_LOCALES, useI18n, type I18nKey } from '../i18n';

interface TopNavProps {
  activeRoute: RouteId;
  onNavigate: (route: RouteId) => void;
  onOpenAdmin: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  bookmarks: string[];
  onQuickJumpOrgan: (organId: string) => void;
  onQuickJumpDisease: (diseaseId: string) => void;
  onQuickJumpScenario: (scenarioId: string) => void;
}

interface SearchHit {
  id: string;
  type: 'organ' | 'disease' | 'pathway';
  title: string;
  subtitle: string;
  action: () => void;
}

const PRIMARY_NAV: Array<{
  id: RouteId;
  labelKey: I18nKey;
  matchRoutes?: RouteId[];
}> = [
  { id: 'home', labelKey: 'nav.home' },
  { id: 'diseases', labelKey: 'nav.diseases' },
  { id: 'anatomy', labelKey: 'nav.anatomy' },
  { id: 'biological-search', labelKey: 'nav.biology', matchRoutes: ['biological-search', 'simulation'] },
  { id: 'clinical-data', labelKey: 'nav.clinical', matchRoutes: ['clinical-data', 'analysis'] },
  { id: 'data', labelKey: 'nav.sources' },
  { id: 'research', labelKey: 'nav.research', matchRoutes: ['research', 'human-twin', 'education'] },
  { id: 'about', labelKey: 'nav.about' },
  { id: 'support', labelKey: 'nav.support' },
];

export function TopNav({
  activeRoute,
  onNavigate,
  onOpenAdmin,
  isDark,
  onToggleTheme,
  bookmarks,
  onQuickJumpOrgan,
  onQuickJumpDisease,
  onQuickJumpScenario,
}: TopNavProps) {
  const { locale, setLocale, t, pick, statusLabel } = useI18n();
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [apiHits, setApiHits] = useState<SearchHit[]>([]);
  const searchRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setApiHits([]);
      return;
    }
    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const [dRes, eRes] = await Promise.all([
          fetch(`/api/diseases?q=${encodeURIComponent(q)}&limit=4`, { signal: ctrl.signal }),
          fetch(`/api/biology/entities?q=${encodeURIComponent(q)}`, { signal: ctrl.signal }),
        ]);
        const hits: SearchHit[] = [];
        if (dRes.ok) {
          const dData = (await dRes.json()) as {
            items: Array<{ id: string; official_name: string; official_name_uz?: string | null; icd10_code?: string | null }>;
          };
          for (const d of dData.items) {
            hits.push({
              id: `disease-${d.id}`,
              type: 'disease',
              title: locale === 'uz' && d.official_name_uz ? d.official_name_uz : d.official_name,
              subtitle: `${t('search.diseaseSub')}${d.icd10_code ? ` · ${d.icd10_code}` : ''}`,
              action: () => onQuickJumpDisease(d.id),
            });
          }
        }
        if (eRes.ok) {
          const eData = (await eRes.json()) as {
            items: Array<{ id: string; name: string; name_uz?: string | null; entity_type: string }>;
          };
          for (const ent of eData.items.slice(0, 3)) {
            hits.push({
              id: `ent-${ent.id}`,
              type: 'pathway',
              title: locale === 'uz' && ent.name_uz ? ent.name_uz : ent.name,
              subtitle: `${statusLabel('entity', ent.entity_type)} · ${t('search.entitySub')}`,
              action: () => onQuickJumpScenario(ent.id),
            });
          }
        }
        setApiHits(hits);
      } catch {
        // aborted or offline
      }
    }, 180);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, locale, onQuickJumpDisease, onQuickJumpScenario, t, statusLabel]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results: SearchHit[] = [];

    Object.values(ORGANS).forEach((organ) => {
      const title = pick(organ.name);
      if (
        title.toLowerCase().includes(q) ||
        organ.latinName.toLowerCase().includes(q) ||
        organ.biomarkers.some((b) => b.toLowerCase().includes(q))
      ) {
        results.push({
          id: `organ-${organ.id}`,
          type: 'organ',
          title,
          subtitle: t('search.organSub'),
          action: () => onQuickJumpOrgan(organ.id),
        });
      }
    });

    return [...results.slice(0, 3), ...apiHits].slice(0, 8);
  }, [query, apiHits, onQuickJumpOrgan, pick, t]);

  const placeholder =
    activeRoute === 'biological-search' || activeRoute === 'simulation'
      ? t('nav.searchPlaceholder.biology')
      : activeRoute === 'diseases'
        ? t('nav.searchPlaceholder.disease')
        : t('nav.searchPlaceholder.default');

  const isNavActive = (item: (typeof PRIMARY_NAV)[number]) =>
    item.id === activeRoute || (item.matchRoutes ? item.matchRoutes.includes(activeRoute) : false);

  return (
    <header className="sticky top-0 z-40 h-16 bg-app-surface-lowest/95 backdrop-blur-md border-b border-app-border px-3 sm:px-4 flex items-center justify-between gap-2.5">
      {/* BRAND LOCKUP */}
      <button
        type="button"
        onClick={() => onNavigate('home')}
        className="flex items-center gap-2 shrink-0 text-left group"
      >
        <div className="w-8 h-8 rounded bg-app-surface border border-app-border-active flex items-center justify-center text-cyan-accent transition-transform duration-150 group-hover:scale-105">
          <Brain className="w-4.5 h-4.5" aria-hidden="true" />
        </div>
        <div className="leading-tight">
          <div className="font-headline text-[14px] font-bold text-app-text tracking-tight whitespace-nowrap">
            AVITSENNA II
          </div>
          <div className="hidden 2xl:block text-[10px] text-app-text-muted whitespace-nowrap">
            {t('brand.tagline')}
          </div>
        </div>
      </button>

      {/* DESKTOP PRIMARY NAVIGATION (9 logical sections) */}
      <nav
        aria-label={t('nav.mainSections')}
        className="hidden xl:flex items-center gap-0.5 overflow-x-auto no-scrollbar min-w-0"
      >
        {PRIMARY_NAV.map((item) => {
          const active = isNavActive(item);
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onNavigate(item.id)}
              className={`px-2 py-1.5 rounded text-[12px] font-semibold font-label whitespace-nowrap shrink-0 transition-colors duration-150 ${
                active
                  ? 'bg-electric-blue text-[#060E1F]'
                  : 'text-app-text-muted hover:text-app-text hover:bg-app-surface'
              }`}
            >
              {t(item.labelKey)}
            </button>
          );
        })}
      </nav>

      {/* RIGHT UTILITY CONTROLS */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Global Search */}
        <div ref={searchRef} className="relative hidden md:block w-40 2xl:w-48">
          <Search
            className="w-3.5 h-3.5 text-app-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t('nav.globalSearch')}
            placeholder={placeholder}
            className="w-full pl-8 pr-2.5 py-1.5 rounded-full bg-app-surface-low border border-app-border text-xs text-app-text placeholder:text-app-text-muted focus:border-app-border-active focus:outline-none transition-colors"
          />

          {searchFocused && query.trim().length > 0 && (
            <div className="absolute right-0 mt-2 w-72 rounded-md bg-app-surface-low border border-app-border-active shadow-xl overflow-hidden z-50">
              {searchResults.length === 0 ? (
                <div className="px-3 py-3 text-xs text-app-text-muted">
                  {t('common.noResults')}
                </div>
              ) : (
                <ul className="divide-y divide-app-border/40">
                  {searchResults.map((res) => (
                    <li key={res.id}>
                      <button
                        type="button"
                        onClick={() => {
                          res.action();
                          setQuery('');
                          setSearchFocused(false);
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-app-surface flex items-center justify-between gap-2 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-app-text truncate">
                            {res.title}
                          </div>
                          <div className="text-[11px] text-app-text-muted">
                            {res.subtitle}
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-cyan-accent shrink-0" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Language Switcher UZ | EN | RU */}
        <div
          role="group"
          aria-label={t('nav.language')}
          className="inline-flex items-center rounded border border-app-border bg-app-surface-low p-0.5 shrink-0"
        >
          {SUPPORTED_LOCALES.map((code) => {
            const active = locale === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => setLocale(code)}
                aria-pressed={active}
                className={`px-1.5 py-1 rounded text-[11px] font-mono font-semibold uppercase leading-none transition-colors ${
                  active
                    ? 'bg-electric-blue text-[#060E1F]'
                    : 'text-app-text-muted hover:text-app-text'
                }`}
              >
                {code}
              </button>
            );
          })}
        </div>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={t('nav.theme')}
          className="inline-flex items-center justify-center w-8 h-8 rounded bg-app-surface-low border border-app-border text-app-secondary-text hover:border-app-border-active transition-colors shrink-0"
        >
          {isDark ? (
            <Moon className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Sun className="w-4 h-4 text-caution" aria-hidden="true" />
          )}
        </button>

        {/* Admin CMS Entry */}
        <button
          type="button"
          onClick={onOpenAdmin}
          aria-label={t('nav.adminCms')}
          className="hidden sm:inline-flex items-center gap-1 px-2.5 h-8 rounded bg-app-surface-low border border-app-border-active/70 text-cyan-accent hover:bg-app-surface text-xs font-semibold font-label whitespace-nowrap shrink-0 transition-colors"
        >
          <Shield className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('nav.admin')}</span>
        </button>

        {/* Profile / Bookmarks Popover */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            aria-label={t('nav.profile')}
            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-app-surface border border-app-border-active text-app-text hover:bg-app-surface-high transition-colors shrink-0"
          >
            <User className="w-4 h-4" aria-hidden="true" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-64 rounded-md bg-app-surface-low border border-app-border-active shadow-xl p-3 z-50">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-app-border/60">
                <div>
                  <div className="text-xs font-semibold text-app-text">
                    {t('nav.researcherProfile')}
                  </div>
                  <div className="text-[11px] text-app-text-muted">
                    {t('nav.savedBookmarks')}:{' '}
                    <span className="font-mono tabular-nums">{bookmarks.length}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setProfileOpen(false)}
                  className="text-app-text-muted hover:text-app-text"
                  aria-label={t('common.close')}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {bookmarks.length === 0 ? (
                <p className="text-[11px] text-app-text-muted py-1">
                  {t('nav.bookmarkHint')}
                </p>
              ) : (
                <ul className="space-y-1">
                  {bookmarks.map((bm) => (
                    <li
                      key={bm}
                      className="flex items-center gap-1.5 text-xs text-app-text"
                    >
                      <Bookmark className="w-3 h-3 text-cyan-accent shrink-0" />
                      <span className="truncate">{bm}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Mobile Nav Toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label={t('nav.menu')}
          className="xl:hidden inline-flex items-center justify-center w-8 h-8 rounded bg-app-surface-low border border-app-border text-app-text"
        >
          {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {/* MOBILE / TABLET DRAWER MENU */}
      {mobileMenuOpen && (
        <div className="xl:hidden absolute top-16 left-0 right-0 bg-app-surface-lowest border-b border-app-border p-3 grid grid-cols-2 sm:grid-cols-3 gap-1.5 shadow-xl z-40">
          {PRIMARY_NAV.map((item) => {
            const active = isNavActive(item);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`px-3 py-2 rounded text-xs font-semibold font-label text-left transition-colors ${
                  active
                    ? 'bg-electric-blue text-[#060E1F]'
                    : 'bg-app-surface-low text-app-text-muted hover:text-app-text'
                }`}
              >
                {t(item.labelKey)}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              onOpenAdmin();
              setMobileMenuOpen(false);
            }}
            className="px-3 py-2 rounded text-xs font-semibold font-label text-left bg-app-surface-low border border-app-border-active/70 text-cyan-accent flex items-center gap-1.5"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>{t('nav.adminCms')}</span>
          </button>
        </div>
      )}
    </header>
  );
}
