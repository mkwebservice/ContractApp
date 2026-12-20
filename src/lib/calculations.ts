import {
  BillingCycle,
  CancellationDeadlineInfo,
  Category,
  CategoryShare,
  Contract,
  ContractShare,
  CostBreakdown,
  CurrencyCode,
  DeadlineUrgency,
  ForecastMonth,
  LanguageCode,
} from '../types/contract';
import { getCategoryDisplayName } from './defaultCategories';

const DAYS_PER_YEAR = 365;
const WEEKS_PER_YEAR = 52;
const MONTHS_PER_YEAR = 12;

/**
 * Convert an amount for any billing cycle into daily, weekly, monthly, and yearly equivalents.
 */
export function normalizeCost(amount: number, cycle: BillingCycle): CostBreakdown {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  let yearly = 0;

  switch (cycle) {
    case 'daily':
      yearly = safeAmount * DAYS_PER_YEAR;
      break;
    case 'weekly':
      yearly = safeAmount * WEEKS_PER_YEAR;
      break;
    case 'biweekly':
      yearly = safeAmount * 26;
      break;
    case 'monthly':
      yearly = safeAmount * MONTHS_PER_YEAR;
      break;
    case 'quarterly':
      yearly = safeAmount * 4;
      break;
    case 'semiannual':
      yearly = safeAmount * 2;
      break;
    case 'yearly':
      yearly = safeAmount;
      break;
  }

  return {
    yearly,
    monthly: yearly / MONTHS_PER_YEAR,
    weekly: yearly / WEEKS_PER_YEAR,
    daily: yearly / DAYS_PER_YEAR,
  };
}

/**
 * Check if a contract should be counted in active recurring totals.
 */
export function isBillableContract(contract: Contract): boolean {
  return contract.status === 'active' || contract.status === 'cancelling';
}

/**
 * Aggregate totals across all active/cancelling contracts.
 */
export function calculateTotals(contracts: Contract[]): CostBreakdown {
  const active = contracts.filter(isBillableContract);
  const yearly = active.reduce((sum, c) => sum + normalizeCost(c.amount, c.billingCycle).yearly, 0);

  return {
    yearly,
    monthly: yearly / MONTHS_PER_YEAR,
    weekly: yearly / WEEKS_PER_YEAR,
    daily: yearly / DAYS_PER_YEAR,
  };
}

/**
 * Compute percentage share per category.
 */
export function calculateCategoryShares(
  contracts: Contract[],
  categories: Category[],
  lang: LanguageCode = 'en'
): CategoryShare[] {
  const active = contracts.filter(isBillableContract);
  const totals = calculateTotals(active);
  const catMap = new Map(categories.map((cat) => [cat.id, cat]));
  const grouped = new Map<string, { yearly: number; count: number }>();

  for (const contract of active) {
    const cost = normalizeCost(contract.amount, contract.billingCycle);
    const key = catMap.has(contract.categoryId) ? contract.categoryId : 'other';
    const current = grouped.get(key) ?? { yearly: 0, count: 0 };
    grouped.set(key, { yearly: current.yearly + cost.yearly, count: current.count + 1 });
  }

  const shares: CategoryShare[] = [];
  for (const [categoryId, data] of grouped.entries()) {
    const cat = catMap.get(categoryId) ?? {
      id: 'other',
      name: 'Other',
      nameDe: 'Sonstiges',
      color: '#94a3b8',
      icon: 'Folder',
      comparisonType: 'general' as const,
    };
    shares.push({
      categoryId,
      name: getCategoryDisplayName(cat, lang),
      color: cat.color,
      yearly: data.yearly,
      monthly: data.yearly / MONTHS_PER_YEAR,
      percentage: totals.yearly > 0 ? (data.yearly / totals.yearly) * 100 : 0,
      count: data.count,
    });
  }

  return shares.sort((a, b) => b.yearly - a.yearly);
}

/**
 * Compute percentage share per individual contract.
 */
