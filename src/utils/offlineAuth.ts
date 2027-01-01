import { AdminRole, TailorShop, User } from '../types';
import type { RegisteredAccount } from './authStorage';
import { generateSalt, hashPasswordWithSalt } from './cryptoSecurity';
import { isWorkshopSuspended } from './workshopAccessLayer';

const WORKSHOP_OFFLINE_VAULT_KEY = 'ghorzah_offline_wks_verifiers_v1';
const WORKSHOP_OFFLINE_SHOPS_KEY = 'ghorzah_offline_shop_snapshots_v1';
const DEMO_OFFLINE_STATE_KEY = 'ghorzah_offline_demo_state_v1';
const ADMIN_OFFLINE_VAULT_KEY = 'ghorzah_offline_admin_verifiers_v1';
const OFFLINE_ADMIN_GATE_SS_KEY = 'ghorzah_ss_offline_admin_gate';

const PBKDF2_ITERATIONS = 100_000;

export interface SaltedVerifier {
  salt: string;
  hashHex: string;
  algo: 'pbkdf2-sha256' | 'sha256-iter';
  iterations: number;
  updatedAt: string;
}

export interface WorkshopOfflineVerifierRecord {
  userId: string;
  shopId: string;
  identifiers: string[];
  isActive: boolean;
  verifier?: SaltedVerifier;
  pinVerifier?: SaltedVerifier;
  userSnapshot: User;
  updatedAt: string;
}

export interface OfflinePasskeyCredential {
  id: string;
  publicKeySpkiB64: string;
  alg: number;
  adminId: string;
  role: AdminRole;
  label: string;
  createdAt: string;
  lastUsedAt?: string;
}

export interface AdminOfflineVault {
  portalPasscode?: SaltedVerifier;
  gate?: SaltedVerifier;
  globalPin?: SaltedVerifier;
  pinRequired?: boolean;
  rolePins?: Partial<Record<AdminRole, SaltedVerifier>>;
  rolePasswords?: Partial<Record<AdminRole, SaltedVerifier>>;
  accountPasswords?: Record<string, SaltedVerifier>;
  usernameMap?: Record<string, { accountId: string; role: AdminRole }>;
  passkeys?: OfflinePasskeyCredential[];
  recoveryCodes?: SaltedVerifier[];
  updatedAt?: string;
}

export interface OfflineDemoState {
  user?: User;
  shop?: TailorShop;
  hasPasswordConfigured?: boolean;
  isActive?: boolean;
  name?: string;
  username?: string;
  phone?: string;
  updatedAt?: string;
}

let memoryOfflineAdminGate = false;

export function normalizeNumericDigits(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

export function normalizeAuthIdentifier(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  return normalizeNumericDigits(raw).trim().replace(/^@+/, '').toLowerCase();
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function bytesToHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

async function deriveSaltedHash(secret: string, salt: string, algoHint?: 'pbkdf2-sha256' | 'sha256-iter'): Promise<{ hashHex: string; algo: 'pbkdf2-sha256' | 'sha256-iter'; iterations: number }> {
  const clean = secret.trim();
  const canUseWebCrypto =
    algoHint !== 'sha256-iter' &&
    typeof crypto !== 'undefined' &&
    typeof crypto.subtle !== 'undefined' &&
    typeof TextEncoder !== 'undefined';

  if (canUseWebCrypto) {
    try {
      const enc = new TextEncoder();
      const baseKey = await crypto.subtle.importKey(
        'raw',
        enc.encode(clean),
        { name: 'PBKDF2' },
        false,
        ['deriveBits']
      );
      const bits = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: enc.encode(`ghorzah_offline_v1:${salt}`),
          iterations: PBKDF2_ITERATIONS,
          hash: 'SHA-256'
        },
        baseKey,
        256
      );
      return {
        hashHex: bytesToHex(bits),
        algo: 'pbkdf2-sha256',
        iterations: PBKDF2_ITERATIONS
      };
    } catch {
      // Fall through to deterministic iterated SHA-256 fallback
    }
  }

  let acc = hashPasswordWithSalt(clean, salt);
  for (let i = 0; i < 64; i++) {
    acc = hashPasswordWithSalt(`${acc}:${i}`, salt);
  }
  return {
    hashHex: acc,
    algo: 'sha256-iter',
    iterations: 64
  };
}

async function createSaltedVerifier(secret: string): Promise<SaltedVerifier> {
  const salt = generateSalt(16);
  const derived = await deriveSaltedHash(secret, salt);
  return {
    salt,
    hashHex: derived.hashHex,
    algo: derived.algo,
    iterations: derived.iterations,
    updatedAt: new Date().toISOString()
  };
}

