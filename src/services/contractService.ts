import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  onSnapshot,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import { db, storage } from '../lib/firebase';
import {
  Category,
  Contract,
  ContractAttachment,
  UserSettings,
} from '../types/contract';
import { DEFAULT_CATEGORIES } from '../lib/defaultCategories';
import { DEMO_CONTRACTS } from '../lib/demoData';

const DEMO_CONTRACTS_KEY = 'contractflow_demo_contracts';
const DEMO_CATEGORIES_KEY = 'contractflow_demo_categories';
const DEMO_SETTINGS_KEY = 'contractflow_demo_settings';

export const DEFAULT_SETTINGS: UserSettings = {
  language: typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('de') ? 'de' : 'en',
  currency: 'EUR',
  theme: 'system',
  reminderDays: [30, 14, 7],
  pushEnabled: false,
  fcmTokens: [],
  geminiApiKey: '',
  biometricAutoLockMinutes: 5,
};

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, data: T): void {
  localStorage.setItem(key, JSON.stringify(data));
}

// Simple pub/sub for Demo Mode reactive updates
const demoListeners = new Set<() => void>();
function notifyDemo() {
  demoListeners.forEach((fn) => fn());
}

export function subscribeContracts(
  uid: string | null,
  isDemo: boolean,
  onData: (contracts: Contract[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (isDemo || !uid || !db) {
    const emit = () => {
      const existing = readLocal<Contract[] | null>(DEMO_CONTRACTS_KEY, null);
      if (existing === null) {
        writeLocal(DEMO_CONTRACTS_KEY, DEMO_CONTRACTS);
        onData(DEMO_CONTRACTS);
      } else {
        onData(existing);
      }
    };
    emit();
    demoListeners.add(emit);
    return () => {
      demoListeners.delete(emit);
    };
  }

  const colRef = collection(db, 'users', uid, 'contracts');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const list: Contract[] = snapshot.docs.map((d) => ({
        ...(d.data() as Contract),
        id: d.id,
      }));
      onData(list);
    },
    (err) => {
      console.error('Firestore contracts sync error:', err);
      onError?.(err);
    }
  );
}

/**
 * Explicitly writes and reads back a tiny ping document from the Firestore server
 * to verify live cloud connectivity and security rules.
 */
export async function testCloudSync(uid: string): Promise<{ ok: boolean; message: string }> {
  if (!db) return { ok: false, message: 'Firebase is not configured in this build.' };
  try {
    const pingRef = doc(db, 'users', uid, 'profile', 'sync_ping');
    const ts = new Date().toISOString();
    await setDoc(pingRef, { lastPing: ts }, { merge: true });
    const snap = await getDocFromServer(pingRef);
    if (snap.exists()) {
      return { ok: true, message: `Cloud sync verified (${ts.slice(11, 19)} UTC)` };
    }
    return { ok: false, message: 'Write succeeded but server read returned empty.' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, message: msg };
  }
}

export function subscribeCategories(
  uid: string | null,
  isDemo: boolean,
  onData: (categories: Category[]) => void
): Unsubscribe {
  if (isDemo || !uid || !db) {
    const emit = () => {
      const existing = readLocal<Category[] | null>(DEMO_CATEGORIES_KEY, null);
      if (existing === null) {
        writeLocal(DEMO_CATEGORIES_KEY, DEFAULT_CATEGORIES);
        onData(DEFAULT_CATEGORIES);
      } else {
        onData(existing);
      }
    };
    emit();
    demoListeners.add(emit);
    return () => {
      demoListeners.delete(emit);
    };
  }

  const colRef = collection(db, 'users', uid, 'categories');
  return onSnapshot(colRef, (snapshot) => {
    if (snapshot.empty) {
      // Seed defaults for new account
      DEFAULT_CATEGORIES.forEach((cat) => {
        setDoc(doc(db!, 'users', uid, 'categories', cat.id), cat).catch(console.error);
      });
      onData(DEFAULT_CATEGORIES);
    } else {
      onData(snapshot.docs.map((d) => ({ ...(d.data() as Category), id: d.id })));
    }
  });
}

export function subscribeSettings(
  uid: string | null,
  isDemo: boolean,
  onData: (settings: UserSettings) => void
): Unsubscribe {
  if (isDemo || !uid || !db) {
    const emit = () => {
      const existing = readLocal<UserSettings>(DEMO_SETTINGS_KEY, DEFAULT_SETTINGS);
      onData({ ...DEFAULT_SETTINGS, ...existing });
    };
    emit();
    demoListeners.add(emit);
    return () => {
      demoListeners.delete(emit);
    };
  }

  const docRef = doc(db, 'users', uid, 'profile', 'settings');
  return onSnapshot(docRef, (snap) => {
    if (snap.exists()) {
      onData({ ...DEFAULT_SETTINGS, ...(snap.data() as Partial<UserSettings>) });
    } else {
      onData(DEFAULT_SETTINGS);
    }
  });
}

