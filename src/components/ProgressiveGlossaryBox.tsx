import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import { useI18n } from '../i18n';
import { GLOSSARY_ENTRIES } from '../data/glossary';

interface ProgressiveGlossaryBoxProps {
  termIds: string[];
  summaryUz?: string;
  summaryEn?: string;
  summaryRu?: string;
  defaultOpen?: boolean;
}

export function ProgressiveGlossaryBox({
  termIds,
  summaryUz,
  summaryEn,
  summaryRu,
  defaultOpen = false,
}: ProgressiveGlossaryBoxProps) {
  const { t, pick, audience } = useI18n();
  const [open, setOpen] = useState(defaultOpen || audience === 'general' || audience === 'student');
  const terms = GLOSSARY_ENTRIES.filter((g) => termIds.includes(g.id));
  const summary = summaryUz
    ? pick({ uz: summaryUz, en: summaryEn || summaryUz, ru: summaryRu })
    : '';

  if (!summary && terms.length === 0) return null;

  return (
    <div className="rounded-md border border-app-border bg-app-surface-low text-xs overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-app-surface transition-colors"
      >
        <span className="inline-flex items-center gap-2 font-semibold text-app-text">
          <BookOpen className="w-3.5 h-3.5 text-cyan-accent shrink-0" />
          <span>{t('disclosure.quickSummary')} & {t('disclosure.glossaryTerms').toLowerCase()}</span>
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-app-text-muted shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-app-text-muted shrink-0" />
        )}
      </button>
      {open && (
        <div className="px-3.5 pb-3 pt-1 border-t border-app-border/60 space-y-2.5">
          {summary && <p className="text-app-text-muted leading-relaxed">{summary}</p>}
          {terms.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {terms.map((item) => (
                <div key={item.id} className="rounded border border-app-border/70 bg-app-surface-lowest p-2">
                  <div className="font-semibold text-app-text font-mono text-[11px]">{item.term}</div>
                  <div className="text-[11px] text-app-text-muted mt-0.5 leading-snug">{pick(item.short)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
