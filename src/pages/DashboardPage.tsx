import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  Plus,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  build12MonthForecast,
  calculateCancellationDeadline,
  calculateCategoryShares,
  calculateContractShares,
  calculateTotals,
  formatCurrency,
  formatDate,
  generateIcsReminder,
  isBillableContract,
} from '../lib/calculations';
import { Contract } from '../types/contract';

interface DashboardPageProps {
  onAddContract: () => void;
  onSelectContract: (contract: Contract) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onAddContract,
  onSelectContract,
}) => {
  const { t, lang, contracts, categories, settings, setActiveTab } = useApp();

  const activeCount = useMemo(() => contracts.filter(isBillableContract).length, [contracts]);
  const totals = useMemo(() => calculateTotals(contracts), [contracts]);
  const categoryShares = useMemo(
    () => calculateCategoryShares(contracts, categories, lang),
    [contracts, categories, lang]
  );
  const contractShares = useMemo(() => calculateContractShares(contracts), [contracts]);
  const forecast = useMemo(
    () => build12MonthForecast(contracts, categories, lang),
    [contracts, categories, lang]
  );

  const upcomingDeadlines = useMemo(() => {
    return contracts
      .filter(isBillableContract)
      .map((c) => ({ contract: c, info: calculateCancellationDeadline(c) }))
      .filter((item) => item.info.deadlineDate !== null && (item.info.daysRemaining ?? 999) <= 120)
      .sort((a, b) => (a.info.daysRemaining ?? 999) - (b.info.daysRemaining ?? 999))
      .slice(0, 5);
  }, [contracts]);

  const handleDownloadIcs = (e: React.MouseEvent, contract: Contract) => {
    e.stopPropagation();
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

  if (contracts.length === 0) {
    return (
      <div className="card p-10 text-center max-w-lg mx-auto mt-10">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center mb-4">
          <Wallet className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.dashboard.emptyTitle}</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 mb-6">
          {t.dashboard.emptyDesc}
        </p>
        <button onClick={onAddContract} className="btn-primary px-6 py-3">
          <Plus className="w-4 h-4" />
          {t.nav.addContract}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {t.dashboard.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t.dashboard.subtitle} · <span className="font-semibold text-brand-600 dark:text-brand-400">{activeCount} {t.dashboard.activeCount}</span>
          </p>
        </div>
      </div>

      {/* 4-Period Cost Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {[
          {
            label: t.periods.daily,
            value: totals.daily,
            sub: t.periods.perDay,
            accent: 'from-sky-500 to-cyan-500',
          },
          {
            label: t.periods.weekly,
            value: totals.weekly,
            sub: t.periods.perWeek,
            accent: 'from-emerald-500 to-teal-500',
          },
          {
            label: t.periods.monthly,
            value: totals.monthly,
            sub: t.periods.perMonth,
            accent: 'from-brand-500 to-indigo-600',
            highlight: true,
          },
          {
            label: t.periods.yearly,
            value: totals.yearly,
            sub: t.periods.perYear,
            accent: 'from-violet-600 to-fuchsia-600',
          },
        ].map((card) => (
          <div
            key={card.label}
            className={`card p-4 sm:p-5 relative overflow-hidden ${
              card.highlight
                ? 'ring-2 ring-brand-500/30 dark:ring-brand-400/30'
                : ''
            }`}
          >
            <div
              className={`h-1 w-12 rounded-full bg-gradient-to-r ${card.accent} mb-3`}
            />
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {card.label}
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1 tracking-tight">
              {formatCurrency(card.value, settings.currency, lang)}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Category Donut Chart (%) */}
        <div className="card p-5 lg:col-span-5 flex flex-col">
          <div className="mb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {t.dashboard.categoryBreakdown}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.dashboard.categorySubtitle}
            </p>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryShares}
                  dataKey="yearly"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={88}
                  paddingAngle={3}
                  stroke="none"
                >
                  {categoryShares.map((entry) => (
                    <Cell key={entry.categoryId} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number) => formatCurrency(value, settings.currency, lang)}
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

          {/* Legend with percentages */}
          <div className="mt-2 space-y-2 max-h-44 overflow-y-auto pr-1">
            {categoryShares.map((share) => (
              <div
                key={share.categoryId}
                className="flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: share.color }}
                  />
                  <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                    {share.name}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-slate-500 dark:text-slate-400">
                    {formatCurrency(share.yearly, settings.currency, lang)}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white w-11 text-right">
                    {share.percentage.toFixed(1)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 12-Month Payment Forecast Bar Chart */}
        <div className="card p-5 lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-brand-500" />
                {t.dashboard.forecastTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.dashboard.forecastSubtitle}
              </p>
            </div>
          </div>

          <div className="h-72 w-full flex-1 min-h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={forecast} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(v)}`}
                />
                <Tooltip
                  formatter={(value: number) => [
                    formatCurrency(value, settings.currency, lang),
                    t.periods.monthly,
                  ]}
                  cursor={{ fill: 'rgba(99, 102, 241, 0.08)' }}
                  contentStyle={{
                    borderRadius: '12px',
                    border: 'none',
                    backgroundColor: '#0f172a',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="total" fill="#6366f1" radius={[8, 8, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Deadlines & Top Cost Drivers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Upcoming Cancellation Deadlines */}
        <div className="card p-5 lg:col-span-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              {t.dashboard.upcomingDeadlines}
            </h2>
            <button
              onClick={() => setActiveTab('contracts')}
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline inline-flex items-center gap-1"
            >
              {t.dashboard.viewAll}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              {t.dashboard.noDeadlines}
            </p>
          ) : (
            <div className="space-y-2.5">
              {upcomingDeadlines.map(({ contract, info }) => {
                const days = info.daysRemaining ?? 0;
                const badgeClass =
                  info.urgency === 'overdue' || info.urgency === 'urgent'
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                    : info.urgency === 'soon'
                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                    : 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300';

                return (
                  <div
                    key={contract.id}
                    onClick={() => onSelectContract(contract)}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {contract.name}
                        </span>
                        {info.urgency === 'urgent' && (
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {t.contracts.nextDeadline}:{' '}
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          {formatDate(info.deadlineDate, lang)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${badgeClass}`}>
                        {days < 0
                          ? t.dashboard.overdue
                          : days === 0
                          ? t.dashboard.today
                          : `${days} ${t.dashboard.daysLeft}`}
                      </span>
                      <button
                        onClick={(e) => handleDownloadIcs(e, contract)}
                        title={t.dashboard.addToCalendar}
                        className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-brand-600"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Cost Drivers */}
        <div className="card p-5 lg:col-span-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {t.dashboard.topContracts}
            </h2>
            <button
              onClick={() => setActiveTab('analytics')}
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline inline-flex items-center gap-1"
            >
              {t.nav.analytics}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {contractShares.slice(0, 5).map(({ contract, costs, percentage }) => {
              const cat = categories.find((c) => c.id === contract.categoryId);
              return (
                <div
                  key={contract.id}
                  onClick={() => onSelectContract(contract)}
                  className="cursor-pointer group"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-800 dark:text-slate-100 group-hover:text-brand-600 dark:group-hover:text-brand-400 truncate pr-2">
                      {contract.name}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {formatCurrency(costs.yearly, contract.currency, lang)}
                        <span className="font-normal text-slate-400"> {t.periods.perYear}</span>
                      </span>
                      <span className="text-[11px] font-bold text-brand-600 dark:text-brand-400 w-10 text-right">
                        {percentage.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(3, Math.min(100, percentage))}%`,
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
    </div>
  );
};