export async function saveContract(
  uid: string | null,
  isDemo: boolean,
  contract: Contract
): Promise<void> {
  const now = new Date().toISOString();
  const payload: Contract = {
    ...contract,
    createdAt: contract.createdAt || now,
    updatedAt: now,
  };

  if (isDemo || !uid || !db) {
    const list = readLocal<Contract[]>(DEMO_CONTRACTS_KEY, DEMO_CONTRACTS);
    const idx = list.findIndex((c) => c.id === payload.id);
    if (idx >= 0) list[idx] = payload;
    else list.unshift(payload);
    writeLocal(DEMO_CONTRACTS_KEY, list);
    notifyDemo();
    return;
  }

  await setDoc(doc(db, 'users', uid, 'contracts', payload.id), payload);
}

export async function deleteContract(
  uid: string | null,
  isDemo: boolean,
  contract: Contract
): Promise<void> {
  if (isDemo || !uid || !db) {
    const list = readLocal<Contract[]>(DEMO_CONTRACTS_KEY, DEMO_CONTRACTS).filter(
      (c) => c.id !== contract.id
    );
    writeLocal(DEMO_CONTRACTS_KEY, list);
    notifyDemo();
    return;
  }

  // Delete attached files from Firebase Storage
  if (storage && contract.attachments?.length) {
    for (const att of contract.attachments) {
      if (att.storagePath) {
        await deleteObject(ref(storage, att.storagePath)).catch(() => {});
      }
    }
  }

  await deleteDoc(doc(db, 'users', uid, 'contracts', contract.id));
}

export async function saveCategory(
  uid: string | null,
  isDemo: boolean,
  category: Category
): Promise<void> {
  if (isDemo || !uid || !db) {
    const list = readLocal<Category[]>(DEMO_CATEGORIES_KEY, DEFAULT_CATEGORIES);
    const idx = list.findIndex((c) => c.id === category.id);
    if (idx >= 0) list[idx] = category;
    else list.push(category);
    writeLocal(DEMO_CATEGORIES_KEY, list);
    notifyDemo();
    return;
  }
  await setDoc(doc(db, 'users', uid, 'categories', category.id), category);
}

export async function deleteCategory(
  uid: string | null,
  isDemo: boolean,
  categoryId: string
): Promise<void> {
  if (isDemo || !uid || !db) {
    const list = readLocal<Category[]>(DEMO_CATEGORIES_KEY, DEFAULT_CATEGORIES).filter(
      (c) => c.id !== categoryId
    );
    writeLocal(DEMO_CATEGORIES_KEY, list);
    notifyDemo();
    return;
  }
  await deleteDoc(doc(db, 'users', uid, 'categories', categoryId));
}

export async function saveSettings(
  uid: string | null,
  isDemo: boolean,
  settings: UserSettings
): Promise<void> {
  if (isDemo || !uid || !db) {
    writeLocal(DEMO_SETTINGS_KEY, settings);
    notifyDemo();
    return;
  }
  await setDoc(doc(db, 'users', uid, 'profile', 'settings'), settings, { merge: true });
}

/**
 * Upload a PDF/Image attachment to Firebase Cloud Storage (or inline Data URL in Demo Mode).
 */
export async function uploadAttachment(
  uid: string | null,
  isDemo: boolean,
  contractId: string,
  file: File,
  onProgress?: (pct: number) => void
): Promise<ContractAttachment> {
  const attachmentId = crypto.randomUUID ? crypto.randomUUID() : `att-${Date.now()}`;
  const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');

  if (isDemo || !uid || !storage) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        onProgress?.(100);
        resolve({
          id: attachmentId,
          name: file.name,
          size: file.size,
          contentType: file.type || 'application/pdf',
          storagePath: '',
          downloadUrl: reader.result as string,
          uploadedAt: new Date().toISOString(),
        });
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  const storagePath = `users/${uid}/contracts/${contractId}/${attachmentId}_${safeFileName}`;
  const storageRef = ref(storage, storagePath);

  return new Promise((resolve, reject) => {
    const uploadTask = uploadBytesResumable(storageRef, file, {
      contentType: file.type || 'application/pdf',
    });

    uploadTask.on(
      'state_changed',
      (snapshot) => {
        const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
        onProgress?.(pct);
      },
      (error) => reject(error),
      async () => {
        const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
        resolve({
          id: attachmentId,
          name: file.name,
          size: file.size,
          contentType: file.type || 'application/pdf',
          storagePath,
          downloadUrl,
          uploadedAt: new Date().toISOString(),
        });
      }
    );
  });
}

export async function removeAttachmentFile(storagePath: string): Promise<void> {
  if (!storage || !storagePath) return;
  await deleteObject(ref(storage, storagePath)).catch(() => {});
}
