import { useEffect, useState } from 'react';
import { Locale, RouteId } from './types';
import { TopNav } from './components/TopNav';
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

const BOOKMARKS_KEY = 'avitsenna_bookmarks_v1';
const THEME_KEY = 'avitsenna_theme_v1';

export default function App() {
  const [activeRoute, setActiveRoute] = useState<RouteId>('anatomy');
  const [locale, setLocale] = useState<Locale>('uz');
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
  const [selectedScenarioId, setSelectedScenarioId] = useState('glucose-hyper');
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

  return (
    <div className="min-h-screen flex flex-col bg-app-bg text-app-text">
      <TopNav
        activeRoute={activeRoute}
        onNavigate={(route) => {
          setActiveRoute(route);
          if (route !== 'data') setEvidenceFilter('');
        }}
        locale={locale}
        onToggleLocale={() => setLocale((l) => (l === 'uz' ? 'en' : 'uz'))}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        bookmarks={bookmarks}
        onQuickJumpOrgan={(organId) => {
          setSelectedOrganId(organId);
          setActiveRoute('anatomy');
        }}
        onQuickJumpDisease={(diseaseId) => {
          setSelectedDiseaseId(diseaseId);
          setActiveRoute('diseases');
        }}
        onQuickJumpScenario={(scenarioId) => {
          setSelectedScenarioId(scenarioId);
          setActiveRoute('biological-search');
        }}
      />

      {activeRoute === 'anatomy' && (
        <AnatomyView
          locale={locale}
          selectedOrganId={selectedOrganId}
          onSelectOrgan={setSelectedOrganId}
          onOpenDisease={(diseaseId) => {
            setSelectedDiseaseId(diseaseId);
            setActiveRoute('diseases');
          }}
          onOpenSearch={() => setActiveRoute('biological-search')}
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
            setActiveRoute('simulation');
          }}
          onOpenEvidence={() => {
            setEvidenceFilter('');
            setActiveRoute('data');
          }}
          bookmarks={bookmarks}
          onToggleBookmark={toggleBookmark}
        />
      )}

      {activeRoute === 'biological-search' && (
        <BiologicalSearchView
          locale={locale}
          scenarioId={selectedScenarioId}
          onSelectScenario={setSelectedScenarioId}
          onOpenEvidenceForNode={(nodeTitle) => {
            setEvidenceFilter(nodeTitle);
            setActiveRoute('data');
          }}
        />
      )}

      {activeRoute === 'simulation' && (
        <SimulationView locale={locale} diseaseId={selectedDiseaseId} />
      )}

      {activeRoute === 'analysis' && <AnalysisView locale={locale} />}

      {activeRoute === 'human-twin' && <HumanTwinView locale={locale} />}

      {activeRoute === 'education' && <EducationView locale={locale} />}

      {activeRoute === 'data' && (
        <EvidenceView locale={locale} initialFilter={evidenceFilter} />
      )}
    </div>
  );
}
