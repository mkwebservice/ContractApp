import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  calculateCategoryShares,
  calculateContractShares,
  calculateTotals,
  formatCurrency,
  isBillableContract,
  normalizeCost,
} from '../lib/calculations';
import { Contract, ContractType } from '../types/contract';

interface AnalyticsPageProps {
  onSelectContract: (contract: Contract) => void;
}

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({ onSelectContract }) => {
  const { t, lang, contracts, categories, settings } = useApp();
  const [basis, setBasis] = useState<'yearly' | 'monthly'>('yearly');

  const totals = useMemo(() => calculateTotals(contracts), [contracts]);
  const categoryShares = useMemo(
    () => calculateCategoryShares(contracts, categories, lang),
    [contracts, categories, lang]
  );
  const contractShares = useMemo(() => calculateContractShares(contracts), [contracts]);

  const typeShares = useMemo(() => {
    const active = contracts.filter(isBillableContract);
    const map: Record<ContractType, number> = {
      subscription: 0,
      contract: 0,
      payment: 0,
    };
    active.forEach((c) => {
      map[c.type] += normalizeCost(c.amount, c.billingCycle).yearly;
    });
    const colors: Record<ContractType, string> = {
      subscription: '#ec4899',
      contract: '#6366f1',
      payment: '#10b981',
    };
    return (['contract', 'subscription', 'payment'] as ContractType[])
      .map((type) => ({
        type,
        name: t.types[type],
        color: colors[type],
        yearly: map[type],
        monthly: map[type] / 12,
        percentage: totals.yearly > 0 ? (map[type] / totals.yearly) * 100 : 0,
      }))
      .filter((item) => item.yearly > 0);
  }, [contracts, totals.yearly, t.types]);

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(contracts, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `contractflow_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const header = [
      'Name',
      'Provider',
      'Type',
      'Status',
      'Amount',
      'BillingCycle',
      'Daily',
      'Weekly',
      'Monthly',
      'Yearly',
      'StartDate',
      'EndDate',
      'CancellationTerms',
    ];
    const rows = contracts.map((c) => {
      const cost = normalizeCost(c.amount, c.billingCycle);
      return [
        `"${c.name.replace(/"/g, '""')}"`,
        `"${(c.provider || '').replace(/"/g, '""')}"`,
        c.type,
        c.status,
        c.amount.toFixed(2),
        c.billingCycle,
        cost.daily.toFixed(2),
        cost.weekly.toFixed(2),
        cost.monthly.toFixed(2),
        cost.yearly.toFixed(2),
        c.startDate,
        c.endDate || '',
        `"${(c.cancellationTerms || '').replace(/"/g, '""')}"`,
      ].join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `contractflow_export_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header + Basis Toggle + Export */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {t.analytics.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t.analytics.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
            <button
              onClick={() => setBasis('yearly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                basis === 'yearly'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {t.analytics.yearlyView}
            </button>
            <button
              onClick={() => setBasis('monthly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                basis === 'monthly'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {t.analytics.monthlyView}
            </button>
          </div>
          <button onClick={handleExportCsv} className="btn-secondary py-2 px-3 text-xs">
            <Download className="w-3.5 h-3.5" />
            {t.analytics.exportCsv}
          </button>
          <button onClick={handleExportJson} className="btn-secondary py-2 px-3 text-xs">
            <Download className="w-3.5 h-3.5" />
            {t.analytics.exportJson}
          </button>
        </div>
      </div>

      {/* Category & Type Percentage Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
            {t.analytics.byCategory}
          </h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryShares}
                  dataKey={basis}
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={95}
                  paddingAngle={3}
                  stroke="none"
                >
                  {categoryShares.map((s) => (
                    <Cell key={s.categoryId} fill={s.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: number) => formatCurrency(v, settings.currency, lang)}
                  contentStyle={{
                    borderRadius: '12px',
                    border: 'none',
                    backgroundColor: '#0f172a',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 space-y-2">
            {categoryShares.map((s) => (
              <div key={s.categoryId} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: s.color }} />
                  <span className="font-medium text-slate-700 dark:text-slate-200">{s.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-slate-500">
                    {formatCurrency(basis === 'yearly' ? s.yearly : s.monthly, settings.currency, lang)}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white w-12 text-right">
                    {s.percentage.toFixed(1)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
            {t.analytics.byType}
          </h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={typeShares}
                  dataKey={basis}
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={95}
                  paddingAngle={4}
                  stroke="none"
                >
                  {typeShares.map((s) => (
                    <Cell key={s.type} fill={s.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: number) => formatCurrency(v, settings.currency, lang)}
                  contentStyle={{
                    borderRadius: '12px',
                    border: 'none',
                    backgroundColor: '#0f172a',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 space-y-2">
            {typeShares.map((s) => (
              <div key={s.type} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: s.color }} />
                  <span className="font-medium text-slate-700 dark:text-slate-200">{s.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-slate-500">
                    {formatCurrency(basis === 'yearly' ? s.yearly : s.monthly, settings.currency, lang)}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white w-12 text-right">
                    {s.percentage.toFixed(1)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Full Contract Percentage Breakdown */}
      <div className="card p-5">
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
          {t.analytics.allContractsShare}
        </h2>
        <div className="space-y-3.5">
          {contractShares.map(({ contract, costs, percentage }) => {
            const cat = categories.find((c) => c.id === contract.categoryId);
            const shownAmount = basis === 'yearly' ? costs.yearly : costs.monthly;
            return (
              <div
                key={contract.id}
                onClick={() => onSelectContract(contract)}
                className="cursor-pointer group"
              >
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat?.color || '#6366f1' }}
                    />
                    <span className="font-semibold text-slate-800 dark:text-slate-100 group-hover:text-brand-600 dark:group-hover:text-brand-400 truncate">
                      {contract.name}
                    </span>
                    <span className="text-slate-400 hidden sm:inline">
                      ({formatCurrency(costs.daily, contract.currency, lang)} {t.periods.perDay})
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatCurrency(shownAmount, contract.currency, lang)}
                    </span>
                    <span className="font-bold text-brand-600 dark:text-brand-400 w-12 text-right">
                      {percentage.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(2, Math.min(100, percentage))}%`,
                      backgroundColor: cat?.color || '#6366f1',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