async function verifySaltedSecret(plain: string, verifier?: SaltedVerifier | null): Promise<boolean> {
  const clean = plain.trim();
  if (!clean || !verifier || !verifier.salt || !verifier.hashHex) return false;
  const derived = await deriveSaltedHash(clean, verifier.salt, verifier.algo);
  return timingSafeHexEqual(derived.hashHex, verifier.hashHex);
}

// ============================================================================
// WORKSHOP OFFLINE CREDENTIAL VERIFIER VAULT
// ============================================================================

function readWorkshopOfflineRecords(): WorkshopOfflineVerifierRecord[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(WORKSHOP_OFFLINE_VAULT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WorkshopOfflineVerifierRecord[]) : [];
  } catch {
    return [];
  }
}

function writeWorkshopOfflineRecords(records: WorkshopOfflineVerifierRecord[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(WORKSHOP_OFFLINE_VAULT_KEY, JSON.stringify(records));
  } catch {
    // ignore storage quota errors
  }
}

export async function cacheWorkshopOfflineVerifier(
  account: User | RegisteredAccount,
  plainPassword: string,
  extraIdentifier?: string
): Promise<void> {
  const cleanPass = plainPassword.trim();
  if (!cleanPass || !account?.id) return;

  try {
    const verifier = await createSaltedVerifier(cleanPass);
    const idSet = new Set<string>();
    const maybeAdd = (v?: string) => {
      const norm = normalizeAuthIdentifier(v || '');
      if (norm) idSet.add(norm);
    };

    maybeAdd((account as RegisteredAccount).username);
    maybeAdd(account.email);
    maybeAdd(account.phone);
    maybeAdd(extraIdentifier);

    // Strip any non-essential or sensitive properties from snapshot
    const snapshot: User = {
      id: account.id,
      name: account.name,
      username: (account as RegisteredAccount).username || account.username,
      email: account.email || '',
      role: account.role,
      jobTitle: account.jobTitle,
      permissions: account.permissions,
      hasPin: account.hasPin,
      phone: account.phone || '',
      avatar: account.avatar || '',
      shopId: account.shopId,
      shopName: account.shopName
    };

    const existing = readWorkshopOfflineRecords();
    const prevRecord = existing.find((r) => r.userId === account.id);
    const filtered = existing.filter((r) => r.userId !== account.id);
    const nextRecord: WorkshopOfflineVerifierRecord = {
      userId: account.id,
      shopId: account.shopId || 'shop-main',
      identifiers: Array.from(idSet),
      isActive: (account as RegisteredAccount).isActive !== false,
      verifier,
      ...(prevRecord?.pinVerifier ? { pinVerifier: prevRecord.pinVerifier } : {}),
      userSnapshot: { ...snapshot, hasPin: Boolean(snapshot.hasPin || prevRecord?.pinVerifier) },
      updatedAt: new Date().toISOString()
    };

    writeWorkshopOfflineRecords([nextRecord, ...filtered.slice(0, 199)]);
  } catch {
    // non-fatal if WebCrypto or storage unavailable
  }
}

export async function cacheWorkshopOfflinePinVerifier(
  account: User | RegisteredAccount,
  plainPin: string,
  extraIdentifier?: string
): Promise<void> {
  const cleanPin = normalizeNumericDigits(plainPin).trim();
  if (!/^\d{4,6}$/.test(cleanPin) || !account?.id) return;

  try {
    const pinVerifier = await createSaltedVerifier(cleanPin);
    const idSet = new Set<string>();
    const maybeAdd = (v?: string) => {
      const norm = normalizeAuthIdentifier(v || '');
      if (norm) idSet.add(norm);
    };

    maybeAdd((account as RegisteredAccount).username || account.username);
    maybeAdd(account.email);
    maybeAdd(account.phone);
    maybeAdd(extraIdentifier);

    const existing = readWorkshopOfflineRecords();
    const prevRecord = existing.find((r) => r.userId === account.id);
    if (prevRecord?.identifiers) {
      prevRecord.identifiers.forEach((id) => idSet.add(id));
    }
    const filtered = existing.filter((r) => r.userId !== account.id);

    const snapshot: User = {
      id: account.id,
      name: account.name,
      username: (account as RegisteredAccount).username || account.username,
      email: account.email || '',
      role: account.role,
      jobTitle: account.jobTitle,
      permissions: account.permissions,
      hasPin: true,
      phone: account.phone || '',
      avatar: account.avatar || '',
      shopId: account.shopId,
      shopName: account.shopName
    };

    const nextRecord: WorkshopOfflineVerifierRecord = {
      userId: account.id,
      shopId: account.shopId || 'shop-main',
      identifiers: Array.from(idSet),
      isActive: (account as RegisteredAccount).isActive !== false,
      ...(prevRecord?.verifier ? { verifier: prevRecord.verifier } : {}),
      pinVerifier,
      userSnapshot: snapshot,
      updatedAt: new Date().toISOString()
    };

    writeWorkshopOfflineRecords([nextRecord, ...filtered.slice(0, 199)]);
  } catch {
    // non-fatal
  }
}

