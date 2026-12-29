import { doc, getDocFromServer, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  auth,
  db,
  ensureFirestoreNetworkState,
  handleFirestoreError,
  isAdminGoogleUser,
  OperationType,
} from '../lib/firebase';
import {
  getAdminOfflineVaultSnapshot,
  hasAnyOfflineAdminConfigured,
  hasOfflineAdminPinConfigured,
  invalidateCachedGet,
  mergeRemoteAdminOfflineVault,
  withTimeout,
  type AdminOfflineVault,
  type OfflinePasskeyCredential,
  type SaltedVerifier,
} from '../utils/offlineAuth';

export interface CloudAdminBootstrapFlag {
  id: 'adminBootstrap';
  initialized: boolean;
  pinRequired: boolean;
  hasPinConfigured: boolean;
  biometricConfigured: boolean;
  passkeyCount: number;
  hasRecoveryCodes: boolean;
  updatedAt: string;
}

function sanitizeSaltedVerifier(v?: SaltedVerifier | null): SaltedVerifier | undefined {
  if (!v || typeof v !== 'object') return undefined;
  if (
    typeof v.salt !== 'string' ||
    !v.salt ||
    typeof v.hashHex !== 'string' ||
    !v.hashHex ||
    (v.algo !== 'pbkdf2-sha256' && v.algo !== 'sha256-iter') ||
    typeof v.iterations !== 'number' ||
    typeof v.updatedAt !== 'string'
  ) {
    return undefined;
  }
  return {
    salt: v.salt.slice(0, 128),
    hashHex: v.hashHex.slice(0, 256),
    algo: v.algo,
    iterations: Math.max(1, Math.min(1_000_000, Math.floor(v.iterations))),
    updatedAt: v.updatedAt.slice(0, 64),
  };
}

function sanitizePasskeyEntry(p?: OfflinePasskeyCredential | null): OfflinePasskeyCredential | undefined {
  if (!p || typeof p !== 'object') return undefined;
  if (
    typeof p.id !== 'string' ||
    !p.id ||
    typeof p.publicKeySpkiB64 !== 'string' ||
    !p.publicKeySpkiB64 ||
    typeof p.alg !== 'number' ||
    (p.role !== 'SUPER_ADMIN' && p.role !== 'ADMIN' && p.role !== 'STAFF')
  ) {
    return undefined;
  }
  const clean: OfflinePasskeyCredential = {
    id: p.id.slice(0, 512),
    publicKeySpkiB64: p.publicKeySpkiB64.slice(0, 2048),
    alg: p.alg,
    adminId: String(p.adminId || 'admin-super-primary').slice(0, 128),
    role: p.role,
    label: String(p.label || 'جهاز الإدارة').slice(0, 120),
    createdAt: String(p.createdAt || new Date().toISOString()).slice(0, 64),
  };
  if (typeof p.lastUsedAt === 'string' && p.lastUsedAt.trim()) {
    clean.lastUsedAt = p.lastUsedAt.trim().slice(0, 64);
  }
  return clean;
}

function sanitizeVerifierMap(
  map?: Record<string, SaltedVerifier | undefined> | null
): Record<string, SaltedVerifier> | undefined {
  if (!map || typeof map !== 'object') return undefined;
  const out: Record<string, SaltedVerifier> = {};
  let hasAny = false;
  for (const [k, v] of Object.entries(map)) {
    const cleanV = sanitizeSaltedVerifier(v);
    if (cleanV) {
      out[k] = cleanV;
      hasAny = true;
    }
  }
  return hasAny ? out : undefined;
}

export type CloudBootstrapProbeResult =
  | { status: 'initialized'; flag: CloudAdminBootstrapFlag }
  | { status: 'not_initialized' }
  | { status: 'unreachable'; reason: string };

