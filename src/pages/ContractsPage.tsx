import React, { useMemo, useState } from 'react';
import {
  Clock,
  Paperclip,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  calculateCancellationDeadline,
  calculateTotals,
  formatCurrency,
  formatDate,
  normalizeCost,
} from '../lib/calculations';
import { getCategoryDisplayName } from '../lib/defaultCategories';
import { Contract, ContractStatus, ContractType } from '../types/contract';

interface ContractsPageProps {
  onAddContract: () => void;
  onSelectContract: (contract: Contract) => void;
}

type SortKey = 'costDesc' | 'costAsc' | 'deadline' | 'name';

export const ContractsPage: React.FC<ContractsPageProps> = ({
  onAddContract,
  onSelectContract,
}) => {
  const { t, lang, contracts, categories } = useApp();

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ContractType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ContractStatus>('all');
  const [sortBy, setSortBy] = useState<SortKey>('costDesc');

  const totals = useMemo(() => calculateTotals(contracts), [contracts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contracts
      .filter((c) => {
        if (typeFilter !== 'all' && c.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && c.categoryId !== categoryFilter) return false;
        if (statusFilter !== 'all' && c.status !== statusFilter) return false;
        if (q) {
          const hay = `${c.name} ${c.provider} ${c.contractNumber} ${c.notes}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'costDesc') {
          return normalizeCost(b.amount, b.billingCycle).yearly - normalizeCost(a.amount, a.billingCycle).yearly;
        }
        if (sortBy === 'costAsc') {
          return normalizeCost(a.amount, a.billingCycle).yearly - normalizeCost(b.amount, b.billingCycle).yearly;
        }
        if (sortBy === 'deadline') {
          const da = calculateCancellationDeadline(a).daysRemaining ?? 99999;
          const db = calculateCancellationDeadline(b).daysRemaining ?? 99999;
          return da - db;
        }
        return a.name.localeCompare(b.name);
      });
  }, [contracts, query, typeFilter, categoryFilter, statusFilter, sortBy]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {t.contracts.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t.contracts.subtitle}
          </p>
        </div>
        <button onClick={onAddContract} className="btn-primary self-start sm:self-auto">
          <Plus className="w-4 h-4" />
          {t.nav.addContract}
        </button>
      </div>

      {/* Filters & Search */}
      <div className="card p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.contracts.searchPlaceholder}
            className="input-field pl-10"
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | ContractType)}
            className="input-field py-2 text-xs"
          >
            <option value="all">{t.contracts.allTypes}</option>
            <option value="subscription">{t.types.subscription}</option>
            <option value="contract">{t.types.contract}</option>
            <option value="payment">{t.types.payment}</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="input-field py-2 text-xs"
          >
            <option value="all">{t.contracts.allCategories}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {getCategoryDisplayName(cat, lang)}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ContractStatus)}
            className="input-field py-2 text-xs"
          >
            <option value="all">{t.contracts.allStatuses}</option>
            <option value="active">{t.statuses.active}</option>
            <option value="cancelling">{t.statuses.cancelling}</option>
            <option value="paused">{t.statuses.paused}</option>
            <option value="cancelled">{t.statuses.cancelled}</option>
          </select>

          <div className="relative">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="input-field py-2 pl-8 text-xs"
            >
              <option value="costDesc">{t.contracts.sortCostDesc}</option>
              <option value="costAsc">{t.contracts.sortCostAsc}</option>
              <option value="deadline">{t.contracts.sortDeadline}</option>
              <option value="name">{t.contracts.sortName}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Contract Cards Grid */}
      {filtered.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          {t.contracts.noResults}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((contract) => {
            const cat = categories.find((c) => c.id === contract.categoryId);
            const costs = normalizeCost(contract.amount, contract.billingCycle);
            const sharePct = totals.yearly > 0 ? (costs.yearly / totals.yearly) * 100 : 0;
            const deadline = calculateCancellationDeadline(contract);

            const statusColors: Record<ContractStatus, string> = {
              active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
              cancelling: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
              paused: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
              cancelled: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
            };

            return (
              <div
                key={contract.id}
                onClick={() => onSelectContract(contract)}
                className="card p-5 cursor-pointer hover:border-brand-400 dark:hover:border-brand-500 hover:shadow-md transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0"
                      style={{ backgroundColor: cat?.color || '#6366f1' }}
                    >
                      {contract.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        {contract.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {contract.provider || t.types[contract.type]} ·{' '}
                        {cat ? getCategoryDisplayName(cat, lang) : 'Other'}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${statusColors[contract.status]}`}
                  >
                    {t.statuses[contract.status]}
                  </span>
                </div>

                {/* Pricing Row */}
                <div className="flex items-end justify-between pt-1">
                  <div>
                    <div className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                      {formatCurrency(costs.monthly, contract.currency, lang)}
                      <span className="text-xs font-normal text-slate-400">
                        {' '}
                        {t.periods.perMonth}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {formatCurrency(costs.yearly, contract.currency, lang)} {t.periods.perYear} ·{' '}
                      <span className="font-semibold text-brand-600 dark:text-brand-400">
                        {sharePct.toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  <div className="text-right text-[11px] text-slate-400">
                    {t.cycles[contract.billingCycle]}
                  </div>
                </div>

                {/* Footer meta */}
                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                    {deadline.deadlineDate ? (
                      <span>
                        {t.contracts.nextDeadline}:{' '}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {formatDate(deadline.deadlineDate, lang)}
                        </strong>
                      </span>
                    ) : (
                      <span>{t.contracts.noEndDate}</span>
                    )}
                  </div>
                  {contract.attachments?.length > 0 && (
                    <span className="inline-flex items-center gap-1 font-medium text-brand-600 dark:text-brand-400">
                      <Paperclip className="w-3.5 h-3.5" />
                      {contract.attachments.length}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