export async function verifyWorkshopOfflinePinByUserId(
  shopId: string,
  targetUserId: string,
  secret: string
): Promise<{ found: boolean; valid: boolean; isInactive?: boolean; user?: User }> {
  const cleanSecret = secret.trim();
  const normalizedPin = normalizeNumericDigits(cleanSecret);
  if (!shopId || !targetUserId || !cleanSecret) return { found: false, valid: false };

  const records = readWorkshopOfflineRecords();
  const matched = records.find((r) => r.userId === targetUserId && r.shopId === shopId);
  if (!matched) return { found: false, valid: false };
  if (matched.isActive === false) return { found: true, valid: false, isInactive: true };

  let ok = false;
  if (matched.pinVerifier && /^\d{4,6}$/.test(normalizedPin)) {
    ok = await verifySaltedSecret(normalizedPin, matched.pinVerifier);
  }
  if (!ok && matched.verifier) {
    ok = await verifySaltedSecret(cleanSecret, matched.verifier);
  }

  return ok
    ? { found: true, valid: true, user: matched.userSnapshot }
    : { found: true, valid: false };
}

export function setWorkshopOfflineAccountActive(userId: string, isActive: boolean): void {
  if (!userId) return;
  const records = readWorkshopOfflineRecords();
  let changed = false;
  const updated = records.map((r) => {
    if (r.userId !== userId) return r;
    changed = true;
    return { ...r, isActive, updatedAt: new Date().toISOString() };
  });
  if (changed) writeWorkshopOfflineRecords(updated);
}

export function removeWorkshopOfflineAccount(userId: string): void {
  if (!userId) return;
  const records = readWorkshopOfflineRecords();
  const filtered = records.filter((r) => r.userId !== userId);
  if (filtered.length !== records.length) {
    writeWorkshopOfflineRecords(filtered);
  }
}

export function syncWorkshopOfflineSnapshot(account: RegisteredAccount): void {
  if (!account?.id) return;
  const records = readWorkshopOfflineRecords();
  let changed = false;
  const updated = records.map((r) => {
    if (r.userId !== account.id) return r;
    changed = true;
    const idSet = new Set<string>(r.identifiers || []);
    if (account.username) idSet.add(normalizeAuthIdentifier(account.username));
    if (account.email) idSet.add(normalizeAuthIdentifier(account.email));
    if (account.phone) idSet.add(normalizeAuthIdentifier(account.phone));
    return {
      ...r,
      isActive: account.isActive !== false,
      identifiers: Array.from(idSet),
      userSnapshot: {
        ...r.userSnapshot,
        name: account.name || r.userSnapshot.name,
        username: account.username || r.userSnapshot.username,
        email: account.email ?? r.userSnapshot.email,
        phone: account.phone ?? r.userSnapshot.phone,
        shopName: account.shopName || r.userSnapshot.shopName,
        shopId: account.shopId || r.userSnapshot.shopId,
        role: account.role || r.userSnapshot.role,
        jobTitle: account.jobTitle ?? r.userSnapshot.jobTitle,
        permissions: account.permissions ?? r.userSnapshot.permissions,
        hasPin: account.hasPin ?? r.userSnapshot.hasPin
      },
      updatedAt: new Date().toISOString()
    };
  });
  if (changed) writeWorkshopOfflineRecords(updated);
}

