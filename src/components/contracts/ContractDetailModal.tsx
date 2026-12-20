import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Sparkles,
  Trash2,
  Upload,
  X,
  TrendingDown,
  Loader2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Contract, ContractAttachment } from '../../types/contract';
import {
  calculateCancellationDeadline,
  calculateTotals,
  formatCurrency,
  formatDate,
  generateIcsReminder,
  normalizeCost,
} from '../../lib/calculations';
import { getCategoryDisplayName } from '../../lib/defaultCategories';
import {
  AiAlternativeResult,
  getComparisonLinks,
  searchCheaperAlternativesWithAI,
} from '../../services/alternativesService';
import { uploadAttachment } from '../../services/contractService';

interface ContractDetailModalProps {
  contract: Contract;
  onClose: () => void;
  onEdit: (contract: Contract) => void;
}

export const ContractDetailModal: React.FC<ContractDetailModalProps> = ({
  contract,
  onClose,
  onEdit,
}) => {
  const {
    t,
    lang,
    contracts,
    categories,
    settings,
    user,
    isDemo,
    upsertContract,
    removeContract,
  } = useApp();

  const [previewAttachment, setPreviewAttachment] = useState<ContractAttachment | null>(null);
  const [uploading, setUploading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AiAlternativeResult | null>(null);
  const [aiError, setAiError] = useState('');

  const category = useMemo(
    () => categories.find((c) => c.id === contract.categoryId),
    [categories, contract.categoryId]
  );

  const costs = useMemo(
    () => normalizeCost(contract.amount, contract.billingCycle),
    [contract.amount, contract.billingCycle]
  );
  const totals = useMemo(() => calculateTotals(contracts), [contracts]);
  const budgetShare = totals.yearly > 0 ? (costs.yearly / totals.yearly) * 100 : 0;
  const deadline = useMemo(() => calculateCancellationDeadline(contract), [contract]);
  const comparisonLinks = useMemo(
    () => getComparisonLinks(contract, category, lang),
    [contract, category, lang]
  );

  const handleDownloadIcs = () => {
    const ics = generateIcsReminder(contract, lang);
    if (!ics) return;
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${contract.name.replace(/[^a-z0-9]/gi, '_')}_deadline.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleQuickUpload = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setUploading(true);
    try {
      const uploaded = await uploadAttachment(user?.uid ?? null, isDemo, contract.id, files[0]);
      await upsertContract({
        ...contract,
        attachments: [...(contract.attachments || []), uploaded],
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(t.contracts.confirmDelete)) return;
    await removeContract(contract);
    onClose();
  };

  const handleAiSearch = async () => {
    if (!settings.geminiApiKey) {
      setAiError(t.detail.aiNoKey);
      return;
    }
    setAiError('');
    setAiLoading(true);
    try {
      const res = await searchCheaperAlternativesWithAI(
        contract,
        category,
        settings.geminiApiKey,
        lang
      );
      setAiResult(res);
    } catch {
      setAiError(t.detail.aiError);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-bold text-lg shrink-0"
              style={{ backgroundColor: category?.color || '#6366f1' }}
            >
              {contract.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                {contract.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {contract.provider || t.types[contract.type]} ·{' '}
                {category ? getCategoryDisplayName(category, lang) : 'Other'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => onEdit(contract)}
              className="btn-secondary px-3 py-2 text-xs"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {t.contracts.edit}
            </button>
            <button
              onClick={handleDelete}
              className="btn-danger px-3 py-2 text-xs"
              aria-label={t.contracts.delete}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-6 space-y-6">
          {/* 4-Period Cost Breakdown */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {t.detail.costBreakdown}
              </h3>
              <span className="text-xs font-semibold text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-500/15 px-2.5 py-1 rounded-full">
                {budgetShare.toFixed(1)}% {t.dashboard.ofTotal}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  [t.periods.daily, costs.daily],
                  [t.periods.weekly, costs.weekly],
                  [t.periods.monthly, costs.monthly],
                  [t.periods.yearly, costs.yearly],
                ] as const
              ).map(([label, val]) => (
                <div
                  key={label}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60"
                >
                  <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
                  <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                    {formatCurrency(val, contract.currency, lang)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Dates & Cancellation Terms */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {t.detail.datesAndTerms}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              <div>
                <div className="text-xs text-slate-400">{t.detail.startDate}</div>
                <div className="font-semibold text-slate-800 dark:text-slate-100">
                  {formatDate(contract.startDate, lang)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">{t.detail.endDate}</div>
                <div className="font-semibold text-slate-800 dark:text-slate-100">
                  {contract.endDate
                    ? formatDate(deadline.effectiveEndDate || contract.endDate, lang)
                    : t.contracts.noEndDate}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">{t.detail.nextCancelDeadline}</div>
                <div className="font-semibold text-amber-600 dark:text-amber-400">
                  {deadline.deadlineDate ? formatDate(deadline.deadlineDate, lang) : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">{t.detail.noticePeriod}</div>
                <div className="font-medium text-slate-700 dark:text-slate-200">
                  {contract.noticePeriodValue} {t.noticeUnits[contract.noticePeriodUnit]}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">{t.detail.autoRenewLabel}</div>
                <div className="font-medium text-slate-700 dark:text-slate-200">
                  {contract.autoRenew
                    ? t.detail.yesMonths.replace('{n}', String(contract.renewalPeriodMonths))
                    : t.detail.no}
                </div>
              </div>
              {contract.contractNumber && (
                <div>
                  <div className="text-xs text-slate-400">{t.detail.contractNumber}</div>
                  <div className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {contract.contractNumber}
                  </div>
                </div>
              )}
            </div>

            {contract.cancellationTerms && (
              <p className="text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
                {contract.cancellationTerms}
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {deadline.deadlineDate && (
                <button
                  onClick={handleDownloadIcs}
                  className="btn-secondary py-2 px-3 text-xs"
                >
                  <Calendar className="w-3.5 h-3.5 text-brand-500" />
                  {t.detail.exportCalendar}
                </button>
              )}
              {contract.cancellationUrl && (
                <a
                  href={contract.cancellationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary py-2 px-3 text-xs"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {t.detail.openPortal}
                </a>
              )}
            </div>
          </div>

          {/* PDF Attachments */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {t.detail.attachments}
              </h3>
              <label className="btn-secondary py-1.5 px-3 text-xs cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? t.form.uploading : t.detail.uploadPdf}
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  className="hidden"
                  onChange={(e) => handleQuickUpload(e.target.files)}
                />
              </label>
            </div>

            {!contract.attachments?.length ? (
              <p className="text-xs text-slate-400 italic">{t.detail.noAttachments}</p>
            ) : (
              <div className="space-y-2">
                {contract.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                        {att.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => setPreviewAttachment(att)}
                        className="btn-secondary py-1.5 px-2.5 text-xs"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {t.detail.preview}
                      </button>
                      <a
                        href={att.downloadUrl}
                        download={att.name}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary py-1.5 px-2.5 text-xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Inline PDF Previewer */}
            {previewAttachment && (
              <div className="mt-3 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950">
                <div className="flex items-center justify-between px-4 py-2 bg-slate-200/70 dark:bg-slate-800 text-xs font-medium">
                  <span className="truncate">{previewAttachment.name}</span>
                  <button
                    onClick={() => setPreviewAttachment(null)}
                    className="text-slate-500 hover:text-slate-800 dark:hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {previewAttachment.contentType.startsWith('image/') ? (
                  <img
                    src={previewAttachment.downloadUrl}
                    alt={previewAttachment.name}
                    className="max-h-96 mx-auto object-contain p-2"
                  />
                ) : (
                  <iframe
                    src={previewAttachment.downloadUrl}
                    title={previewAttachment.name}
                    className="w-full h-96"
                  />
                )}
              </div>
            )}
          </div>

          {/* Cheaper Alternatives Finder */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50/70 via-teal-50/40 to-sky-50/50 dark:from-emerald-950/30 dark:via-slate-900 dark:to-sky-950/30 border border-emerald-200/80 dark:border-emerald-800/50 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingDown className="w-4 h-4 text-emerald-500" />
                  {t.detail.alternativesTitle}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.detail.alternativesSubtitle}
                </p>
              </div>
              <button
                onClick={handleAiSearch}
                disabled={aiLoading}
                className="btn-primary py-2 px-3.5 text-xs shrink-0"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {t.detail.aiSearching}
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    {t.detail.aiCheckBtn}
                  </>
                )}
              </button>
            </div>

            {aiError && (
              <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 rounded-xl p-3">
                {aiError}
              </p>
            )}

            {aiResult && (
              <div className="space-y-3 bg-white/90 dark:bg-slate-900/90 rounded-2xl p-4 border border-emerald-200/70 dark:border-emerald-800/50">
                <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                  {aiResult.summary}
                </p>
                {aiResult.alternatives.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {aiResult.alternatives.map((alt, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700"
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {alt.name}
                        </div>
                        <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                          {alt.estimatedMonthlyPrice}
                        </div>
                        <div className="text-[11px] font-medium text-brand-600 dark:text-brand-400">
                          {alt.potentialYearlySavings}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                          {alt.notes}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                {aiResult.sources.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {aiResult.sources.map((s, i) => (
                      <a
                        key={i}
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-brand-600 dark:text-brand-400 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        {s.title}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Instant Comparison Portal Links */}
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                {t.detail.quickLinks}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {comparisonLinks.map((link) => (
                  <a
                    key={link.label}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/70 transition-all group"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 group-hover:text-brand-600 dark:group-hover:text-brand-400 truncate">
                        {link.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {link.description}
                      </div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-brand-500 shrink-0 ml-2" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
