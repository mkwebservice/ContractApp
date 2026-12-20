import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Check,
  Cloud,
  ExternalLink,
  Fingerprint,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { testCloudSync } from '../services/contractService';
import {
  disableBiometricUnlock,
  enrollBiometricUnlock,
  isBiometricAvailable,
  isBiometricEnabled,
} from '../lib/biometrics';
import { requestPushToken } from '../lib/firebase';
import { CurrencyCode, LanguageCode, ThemeMode } from '../types/contract';
import { getCategoryDisplayName } from '../lib/defaultCategories';

export const SettingsPage: React.FC = () => {
  const {
    t,
    lang,
    user,
    isDemo,
    settings,
    syncError,
    categories,
    updateSettings,
    upsertCategory,
    removeCategory,
    lockApp,
    signOutUser,
  } = useApp();

  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioEnabled, setBioEnabled] = useState(() => isBiometricEnabled());
  const [bioBusy, setBioBusy] = useState(false);
  const [geminiKey, setGeminiKey] = useState(settings.geminiApiKey || '');
  const [savedNotice, setSavedNotice] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#6366f1');
  const [syncTesting, setSyncTesting] = useState(false);
  const [syncTestResult, setSyncTestResult] = useState<{ ok: boolean; message: string } | null>(
    null
  );

  const handleTestSync = async () => {
    if (!user) return;
    setSyncTesting(true);
    setSyncTestResult(null);
    try {
      const res = await testCloudSync(user.uid);
      setSyncTestResult(res);
    } finally {
      setSyncTesting(false);
    }
  };

  useEffect(() => {
    isBiometricAvailable().then(setBioAvailable);
  }, []);

  useEffect(() => {
    setGeminiKey(settings.geminiApiKey || '');
  }, [settings.geminiApiKey]);

  const flashSaved = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleEnableBiometric = async () => {
    setBioBusy(true);
    try {
      const ok = await enrollBiometricUnlock(
        user?.uid || 'demo-user',
        user?.email || 'demo@contractflow.app'
      );
      if (ok) {
        setBioEnabled(true);
        flashSaved();
      }
    } finally {
      setBioBusy(false);
    }
  };

  const handleDisableBiometric = () => {
    disableBiometricUnlock();
    setBioEnabled(false);
    flashSaved();
  };

  const handleEnablePush = async () => {
    const token = await requestPushToken();
    if (token) {
      const tokens = Array.from(new Set([...(settings.fcmTokens || []), token]));
      await updateSettings({ pushEnabled: true, fcmTokens: tokens });
      flashSaved();
    } else if ('Notification' in window) {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        await updateSettings({ pushEnabled: true });
        flashSaved();
      }
    }
  };

  const handleSaveGeminiKey = async () => {
    await updateSettings({ geminiApiKey: geminiKey.trim() });
    flashSaved();
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    await upsertCategory({
      id: `cat-${Date.now()}`,
      name: newCatName.trim(),
      nameDe: newCatName.trim(),
      color: newCatColor,
      icon: 'Tag',
      comparisonType: 'general',
    });
    setNewCatName('');
    flashSaved();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {t.settings.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t.settings.subtitle}
          </p>
        </div>
        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
            <Check className="w-3.5 h-3.5" />
            {t.settings.saved}
          </span>
        )}
      </div>

      {/* General: Language, Currency, Theme */}
      <div className="card p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Globe className="w-4 h-4 text-brand-500" />
          {t.settings.general}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">
              {t.settings.language}
            </label>
            <select
              value={settings.language}
              onChange={(e) => {
                updateSettings({ language: e.target.value as LanguageCode });
                flashSaved();
              }}
              className="input-field"
            >
              <option value="en">English</option>
              <option value="de">Deutsch</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">
              {t.settings.currency}
            </label>
            <select
              value={settings.currency}
              onChange={(e) => {
                updateSettings({ currency: e.target.value as CurrencyCode });
                flashSaved();
              }}
              className="input-field"
            >
              <option value="EUR">EUR (€)</option>
              <option value="USD">USD ($)</option>
              <option value="CHF">CHF (Fr.)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">
              {t.settings.theme}
            </label>
            <select
              value={settings.theme}
              onChange={(e) => {
                updateSettings({ theme: e.target.value as ThemeMode });
                flashSaved();
              }}
              className="input-field"
            >
              <option value="system">{t.settings.themeSystem}</option>
              <option value="light">{t.settings.themeLight}</option>
              <option value="dark">{t.settings.themeDark}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Biometric Quick-Unlock */}
      <div className="card p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Fingerprint className="w-4 h-4 text-brand-500" />
          {t.settings.security}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">{t.settings.securityDesc}</p>
        <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {bioAvailable ? t.settings.biometricSupported : t.settings.biometricUnsupported}
        </p>
        <div className="flex flex-wrap gap-2.5 pt-1">
          {!bioEnabled ? (
            <button
              onClick={handleEnableBiometric}
              disabled={!bioAvailable || bioBusy}
              className="btn-primary text-xs"
            >
              <Fingerprint className="w-4 h-4" />
              {t.settings.enableBiometric}
            </button>
          ) : (
            <>
              <button onClick={lockApp} className="btn-secondary text-xs">
                <Lock className="w-4 h-4" />
                {t.settings.testBiometric}
              </button>
              <button onClick={handleDisableBiometric} className="btn-danger text-xs">
                {t.settings.disableBiometric}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Notifications */}
      <div className="card p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Bell className="w-4 h-4 text-amber-500" />
          {t.settings.notifications}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">{t.settings.notificationsDesc}</p>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={handleEnablePush} className="btn-secondary text-xs">
            <Bell className="w-4 h-4 text-amber-500" />
            {settings.pushEnabled ? t.settings.pushEnabled : t.settings.enablePush}
          </button>
        </div>
        <div className="pt-2">
          <label className="block text-xs font-semibold text-slate-500 mb-1.5">
            {t.settings.reminderLeadDays}
          </label>
          <div className="flex flex-wrap gap-2">
            {[60, 30, 14, 7, 3].map((day) => {
              const active = settings.reminderDays.includes(day);
              return (
                <button
                  key={day}
                  onClick={() => {
                    const next = active
                      ? settings.reminderDays.filter((d) => d !== day)
                      : [...settings.reminderDays, day].sort((a, b) => b - a);
                    updateSettings({ reminderDays: next });
                    flashSaved();
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                    active
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {day}d
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* AI Alternative Finder API Key */}
      <div className="card p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-500" />
          {t.settings.aiSection}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">{t.settings.aiDesc}</p>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="password"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder={t.settings.geminiKeyPlaceholder}
            className="input-field flex-1"
          />
          <button onClick={handleSaveGeminiKey} className="btn-primary text-xs shrink-0">
            {t.form.save}
          </button>
        </div>
        <a
          href="https://aistudio.google.com/apikey"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          {t.settings.getFreeKey}
        </a>
      </div>

      {/* Categories */}
      <div className="card p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Tag className="w-4 h-4 text-brand-500" />
          {t.settings.categories}
        </h2>
        <form onSubmit={handleAddCategory} className="flex gap-2">
          <input
            type="color"
            value={newCatColor}
            onChange={(e) => setNewCatColor(e.target.value)}
            className="w-11 h-10 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer p-1 bg-white dark:bg-slate-900"
          />
          <input
            type="text"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder={t.settings.newCategoryPlaceholder}
            className="input-field flex-1"
          />
          <button type="submit" className="btn-primary text-xs shrink-0">
            <Plus className="w-4 h-4" />
            {t.settings.addCategory}
          </button>
        </form>
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
              <span>{getCategoryDisplayName(cat, lang)}</span>
              {cat.id.startsWith('cat-') && (
                <button
                  onClick={() => removeCategory(cat.id)}
                  className="text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Account & Sync */}
      <div className="card p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {isDemo ? t.settings.demoModeBadge : t.settings.cloudSyncBadge}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {user?.email || 'demo@contractflow.app'}
                {user?.uid && (
                  <span className="ml-2 font-mono text-[11px] text-slate-400">
                    ID: {user.uid.slice(0, 8)}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            {!isDemo && user && (
              <button
                onClick={handleTestSync}
                disabled={syncTesting}
                className="btn-secondary text-xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncTesting ? 'animate-spin' : ''}`} />
                {lang === 'de' ? 'Sync testen' : 'Test Sync'}
              </button>
            )}
            <button onClick={signOutUser} className="btn-danger text-xs">
              {t.nav.signOut}
            </button>
          </div>
        </div>

        {syncError && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="break-all">Firestore Sync Error: {syncError}</span>
          </div>
        )}

        {syncTestResult && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
              syncTestResult.ok
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
            }`}
          >
            {syncTestResult.ok ? (
              <Check className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span className="break-all">{syncTestResult.message}</span>
          </div>
        )}
      </div>
    </div>
  );
};
