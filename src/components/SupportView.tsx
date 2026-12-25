import { useEffect, useState } from 'react';
import { Heart, ExternalLink, ShieldCheck, BookOpen, AlertCircle } from 'lucide-react';
import { Locale } from '../types';
import { useI18n } from '../i18n';

interface SupportInfo {
  freeAccessCommitment: boolean;
  donation: {
    provider: string;
    url: string | null;
    verified: boolean;
    note_uz: string;
  };
  totalsByCurrency: Record<string, { income: number; expense: number; balance: number }>;
  ledger: Array<{
    id: string;
    entry_type: 'income' | 'expense';
    amount: number;
    currency: string;
    category: string;
    description_uz: string;
    recorded_date: string;
    reference_note: string | null;
  }>;
}

export function SupportView({ locale: _locale }: { locale: Locale }) {
  const { t, pick } = useI18n();
  const [info, setInfo] = useState<SupportInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/support/info')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Failed'))))
      .then((d: SupportInfo) => setInfo(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const currencies = Object.entries(info?.totalsByCurrency || {});

  return (
    <div className="flex-1 p-4 max-w-[1200px] w-full mx-auto flex flex-col gap-4">
      <div className="rounded-md bg-app-surface-low border border-app-border p-6 space-y-3">
        <div className="inline-flex items-center gap-1.5 text-xs font-mono text-cyan-accent">
          <Heart className="w-3.5 h-3.5" />
          <span>{t('support.transparencyBadge')}</span>
        </div>
        <h1 className="font-headline text-2xl font-bold text-app-text">
          {pick({
            uz: 'Loyihani qo‘llab-quvvatlash',
            en: 'Support AVITSENNA II',
            ru: 'Поддержать проект AVITSENNA II',
          })}
        </h1>
        <p className="text-sm text-app-text-muted max-w-2xl leading-relaxed">
          {pick({
            uz: 'AVITSENNA II — inson biologiyasi va kasalliklar bo‘yicha bepul, ochiq ilmiy platforma. Barcha asosiy ma’lumotlar, anatomiya atlasi va qidiruv vositalari har doim hamma uchun bepul qoladi.',
            en: 'AVITSENNA II is an open, free-to-access biomedical knowledge platform. All core educational content, anatomy mapping, and scientific search tools remain free for everyone.',
            ru: 'AVITSENNA II — открытая бесплатная научно-образовательная платформа. Основные материалы, атлас анатомии и инструменты поиска всегда остаются доступными для всех.',
          })}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          <div className="rounded bg-app-surface border border-app-border p-4 space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-normal-bright">
              <ShieldCheck className="w-4 h-4" />
              <span>
                {pick({
                  uz: 'Bepul foydalanish kafolati',
                  en: 'Free Access Commitment',
                  ru: 'Гарантия бесплатного доступа',
                })}
              </span>
            </div>
            <p className="text-xs text-app-text-muted">
              {pick({
                uz: 'Majburiy obuna yoki yopiq devor (paywall) yo‘q. Ixtiyoriy yordam faqat server, ochiq datasetlarni qayta ishlash va ilmiy muharrirlik xarajatlarini qoplaydi.',
                en: 'No paywalls or mandatory subscriptions. Voluntary support covers hosting, open dataset curation, and scientific review infrastructure.',
                ru: 'Нет обязательных подписок и платного доступа. Добровольная поддержка покрывает только хостинг и обработку открытых данных.',
              })}
            </p>
          </div>
          <div className="rounded bg-app-surface border border-app-border p-4 space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-cyan-accent">
              <BookOpen className="w-4 h-4" />
              <span>
                {pick({
                  uz: 'Tirikchilik.uz orqali yordam',
                  en: 'Support via Tirikchilik.uz',
                  ru: 'Поддержка через Tirikchilik.uz',
                })}
              </span>
            </div>
            {loading ? (
              <p className="text-xs text-app-text-muted">{t('common.loading')}</p>
            ) : info?.donation.verified && info.donation.url ? (
              <div className="space-y-2 pt-1">
                <p className="text-xs text-app-text-muted">{info.donation.note_uz}</p>
                <a
                  href={info.donation.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-electric-blue text-[#060E1F] text-xs font-semibold hover:opacity-90"
                >
                  <span>Tirikchilik.uz</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : (
              <div className="flex items-start gap-2 text-xs text-caution-bright pt-1">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="text-app-text-muted">
                  {info?.donation.note_uz ||
                    pick({
                      uz: 'Tirikchilik.uz rasmiy havolasi hozircha admin tomonidan tasdiqlanmagan. Soxta to‘lov oynasi ishlatilmaydi — faqat haqiqiy tasdiqlangan havola qo‘shilganda faollashadi.',
                      en: 'The official Tirikchilik.uz URL has not yet been verified by an administrator. No placeholder payment forms are rendered.',
                      ru: 'Официальная ссылка Tirikchilik.uz ещё не подтверждена администратором. Фиктивные формы оплаты не используются.',
                    })}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* PUBLIC INCOME / EXPENSE TRANSPARENCY LEDGER */}
      <div className="rounded-md bg-app-surface-low border border-app-border overflow-hidden">
        <div className="px-4 py-3 border-b border-app-border flex items-center justify-between">
          <h2 className="font-headline text-sm font-semibold text-app-text">
            {pick({
              uz: 'Ochiq daromad va xarajatlar hisoboti',
              en: 'Public Income & Expense Transparency Ledger',
              ru: 'Открытый отчёт о доходах и расходах',
            })}
          </h2>
          {currencies.length > 0 && (
            <div className="flex flex-wrap gap-3 text-xs font-mono">
              {currencies.map(([cur, totals]) => (
                <span key={cur} className="text-app-text">
                  <span className="text-normal-bright">+{totals.income.toLocaleString()}</span> /{' '}
                  <span className="text-pathology-bright">-{totals.expense.toLocaleString()}</span> {cur}
                </span>
              ))}
            </div>
          )}
        </div>

        {!info?.ledger || info.ledger.length === 0 ? (
          <div className="p-6 text-center text-xs text-app-text-muted">
            {pick({
              uz: 'Hozircha moliyaviy yozuvlar kiritilmagan. Admin panel → Qo‘llab-quvvatlash hisobi bo‘limidan kirim va chiqim yozuvlari ochiq qo‘shilishi mumkin.',
              en: 'No ledger entries recorded yet. Administrators can publish transparent income and expense entries in Admin CMS → Support.',
              ru: 'Финансовых записей пока нет. Администраторы могут публиковать записи о доходах и расходах в админ-панели.',
            })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-app-surface text-app-text-muted border-b border-app-border">
                <tr>
                  <th className="py-2 px-3 font-semibold">{pick({ uz: 'Sana', en: 'Date', ru: 'Дата' })}</th>
                  <th className="py-2 px-3 font-semibold">{t('common.type')}</th>
                  <th className="py-2 px-3 font-semibold">{t('common.category')}</th>
                  <th className="py-2 px-3 font-semibold">{pick({ uz: 'Izoh', en: 'Description', ru: 'Описание' })}</th>
                  <th className="py-2 px-3 font-semibold text-right">{pick({ uz: 'Miqdor', en: 'Amount', ru: 'Сумма' })}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-app-border/60">
                {info.ledger.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 px-3 font-mono text-app-text-muted">{row.recorded_date}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-[11px] font-semibold ${
                          row.entry_type === 'income' ? 'text-normal-bright' : 'text-pathology-bright'
                        }`}
                      >
                        {row.entry_type === 'income'
                          ? t('admin.sup.income')
                          : t('admin.sup.expense')}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-app-text">{row.category}</td>
                    <td className="py-2.5 px-3 text-app-text-muted">{row.description_uz}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-app-text">
                      {row.entry_type === 'income' ? '+' : '-'}
                      {Number(row.amount).toLocaleString()} {row.currency}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
