import { describe, expect, it } from 'vitest';
import {
  build12MonthForecast,
  calculateCancellationDeadline,
  calculateCategoryShares,
  calculateTotals,
  generateIcsReminder,
  normalizeCost,
} from './calculations';
import { DEFAULT_CATEGORIES } from './defaultCategories';
import { Contract } from '../types/contract';

const baseContract: Contract = {
  id: 'c1',
  name: 'Fiber Internet',
  provider: 'Telekom',
  type: 'contract',
  categoryId: 'telecom',
  amount: 40,
  billingCycle: 'monthly',
  currency: 'EUR',
  startDate: '2026-01-01',
  endDate: '2027-01-01',
  autoRenew: true,
  renewalPeriodMonths: 12,
  noticePeriodValue: 1,
  noticePeriodUnit: 'months',
  cancellationTerms: '1 month before end date',
  cancellationUrl: '',
  contractNumber: 'KD-12345',
  status: 'active',
  attachments: [],
  notes: '',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

describe('normalizeCost', () => {
  it('converts monthly fee accurately across all 4 periods', () => {
    const cost = normalizeCost(100, 'monthly');
    expect(cost.yearly).toBeCloseTo(1200, 2);
    expect(cost.monthly).toBeCloseTo(100, 2);
    expect(cost.weekly).toBeCloseTo(1200 / 52, 2);
    expect(cost.daily).toBeCloseTo(1200 / 365, 2);
  });

  it('converts yearly fee accurately across all 4 periods', () => {
    const cost = normalizeCost(365, 'yearly');
    expect(cost.yearly).toBeCloseTo(365, 2);
    expect(cost.monthly).toBeCloseTo(365 / 12, 2);
    expect(cost.weekly).toBeCloseTo(365 / 52, 2);
    expect(cost.daily).toBeCloseTo(1, 2);
  });

  it('handles quarterly, semiannual, biweekly, weekly, and daily cycles', () => {
    expect(normalizeCost(150, 'quarterly').yearly).toBe(600);
    expect(normalizeCost(300, 'semiannual').yearly).toBe(600);
    expect(normalizeCost(50, 'biweekly').yearly).toBe(1300);
    expect(normalizeCost(10, 'weekly').yearly).toBe(520);
    expect(normalizeCost(2, 'daily').yearly).toBe(730);
  });

  it('safely returns zero for negative or invalid amounts', () => {
    expect(normalizeCost(-50, 'monthly').yearly).toBe(0);
    expect(normalizeCost(Number.NaN, 'yearly').monthly).toBe(0);
  });
});

describe('calculateTotals & calculateCategoryShares', () => {
  it('ignores paused and cancelled contracts and percentages sum to 100%', () => {
    const contracts: Contract[] = [
      { ...baseContract, id: '1', categoryId: 'telecom', amount: 50, billingCycle: 'monthly' }, // 600/yr
      { ...baseContract, id: '2', categoryId: 'streaming', amount: 180, billingCycle: 'yearly' }, // 180/yr
      { ...baseContract, id: '3', categoryId: 'insurance', amount: 220, billingCycle: 'yearly' }, // 220/yr
      { ...baseContract, id: '4', status: 'paused', amount: 100, billingCycle: 'monthly' },
      { ...baseContract, id: '5', status: 'cancelled', amount: 500, billingCycle: 'yearly' },
    ];

    const totals = calculateTotals(contracts);
    expect(totals.yearly).toBeCloseTo(1000, 2);
    expect(totals.monthly).toBeCloseTo(1000 / 12, 2);

    const shares = calculateCategoryShares(contracts, DEFAULT_CATEGORIES, 'en');
    expect(shares).toHaveLength(3);
    expect(shares[0].categoryId).toBe('telecom');
    expect(shares[0].percentage).toBeCloseTo(60, 2);
    const totalPct = shares.reduce((sum, s) => sum + s.percentage, 0);
    expect(totalPct).toBeCloseTo(100, 2);
  });
});

describe('calculateCancellationDeadline', () => {
  it('computes deadline and urgency before end date', () => {
    const ref = new Date(2026, 10, 20); // Nov 20, 2026
    const info = calculateCancellationDeadline(baseContract, ref);
    // End date is 2027-01-01, notice is 1 month -> deadline is 2026-12-01 (11 days left)
    expect(info.deadlineDate?.getFullYear()).toBe(2026);
    expect(info.deadlineDate?.getMonth()).toBe(11);
    expect(info.deadlineDate?.getDate()).toBe(1);
    expect(info.daysRemaining).toBe(11);
    expect(info.urgency).toBe('urgent');
    expect(info.wasRolledForward).toBe(false);
  });

  it('rolls deadline forward when autoRenew is enabled and deadline has passed', () => {
    const ref = new Date(2026, 11, 15); // Dec 15, 2026 (past Dec 1 deadline)
    const info = calculateCancellationDeadline(baseContract, ref);
    // Should roll end date to 2028-01-01, deadline to 2027-12-01
    expect(info.wasRolledForward).toBe(true);
    expect(info.deadlineDate?.getFullYear()).toBe(2027);
    expect(info.deadlineDate?.getMonth()).toBe(11);
    expect(info.deadlineDate?.getDate()).toBe(1);
  });
});

describe('build12MonthForecast', () => {
  it('places annual renewals in the matching billing month', () => {
    const ref = new Date(2026, 0, 1); // Jan 2026
    const contracts: Contract[] = [
      { ...baseContract, id: 'm1', amount: 20, billingCycle: 'monthly', startDate: '2025-01-01' },
      { ...baseContract, id: 'y1', amount: 240, billingCycle: 'yearly', startDate: '2025-03-15' },
    ];
    const forecast = build12MonthForecast(contracts, DEFAULT_CATEGORIES, 'en', ref);
    expect(forecast).toHaveLength(12);
    expect(forecast[0].total).toBe(20); // Jan
    expect(forecast[2].total).toBe(260); // Mar (20 + 240)
    expect(forecast[3].total).toBe(20); // Apr
  });
});

describe('generateIcsReminder', () => {
  it('creates valid VCALENDAR output with VALARM triggers', () => {
    const ics = generateIcsReminder(baseContract, 'de');
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('SUMMARY:Kündigungsfrist: Fiber Internet');
    expect(ics).toContain('TRIGGER:-P14D');
    expect(ics).toContain('END:VCALENDAR');
  });
});
