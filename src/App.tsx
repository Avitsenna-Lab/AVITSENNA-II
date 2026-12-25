import { useCallback, useEffect, useState } from 'react';
import { RouteId } from './types';
import { useI18n, type I18nKey } from './i18n';
import { TopNav } from './components/TopNav';
import { HomeView } from './components/HomeView';
import { AboutView } from './components/AboutView';
import { AnatomyView } from './components/AnatomyView';
import { DiseasesView } from './components/DiseasesView';
import { BiologicalSearchView } from './components/BiologicalSearchView';
import { SimulationView } from './components/SimulationView';
import {
  AnalysisView,
  EducationView,
  EvidenceView,
  HumanTwinView,
} from './components/SecondaryViews';
import { AdminPanel, AdminSubRoute } from './components/admin/AdminPanel';
import type { AdminUserSession } from './components/admin/AdminAuthGate';
import { ClinicalDataView } from './components/ClinicalDataView';
import { VirtualResearchView } from './components/VirtualResearchView';
import { SupportView } from './components/SupportView';

const BOOKMARKS_KEY = 'avitsenna_bookmarks_v1';
const THEME_KEY = 'avitsenna_theme_v1';

const ADMIN_SUBS = new Set<AdminSubRoute>([
  'dashboard',
  'diseases',
  'biology',
  'relationships',
  'sources',
  'anatomy',
  'clinical',
  'ontologies',
  'imports',
  'support',
  'users',
  'audit',
]);

const SUBNAV_GROUPS: Array<{
  routes: RouteId[];
  tabs: Array<{ id: RouteId; labelKey: I18nKey }>;
}> = [
  {
    routes: ['biological-search', 'simulation'],
    tabs: [
      { id: 'biological-search', labelKey: 'subnav.biologyTree' },
      { id: 'simulation', labelKey: 'subnav.simulation' },
    ],
  },
  {
    routes: ['clinical-data', 'analysis'],
    tabs: [
      { id: 'clinical-data', labelKey: 'subnav.clinicalDatasets' },
      { id: 'analysis', labelKey: 'subnav.labAnalysis' },
    ],
  },
  {
    routes: ['research', 'human-twin', 'education'],
    tabs: [
      { id: 'research', labelKey: 'subnav.virtualResearch' },
      { id: 'human-twin', labelKey: 'subnav.humanTwin' },
      { id: 'education', labelKey: 'subnav.education' },
    ],
  },
];

function parseLocation(pathname: string): { isAdmin: boolean; adminSub: AdminSubRoute; route: RouteId } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/admin' || clean.startsWith('/admin/')) {
    const part = clean.slice('/admin'.length).replace(/^\//, '') as AdminSubRoute;
    return {
      isAdmin: true,
      adminSub: ADMIN_SUBS.has(part) ? part : 'dashboard',
      route: 'home',
    };
  }
  const map: Record<string, RouteId> = {
    '/': 'home',
    '/home': 'home',
    '/anatomy': 'anatomy',
    '/diseases': 'diseases',
    '/biological-search': 'biological-search',
    '/simulation': 'simulation',
    '/clinical-data': 'clinical-data',
    '/research': 'research',
    '/analysis': 'analysis',
    '/human-twin': 'human-twin',
    '/education': 'education',
    '/data': 'data',
    '/about': 'about',
    '/support': 'support',
  };
  return {
    isAdmin: false,
    adminSub: 'dashboard',
    route: map[clean] || 'home',
  };
}

