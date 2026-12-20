import { Category } from '../types/contract';

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'housing',
    name: 'Housing & Rent',
    nameDe: 'Wohnen & Miete',
    color: '#6366f1',
    icon: 'Home',
    comparisonType: 'housing',
  },
  {
    id: 'utilities',
    name: 'Electricity & Gas',
    nameDe: 'Strom & Gas',
    color: '#f59e0b',
    icon: 'Zap',
    comparisonType: 'electricity',
  },
  {
    id: 'telecom',
    name: 'Internet & Mobile',
    nameDe: 'Internet & Mobilfunk',
    color: '#0ea5e9',
    icon: 'Wifi',
    comparisonType: 'dsl',
  },
  {
    id: 'insurance',
    name: 'Insurance',
    nameDe: 'Versicherungen',
    color: '#10b981',
    icon: 'Shield',
    comparisonType: 'insurance',
  },
  {
    id: 'streaming',
    name: 'Streaming & Media',
    nameDe: 'Streaming & Medien',
    color: '#ec4899',
    icon: 'Tv',
    comparisonType: 'streaming',
  },
  {
    id: 'software',
    name: 'Software & Cloud',
    nameDe: 'Software & Cloud',
    color: '#8b5cf6',
    icon: 'Cloud',
    comparisonType: 'software',
  },
  {
    id: 'mobility',
    name: 'Mobility & Auto',
    nameDe: 'Mobilität & Auto',
    color: '#14b8a6',
    icon: 'Car',
    comparisonType: 'mobility',
  },
  {
    id: 'fitness',
    name: 'Fitness & Health',
    nameDe: 'Fitness & Gesundheit',
    color: '#f97316',
    icon: 'HeartPulse',
    comparisonType: 'fitness',
  },
  {
    id: 'finance',
    name: 'Banking & Finance',
    nameDe: 'Finanzen & Konto',
    color: '#64748b',
    icon: 'Landmark',
    comparisonType: 'finance',
  },
  {
    id: 'other',
    name: 'Other',
    nameDe: 'Sonstiges',
    color: '#94a3b8',
    icon: 'Folder',
    comparisonType: 'general',
  },
];

export function getCategoryDisplayName(category: Category, lang: 'en' | 'de'): string {
  if (lang === 'de' && category.nameDe) {
    return category.nameDe;
  }
  return category.name;
}
