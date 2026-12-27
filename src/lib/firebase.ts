import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  memoryLocalCache,
  disableNetwork,
  enableNetwork,
  doc,
  getDocFromServer,
  type Firestore,
  type FirestoreSettings,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App
export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// CRITICAL: Initialize Firestore with specific database ID from config.
// Use experimentalForceLongPolling to avoid WebChannel streaming hangs behind
// sandboxed iframes/proxies, and memoryLocalCache to avoid IndexedDB primary-lease
// contention ("Failed to obtain primary lease for action 'Backfill Indexes'")
// across iframe reloads and multiple tabs (offline data is persisted via localStorage).
function createFirestoreInstance(): Firestore {
  const databaseId = firebaseConfig.firestoreDatabaseId;
  try {
    const settings: FirestoreSettings = {
      experimentalForceLongPolling: true,
      localCache: memoryLocalCache(),
    };
    return initializeFirestore(app, settings, databaseId);
  } catch {
    return getFirestore(app, databaseId);
  }
}

export const db = createFirestoreInstance();

// Initialize Firebase Auth
export const auth = getAuth(app);

export type { FirebaseUser };

export const ADMIN_GOOGLE_EMAILS = new Set([
  'gssar982@gmail.com',
  'xxgssar123@gmail.com',
  'imamal.nawawi.mosque@gmail.com',
  'asem0177556@gmail.com',
]);

export function isAdminGoogleUser(user?: FirebaseUser | null): boolean {
  const target = user ?? auth.currentUser;
  return Boolean(
    target &&
      target.emailVerified &&
      target.email &&
      ADMIN_GOOGLE_EMAILS.has(target.email.toLowerCase())
  );
}

const TEMPORARY_PREVIEW_BYPASS_HOSTS = new Set(['owpwowo.netlify.app']);

export function isTemporaryNetlifyBypassHost(): boolean {
  if (typeof window === 'undefined' || !window.location?.hostname) return false;
  return TEMPORARY_PREVIEW_BYPASS_HOSTS.has(window.location.hostname.toLowerCase());
}

let firestoreNetworkEnabled = true;

export async function ensureFirestoreNetworkState(shouldEnable?: boolean): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const online = shouldEnable ?? (typeof navigator === 'undefined' || navigator.onLine !== false);
  if (!online) {
    if (firestoreNetworkEnabled) {
      firestoreNetworkEnabled = false;
      await disableNetwork(db).catch(() => {});
    }
    return false;
  }
  if (!firestoreNetworkEnabled) {
    firestoreNetworkEnabled = true;
    await enableNetwork(db).catch(() => {});
  }
  return true;
}

if (typeof window !== 'undefined') {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    firestoreNetworkEnabled = false;
    void disableNetwork(db).catch(() => {});
  }
  window.addEventListener('offline', () => {
    firestoreNetworkEnabled = false;
    void disableNetwork(db).catch(() => {});
  });
  window.addEventListener('online', () => {
    firestoreNetworkEnabled = true;
    void enableNetwork(db).catch(() => {});
  });
}

export async function signInWithGooglePopup(): Promise<{
  success: boolean;
  user?: FirebaseUser;
  error?: string;
  code?: string;
}> {
  if (isTemporaryNetlifyBypassHost()) {
    return { success: false };
  }
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const credential = await signInWithPopup(auth, provider);
    return { success: true, user: credential.user };
  } catch (err: any) {
    const code = typeof err?.code === 'string' ? err.code : '';
    let error = 'تعذر ربط حساب جوجل للمزامنة السحابية.';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      error = 'تم إغلاق نافذة تسجيل دخول جوجل قبل إتمام الربط.';
    } else if (code === 'auth/popup-blocked') {
      error = 'المتصفح منع النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة ثم المحاولة مجدداً.';
    } else if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      error = host
        ? `النطاق الحالي (${host}) غير مضاف في نطاقات Firebase المصرّح بها (Authorized Domains). أضفه من لوحة Firebase > Authentication > Settings ثم أعد المحاولة.`
        : 'نطاق المعاينة غير مصرح به في إعدادات مصادقة Firebase.';
    }
    return { success: false, error, code };
  }
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export function subscribeToFirebaseAuth(callback: (user: FirebaseUser | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

// Error Handling Infrastructure required by Firebase guidelines
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const FIRESTORE_CONN_PROBE_TIMEOUT_MS = 6500;

// Connection test utility
export async function testFirestoreConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    await ensureFirestoreNetworkState(false);
    return false;
  }

  await ensureFirestoreNetworkState(true);

  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let timedOut = false;

  try {
    await Promise.race([
      getDocFromServer(doc(db, 'test', 'connection')),
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => {
          timedOut = true;
          reject(new Error('firestore-connection-timeout'));
        }, FIRESTORE_CONN_PROBE_TIMEOUT_MS);
      }),
    ]);
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const code = typeof (error as { code?: unknown })?.code === 'string'
      ? (error as { code: string }).code
      : '';

    if (
      timedOut ||
      code === 'unavailable' ||
      message.includes('the client is offline') ||
      message.includes('firestore-connection-timeout')
    ) {
      // Disable Firestore network before OnlineStateTracker's 10s WatchStream
      // timeout fires and emits a noisy backend-unreachable console error.
      await ensureFirestoreNetworkState(false);
      return false;
    }

    // Any non-offline server response (including permission-denied) indicates online reachability
    return true;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}
