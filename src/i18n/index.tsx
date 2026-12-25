import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AudienceLevel, Locale, LocalizedText } from '../types';
import { uz, type I18nKey } from './uz';
import { en } from './en';
import { ru } from './ru';

const LOCALE_STORAGE_KEY = 'avitsenna_locale_v1';
const AUDIENCE_STORAGE_KEY = 'avitsenna_audience_v1';

const DICTS: Record<Locale, Record<I18nKey, string>> = { uz, en, ru };

export const SUPPORTED_LOCALES: Locale[] = ['uz', 'en', 'ru'];

export function translate(
  locale: Locale,
  key: I18nKey,
  vars?: Record<string, string | number>
): string {
  const dict = DICTS[locale] || uz;
  let template = dict[key] ?? uz[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      template = template.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }
  return template;
}

export function pickLocalized(text: LocalizedText | undefined | null, locale: Locale): string {
  if (!text) return '';
  if (locale === 'ru' && text.ru) return text.ru;
  if (locale === 'en' && text.en) return text.en;
  return text.uz || text.en || '';
}

export function labelForStatus(locale: Locale, group: 'pub' | 'ver' | 'ev' | 'origin' | 'job' | 'entity' | 'rel' | 'role' | 'asset' | 'asset.role', raw: string | null | undefined): string {
  if (!raw) return '—';
  const normalized = raw.toLowerCase();
  const key = (
    group === 'pub' || group === 'ver' || group === 'ev' || group === 'origin' || group === 'job'
      ? `status.${group}.${normalized}`
      : `${group}.${normalized}`
  ) as I18nKey;
  if (key in uz) {
    return translate(locale, key);
  }
  return raw;
}

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  cycleLocale: () => void;
  audience: AudienceLevel;
  setAudience: (next: AudienceLevel) => void;
  t: (key: I18nKey, vars?: Record<string, string | number>) => string;
  pick: (text: LocalizedText | undefined | null) => string;
  statusLabel: (group: 'pub' | 'ver' | 'ev' | 'origin' | 'job' | 'entity' | 'rel' | 'role' | 'asset' | 'asset.role', raw: string | null | undefined) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readInitialLocale(): Locale {
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'uz' || saved === 'en' || saved === 'ru') return saved;
  } catch {
    // ignore storage errors
  }
  return 'uz';
}

function readInitialAudience(): AudienceLevel {
  try {
    const saved = window.localStorage.getItem(AUDIENCE_STORAGE_KEY);
    if (saved === 'general' || saved === 'student' || saved === 'clinician' || saved === 'researcher') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'general';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readInitialLocale);
  const [audience, setAudienceState] = useState<AudienceLevel>(readInitialAudience);

  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // ignore storage errors
    }
  }, [locale]);

  useEffect(() => {
    try {
      window.localStorage.setItem(AUDIENCE_STORAGE_KEY, audience);
    } catch {
      // ignore storage errors
    }
  }, [audience]);

  const setLocale = useCallback((next: Locale) => setLocaleState(next), []);
  const setAudience = useCallback((next: AudienceLevel) => setAudienceState(next), []);

  const cycleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const idx = SUPPORTED_LOCALES.indexOf(prev);
      return SUPPORTED_LOCALES[(idx + 1) % SUPPORTED_LOCALES.length];
    });
  }, []);

  const t = useCallback(
    (key: I18nKey, vars?: Record<string, string | number>) => translate(locale, key, vars),
    [locale]
  );

  const pick = useCallback(
    (text: LocalizedText | undefined | null) => pickLocalized(text, locale),
    [locale]
  );

  const statusLabel = useCallback(
    (
      group: 'pub' | 'ver' | 'ev' | 'origin' | 'job' | 'entity' | 'rel' | 'role' | 'asset' | 'asset.role',
      raw: string | null | undefined
    ) => labelForStatus(locale, group, raw),
    [locale]
  );

  const value = useMemo<I18nContextValue>(
    () => ({ locale, setLocale, cycleLocale, audience, setAudience, t, pick, statusLabel }),
    [locale, setLocale, cycleLocale, audience, setAudience, t, pick, statusLabel]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    return {
      locale: 'uz',
      setLocale: () => {},
      cycleLocale: () => {},
      audience: 'general',
      setAudience: () => {},
      t: (key, vars) => translate('uz', key, vars),
      pick: (text) => pickLocalized(text, 'uz'),
      statusLabel: (group, raw) => labelForStatus('uz', group, raw),
    };
  }
  return ctx;
}

export type { I18nKey };
