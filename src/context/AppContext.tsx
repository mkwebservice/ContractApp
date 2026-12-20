import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import { isBiometricEnabled } from '../lib/biometrics';
import {
  Category,
  Contract,
  LanguageCode,
  UserSettings,
} from '../types/contract';
import {
  DEFAULT_SETTINGS,
  deleteCategory,
  deleteContract,
  saveCategory,
  saveContract,
  saveSettings,
  subscribeCategories,
  subscribeContracts,
  subscribeSettings,
} from '../services/contractService';
import { getTranslations, TranslationDict } from '../i18n/translations';
import { DEFAULT_CATEGORIES } from '../lib/defaultCategories';

export type NavTab = 'dashboard' | 'contracts' | 'analytics' | 'settings';

interface AppContextValue {
  user: User | null;
  isDemo: boolean;
  authLoading: boolean;
  isLocked: boolean;
  contracts: Contract[];
  categories: Category[];
  settings: UserSettings;
  syncError: string | null;
  t: TranslationDict;
  lang: LanguageCode;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  signInEmail: (email: string, pass: string) => Promise<void>;
  signUpEmail: (email: string, pass: string) => Promise<void>;
  signInGoogle: () => Promise<void>;
  enterDemoMode: () => void;
  signOutUser: () => Promise<void>;
  lockApp: () => void;
  unlockApp: () => void;
  upsertContract: (contract: Contract) => Promise<void>;
  removeContract: (contract: Contract) => Promise<void>;
  upsertCategory: (category: Category) => Promise<void>;
  removeCategory: (categoryId: string) => Promise<void>;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEMO_ACTIVE_KEY = 'contractflow_demo_active';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isDemo, setIsDemo] = useState<boolean>(() => localStorage.getItem(DEMO_ACTIVE_KEY) === 'true');
  const [authLoading, setAuthLoading] = useState<boolean>(isFirebaseConfigured);
  const [isLocked, setIsLocked] = useState<boolean>(() => isBiometricEnabled());

  const [contracts, setContracts] = useState<Contract[]>([]);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');

  // Firebase Auth listener
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setIsDemo(false);
        localStorage.removeItem(DEMO_ACTIVE_KEY);
      }
      setAuthLoading(false);
    });
    return unsub;
  }, []);

  // Data subscriptions (Firebase Firestore or Demo Mode)
  useEffect(() => {
    if (!user && !isDemo) return;
    setSyncError(null);
    const uid = user?.uid ?? null;
    const unsubContracts = subscribeContracts(
      uid,
      isDemo,
      (list) => {
        setSyncError(null);
        setContracts(list);
      },
      (err) => setSyncError(err.message)
    );
    const unsubCategories = subscribeCategories(uid, isDemo, setCategories);
    const unsubSettings = subscribeSettings(uid, isDemo, setSettings);
    return () => {
      unsubContracts();
      unsubCategories();
      unsubSettings();
    };
  }, [user, isDemo]);

  // Apply Dark / Light theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const dark =
        settings.theme === 'dark' || (settings.theme === 'system' && media.matches);
      root.classList.toggle('dark', dark);
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [settings.theme]);

  const lang = settings.language;
  const t = useMemo(() => getTranslations(lang), [lang]);

  const signInEmail = async (email: string, pass: string) => {
    if (!auth) throw new Error('Firebase not configured');
    await signInWithEmailAndPassword(auth, email, pass);
    setIsLocked(false);
  };

  const signUpEmail = async (email: string, pass: string) => {
    if (!auth) throw new Error('Firebase not configured');
    await createUserWithEmailAndPassword(auth, email, pass);
    setIsLocked(false);
  };

  const signInGoogle = async () => {
    if (!auth || !googleProvider) throw new Error('Firebase not configured');
    await signInWithPopup(auth, googleProvider);
    setIsLocked(false);
  };

  const enterDemoMode = () => {
    localStorage.setItem(DEMO_ACTIVE_KEY, 'true');
    setIsDemo(true);
    setIsLocked(false);
  };

  const signOutUser = async () => {
    if (auth && user) {
      await signOut(auth);
    }
    localStorage.removeItem(DEMO_ACTIVE_KEY);
    setIsDemo(false);
    setIsLocked(false);
  };

  const upsertContract = async (contract: Contract) => {
    await saveContract(user?.uid ?? null, isDemo, contract);
  };

  const removeContract = async (contract: Contract) => {
    await deleteContract(user?.uid ?? null, isDemo, contract);
  };

  const upsertCategory = async (category: Category) => {
    await saveCategory(user?.uid ?? null, isDemo, category);
  };

  const removeCategory = async (categoryId: string) => {
    await deleteCategory(user?.uid ?? null, isDemo, categoryId);
  };

  const updateSettings = async (patch: Partial<UserSettings>) => {
    const merged = { ...settings, ...patch };
    setSettings(merged);
    await saveSettings(user?.uid ?? null, isDemo, merged);
  };

  return (
    <AppContext.Provider
      value={{
        user,
        isDemo,
        authLoading,
        isLocked,
        contracts,
        categories,
        settings,
        syncError,
        t,
        lang,
        activeTab,
        setActiveTab: (tab: NavTab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        signInEmail,
        signUpEmail,
        signInGoogle,
        enterDemoMode,
        signOutUser,
        lockApp: () => setIsLocked(true),
        unlockApp: () => setIsLocked(false),
        upsertContract,
        removeContract,
        upsertCategory,
        removeCategory,
        updateSettings,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