export function calculateContractShares(contracts: Contract[]): ContractShare[] {
  const active = contracts.filter(isBillableContract);
  const totals = calculateTotals(active);

  return active
    .map((contract) => {
      const costs = normalizeCost(contract.amount, contract.billingCycle);
      return {
        contract,
        costs,
        percentage: totals.yearly > 0 ? (costs.yearly / totals.yearly) * 100 : 0,
      };
    })
    .sort((a, b) => b.costs.yearly - a.costs.yearly);
}

/**
 * Parse YYYY-MM-DD cleanly at local midnight to avoid UTC off-by-one shifts.
 */
export function parseLocalDate(isoDate: string): Date | null {
  if (!isoDate) return null;
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date.getFullYear(), date.getMonth() + months, date.getDate());
  return d;
}

function subtractNotice(endDate: Date, value: number, unit: 'days' | 'weeks' | 'months'): Date {
  const safeVal = Math.max(0, value || 0);
  if (unit === 'months') {
    return new Date(endDate.getFullYear(), endDate.getMonth() - safeVal, endDate.getDate());
  }
  const days = unit === 'weeks' ? safeVal * 7 : safeVal;
  return new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() - days);
}

/**
 * Calculate the next cancellation deadline for a contract, rolling forward if autoRenew is enabled.
 */
export function calculateCancellationDeadline(
  contract: Contract,
  referenceDate: Date = new Date()
): CancellationDeadlineInfo {
  if (!contract.endDate || contract.status === 'cancelled') {
    return {
      deadlineDate: null,
      effectiveEndDate: null,
      daysRemaining: null,
      urgency: 'none',
      wasRolledForward: false,
    };
  }

  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  let effectiveEnd = parseLocalDate(contract.endDate);
  if (!effectiveEnd) {
    return {
      deadlineDate: null,
      effectiveEndDate: null,
      daysRemaining: null,
      urgency: 'none',
      wasRolledForward: false,
    };
  }

  let deadline = subtractNotice(
    effectiveEnd,
    contract.noticePeriodValue,
    contract.noticePeriodUnit
  );
  let wasRolledForward = false;

  if (contract.autoRenew && contract.renewalPeriodMonths > 0) {
    let guard = 0;
    while (deadline < today && guard < 120) {
      effectiveEnd = addMonths(effectiveEnd, contract.renewalPeriodMonths);
      deadline = subtractNotice(
        effectiveEnd,
        contract.noticePeriodValue,
        contract.noticePeriodUnit
      );
      wasRolledForward = true;
      guard++;
    }
  }

  const diffMs = deadline.getTime() - today.getTime();
  const daysRemaining = Math.round(diffMs / (1000 * 60 * 60 * 24));

  let urgency: DeadlineUrgency = 'safe';
  if (daysRemaining < 0) urgency = 'overdue';
  else if (daysRemaining <= 14) urgency = 'urgent';
  else if (daysRemaining <= 30) urgency = 'soon';
  else if (daysRemaining <= 60) urgency = 'upcoming';

  return {
    deadlineDate: deadline,
    effectiveEndDate: effectiveEnd,
    daysRemaining,
    urgency,
    wasRolledForward,
  };
}

/**
 * Project cashflow over the next 12 months, placing quarterly/semiannual/yearly bills in their billing months.
 */
