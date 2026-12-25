import {
  LayoutDashboard,
  Stethoscope,
  Dna,
  GitBranch,
  BookOpen,
  Upload,
  Users,
  ShieldAlert,
  ArrowLeft,
  LogOut,
  Brain,
  Image as ImageIcon,
  Database,
  Heart,
  Network,
} from 'lucide-react';
import { apiFetch, setSessionToken } from '../../lib/api';
import { SUPPORTED_LOCALES, useI18n, type I18nKey } from '../../i18n';
import { AdminAuthGate, AdminUserSession } from './AdminAuthGate';
import {
  AdminAuditSection,
  AdminBiologySection,
  AdminDashboardSection,
  AdminDiseasesSection,
  AdminImportsSection,
  AdminRelationshipsSection,
  AdminSourcesSection,
  AdminUsersSection,
} from './AdminSections';
import {
  AdminAnatomySection,
  AdminClinicalSection,
  AdminOntologiesSection,
  AdminSupportSection,
} from './AdminPhase2Sections';

export type AdminSubRoute =
  | 'dashboard'
  | 'diseases'
  | 'biology'
  | 'relationships'
  | 'sources'
  | 'anatomy'
  | 'clinical'
  | 'ontologies'
  | 'imports'
  | 'support'
  | 'users'
  | 'audit';

interface AdminPanelProps {
  subRoute: AdminSubRoute;
  session: AdminUserSession | null;
  onAuthenticated: (s: AdminUserSession) => void;
  onLogout: () => void;
  onNavigateSub: (sub: AdminSubRoute) => void;
  onExitToAtlas: () => void;
}

const ADMIN_NAV: { id: AdminSubRoute; labelKey: I18nKey; icon: typeof LayoutDashboard; perm?: string }[] = [
  { id: 'dashboard', labelKey: 'admin.nav.dashboard', icon: LayoutDashboard },
  { id: 'diseases', labelKey: 'admin.nav.diseases', icon: Stethoscope },
  { id: 'biology', labelKey: 'admin.nav.biology', icon: Dna },
  { id: 'relationships', labelKey: 'admin.nav.relationships', icon: GitBranch },
  { id: 'sources', labelKey: 'admin.nav.sources', icon: BookOpen },
  { id: 'anatomy', labelKey: 'admin.nav.anatomy', icon: ImageIcon },
  { id: 'clinical', labelKey: 'admin.nav.clinical', icon: Database },
  { id: 'ontologies', labelKey: 'admin.nav.ontologies', icon: Network },
  { id: 'imports', labelKey: 'admin.nav.imports', icon: Upload },
  { id: 'support', labelKey: 'admin.nav.support', icon: Heart },
  { id: 'users', labelKey: 'admin.nav.users', icon: Users, perm: 'users:read' },
  { id: 'audit', labelKey: 'admin.nav.audit', icon: ShieldAlert, perm: 'audit:read' },
];

export function AdminPanel({
  subRoute,
  session,
  onAuthenticated,
  onLogout,
  onNavigateSub,
  onExitToAtlas,
}: AdminPanelProps) {
  const { locale, setLocale, t, statusLabel } = useI18n();

  if (!session) {
    return (
      <AdminAuthGate
        onAuthenticated={onAuthenticated}
        onExit={onExitToAtlas}
      />
    );
  }

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network failure during sign-out
    }
    setSessionToken(null);
    onLogout();
  };

  return (
    <div className="min-h-screen bg-app-bg text-app-text flex flex-col">
      <header className="h-14 bg-app-surface-lowest border-b border-app-border px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded bg-app-surface border border-app-border-active flex items-center justify-center text-cyan-accent shrink-0">
            <Brain className="w-4 h-4" />
          </div>
          <span className="font-headline text-sm font-bold text-app-text truncate">
            {t('admin.title')}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 text-xs shrink-0">
          <div
            role="group"
            aria-label={t('nav.language')}
            className="flex items-center p-0.5 rounded bg-app-surface border border-app-border"
          >
            {SUPPORTED_LOCALES.map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => setLocale(loc)}
                className={`px-1.5 py-0.5 rounded-sm font-mono text-[10px] font-semibold uppercase transition-colors ${
                  locale === loc
                    ? 'bg-electric-blue text-[#060E1F]'
                    : 'text-app-text-muted hover:text-app-text'
                }`}
              >
                {loc}
              </button>
            ))}
          </div>

          <div className="hidden md:block text-right">
            <div className="font-semibold text-app-text leading-tight">{session.full_name}</div>
            <div className="font-mono text-[10px] text-cyan-accent">
              {statusLabel('role', session.role)}
            </div>
          </div>

          <button
            type="button"
            onClick={onExitToAtlas}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-app-surface border border-app-border text-app-text hover:border-app-border-active"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('admin.header.publicAtlas')}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-app-surface border border-pathology-bright/40 text-pathology-bright hover:bg-pathology/15"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('admin.header.signOut')}</span>
          </button>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[240px_1fr]">
        <aside className="bg-app-surface-low border-b lg:border-b-0 lg:border-r border-app-border p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {ADMIN_NAV.filter((n) => !n.perm || session.permissions.includes(n.perm)).map((item) => {
            const Icon = item.icon;
            const active = subRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateSub(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded text-xs font-semibold font-label whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-electric-blue text-[#060E1F]'
                    : 'text-app-text-muted hover:text-app-text hover:bg-app-surface'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t(item.labelKey)}</span>
              </button>
            );
          })}
        </aside>

        <main className="p-4 sm:p-5 overflow-x-hidden max-w-[1600px] w-full">
          {subRoute === 'dashboard' && (
            <AdminDashboardSection
              user={session}
              onNavigateAdmin={(s) => onNavigateSub(s as AdminSubRoute)}
            />
          )}
          {subRoute === 'diseases' && <AdminDiseasesSection user={session} />}
          {subRoute === 'biology' && <AdminBiologySection user={session} />}
          {subRoute === 'relationships' && <AdminRelationshipsSection user={session} />}
          {subRoute === 'sources' && <AdminSourcesSection user={session} />}
          {subRoute === 'anatomy' && <AdminAnatomySection user={session} />}
          {subRoute === 'clinical' && <AdminClinicalSection user={session} />}
          {subRoute === 'ontologies' && <AdminOntologiesSection user={session} />}
          {subRoute === 'imports' && <AdminImportsSection user={session} />}
          {subRoute === 'support' && <AdminSupportSection user={session} />}
          {subRoute === 'users' && <AdminUsersSection user={session} />}
          {subRoute === 'audit' && <AdminAuditSection />}
        </main>
      </div>
    </div>
  );
}