/**
 * Fail-closed probe of global admin bootstrap state in Firestore (`/platformConfig/adminBootstrap`).
 * Explicitly distinguishes between:
 *  - 'initialized': confirmed initialized across all devices
 *  - 'not_initialized': Firestore explicitly confirmed the doc does not exist yet
 *  - 'unreachable': offline, timeout, permission-denied, or network error (NEVER treat as uninitialized!)
 */
export async function probeCloudAdminBootstrap(): Promise<CloudBootstrapProbeResult> {
  if (typeof window === 'undefined') {
    return { status: 'unreachable', reason: 'ssr' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'unreachable', reason: 'offline' };
  }

  try {
    await ensureFirestoreNetworkState(true);
    const ref = doc(db, 'platformConfig', 'adminBootstrap');
    const snap = await withTimeout(getDocFromServer(ref), 8000, 'firestore_admin_bootstrap_get');
    if (!snap.exists()) {
      return { status: 'not_initialized' };
    }
    const data = snap.data();
    if (!data || typeof data.initialized !== 'boolean') {
      return { status: 'unreachable', reason: 'invalid_doc' };
    }
    if (!data.initialized) {
      return { status: 'not_initialized' };
    }
    return {
      status: 'initialized',
      flag: {
        id: 'adminBootstrap',
        initialized: true,
        pinRequired: Boolean(data.pinRequired),
        hasPinConfigured: Boolean(data.hasPinConfigured),
        biometricConfigured: Boolean(data.biometricConfigured),
        passkeyCount: typeof data.passkeyCount === 'number' ? data.passkeyCount : 0,
        hasRecoveryCodes: Boolean(data.hasRecoveryCodes),
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    const code = typeof (err as { code?: unknown })?.code === 'string' ? (err as { code: string }).code : '';
    if (msg && !msg.includes('timeout') && code !== 'unavailable' && code !== 'permission-denied') {
      console.warn('Cloud admin bootstrap probe unreachable:', msg);
    }
    return {
      status: 'unreachable',
      reason: code || (msg.includes('timeout') ? 'timeout' : 'network_error'),
    };
  }
}

/**
 * Reads non-secret global admin bootstrap state from Firestore (`/platformConfig/adminBootstrap`).
 * Returns null if unreachable or not initialized yet.
 */
export async function fetchCloudAdminBootstrapFlag(): Promise<CloudAdminBootstrapFlag | null> {
  const probe = await probeCloudAdminBootstrap();
  return probe.status === 'initialized' ? probe.flag : null;
}

/**
 * Pushes the local admin auth verifier vault + bootstrap status flag to Firestore.
 * Requires an authenticated Google Admin session (`isAdminGoogleUser`).
 */
export async function pushAdminAuthToCloud(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!isAdminGoogleUser(auth.currentUser)) return false;
  if (!hasAnyOfflineAdminConfigured()) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

  await ensureFirestoreNetworkState(true);

  const snap = getAdminOfflineVaultSnapshot();
  const nowIso = new Date().toISOString();
  const updatedAt = (typeof snap.updatedAt === 'string' && snap.updatedAt.slice(0, 64)) || nowIso;

  const passkeys = (Array.isArray(snap.passkeys) ? snap.passkeys : [])
    .map((p) => sanitizePasskeyEntry(p))
    .filter((p): p is OfflinePasskeyCredential => Boolean(p))
    .slice(0, 30);

  const recoveryCodes = (Array.isArray(snap.recoveryCodes) ? snap.recoveryCodes : [])
    .map((c) => sanitizeSaltedVerifier(c))
    .filter((c): c is SaltedVerifier => Boolean(c))
    .slice(0, 20);

  const bootstrapPayload = {
    id: 'adminBootstrap',
    initialized: true,
    pinRequired: Boolean(snap.pinRequired),
    hasPinConfigured: hasOfflineAdminPinConfigured(),
    biometricConfigured: passkeys.length > 0,
    passkeyCount: passkeys.length,
    hasRecoveryCodes: recoveryCodes.length > 0,
    updatedAt,
    lastSyncedAt: serverTimestamp(),
  };

  const vaultPayload: Record<string, unknown> = {
    id: 'primary',
    pinRequired: Boolean(snap.pinRequired),
    passkeys,
    recoveryCodes,
    updatedAt,
    lastSyncedAt: serverTimestamp(),
  };

  const portalPasscode = sanitizeSaltedVerifier(snap.portalPasscode);
  if (portalPasscode) vaultPayload.portalPasscode = portalPasscode;

  const gate = sanitizeSaltedVerifier(snap.gate);
  if (gate) vaultPayload.gate = gate;

  const globalPin = sanitizeSaltedVerifier(snap.globalPin);
  if (globalPin) vaultPayload.globalPin = globalPin;

  const rolePins = sanitizeVerifierMap(snap.rolePins as Record<string, SaltedVerifier | undefined>);
  if (rolePins) vaultPayload.rolePins = rolePins;

  const rolePasswords = sanitizeVerifierMap(snap.rolePasswords as Record<string, SaltedVerifier | undefined>);
  if (rolePasswords) vaultPayload.rolePasswords = rolePasswords;

  const accountPasswords = sanitizeVerifierMap(snap.accountPasswords);
  if (accountPasswords) vaultPayload.accountPasswords = accountPasswords;

  if (snap.usernameMap && typeof snap.usernameMap === 'object' && Object.keys(snap.usernameMap).length > 0) {
    vaultPayload.usernameMap = snap.usernameMap;
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'platformConfig', 'adminBootstrap'), bootstrapPayload);
    batch.set(doc(db, 'platformAdminVault', 'primary'), vaultPayload);
    await withTimeout(batch.commit(), 10_000, 'firestore_admin_auth_push');
    invalidateCachedGet('admin:bootstrap-status');
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'platformAdminVault/primary');
  }
}