export function cacheWorkshopShopSnapshot(shop?: TailorShop | null): void {
  if (!shop || !shop.id) return;
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(WORKSHOP_OFFLINE_SHOPS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const map: Record<string, TailorShop> =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    const { tempPassword: _stripped, ...cleanShop } = shop;
    map[shop.id] = { ...cleanShop, workshopType: 'thobe' };
    localStorage.setItem(WORKSHOP_OFFLINE_SHOPS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function getCachedWorkshopShopSnapshot(shopId?: string): TailorShop | null {
  if (!shopId) return null;
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(WORKSHOP_OFFLINE_SHOPS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return (parsed[shopId] as TailorShop) || null;
  } catch {
    return null;
  }
}

export function saveOfflineDemoState(patch: Partial<OfflineDemoState>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const prev = readOfflineDemoState() || {};
    const next: OfflineDemoState = {
      ...prev,
      ...patch,
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(DEMO_OFFLINE_STATE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function readOfflineDemoState(): OfflineDemoState | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(DEMO_OFFLINE_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as OfflineDemoState) : null;
  } catch {
    return null;
  }
}

export async function verifyWorkshopOfflineCredentials(
  identifier: string,
  plainPassword: string,
  registeredAccountsMirror?: RegisteredAccount[]
): Promise<{
  found: boolean;
  valid: boolean;
  isInactive?: boolean;
  isSuspended?: boolean;
  user?: User;
  shop?: TailorShop;
}> {
  const normId = normalizeAuthIdentifier(identifier);
  const cleanPass = plainPassword.trim();
  if (!normId || !cleanPass) return { found: false, valid: false };

  const records = readWorkshopOfflineRecords();
  const matches = records.filter((r) => r.identifiers.includes(normId));
  if (matches.length === 0) {
    return { found: false, valid: false };
  }

  let sawInactive = false;
  let sawSuspended = false;

  for (const matched of matches) {
    const mirrorAcc = registeredAccountsMirror?.find((a) => a.id === matched.userId);
    if (matched.isActive === false || mirrorAcc?.isActive === false) {
      sawInactive = true;
      continue;
    }
    if (matched.shopId && isWorkshopSuspended(matched.shopId)) {
      sawSuspended = true;
      continue;
    }

    const normalizedPin = normalizeNumericDigits(cleanPass);
    let ok = false;
    if (matched.verifier) {
      ok = await verifySaltedSecret(cleanPass, matched.verifier);
    }
    if (!ok && matched.pinVerifier && /^\d{4,6}$/.test(normalizedPin)) {
      ok = await verifySaltedSecret(normalizedPin, matched.pinVerifier);
    }
    if (ok) {
      const cachedShop = matched.shopId ? getCachedWorkshopShopSnapshot(matched.shopId) : null;
      return {
        found: true,
        valid: true,
        user: matched.userSnapshot,
        ...(cachedShop ? { shop: cachedShop } : {})
      };
    }
  }

  if (sawInactive) {
    return { found: true, valid: false, isInactive: true };
  }
  if (sawSuspended) {
    return { found: true, valid: false, isSuspended: true };
  }

  return { found: true, valid: false };
}

// ============================================================================
// ADMIN OFFLINE CREDENTIAL VERIFIER VAULT
// ============================================================================

function readAdminOfflineVault(): AdminOfflineVault {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(ADMIN_OFFLINE_VAULT_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as AdminOfflineVault) : {};
  } catch {
    return {};
  }
}

function writeAdminOfflineVault(vault: AdminOfflineVault): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(ADMIN_OFFLINE_VAULT_KEY, JSON.stringify(vault));
  } catch {
    // ignore storage errors
  }
}

export async function cacheAdminPortalPasscodeOfflineVerifier(plainPasscode: string): Promise<void> {
  const clean = plainPasscode.trim();
  if (!clean) return;
  try {
    const vault = readAdminOfflineVault();
    vault.portalPasscode = await createSaltedVerifier(clean);
    vault.updatedAt = new Date().toISOString();
    writeAdminOfflineVault(vault);
  } catch {
    // non-fatal
  }
}

export function clearAdminPortalPasscodeOfflineVerifier(): void {
  try {
    const vault = readAdminOfflineVault();
    if (vault.portalPasscode) {
      delete vault.portalPasscode;
      vault.updatedAt = new Date().toISOString();
      writeAdminOfflineVault(vault);
    }
  } catch {
    // non-fatal
  }
}

export async function cacheAdminGateOfflineVerifier(plainPassword: string): Promise<void> {
  const clean = plainPassword.trim();
  if (!clean) return;
  try {
    const vault = readAdminOfflineVault();
    vault.gate = await createSaltedVerifier(clean);
    vault.updatedAt = new Date().toISOString();
    writeAdminOfflineVault(vault);
  } catch {
    // non-fatal
  }
}

export async function verifyAdminGateOffline(plainPassword: string): Promise<{ hasCached: boolean; valid: boolean }> {
  const vault = readAdminOfflineVault();
  const candidates: SaltedVerifier[] = [];
  if (vault.portalPasscode) candidates.push(vault.portalPasscode);
  if (vault.gate) candidates.push(vault.gate);
  if (candidates.length === 0) return { hasCached: false, valid: false };
  for (const target of candidates) {
    if (await verifySaltedSecret(plainPassword, target)) {
      return { hasCached: true, valid: true };
    }
  }
  return { hasCached: true, valid: false };
}

export async function cacheAdminPinOfflineVerifier(plainPin: string, role?: AdminRole): Promise<void> {
  const clean = plainPin.trim();
  if (!clean) return;
  try {
    const vault = readAdminOfflineVault();
    const verifier = await createSaltedVerifier(clean);
    if (role && role !== 'WORKSHOP') {
      vault.rolePins = vault.rolePins || {};
      vault.rolePins[role] = verifier;
    }
    if (!role || role === 'SUPER_ADMIN' || !vault.globalPin) {
      vault.globalPin = verifier;
    }
    vault.updatedAt = new Date().toISOString();
    writeAdminOfflineVault(vault);
  } catch {
    // non-fatal
  }
}

export async function verifyAdminPinOffline(plainPin: string, role?: AdminRole): Promise<{ hasCached: boolean; valid: boolean }> {
  const vault = readAdminOfflineVault();
  const rolePin = role && role !== 'WORKSHOP' ? vault.rolePins?.[role] : undefined;
  const target = rolePin || vault.globalPin;
  if (!target) {
    // Try any cached role pin as fallback if global wasn't set
    const anyRolePin = vault.rolePins?.SUPER_ADMIN || vault.rolePins?.ADMIN || vault.rolePins?.STAFF;
    if (!anyRolePin) return { hasCached: false, valid: false };
    const valid = await verifySaltedSecret(plainPin, anyRolePin);
    return { hasCached: true, valid };
  }
  const valid = await verifySaltedSecret(plainPin, target);
  if (!valid && rolePin && vault.globalPin) {
    const globalValid = await verifySaltedSecret(plainPin, vault.globalPin);
    return { hasCached: true, valid: globalValid };
  }
  return { hasCached: true, valid };
}

export async function cacheAdminRolePasswordOfflineVerifier(plainPassword: string, role: AdminRole): Promise<void> {
  const clean = plainPassword.trim();
  if (!clean || role === 'WORKSHOP') return;
  try {
    const vault = readAdminOfflineVault();
    vault.rolePasswords = vault.rolePasswords || {};
    vault.rolePasswords[role] = await createSaltedVerifier(clean);
    vault.updatedAt = new Date().toISOString();
    writeAdminOfflineVault(vault);
  } catch {
    // non-fatal
  }
}

export async function cacheAdminAccountPasswordOfflineVerifier(plainPassword: string, accountId: string): Promise<void> {
  const clean = plainPassword.trim();
  if (!clean || !accountId) return;
  try {
    const vault = readAdminOfflineVault();
    vault.accountPasswords = vault.accountPasswords || {};
    vault.accountPasswords[accountId] = await createSaltedVerifier(clean);
    vault.updatedAt = new Date().toISOString();
    writeAdminOfflineVault(vault);
  } catch {
    // non-fatal
  }
}

export function clearAdminAccountPasswordOfflineVerifier(accountId: string): void {
  if (!accountId) return;
  try {
    const vault = readAdminOfflineVault();
    if (vault.accountPasswords?.[accountId]) {
      delete vault.accountPasswords[accountId];
      vault.updatedAt = new Date().toISOString();
      writeAdminOfflineVault(vault);
    }
  } catch {
    // non-fatal
  }
}

export function removeAdminAccountFromOfflineVault(accountId: string): void {
  if (!accountId) return;
  try {
    const vault = readAdminOfflineVault();
    let changed = false;
    if (vault.accountPasswords?.[accountId]) {
      delete vault.accountPasswords[accountId];
      changed = true;
    }
    if (vault.usernameMap && typeof vault.usernameMap === 'object') {
      for (const [key, entry] of Object.entries(vault.usernameMap)) {
        if (entry?.accountId === accountId) {
          delete vault.usernameMap[key];
          changed = true;
        }
      }
    }
    if (changed) {
      vault.updatedAt = new Date().toISOString();
      writeAdminOfflineVault(vault);
    }
  } catch {
    // non-fatal
  }
}

export function cacheAdminUsernameMap(
  accountId: string | undefined,
  role: AdminRole,
  identifiers: Array<string | undefined>
): void {
  if (!accountId || role === 'WORKSHOP') return;
  try {
    const vault = readAdminOfflineVault();
    vault.usernameMap = vault.usernameMap || {};
    for (const rawId of identifiers) {
      const norm = normalizeAuthIdentifier(rawId || '');
      if (norm) {
        vault.usernameMap[norm] = { accountId, role };
      }
    }
    vault.updatedAt = new Date().toISOString();
    writeAdminOfflineVault(vault);
  } catch {
    // non-fatal
  }
}

export function hasOfflineAdminUsername(rawIdentifier: string): boolean {
  const norm = normalizeAuthIdentifier(rawIdentifier || '');
  if (!norm) return false;
  const vault = readAdminOfflineVault();
  return Boolean(vault.usernameMap && vault.usernameMap[norm]);
}

export function setOfflineAdminPinRequired(required: boolean): void {
  try {
    const vault = readAdminOfflineVault();
    vault.pinRequired = Boolean(required);
    vault.updatedAt = new Date().toISOString();
    writeAdminOfflineVault(vault);
  } catch {
    // non-fatal
  }
}

export function isOfflineAdminPinRequired(): boolean {
  const vault = readAdminOfflineVault();
  return Boolean(vault.pinRequired);
}

export function hasOfflineAdminPinConfigured(): boolean {
  const vault = readAdminOfflineVault();
  return Boolean(
    vault.globalPin ||
    vault.rolePins?.SUPER_ADMIN ||
    vault.rolePins?.ADMIN ||
    vault.rolePins?.STAFF
  );
}

export function hasAnyOfflineAdminConfigured(): boolean {
  const vault = readAdminOfflineVault();
  if (vault.gate) return true;
  if (vault.passkeys && vault.passkeys.length > 0) return true;
  if (vault.recoveryCodes && vault.recoveryCodes.length > 0) return true;
  if (vault.rolePasswords && Object.values(vault.rolePasswords).some(Boolean)) return true;
  if (vault.accountPasswords && Object.values(vault.accountPasswords).some(Boolean)) return true;
  return false;
}

export function getOfflineAdminPasskeys(): OfflinePasskeyCredential[] {
  const vault = readAdminOfflineVault();
  return Array.isArray(vault.passkeys) ? vault.passkeys : [];
}

export function hasOfflineAdminBiometricConfigured(): boolean {
  return getOfflineAdminPasskeys().length > 0;
}

export function saveOfflineAdminPasskey(cred: OfflinePasskeyCredential): void {
  if (!cred?.id || !cred?.publicKeySpkiB64) return;
  try {
    const vault = readAdminOfflineVault();
    const existing = Array.isArray(vault.passkeys) ? vault.passkeys : [];
    const filtered = existing.filter((p) => p.id !== cred.id);
    vault.passkeys = [cred, ...filtered].slice(0, 10);
    vault.updatedAt = new Date().toISOString();
    writeAdminOfflineVault(vault);
  } catch {
    // non-fatal
  }
}

export function touchOfflineAdminPasskeyUsage(credId: string): void {
  if (!credId) return;
  try {
    const vault = readAdminOfflineVault();
    if (!Array.isArray(vault.passkeys)) return;
    vault.passkeys = vault.passkeys.map((p) =>
      p.id === credId ? { ...p, lastUsedAt: new Date().toISOString() } : p
    );
    vault.updatedAt = new Date().toISOString();
    writeAdminOfflineVault(vault);
  } catch {
    // non-fatal
  }
}

export function removeOfflineAdminPasskey(credId: string): void {
  if (!credId) return;
  try {
    const vault = readAdminOfflineVault();
    if (!Array.isArray(vault.passkeys)) return;
    vault.passkeys = vault.passkeys.filter((p) => p.id !== credId);
    vault.updatedAt = new Date().toISOString();
    writeAdminOfflineVault(vault);
  } catch {
    // non-fatal
  }
}

export function syncOfflineAdminPasskeysFromServer(creds: OfflinePasskeyCredential[]): void {
  try {
    const vault = readAdminOfflineVault();
    vault.passkeys = Array.isArray(creds) ? creds.slice(0, 10) : [];
    vault.updatedAt = new Date().toISOString();
    writeAdminOfflineVault(vault);
  } catch {
    // non-fatal
  }
}

export function hasOfflineAdminRecoveryCodes(): boolean {
  const vault = readAdminOfflineVault();
  return Array.isArray(vault.recoveryCodes) && vault.recoveryCodes.length > 0;
}

export function getAdminOfflineVaultSnapshot(): AdminOfflineVault {
  const vault = readAdminOfflineVault();
  try {
    return JSON.parse(JSON.stringify(vault)) as AdminOfflineVault;
  } catch {
    return { ...vault };
  }
}

export function mergeRemoteAdminOfflineVault(remote: Partial<AdminOfflineVault> | null | undefined): { updated: boolean } {
  if (!remote || typeof remote !== 'object') return { updated: false };
  const local = readAdminOfflineVault();
  const localTs = local.updatedAt ? Date.parse(local.updatedAt) || 0 : 0;
  const remoteTs = remote.updatedAt ? Date.parse(remote.updatedAt) || 0 : 0;
  const remoteIsNewer = remoteTs > localTs;

  const pickVerifier = (
    localV?: SaltedVerifier,
    remoteV?: SaltedVerifier
  ): SaltedVerifier | undefined => {
    if (!remoteV) return localV;
    if (!localV) return remoteV;
    const lTs = localV.updatedAt ? Date.parse(localV.updatedAt) || 0 : 0;
    const rTs = remoteV.updatedAt ? Date.parse(remoteV.updatedAt) || 0 : 0;
    return rTs >= lTs ? remoteV : localV;
  };

  const merged: AdminOfflineVault = { ...local };

  merged.portalPasscode = pickVerifier(local.portalPasscode, remote.portalPasscode);
  merged.gate = pickVerifier(local.gate, remote.gate);
  merged.globalPin = pickVerifier(local.globalPin, remote.globalPin);

  if (typeof remote.pinRequired === 'boolean') {
    if (typeof local.pinRequired !== 'boolean' || remoteIsNewer || !hasAnyOfflineAdminConfigured()) {
      merged.pinRequired = remote.pinRequired;
    }
  }

  if (remote.rolePins && typeof remote.rolePins === 'object') {
    const nextRolePins: Partial<Record<AdminRole, SaltedVerifier>> = { ...(local.rolePins || {}) };
    for (const [k, v] of Object.entries(remote.rolePins)) {
      if (v && (k === 'SUPER_ADMIN' || k === 'ADMIN' || k === 'STAFF')) {
        nextRolePins[k] = pickVerifier(nextRolePins[k], v);
      }
    }
    merged.rolePins = nextRolePins;
  }

  if (remote.rolePasswords && typeof remote.rolePasswords === 'object') {
    const nextRolePw: Partial<Record<AdminRole, SaltedVerifier>> = { ...(local.rolePasswords || {}) };
    for (const [k, v] of Object.entries(remote.rolePasswords)) {
      if (v && (k === 'SUPER_ADMIN' || k === 'ADMIN' || k === 'STAFF')) {
        nextRolePw[k] = pickVerifier(nextRolePw[k], v);
      }
    }
    merged.rolePasswords = nextRolePw;
  }

  if (remote.accountPasswords && typeof remote.accountPasswords === 'object') {
    const nextAccPw: Record<string, SaltedVerifier> = { ...(local.accountPasswords || {}) };
    for (const [k, v] of Object.entries(remote.accountPasswords)) {
      if (v) {
        nextAccPw[k] = pickVerifier(nextAccPw[k], v)!;
      }
    }
    merged.accountPasswords = nextAccPw;
  }

  if (remote.usernameMap && typeof remote.usernameMap === 'object') {
    merged.usernameMap = {
      ...(local.usernameMap || {}),
      ...remote.usernameMap
    };
  }

  // Merge passkeys by id, preserving latest lastUsedAt across devices
  const passkeyMap = new Map<string, OfflinePasskeyCredential>();
  for (const p of Array.isArray(local.passkeys) ? local.passkeys : []) {
    if (p?.id && p?.publicKeySpkiB64) passkeyMap.set(p.id, p);
  }
  for (const p of Array.isArray(remote.passkeys) ? remote.passkeys : []) {
    if (!p?.id || !p?.publicKeySpkiB64) continue;
    const existing = passkeyMap.get(p.id);
    if (!existing) {
      passkeyMap.set(p.id, p);
    } else {
      const eLast = existing.lastUsedAt ? Date.parse(existing.lastUsedAt) || 0 : 0;
      const rLast = p.lastUsedAt ? Date.parse(p.lastUsedAt) || 0 : 0;
      passkeyMap.set(p.id, rLast > eLast ? { ...existing, ...p } : existing);
    }
  }
  if (passkeyMap.size > 0) {
    merged.passkeys = Array.from(passkeyMap.values()).slice(0, 15);
  }

  if (Array.isArray(remote.recoveryCodes)) {
    if (!Array.isArray(local.recoveryCodes) || local.recoveryCodes.length === 0 || remoteIsNewer) {
      merged.recoveryCodes = remote.recoveryCodes.slice(0, 20);
    }
  }

  const maxTs = Math.max(localTs, remoteTs);
  merged.updatedAt = maxTs > 0 ? new Date(maxTs).toISOString() : new Date().toISOString();

  writeAdminOfflineVault(merged);
  return { updated: true };
}

export async function cacheOfflineAdminRecoveryCodes(codes: string[]): Promise<void> {
  try {
    const vault = readAdminOfflineVault();
    const verifiers: SaltedVerifier[] = [];
    for (const raw of codes) {
      const normalized = normalizeAuthIdentifier(raw).replace(/[^a-z0-9]/g, '');
      if (normalized.length >= 8) {
        verifiers.push(await createSaltedVerifier(normalized));
      }
    }
    vault.recoveryCodes = verifiers;
    vault.updatedAt = new Date().toISOString();
    writeAdminOfflineVault(vault);
  } catch {
    // non-fatal
  }
}

export async function verifyAndConsumeOfflineRecoveryCode(rawCode: string): Promise<{
  hasCached: boolean;
  valid: boolean;
  remainingCount: number;
}> {
  const vault = readAdminOfflineVault();
  const list = Array.isArray(vault.recoveryCodes) ? vault.recoveryCodes : [];
  if (list.length === 0) {
    return { hasCached: false, valid: false, remainingCount: 0 };
  }
  const normalized = normalizeAuthIdentifier(rawCode).replace(/[^a-z0-9]/g, '');
  if (!normalized) {
    return { hasCached: true, valid: false, remainingCount: list.length };
  }
  for (let i = 0; i < list.length; i++) {
    if (await verifySaltedSecret(normalized, list[i])) {
      const next = list.filter((_, idx) => idx !== i);
      vault.recoveryCodes = next;
      vault.updatedAt = new Date().toISOString();
      writeAdminOfflineVault(vault);
      return { hasCached: true, valid: true, remainingCount: next.length };
    }
  }
  return { hasCached: true, valid: false, remainingCount: list.length };
}

export async function verifyAdminUnifiedOffline(
  plainPassword: string,
  role?: AdminRole,
  accountId?: string,
  usernameOrEmail?: string
): Promise<{ hasCached: boolean; valid: boolean; resolvedAccountId?: string; resolvedRole?: AdminRole }> {
  const vault = readAdminOfflineVault();
  const normUser = usernameOrEmail ? normalizeAuthIdentifier(usernameOrEmail) : '';
  const mapped = normUser ? vault.usernameMap?.[normUser] : undefined;
  const effectiveAccountId = accountId || mapped?.accountId;
  const effectiveRole = role || mapped?.role;

  const isPrimarySuperAdminTarget =
    effectiveAccountId === 'admin-super-primary' ||
    (!effectiveAccountId &&
      (normUser === 'xxgssar123@gmail.com' || (!normUser && effectiveRole === 'SUPER_ADMIN')));

  const candidates: SaltedVerifier[] = [];
  if (effectiveAccountId && effectiveAccountId !== 'admin-super-primary') {
    // Sub-admin accounts MUST only authenticate with their own independent salted password
    if (vault.accountPasswords?.[effectiveAccountId]) {
      candidates.push(vault.accountPasswords[effectiveAccountId]);
    }
  } else if (isPrimarySuperAdminTarget) {
    if (vault.accountPasswords?.['admin-super-primary']) {
      candidates.push(vault.accountPasswords['admin-super-primary']);
    }
    if (vault.rolePasswords?.SUPER_ADMIN) {
      candidates.push(vault.rolePasswords.SUPER_ADMIN);
    }
    if (vault.gate) {
      candidates.push(vault.gate);
    }
  }

  if (candidates.length === 0) {
    return {
      hasCached: false,
      valid: false,
      resolvedAccountId: effectiveAccountId,
      resolvedRole: effectiveRole
    };
  }
  for (const verifier of candidates) {
    if (await verifySaltedSecret(plainPassword, verifier)) {
      return {
        hasCached: true,
        valid: true,
        resolvedAccountId: effectiveAccountId,
        resolvedRole: effectiveRole
      };
    }
  }
  return {
    hasCached: true,
    valid: false,
    resolvedAccountId: effectiveAccountId,
    resolvedRole: effectiveRole
  };
}

export function setOfflineAdminGateUnlocked(unlocked: boolean): void {
  memoryOfflineAdminGate = unlocked;
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (unlocked) {
      sessionStorage.setItem(OFFLINE_ADMIN_GATE_SS_KEY, '1');
    } else {
      sessionStorage.removeItem(OFFLINE_ADMIN_GATE_SS_KEY);
    }
  } catch {
    // ignore
  }
}