export function build12MonthForecast(
  contracts: Contract[],
  categories: Category[],
  lang: LanguageCode = 'en',
  referenceDate: Date = new Date()
): ForecastMonth[] {
  const active = contracts.filter(isBillableContract);
  const catColors = new Map(categories.map((c) => [c.id, c.color]));
  const locale = lang === 'de' ? 'de-DE' : 'en-US';
  const months: ForecastMonth[] = [];

  for (let i = 0; i < 12; i++) {
    const monthDate = new Date(referenceDate.getFullYear(), referenceDate.getMonth() + i, 1);
    const year = monthDate.getFullYear();
    const monthIdx = monthDate.getMonth();
    const key = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit' }).format(
      monthDate
    );

    let total = 0;
    const items: Array<{ name: string; amount: number; color: string }> = [];

    for (const contract of active) {
      const start = parseLocalDate(contract.startDate) ?? new Date(year, 0, 1);
      const startMonthTotal = start.getFullYear() * 12 + start.getMonth();
      const targetMonthTotal = year * 12 + monthIdx;
      if (targetMonthTotal < startMonthTotal) continue;

      const monthsSinceStart = targetMonthTotal - startMonthTotal;
      let dueAmount = 0;

      switch (contract.billingCycle) {
        case 'daily':
          dueAmount = contract.amount * (DAYS_PER_YEAR / MONTHS_PER_YEAR);
          break;
        case 'weekly':
          dueAmount = contract.amount * (WEEKS_PER_YEAR / MONTHS_PER_YEAR);
          break;
        case 'biweekly':
          dueAmount = contract.amount * (26 / MONTHS_PER_YEAR);
          break;
        case 'monthly':
          dueAmount = contract.amount;
          break;
        case 'quarterly':
          if (monthsSinceStart % 3 === 0) dueAmount = contract.amount;
          break;
        case 'semiannual':
          if (monthsSinceStart % 6 === 0) dueAmount = contract.amount;
          break;
        case 'yearly':
          if (monthsSinceStart % 12 === 0) dueAmount = contract.amount;
          break;
      }

      if (dueAmount > 0) {
        total += dueAmount;
        items.push({
          name: contract.name,
          amount: dueAmount,
          color: catColors.get(contract.categoryId) ?? '#6366f1',
        });
      }
    }

    months.push({ key, label, total: Math.round(total * 100) / 100, items });
  }

  return months;
}

/**
 * Format currency using locale conventions.
 */
export function formatCurrency(
  amount: number,
  currency: CurrencyCode = 'EUR',
  lang: LanguageCode = 'en'
): string {
  const locale = lang === 'de' ? 'de-DE' : 'en-IE';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

/**
 * Format a Date or ISO date string for display.
 */
export function formatDate(date: Date | string | null, lang: LanguageCode = 'en'): string {
  if (!date) return '—';
  const d = typeof date === 'string' ? parseLocalDate(date) : date;
  if (!d) return '—';
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

/**
 * Generate an .ics calendar event string for a contract's cancellation deadline.
 */
export function generateIcsReminder(contract: Contract, lang: LanguageCode = 'en'): string | null {
  const info = calculateCancellationDeadline(contract);
  if (!info.deadlineDate) return null;

  const pad = (n: number) => String(n).padStart(2, '0');
  const formatIcsDate = (d: Date) =>
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;

  const startStr = formatIcsDate(info.deadlineDate);
  const nextDay = new Date(
    info.deadlineDate.getFullYear(),
    info.deadlineDate.getMonth(),
    info.deadlineDate.getDate() + 1
  );
  const endStr = formatIcsDate(nextDay);
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const summary =
    lang === 'de'
      ? `Kündigungsfrist: ${contract.name}`
      : `Cancellation Deadline: ${contract.name}`;
  const description = [
    `${lang === 'de' ? 'Anbieter' : 'Provider'}: ${contract.provider || '-'}`,
    `${lang === 'de' ? 'Vertragsnummer' : 'Contract #'}: ${contract.contractNumber || '-'}`,
    `${lang === 'de' ? 'Kündigungsbedingungen' : 'Terms'}: ${contract.cancellationTerms || '-'}`,
  ]
    .join('\\n')
    .replace(/,/g, '\\,');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ContractFlow//PWA//EN',
    'BEGIN:VEVENT',
    `UID:contractflow-${contract.id}-${startStr}@contractflow.app`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART;VALUE=DATE:${startStr}`,
    `DTEND;VALUE=DATE:${endStr}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    'BEGIN:VALARM',
    'TRIGGER:-P14D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${summary}`,
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-P3D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${summary}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
