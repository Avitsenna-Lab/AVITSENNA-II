import { FormEvent, useEffect, useState } from 'react';
import { ShieldCheck, Lock, AlertCircle, ArrowLeft } from 'lucide-react';
import { apiFetch, setSessionToken } from '../../lib/api';
import { SUPPORTED_LOCALES, useI18n } from '../../i18n';

export interface AdminUserSession {
  id: string;
  email: string;
  full_name: string;
  role: string;
  permissions: string[];
}

interface AdminAuthGateProps {
  onAuthenticated: (session: AdminUserSession) => void;
  onExit: () => void;
}

export function AdminAuthGate({ onAuthenticated, onExit }: AdminAuthGateProps) {
  const { locale, setLocale, t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [requiresPasscode, setRequiresPasscode] = useState(false);
  const [productionLocked, setProductionLocked] = useState(false);
  const [setupPasscode, setSetupPasscode] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{
      needsSetup: boolean;
      requiresPasscode?: boolean;
      productionBootstrapLocked?: boolean;
    }>('/api/auth/bootstrap-status')
      .then((res) => {
        if (active) {
          setNeedsSetup(res.needsSetup);
          setRequiresPasscode(Boolean(res.requiresPasscode));
          setProductionLocked(Boolean(res.productionBootstrapLocked));
        }
      })
      .catch(() => {
        if (active) setError(t('common.networkError'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/auth/bootstrap' : '/api/auth/login';
      const payload = needsSetup
        ? {
            full_name: fullName,
            email,
            password,
            ...(requiresPasscode ? { setup_passcode: setupPasscode } : {}),
          }
        : { email, password };
      const res = await apiFetch<{
        token: string;
        user: { id: string; email: string; full_name: string; role: string };
        permissions: string[];
      }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setSessionToken(res.token);
      onAuthenticated({
        ...res.user,
        permissions: res.permissions,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('admin.auth.failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-app-bg text-app-text flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md rounded-md bg-app-surface-low border border-app-border-active p-6 shadow-2xl flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3 border-b border-app-border/60 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded bg-app-surface border border-app-border-active flex items-center justify-center text-cyan-accent shrink-0">
              {needsSetup ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h1 className="font-headline text-lg font-bold text-app-text">
                {needsSetup ? t('admin.auth.setupTitle') : t('admin.auth.loginTitle')}
              </h1>
              <p className="text-xs text-app-text-muted">
                {needsSetup ? t('admin.auth.setupSub') : t('admin.auth.loginSub')}
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label={t('nav.language')}
            className="flex items-center p-0.5 rounded bg-app-surface border border-app-border shrink-0"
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
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-app-text-muted">
            {t('admin.auth.checking')}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            {needsSetup && productionLocked && (
              <div className="p-2.5 rounded bg-caution/15 border border-caution-bright/50 text-xs text-caution-bright leading-relaxed">
                {t('admin.auth.lockedNote')}
              </div>
            )}

            {needsSetup && (
              <div>
                <label className="block text-xs font-semibold font-label text-app-secondary-text mb-1">
                  {t('admin.auth.fullName')}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t('admin.auth.fullNamePh')}
                  className="w-full px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-sm text-app-text focus:border-app-border-active focus:outline-none"
                />
              </div>
            )}

            {needsSetup && requiresPasscode && (
              <div>
                <label className="block text-xs font-semibold font-label text-app-secondary-text mb-1">
                  {t('admin.auth.passcode')}
                </label>
                <input
                  type="password"
                  required
                  value={setupPasscode}
                  onChange={(e) => setSetupPasscode(e.target.value)}
                  placeholder={t('admin.auth.passcodePh')}
                  className="w-full px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-sm text-app-text focus:border-app-border-active focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold font-label text-app-secondary-text mb-1">
                {t('admin.auth.email')}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('admin.auth.emailPh')}
                className="w-full px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-sm text-app-text focus:border-app-border-active focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold font-label text-app-secondary-text mb-1">
                {t('admin.auth.password')}
              </label>
              <input
                type="password"
                required
                minLength={needsSetup ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={needsSetup ? t('admin.auth.passwordPhSetup') : t('admin.auth.passwordPhLogin')}
                className="w-full px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-sm text-app-text focus:border-app-border-active focus:outline-none"
              />
            </div>

            {error && (
              <div className="p-2.5 rounded bg-pathology/15 border border-pathology-bright text-xs text-pathology-bright flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded bg-electric-blue text-[#060E1F] text-sm font-semibold font-label hover:bg-dark-primary-container transition-colors disabled:opacity-60"
            >
              {submitting
                ? t('admin.auth.submitting')
                : needsSetup
                  ? t('admin.auth.createBtn')
                  : t('admin.auth.loginBtn')}
            </button>

            <button
              type="button"
              onClick={onExit}
              className="w-full py-2 px-3 rounded border border-app-border text-xs font-semibold text-app-text-muted hover:text-app-text flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t('admin.auth.exitBtn')}</span>
            </button>
          </form>
        )}

        {needsSetup && (
          <p className="text-[11px] text-app-text-muted border-t border-app-border/60 pt-3 leading-relaxed">
            {t('admin.auth.setupFoot')}
          </p>
        )}
      </div>
    </div>
  );
}