export default function App() {
  const { locale, t } = useI18n();
  const initial = parseLocation(window.location.pathname);
  const [isAdminRoute, setIsAdminRoute] = useState(initial.isAdmin);
  const [adminSubRoute, setAdminSubRoute] = useState<AdminSubRoute>(initial.adminSub);
  const [activeRoute, setActiveRoute] = useState<RouteId>(initial.route);
  const [adminSession, setAdminSession] = useState<AdminUserSession | null>(null);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved) return saved === 'dark';
    } catch {
      // ignore storage errors
    }
    return true;
  });

  const [selectedOrganId, setSelectedOrganId] = useState('pancreas');
  const [selectedDiseaseId, setSelectedDiseaseId] = useState('diabetes');
  const [selectedSeedId, setSelectedSeedId] = useState('bm-glucose');
  const [evidenceFilter, setEvidenceFilter] = useState('');

  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(BOOKMARKS_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return ['Pankreas (Pancreas)'];
  });

  const navigatePublic = useCallback((route: RouteId) => {
    setIsAdminRoute(false);
    setActiveRoute(route);
    if (route !== 'data') setEvidenceFilter('');
    const path = route === 'home' ? '/' : `/${route}`;
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
  }, []);

  const navigateAdmin = useCallback((sub: AdminSubRoute = 'dashboard') => {
    setIsAdminRoute(true);
    setAdminSubRoute(sub);
    const path = sub === 'dashboard' ? '/admin' : `/admin/${sub}`;
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
  }, []);

  useEffect(() => {
    const onPop = () => {
      const parsed = parseLocation(window.location.pathname);
      setIsAdminRoute(parsed.isAdmin);
      setAdminSubRoute(parsed.adminSub);
      if (!parsed.isAdmin) setActiveRoute(parsed.route);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
    } catch {
      // ignore storage errors
    }
  }, [bookmarks]);

  const toggleBookmark = (label: string) => {
    setBookmarks((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  if (isAdminRoute) {
    return (
      <AdminPanel
        subRoute={adminSubRoute}
        session={adminSession}
        onAuthenticated={setAdminSession}
        onLogout={() => setAdminSession(null)}
        onNavigateSub={navigateAdmin}
        onExitToAtlas={() => navigatePublic('home')}
      />
    );
  }

  const activeSubnav = SUBNAV_GROUPS.find((g) => g.routes.includes(activeRoute));

  return (
    <div className="min-h-screen flex flex-col bg-app-bg text-app-text">
      <TopNav
        activeRoute={activeRoute}
        onNavigate={navigatePublic}
        onOpenAdmin={() => navigateAdmin('dashboard')}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        bookmarks={bookmarks}
        onQuickJumpOrgan={(organId) => {
          setSelectedOrganId(organId);
          navigatePublic('anatomy');
        }}
        onQuickJumpDisease={(diseaseId) => {
          setSelectedDiseaseId(diseaseId);
          navigatePublic('diseases');
        }}
        onQuickJumpScenario={(seedId) => {
          setSelectedSeedId(seedId);
          navigatePublic('biological-search');
        }}
      />

      {activeSubnav && (
        <div className="border-b border-app-border bg-app-surface-low px-4">
          <div className="max-w-[1600px] mx-auto flex items-center gap-1 overflow-x-auto no-scrollbar">
            {activeSubnav.tabs.map((tab) => {
              const active = activeRoute === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigatePublic(tab.id)}
                  className={`px-3 py-2 text-xs font-semibold font-label whitespace-nowrap border-b-2 transition-colors ${
                    active
                      ? 'border-cyan-accent text-app-text'
                      : 'border-transparent text-app-text-muted hover:text-app-text'
                  }`}
                >
                  {t(tab.labelKey)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeRoute === 'home' && <HomeView onNavigate={navigatePublic} />}

      {activeRoute === 'about' && <AboutView />}

      {activeRoute === 'anatomy' && (
        <AnatomyView
          locale={locale}
          selectedOrganId={selectedOrganId}
          onSelectOrgan={setSelectedOrganId}
          onOpenDisease={(diseaseId) => {
            setSelectedDiseaseId(diseaseId);
            navigatePublic('diseases');
          }}
          onOpenSearch={() => navigatePublic('biological-search')}
          bookmarks={bookmarks}
          onToggleBookmark={toggleBookmark}
        />
      )}

      {activeRoute === 'diseases' && (
        <DiseasesView
          locale={locale}
          selectedDiseaseId={selectedDiseaseId}
          onSelectDisease={setSelectedDiseaseId}
          onOpenSimulation={(diseaseId) => {
            setSelectedDiseaseId(diseaseId);
            navigatePublic('simulation');
          }}
          onOpenEvidence={(filter) => {
            setEvidenceFilter(filter || '');
            navigatePublic('data');
          }}
          onOpenOrganInAnatomy={(organId) => {
            setSelectedOrganId(organId);
            navigatePublic('anatomy');
          }}
          bookmarks={bookmarks}
          onToggleBookmark={toggleBookmark}
        />
      )}

      {activeRoute === 'biological-search' && (
        <BiologicalSearchView
          locale={locale}
          seedId={selectedSeedId}
          onSelectSeed={setSelectedSeedId}
          onOpenDisease={(diseaseId) => {
            setSelectedDiseaseId(diseaseId);
            navigatePublic('diseases');
          }}
          onOpenEvidenceForNode={(nodeTitle) => {
            setEvidenceFilter(nodeTitle);
            navigatePublic('data');
          }}
        />
      )}

      {activeRoute === 'simulation' && (
        <SimulationView locale={locale} diseaseId={selectedDiseaseId} />
      )}

      {activeRoute === 'clinical-data' && <ClinicalDataView locale={locale} />}

      {activeRoute === 'research' && <VirtualResearchView locale={locale} />}

      {activeRoute === 'analysis' && <AnalysisView locale={locale} />}

      {activeRoute === 'human-twin' && (
        <HumanTwinView
          locale={locale}
          session={adminSession}
          onOpenAdmin={() => navigateAdmin('dashboard')}
        />
      )}

      {activeRoute === 'education' && <EducationView locale={locale} />}

      {activeRoute === 'data' && (
        <EvidenceView locale={locale} initialFilter={evidenceFilter} />
      )}

      {activeRoute === 'support' && <SupportView locale={locale} />}
    </div>
  );
}
