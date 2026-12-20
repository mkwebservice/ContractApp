import React from 'react';
import {
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Moon,
  PieChart,
  Plus,
  Settings,
  Sun,
  Cloud,
  Sparkles,
} from 'lucide-react';
import { NavTab, useApp } from '../../context/AppContext';
import { isBiometricEnabled } from '../../lib/biometrics';

interface AppShellProps {
  onAddContract: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ onAddContract, children }) => {
  const {
    t,
    lang,
    settings,
    updateSettings,
    activeTab,
    setActiveTab,
    isDemo,
    user,
    lockApp,
    signOutUser,
  } = useApp();

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'contracts', label: t.nav.contracts, icon: <FileText className="w-5 h-5" /> },
    { id: 'analytics', label: t.nav.analytics, icon: <PieChart className="w-5 h-5" /> },
    { id: 'settings', label: t.nav.settings, icon: <Settings className="w-5 h-5" /> },
  ];

  const toggleLanguage = () => {
    updateSettings({ language: lang === 'en' ? 'de' : 'en' });
  };

  const toggleTheme = () => {
    const isDark =
      settings.theme === 'dark' ||
      (settings.theme === 'system' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);
    updateSettings({ theme: isDark ? 'light' : 'dark' });
  };

  const bioEnabled = isBiometricEnabled();

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 dark:bg-slate-950">
      {/* Desktop / Tablet Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 flex-col border-r border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/70 backdrop-blur-xl sticky top-0 h-screen p-5 justify-between">
        <div>
          {/* Brand */}
          <div className="flex items-center gap-3 px-2 mb-7">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-600 to-sky-500 flex items-center justify-center text-white shadow-glow">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight text-slate-900 dark:text-white leading-tight">
                {t.appName}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isDemo ? (lang === 'de' ? 'Demo-Modus' : 'Demo Mode') : user?.email || 'Cloud Sync'}
              </p>
            </div>
          </div>

          {/* Primary Add CTA */}
          <button onClick={onAddContract} className="btn-primary w-full mb-6 py-3">
            <Plus className="w-4 h-4" />
            {t.nav.addContract}
          </button>

          {/* Navigation */}
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? 'bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-brand-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer Controls */}
        <div className="space-y-3 pt-4 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-slate-100/80 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-300">
            {isDemo ? (
              <>
                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="truncate">{t.settings.demoModeBadge}</span>
              </>
            ) : (
              <>
                <Cloud className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span className="truncate">{t.settings.cloudSyncBadge}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleLanguage}
              className="btn-secondary flex-1 py-2 text-xs font-semibold"
              title="Switch Language"
            >
              {lang === 'en' ? 'EN → DE' : 'DE → EN'}
            </button>
            <button
              onClick={toggleTheme}
              className="btn-secondary p-2"
              title="Toggle Theme"
              aria-label="Toggle Theme"
            >
              <Sun className="w-4 h-4 hidden dark:block text-amber-400" />
              <Moon className="w-4 h-4 block dark:hidden text-slate-600" />
            </button>
            {bioEnabled && (
              <button
                onClick={lockApp}
                className="btn-secondary p-2"
                title={t.nav.lockApp}
                aria-label={t.nav.lockApp}
              >
                <Lock className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={signOutUser}
              className="btn-secondary p-2 hover:text-rose-500"
              title={t.nav.signOut}
              aria-label={t.nav.signOut}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-600 to-sky-500 flex items-center justify-center text-white">
            <FileText className="w-4 h-4" />
          </div>
          <span className="font-bold text-base text-slate-900 dark:text-white">{t.appName}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={toggleLanguage}
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            {lang.toUpperCase()}
          </button>
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            aria-label="Toggle Theme"
          >
            <Sun className="w-4 h-4 hidden dark:block text-amber-400" />
            <Moon className="w-4 h-4 block dark:hidden" />
          </button>
          <button
            onClick={onAddContract}
            className="p-2 rounded-lg bg-brand-600 text-white shadow-sm"
            aria-label={t.nav.addContract}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 px-4 py-5 md:px-8 md:py-7 pb-24 md:pb-10 max-w-7xl w-full mx-auto">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800 px-2 pt-2 pb-safe">
        <div className="grid grid-cols-4 gap-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center gap-1 py-1.5 rounded-xl text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-brand-600 dark:text-brand-400 bg-brand-50/70 dark:bg-brand-500/10'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.icon}
                <span className="truncate max-w-[72px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