/**
 * Pulls and merges the admin auth verifier vault from Firestore (`platformAdminVault/primary`),
 * or auto-seeds Firestore from an already-configured primary device if cloud docs don't exist yet.
 */
export async function pullAdminAuthFromCloud(): Promise<{
  pulled: boolean;
  seededCloud: boolean;
  hasVault: boolean;
}> {
  if (typeof window === 'undefined') {
    return { pulled: false, seededCloud: false, hasVault: hasAnyOfflineAdminConfigured() };
  }
  if (!isAdminGoogleUser(auth.currentUser)) {
    return { pulled: false, seededCloud: false, hasVault: hasAnyOfflineAdminConfigured() };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { pulled: false, seededCloud: false, hasVault: hasAnyOfflineAdminConfigured() };
  }

  await ensureFirestoreNetworkState(true);

  let currentOp: OperationType = OperationType.GET;
  let currentPath = 'platformAdminVault/primary';

  try {
    const [vaultSnap, bootstrapSnap] = await withTimeout(
      Promise.all([
        getDocFromServer(doc(db, 'platformAdminVault', 'primary')),
        getDocFromServer(doc(db, 'platformConfig', 'adminBootstrap')),
      ]),
      8000,
      'firestore_admin_auth_pull'
    );

    let pulled = false;
    let seededCloud = false;

    if (vaultSnap.exists()) {
      const remoteData = vaultSnap.data() as Partial<AdminOfflineVault>;
      const res = mergeRemoteAdminOfflineVault(remoteData);
      pulled = res.updated;
      invalidateCachedGet('admin:bootstrap-status');
    }

    if ((!vaultSnap.exists() || !bootstrapSnap.exists()) && hasAnyOfflineAdminConfigured()) {
      currentOp = OperationType.WRITE;
      currentPath = 'platformConfig/adminBootstrap';
      seededCloud = await pushAdminAuthToCloud();
    }

    return {
      pulled,
      seededCloud,
      hasVault: hasAnyOfflineAdminConfigured(),
    };
  } catch (err) {
    handleFirestoreError(err, currentOp, currentPath);
  }
}