export function isOfflineAdminGateUnlocked(): boolean {
  if (memoryOfflineAdminGate) return true;
  try {
    if (typeof sessionStorage !== 'undefined') {
      return sessionStorage.getItem(OFFLINE_ADMIN_GATE_SS_KEY) === '1';
    }
  } catch {
    // ignore
  }
  return false;
}

export function clearOfflineAdminVault(): void {
  memoryOfflineAdminGate = false;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(ADMIN_OFFLINE_VAULT_KEY);
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(OFFLINE_ADMIN_GATE_SS_KEY);
    }
  } catch {
    // ignore
  }
}

export function purgeAllOfflineAuthVerifiers(): void {
  memoryOfflineAdminGate = false;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(WORKSHOP_OFFLINE_VAULT_KEY);
      localStorage.removeItem(WORKSHOP_OFFLINE_SHOPS_KEY);
      localStorage.removeItem(DEMO_OFFLINE_STATE_KEY);
      localStorage.removeItem(ADMIN_OFFLINE_VAULT_KEY);
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(OFFLINE_ADMIN_GATE_SS_KEY);
    }
  } catch {
    // ignore
  }
}

// ============================================================================
// NETWORK / TIMEOUT FETCH HELPERS
// ============================================================================

export {
  isDeviceOffline,
  fetchWithTimeout,
  withTimeout,
  coalescedCachedGet,
  invalidateCachedGet,
  isOfflineOrGatewayFailure,
} from './networkResilience';
