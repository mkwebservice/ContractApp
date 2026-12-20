export type ContractType = 'subscription' | 'contract' | 'payment';

export type BillingCycle =
  | 'daily'
  | 'weekly'
  | 'biweekly'
  | 'monthly'
  | 'quarterly'
  | 'semiannual'
  | 'yearly';

export type ContractStatus = 'active' | 'cancelling' | 'paused' | 'cancelled';

export type NoticeUnit = 'days' | 'weeks' | 'months';

export type CurrencyCode = 'EUR' | 'USD' | 'CHF' | 'GBP';

export type LanguageCode = 'en' | 'de';

export type ThemeMode = 'light' | 'dark' | 'system';

export type ComparisonType =
  | 'dsl'
  | 'mobile'
  | 'electricity'
  | 'gas'
  | 'insurance'
  | 'streaming'
  | 'software'
  | 'fitness'
  | 'finance'
  | 'mobility'
  | 'housing'
  | 'general';

export interface ContractAttachment {
  id: string;
  name: string;
  size: number;
  contentType: string;
  storagePath: string;
  downloadUrl: string;
  uploadedAt: string;
}

export interface Contract {
  id: string;
  name: string;
  provider: string;
  type: ContractType;
  categoryId: string;
  amount: number;
  billingCycle: BillingCycle;
  currency: CurrencyCode;
  startDate: string; // YYYY-MM-DD
  endDate: string | null; // YYYY-MM-DD or null for open-ended
  autoRenew: boolean;
  renewalPeriodMonths: number;
  noticePeriodValue: number;
  noticePeriodUnit: NoticeUnit;
  cancellationTerms: string;
  cancellationUrl: string;
  contractNumber: string;
  status: ContractStatus;
  attachments: ContractAttachment[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  nameDe?: string;
  color: string;
  icon: string;
  comparisonType: ComparisonType;
}

export interface UserSettings {
  language: LanguageCode;
  currency: CurrencyCode;
  theme: ThemeMode;
  reminderDays: number[];
  pushEnabled: boolean;
  fcmTokens: string[];
  geminiApiKey: string;
  biometricAutoLockMinutes: number;
}

export interface CostBreakdown {
  daily: number;
  weekly: number;
  monthly: number;
  yearly: number;
}

export interface CategoryShare {
  categoryId: string;
  name: string;
  color: string;
  yearly: number;
  monthly: number;
  percentage: number;
  count: number;
}

export interface ContractShare {
  contract: Contract;
  costs: CostBreakdown;
  percentage: number;
}

export type DeadlineUrgency = 'overdue' | 'urgent' | 'soon' | 'upcoming' | 'safe' | 'none';

export interface CancellationDeadlineInfo {
  deadlineDate: Date | null;
  effectiveEndDate: Date | null;
  daysRemaining: number | null;
  urgency: DeadlineUrgency;
  wasRolledForward: boolean;
}

export interface ForecastMonth {
  key: string; // YYYY-MM
  label: string;
  total: number;
  items: Array<{ name: string; amount: number; color: string }>;
}
