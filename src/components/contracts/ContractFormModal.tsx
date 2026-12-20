import React, { useMemo, useState } from 'react';
import { X, Upload, FileText, Trash2, Calculator } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  BillingCycle,
  Contract,
  ContractAttachment,
  ContractStatus,
  ContractType,
  NoticeUnit,
} from '../../types/contract';
import { formatCurrency, normalizeCost } from '../../lib/calculations';
import { getCategoryDisplayName } from '../../lib/defaultCategories';
import { removeAttachmentFile, uploadAttachment } from '../../services/contractService';

interface ContractFormModalProps {
  initial?: Contract | null;
  onClose: () => void;
}

export const ContractFormModal: React.FC<ContractFormModalProps> = ({ initial, onClose }) => {
  const { t, lang, categories, settings, user, isDemo, upsertContract } = useApp();

  const [contractId] = useState(
    () => initial?.id || (crypto.randomUUID ? crypto.randomUUID() : `c-${Date.now()}`)
  );
  const [name, setName] = useState(initial?.name ?? '');
  const [provider, setProvider] = useState(initial?.provider ?? '');
  const [type, setType] = useState<ContractType>(initial?.type ?? 'subscription');
  const [categoryId, setCategoryId] = useState(
    initial?.categoryId ?? categories[0]?.id ?? 'other'
  );
  const [status, setStatus] = useState<ContractStatus>(initial?.status ?? 'active');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(
    initial?.billingCycle ?? 'monthly'
  );
  const [startDate, setStartDate] = useState(
    initial?.startDate ?? new Date().toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(initial?.endDate ?? '');
  const [autoRenew, setAutoRenew] = useState(initial?.autoRenew ?? true);
  const [renewalPeriodMonths, setRenewalPeriodMonths] = useState(
    String(initial?.renewalPeriodMonths ?? 12)
  );
  const [noticePeriodValue, setNoticePeriodValue] = useState(
    String(initial?.noticePeriodValue ?? 1)
  );
  const [noticePeriodUnit, setNoticePeriodUnit] = useState<NoticeUnit>(
    initial?.noticePeriodUnit ?? 'months'
  );
  const [cancellationTerms, setCancellationTerms] = useState(initial?.cancellationTerms ?? '');
  const [cancellationUrl, setCancellationUrl] = useState(initial?.cancellationUrl ?? '');
  const [contractNumber, setContractNumber] = useState(initial?.contractNumber ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [attachments, setAttachments] = useState<ContractAttachment[]>(initial?.attachments ?? []);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const numericAmount = parseFloat(amount.replace(',', '.')) || 0;
  const liveCosts = useMemo(
    () => normalizeCost(numericAmount, billingCycle),
    [numericAmount, billingCycle]
  );

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      if (file.size > 15 * 1024 * 1024) continue;
      setUploadProgress(5);
      try {
        const uploaded = await uploadAttachment(
          user?.uid ?? null,
          isDemo,
          contractId,
          file,
          (pct) => setUploadProgress(pct)
        );
        setAttachments((prev) => [...prev, uploaded]);
      } finally {
        setUploadProgress(null);
      }
    }
  };

  const handleRemoveAttachment = async (att: ContractAttachment) => {
    if (att.storagePath) {
      await removeAttachmentFile(att.storagePath);
    }
    setAttachments((prev) => prev.filter((a) => a.id !== att.id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload: Contract = {
        id: contractId,
        name: name.trim(),
        provider: provider.trim(),
        type,
        categoryId,
        amount: numericAmount,
        billingCycle,
        currency: initial?.currency ?? settings.currency,
        startDate,
        endDate: endDate || null,
        autoRenew,
        renewalPeriodMonths: Math.max(0, parseInt(renewalPeriodMonths, 10) || 0),
        noticePeriodValue: Math.max(0, parseInt(noticePeriodValue, 10) || 0),
        noticePeriodUnit,
        cancellationTerms: cancellationTerms.trim(),
        cancellationUrl: cancellationUrl.trim(),
        contractNumber: contractNumber.trim(),
        status,
        attachments,
        notes: notes.trim(),
        createdAt: initial?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await upsertContract(payload);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {initial ? t.form.editTitle : t.form.addTitle}
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {/* Basic Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {t.form.name} *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.form.namePlaceholder}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {t.form.provider}
              </label>
              <input
                type="text"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                placeholder={t.form.providerPlaceholder}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {t.form.type}
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ContractType)}
                className="input-field"
              >
                <option value="subscription">{t.types.subscription}</option>
                <option value="contract">{t.types.contract}</option>
                <option value="payment">{t.types.payment}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {t.form.category}
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="input-field"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {getCategoryDisplayName(cat, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {t.form.status}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ContractStatus)}
                className="input-field"
              >
                <option value="active">{t.statuses.active}</option>
                <option value="cancelling">{t.statuses.cancelling}</option>
                <option value="paused">{t.statuses.paused}</option>
                <option value="cancelled">{t.statuses.cancelled}</option>
              </select>
            </div>
          </div>

          {/* Fee & Billing Cycle */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t.form.amount} ({settings.currency}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="19.99"
                  className="input-field font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t.form.billingCycle}
                </label>
                <select
                  value={billingCycle}
                  onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                  className="input-field"
                >
                  <option value="daily">{t.cycles.daily}</option>
                  <option value="weekly">{t.cycles.weekly}</option>
                  <option value="biweekly">{t.cycles.biweekly}</option>
                  <option value="monthly">{t.cycles.monthly}</option>
                  <option value="quarterly">{t.cycles.quarterly}</option>
                  <option value="semiannual">{t.cycles.semiannual}</option>
                  <option value="yearly">{t.cycles.yearly}</option>
                </select>
              </div>
            </div>

            {/* Live Cost Equivalents */}
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                <Calculator className="w-3.5 h-3.5 text-brand-500" />
                <span>{t.form.liveBreakdown}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    ['daily', t.periods.daily, liveCosts.daily],
                    ['weekly', t.periods.weekly, liveCosts.weekly],
                    ['monthly', t.periods.monthly, liveCosts.monthly],
                    ['yearly', t.periods.yearly, liveCosts.yearly],
                  ] as const
                ).map(([k, label, val]) => (
                  <div
                    key={k}
                    className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 px-3 py-2"
                  >
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{label}</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {formatCurrency(val, settings.currency, lang)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Dates & Cancellation Terms */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {t.form.startDate}
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {t.form.endDate}
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {t.form.noticePeriod}
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="0"
                  value={noticePeriodValue}
                  onChange={(e) => setNoticePeriodValue(e.target.value)}
                  className="input-field w-24"
                />
                <select
                  value={noticePeriodUnit}
                  onChange={(e) => setNoticePeriodUnit(e.target.value as NoticeUnit)}
                  className="input-field flex-1"
                >
                  <option value="days">{t.noticeUnits.days}</option>
                  <option value="weeks">{t.noticeUnits.weeks}</option>
                  <option value="months">{t.noticeUnits.months}</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2.5 cursor-pointer select-none text-sm text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={autoRenew}
                  onChange={(e) => setAutoRenew(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span className="text-xs font-medium">{t.form.autoRenew}</span>
              </label>
              {autoRenew && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {t.form.renewalMonths}:
                  </span>
                  <input
                    type="number"
                    min="1"
                    value={renewalPeriodMonths}
                    onChange={(e) => setRenewalPeriodMonths(e.target.value)}
                    className="input-field w-20 py-1.5 text-xs"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {t.form.cancellationTerms}
              </label>
              <input
                type="text"
                value={cancellationTerms}
                onChange={(e) => setCancellationTerms(e.target.value)}
                placeholder={t.form.cancellationTermsPlaceholder}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {t.form.contractNumber}
              </label>
              <input
                type="text"
                value={contractNumber}
                onChange={(e) => setContractNumber(e.target.value)}
                placeholder="KD-123456"
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {t.form.cancellationUrl}
              </label>
              <input
                type="url"
                value={cancellationUrl}
                onChange={(e) => setCancellationUrl(e.target.value)}
                placeholder="https://..."
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {t.form.notes}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          {/* PDF Attachments */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              {t.form.attachments}
            </label>
            <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-brand-500 dark:hover:border-brand-400 bg-slate-50/70 dark:bg-slate-800/30 cursor-pointer transition-colors">
              <Upload className="w-5 h-5 text-brand-500" />
              <span className="text-xs text-slate-600 dark:text-slate-300 text-center">
                {uploadProgress !== null
                  ? `${t.form.uploading} (${uploadProgress}%)`
                  : t.form.uploadHint}
              </span>
              <input
                type="file"
                accept="application/pdf,image/*"
                multiple
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files)}
              />
            </label>

            {attachments.length > 0 && (
              <div className="mt-3 space-y-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                      <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                        {att.name}
                      </span>
                      <span className="text-slate-400 shrink-0">
                        {(att.size / 1024).toFixed(0)} KB
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(att)}
                      className="p-1 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={onClose} className="btn-secondary">
              {t.form.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || uploadProgress !== null}
              className="btn-primary px-6"
            >
              {t.form.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
