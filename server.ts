import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import zlib from 'zlib';
import dotenv from 'dotenv';
import {
  JsonCacheStore,
  hashScryptSecretAsync,
  verifyScryptSecretAsync,
} from './server/jsonCacheStore.ts';
import {
  getDevCacheControlHeader,
  isImmutableImageAssetPath,
  matchesIfNoneMatch,
} from './src/utils/imageCacheHelpers.ts';
import {
  FunctionCallingConfigMode,
  GoogleGenAI,
  ThinkingLevel,
  type FunctionDeclaration,
  type Part,
} from '@google/genai';
import {
  analyzeKhayatPromptRouting,
  buildConciseFallbackSystemInstruction,
  buildKhayatSystemInstruction,
  buildKhayatTools,
  buildSingleTurnFallbackContents,
  buildValidatedGeminiContents,
  executeKhayatToolCall,
  getArabicToolLabel,
  safeTruncateUnicode,
  sanitizeShopRecordsIndex,
  type AssistantAttachmentPayload,
  type AssistantFocusMode,
  type AssistantInputMessage,
  type ShopContextPayload,
  type ShopRecordsIndexPayload,
  type ValidatedExecutableAction,
} from './server/khayatAssistant.ts';
import {
  addSupportTicketReply,
  createFinanceLedgerEntry,
  createSupportTicket,
  createTelemetryMiddleware,
  getMonitoringSnapshot,
  readAlertTriageMap,
  readFinanceLedger,
  readGlobalPlatformSettings,
  readPlatformPlans,
  readSupportTickets,
  saveGlobalPlatformSettings,
  updateFinanceLedgerEntryStatus,
  updateSupportTicket,
  updateSystemErrorStatus,
  upsertAlertTriage,
  upsertPlatformPlan,
} from './server/adminControlCenter.ts';

dotenv.config();

let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiApiKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  if (cachedGeminiClient && cachedGeminiApiKey === key) {
    return cachedGeminiClient;
  }
  cachedGeminiApiKey = key;
  cachedGeminiClient = new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
  return cachedGeminiClient;
}

if (process.env.DISABLE_HMR === undefined) {
  process.env.DISABLE_HMR = 'true';
}

// Global process error handlers to prevent unhandled socket or dev tooling errors from killing the process
process.on('uncaughtException', (err: any) => {
  if (err?.code === 'EADDRINUSE' && String(err?.message || '').includes('24678')) {
    console.warn('[Ghorzah Server] Harmless HMR port conflict handled safely.');
    return;
  }
  console.error('[Ghorzah Server Uncaught Exception]:', err);
});

process.on('unhandledRejection', (reason: any) => {
  console.error('[Ghorzah Server Unhandled Rejection]:', reason);
});

function resolvePort(): number {
  // 1. Check CLI arguments (e.g., tsx server.ts --port 3000)
  const portArgIndex = process.argv.indexOf('--port');
  if (portArgIndex !== -1 && process.argv[portArgIndex + 1]) {
    const val = parseInt(process.argv[portArgIndex + 1], 10);
    if (!isNaN(val) && val > 0) return val;
  }

  // 2. Default app port in container environment
  if (process.env.DEFAULT_APP_PORT) {
    const appPort = parseInt(process.env.DEFAULT_APP_PORT, 10);
    if (!isNaN(appPort) && appPort > 0) return appPort;
  }

  // 3. Port 8080 is reserved for NGINX ingress proxy in Cloud Run / preview container;
  // Express must always bind to 3000 to avoid EADDRINUSE conflict with Nginx.
  if (process.env.PORT === '8080' || process.env.NODE_ENV !== 'production') {
    return 3000;
  }

  return Number(process.env.PORT) || 3000;
}

const app = express();
const PORT = resolvePort();

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '10mb' }));
app.use(createTelemetryMiddleware());

// Lightweight HTTP response compression (gzip/deflate) for JSON/text payloads >= 1KB
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.method === 'HEAD') return next();
  const acceptEncoding = String(req.headers['accept-encoding'] || '').toLowerCase();
  const method: 'gzip' | 'deflate' | null = acceptEncoding.includes('gzip')
    ? 'gzip'
    : acceptEncoding.includes('deflate')
      ? 'deflate'
      : null;
  if (!method) return next();

  const origJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    if (res.headersSent || res.getHeader('Content-Encoding')) {
      return origJson(body);
    }
    const contentType = String(res.getHeader('Content-Type') || '');
    if (contentType.includes('text/event-stream')) {
      return origJson(body);
    }
    try {
      const jsonStr = JSON.stringify(body);
      if (Buffer.byteLength(jsonStr, 'utf8') < 1024) {
        return origJson(body);
      }
      const rawBuf = Buffer.from(jsonStr, 'utf8');
      const compressor = method === 'gzip' ? zlib.gzip : zlib.deflate;
      compressor(rawBuf, { level: 5 }, (err, compressed) => {
        if (res.headersSent) return;
        if (err || !compressed) {
          origJson(body);
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', method);
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(compressed.length));
        res.send(compressed);
      });
      return res;
    } catch {
      return origJson(body);
    }
  }) as Response['json'];

  next();
});

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

// Global Security Headers Middleware (defense-in-depth, AI Studio iframe compatible)
app.use((req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' blob: https://apis.google.com https://www.gstatic.com https://*.gstatic.com https://accounts.google.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https://*.googleusercontent.com https://*.gstatic.com https://*.googleapis.com",
      "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://accounts.google.com wss://*.firebaseio.com",
      "frame-src 'self' https://accounts.google.com https://*.firebaseapp.com https://*.google.com",
      "frame-ancestors 'self' https://ai.studio https://*.ai.studio https://aistudio.google.com https://*.google.com https://*.googleusercontent.com https://*.usercontent.goog https://*.run.app https://*.web.app https://*.firebaseapp.com",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'"
    ].join('; ')
  );
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  if (req.path.startsWith('/api/admin/') || req.path.startsWith('/api/workshops/')) {
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('Pragma', 'no-cache');
  }
  res.removeHeader('X-Powered-By');
  next();
});

// Persistent server-side security data directory (.data/ - excluded from git)
const DATA_DIR = path.resolve(process.cwd(), '.data');
const HMAC_SECRET_FILE = path.join(DATA_DIR, 'admin-hmac-secret.key');
const REVOKED_JTIS_FILE = path.join(DATA_DIR, 'revoked-jtis.json');
const AUDIT_LOGS_FILE = path.join(DATA_DIR, 'audit-logs.json');
const SECURITY_LOGS_FILE = path.join(DATA_DIR, 'security-logs.json');
const ADMIN_SECRETS_FILE = path.join(DATA_DIR, 'admin-secrets.json');
const ADMIN_ACCOUNTS_FILE = path.join(DATA_DIR, 'admin-accounts.json');
const WORKSHOP_USERS_FILE = path.join(DATA_DIR, 'workshop-users.json');
const WORKSHOPS_FILE = path.join(DATA_DIR, 'workshops.json');
const ORDER_TRACKING_FILE = path.join(DATA_DIR, 'order-tracking.json');
const PLATFORM_ANNOUNCEMENT_FILE = path.join(DATA_DIR, 'platform-announcement.json');

try {
  fs.mkdirSync(DATA_DIR, { recursive: true });
} catch {
  // handled gracefully below
}

function getOrCreateServerHmacSecret(): string {
  if (process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.length >= 32) {
    return process.env.ADMIN_SESSION_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    console.warn(
      '[SECURITY] ADMIN_SESSION_SECRET is missing or shorter than 32 chars in production; falling back to local file/ephemeral secret. Configure ADMIN_SESSION_SECRET in environment secrets for stable, secure sessions.'
    );
  }
  try {
    if (fs.existsSync(HMAC_SECRET_FILE)) {
      const existing = fs.readFileSync(HMAC_SECRET_FILE, 'utf-8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(HMAC_SECRET_FILE, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(48).toString('hex');
  }
}

const SERVER_HMAC_SECRET = getOrCreateServerHmacSecret();

// Server-authoritative audit logs, security events & user stores
interface ServerAuditLog {
  id: string;
  timestamp: string;
  actor: string;
  actorRole: string;
  action: string;
  targetShopName: string;
  targetShopId?: string;
  details: string;
  ip: string;
  userAgent: string;
}

interface ServerSecurityLog {
  id: string;
  timestamp: string;
  type: string;
  identifier: string;
  ip: string;
  details: string;
}

type AdminRoleKey = 'SUPER_ADMIN' | 'ADMIN' | 'STAFF';
type WorkshopRoleKey = 'owner' | 'tailor' | 'receptionist' | 'accountant';

const SERVER_STAFF_PERMISSIONS_LIST = [
  'dashboard.view',
  'clients.view',
  'clients.manage',
  'orders.view_all',
  'orders.view_assigned',
  'orders.create',
  'orders.edit_status',
  'orders.assign_tailor',
  'orders.delete',
  'customizer.use',
  'inventory.view',
  'inventory.manage',
  'finance.payments',
  'finance.expenses',
  'finance.reports',
  'settings.view',
  'staff.manage',
] as const;

const SERVER_STAFF_PERMISSIONS_SET = new Set<string>(SERVER_STAFF_PERMISSIONS_LIST);

const SERVER_ROLE_DEFAULT_PERMISSIONS: Record<WorkshopRoleKey, string[]> = {
  owner: [...SERVER_STAFF_PERMISSIONS_LIST],
  receptionist: [
    'dashboard.view',
    'clients.view',
    'clients.manage',
    'orders.view_all',
    'orders.create',
    'orders.edit_status',
    'orders.assign_tailor',
    'customizer.use',
    'inventory.view',
    'finance.payments',
  ],
  tailor: [
    'orders.view_assigned',
    'orders.edit_status',
    'customizer.use',
    'inventory.view',
  ],
  accountant: [
    'dashboard.view',
    'clients.view',
    'orders.view_all',
    'finance.payments',
    'finance.expenses',
    'finance.reports',
  ],
};

function sanitizeServerStaffPermissions(raw: unknown, role: WorkshopRoleKey): string[] {
  if (role === 'owner') return [...SERVER_STAFF_PERMISSIONS_LIST];
  if (!Array.isArray(raw)) {
    return [...(SERVER_ROLE_DEFAULT_PERMISSIONS[role] || SERVER_ROLE_DEFAULT_PERMISSIONS.tailor)];
  }
  const unique = new Set<string>();
  for (const item of raw) {
    if (typeof item === 'string' && SERVER_STAFF_PERMISSIONS_SET.has(item)) {
      if (item === 'staff.manage') continue;
      unique.add(item);
    }
  }
  return Array.from(unique);
}

function normalizeServerPin(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .trim();
}

interface RoleSecretOverrides {
  passwordHash?: string;
  pinHash?: string;
  mfaKeyHash?: string;
}

interface AdminSecurityPolicy {
  maxLoginAttempts: number;
  lockoutDurationSeconds: number;
  adminSessionHours: number;
  workshopSessionHours: number;
  inactivityTimeoutMinutes: number;
  minPasswordLength: number;
  requireStrongPasswords: boolean;
  enforcePreGateLock: boolean;
}

const DEFAULT_ADMIN_SECURITY_POLICY: AdminSecurityPolicy = {
  maxLoginAttempts: 5,
  lockoutDurationSeconds: 60,
  adminSessionHours: 24,
  workshopSessionHours: 12,
  inactivityTimeoutMinutes: 15,
  minPasswordLength: 6,
  requireStrongPasswords: false,
  enforcePreGateLock: false
};

interface ServerAdminPasskey {
  id: string;
  publicKeySpkiB64: string;
  alg: number;
  adminId: string;
  role: AdminRoleKey;
  label: string;
  createdAt: string;
  lastUsedAt?: string;
  signCount?: number;
}

interface AdminSecretsStore {
  portalPasscodeHash?: string;
  gateHash?: string;
  pinHash?: string;
  requirePin?: boolean;
  mfaKeyHash?: string;
  passkeys?: ServerAdminPasskey[];
  recoveryCodeHashes?: string[];
  roles?: Partial<Record<AdminRoleKey, RoleSecretOverrides>>;
  policy?: Partial<AdminSecurityPolicy>;
  minAllowedIat?: number;
  claimedAt?: string;
  updatedAt?: string;
}

interface ServerAdminAccount {
  id: string;
  name: string;
  username: string;
  role: AdminRoleKey;
  email: string;
  phone?: string;
  passwordHash?: string;
  permissions: string[];
  isActive: boolean;
  createdAt: string;
  lastLoginAt?: string;
  passwordChangedAt?: number;
}

interface ServerWorkshopUser {
  id: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  role: WorkshopRoleKey;
  jobTitle?: string;
  permissions?: string[];
  shopId: string;
  shopName: string;
  avatar?: string;
  isActive: boolean;
  passwordHash?: string;
  pinHash?: string;
  passwordChangedAt?: number;
  googleUid?: string;
  createdAt: string;
  updatedAt?: string;
}

interface ServerShopFeatures {
  fabricCalculator: boolean;
  tailorGuide: boolean;
  thobeCustomizer: boolean;
  whatsappAlerts: boolean;
  dataExport: boolean;
  staffManagement: boolean;
}

interface ServerShopProductTypes {
  thobe: boolean;
  abaya: boolean;
  yalak: boolean;
  shirt: boolean;
  pants: boolean;
  suit: boolean;
}

interface ServerWorkshopRecord {
  id: string;
  name: string;
  ownerName?: string;
  username?: string;
  tagline?: string;
  commercialReg?: string;
  taxNumber?: string;
  city: string;
  address: string;
  phone: string;
  whatsapp?: string;
  workshopType: 'thobe';
  businessType: string;
  planId: string;
  planName?: string;
  planDurationDays?: number;
  subscriptionPeriod?: string;
  subscriptionStartDate: string;
  subscriptionEndDate: string;
  isTrial: boolean;
  autoRenew: boolean;
  isActive: boolean;
  status?: string;
  suspensionReason?: string;
  adminNotes?: string;
  maxStaffAllowed?: number;
  maxOrdersMonthly?: number | 'unlimited';
  featuresEnabled: ServerShopFeatures;
  availableProductTypes: ServerShopProductTypes;
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
  archivedBy?: string;
  archiveReason?: string;
  subscriptionHistory?: Array<{
    id: string;
    timestamp: string;
    action: string;
    actor: string;
    reason: string;
    previousPlanId?: string;
    newPlanId?: string;
    previousEndDate?: string;
    newEndDate?: string;
    daysDelta?: number;
    amountRecorded?: number;
  }>;
  lifecycleHistory?: Array<{
    id: string;
    timestamp: string;
    actor: string;
    fromStage: string;
    toStage: string;
    reason: string;
  }>;
}

const serverJsonCache = new JsonCacheStore();

function readJsonArraySafe<T>(filePath: string): T[] {
  return serverJsonCache.readArray<T>(filePath);
}

function readJsonObjectSafe<T>(filePath: string, fallback: T): T {
  return serverJsonCache.readObject<Record<string, unknown>>(
    filePath,
    (fallback && typeof fallback === 'object' ? fallback : {}) as Record<string, unknown>
  ) as T;
}

function persistJsonSafe(filePath: string, data: unknown): void {
  serverJsonCache.writeSync(filePath, data);
}

const serverAuditLogs: ServerAuditLog[] = readJsonArraySafe<ServerAuditLog>(AUDIT_LOGS_FILE);
const serverSecurityLogs: ServerSecurityLog[] = readJsonArraySafe<ServerSecurityLog>(SECURITY_LOGS_FILE);

function pushAuditLog(entry: ServerAuditLog): void {
  serverAuditLogs.unshift(entry);
  if (serverAuditLogs.length > 500) serverAuditLogs.length = 500;
  serverJsonCache.writeAsyncQueued(AUDIT_LOGS_FILE, serverAuditLogs);
}

function pushSecurityLog(entry: ServerSecurityLog): void {
  serverSecurityLogs.unshift(entry);
  if (serverSecurityLogs.length > 500) serverSecurityLogs.length = 500;
  serverJsonCache.writeAsyncQueued(SECURITY_LOGS_FILE, serverSecurityLogs);
}

// Bounded In-Memory API Rate Limiter & Auth Lockout Store
interface RateLimitRecord {
  count: number;
  resetTime: number;
}
const MAX_RATE_LIMIT_KEYS = 10000;
const apiRateLimitMap = new Map<string, RateLimitRecord>();

interface LockoutRecord {
  attempts: number;
  lockedUntil: number;
  lastAttemptAt: number;
}
const MAX_LOCKOUT_KEYS = 10000;
const serverLockoutMap = new Map<string, LockoutRecord>();

// Revoked token JTIs -> expiresAtMs (persisted to .data so logouts survive server restarts)
const revokedJtis = new Map<string, number>();

function loadPersistedRevokedJtis(): void {
  const now = Date.now();
  const stored = readJsonObjectSafe<Record<string, number>>(REVOKED_JTIS_FILE, {});
  let loaded = 0;
  for (const [jti, exp] of Object.entries(stored)) {
    if (typeof exp === 'number' && exp > now && loaded < 20000) {
      revokedJtis.set(jti, exp);
      loaded++;
    }
  }
}

function persistRevokedJtisAsync(): void {
  const now = Date.now();
  const out: Record<string, number> = {};
  for (const [jti, exp] of revokedJtis.entries()) {
    if (exp > now) out[jti] = exp;
  }
  serverJsonCache.writeAsyncQueued(REVOKED_JTIS_FILE, out);
}

loadPersistedRevokedJtis();

function pruneTimedMaps(): void {
  const now = Date.now();
  for (const [k, v] of apiRateLimitMap.entries()) {
    if (now > v.resetTime) apiRateLimitMap.delete(k);
  }
  for (const [k, v] of serverLockoutMap.entries()) {
    if (now > v.lockedUntil && now - v.lastAttemptAt > 15 * 60 * 1000) {
      serverLockoutMap.delete(k);
    }
  }
  let revokedPruned = false;
  for (const [jti, exp] of revokedJtis.entries()) {
    if (now > exp) {
      revokedJtis.delete(jti);
      revokedPruned = true;
    }
  }
  if (revokedPruned) {
    persistRevokedJtisAsync();
  }
}

const pruneTimer = setInterval(pruneTimedMaps, 5 * 60 * 1000);
pruneTimer.unref?.();

function revokeJti(jti: string | undefined, expMs: number): void {
  if (!jti) return;
  if (revokedJtis.size >= 20000) {
    pruneTimedMaps();
    if (revokedJtis.size >= 20000) {
      const oldest = revokedJtis.keys().next().value;
      if (oldest) revokedJtis.delete(oldest);
    }
  }
  revokedJtis.set(jti, expMs);
  persistRevokedJtisAsync();
}

function getEffectiveSecurityPolicy(): AdminSecurityPolicy {
  const store = readJsonObjectSafe<AdminSecretsStore>(ADMIN_SECRETS_FILE, {});
  const p = store.policy || {};
  const clamp = (val: unknown, allowed: number[], fallback: number) =>
    typeof val === 'number' && allowed.includes(val) ? val : fallback;
  return {
    maxLoginAttempts: clamp(p.maxLoginAttempts, [3, 5, 8, 10], DEFAULT_ADMIN_SECURITY_POLICY.maxLoginAttempts),
    lockoutDurationSeconds: clamp(p.lockoutDurationSeconds, [60, 300, 900, 1800], DEFAULT_ADMIN_SECURITY_POLICY.lockoutDurationSeconds),
    adminSessionHours: clamp(p.adminSessionHours, [4, 8, 12, 24], DEFAULT_ADMIN_SECURITY_POLICY.adminSessionHours),
    workshopSessionHours: clamp(p.workshopSessionHours, [4, 8, 12, 24], DEFAULT_ADMIN_SECURITY_POLICY.workshopSessionHours),
    inactivityTimeoutMinutes: clamp(p.inactivityTimeoutMinutes, [0, 15, 30, 60, 120], DEFAULT_ADMIN_SECURITY_POLICY.inactivityTimeoutMinutes),
    minPasswordLength: clamp(p.minPasswordLength, [4, 6, 8, 10], DEFAULT_ADMIN_SECURITY_POLICY.minPasswordLength),
    requireStrongPasswords: typeof p.requireStrongPasswords === 'boolean' ? p.requireStrongPasswords : DEFAULT_ADMIN_SECURITY_POLICY.requireStrongPasswords,
    enforcePreGateLock: typeof p.enforcePreGateLock === 'boolean' ? p.enforcePreGateLock : DEFAULT_ADMIN_SECURITY_POLICY.enforcePreGateLock
  };
}

function validatePasswordAgainstPolicy(plain: string): { ok: boolean; error?: string } {
  const policy = getEffectiveSecurityPolicy();
  if (plain.length < policy.minPasswordLength) {
    return {
      ok: false,
      error: `كلمة المرور يجب أن لا تقل عن ${policy.minPasswordLength} خانات وفق سياسة الأمان الحالية.`
    };
  }
  if (policy.requireStrongPasswords) {
    const hasLetter = /[A-Za-z]/.test(plain);
    const hasDigit = /\d/.test(plain);
    if (!hasLetter || !hasDigit) {
      return {
        ok: false,
        error: 'سياسة الأمان المفعّلة تتطلب أن تحتوي كلمة المرور على حروف إنجليزية وأرقام معاً.'
      };
    }
  }
  return { ok: true };
}

function getLockoutState(scope: string, ip: string): { isLocked: boolean; remainingSeconds: number } {
  const key = `${scope}:${ip}`;
  const rec = serverLockoutMap.get(key);
  if (!rec) return { isLocked: false, remainingSeconds: 0 };
  const now = Date.now();
  if (rec.lockedUntil > now) {
    return { isLocked: true, remainingSeconds: Math.ceil((rec.lockedUntil - now) / 1000) };
  }
  return { isLocked: false, remainingSeconds: 0 };
}

function recordServerFailedAttempt(scope: string, ip: string): { isLocked: boolean; remainingSeconds: number; remainingAttempts: number } {
  const policy = getEffectiveSecurityPolicy();
  const maxAttempts = policy.maxLoginAttempts;
  const lockDurationSec = policy.lockoutDurationSeconds;
  const now = Date.now();
  const key = `${scope}:${ip}`;
  if (!serverLockoutMap.has(key) && serverLockoutMap.size >= MAX_LOCKOUT_KEYS) {
    pruneTimedMaps();
    if (serverLockoutMap.size >= MAX_LOCKOUT_KEYS) {
      const oldest = serverLockoutMap.keys().next().value;
      if (oldest) serverLockoutMap.delete(oldest);
    }
  }
  const existing = serverLockoutMap.get(key);
  const attempts = (existing && now - existing.lastAttemptAt < 10 * 60 * 1000 ? existing.attempts : 0) + 1;
  if (attempts >= maxAttempts) {
    const lockedUntil = now + lockDurationSec * 1000;
    serverLockoutMap.set(key, { attempts: 0, lockedUntil, lastAttemptAt: now });
    return { isLocked: true, remainingSeconds: lockDurationSec, remainingAttempts: 0 };
  }
  serverLockoutMap.set(key, { attempts, lockedUntil: 0, lastAttemptAt: now });
  return { isLocked: false, remainingSeconds: 0, remainingAttempts: Math.max(0, maxAttempts - attempts) };
}

function clearServerFailedAttempts(scope: string, ip: string): void {
  serverLockoutMap.delete(`${scope}:${ip}`);
}

function apiRateLimiter(maxRequests = 120, windowMs = 60 * 1000) {
  return (req: Request, res: Response, next: NextFunction) => {
    const clientIp = `${req.path}:${getClientIp(req)}`;
    const now = Date.now();
    const record = apiRateLimitMap.get(clientIp);

    if (!record || now > record.resetTime) {
      if (!record && apiRateLimitMap.size >= MAX_RATE_LIMIT_KEYS) {
        pruneTimedMaps();
        if (apiRateLimitMap.size >= MAX_RATE_LIMIT_KEYS) {
          const oldest = apiRateLimitMap.keys().next().value;
          if (oldest) apiRateLimitMap.delete(oldest);
        }
      }
      apiRateLimitMap.set(clientIp, { count: 1, resetTime: now + windowMs });
      return next();
    }

    record.count++;
    if (record.count > maxRequests) {
      return res.status(429).json({
        success: false,
        error: 'تم تجاوز الحد الأقصى للطلبات المسموحة، يرجى الانتظار قليلاً والمحاولة لاحقاً.',
        code: 'TOO_MANY_REQUESTS'
      });
    }

    next();
  };
}

// Input text sanitization against Stored XSS and malicious script tags
function sanitizeSecurityText(input: unknown, maxLength = 500): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/[<>'"]/g, '')
    .trim()
    .slice(0, maxLength);
}

// Role definitions and granular 16-permission RBAC on server
const ROLE_HIERARCHY: Record<string, number> = {
  STAFF: 1,
  ADMIN: 2,
  SUPER_ADMIN: 3
};

const ALL_SERVER_ADMIN_PERMISSIONS: string[] = [
  'VIEW_WORKSHOPS',
  'EDIT_WORKSHOPS',
  'ARCHIVE_WORKSHOPS',
  'DELETE_WORKSHOPS',
  'MANAGE_SHOP_FEATURES',
  'MANAGE_PRODUCT_TYPES',
  'SIMULATE_WORKSHOP',
  'VIEW_USERS',
  'EDIT_USERS',
  'MANAGE_SUBSCRIPTIONS',
  'MANAGE_FINANCE',
  'MANAGE_SUPPORT',
  'VIEW_MONITORING',
  'VIEW_ORDERS',
  'MANAGE_ANNOUNCEMENTS',
  'MANAGE_SETTINGS',
  'VIEW_LOGS',
  'EXPORT_BACKUPS',
  'MANAGE_ADMINS',
  'PURGE_PLATFORM'
];

const ROLE_PERMISSIONS: Record<string, string[]> = {
  STAFF: ['VIEW_WORKSHOPS', 'VIEW_USERS', 'VIEW_ORDERS', 'VIEW_LOGS', 'VIEW_MONITORING'],
  ADMIN: [
    'VIEW_WORKSHOPS',
    'VIEW_USERS',
    'VIEW_ORDERS',
    'VIEW_LOGS',
    'VIEW_MONITORING',
    'EDIT_WORKSHOPS',
    'ARCHIVE_WORKSHOPS',
    'MANAGE_SHOP_FEATURES',
    'SIMULATE_WORKSHOP',
    'EDIT_USERS',
    'MANAGE_SUBSCRIPTIONS',
    'MANAGE_FINANCE',
    'MANAGE_SUPPORT',
    'MANAGE_ANNOUNCEMENTS',
    'MANAGE_SETTINGS',
    'EXPORT_BACKUPS'
  ],
  SUPER_ADMIN: [...ALL_SERVER_ADMIN_PERMISSIONS]
};

function sanitizeServerAdminPermissions(raw: unknown, role: AdminRoleKey): string[] {
  if (role === 'SUPER_ADMIN') {
    return [...ALL_SERVER_ADMIN_PERMISSIONS];
  }
  if (!Array.isArray(raw)) {
    return [...(ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS.STAFF)];
  }
  const valid = raw.filter(
    (p): p is string => typeof p === 'string' && ALL_SERVER_ADMIN_PERMISSIONS.includes(p)
  );
  return Array.from(new Set(valid));
}

const SUPER_ADMIN_PRIMARY_EMAIL = 'xxgssar123@gmail.com';

const DEFAULT_SERVER_ADMIN_ACCOUNTS: ServerAdminAccount[] = [
  {
    id: 'admin-super-primary',
    name: 'المدير العام الأعلى',
    username: SUPER_ADMIN_PRIMARY_EMAIL,
    role: 'SUPER_ADMIN',
    email: SUPER_ADMIN_PRIMARY_EMAIL,
    phone: '',
    permissions: [...ROLE_PERMISSIONS.SUPER_ADMIN],
    isActive: true,
    createdAt: '2026-01-01'
  }
];

function readServerAdminAccounts(): ServerAdminAccount[] {
  const envMasterUsername = normalizeDigitsServer(process.env.ADMIN_MASTER_USERNAME?.trim() || '').toLowerCase();
  const stored = readJsonArraySafe<ServerAdminAccount>(ADMIN_ACCOUNTS_FILE);
  const source =
    stored.length === 0
      ? DEFAULT_SERVER_ADMIN_ACCOUNTS.map((a) => ({ ...a, permissions: [...a.permissions] }))
      : stored;
  if (stored.length === 0) {
    persistJsonSafe(ADMIN_ACCOUNTS_FILE, source);
  }
  return source.map((a) => {
    const role: AdminRoleKey =
      a.role === 'SUPER_ADMIN' || a.role === 'ADMIN' || a.role === 'STAFF' ? a.role : 'STAFF';
    const isLegacyPrimarySeed =
      a.id === 'admin-super-primary' &&
      (a.email?.toLowerCase() === 'superadmin@tailor.sa' || a.username?.toLowerCase() === 'superadmin');
    const resolvedEmail = isLegacyPrimarySeed ? SUPER_ADMIN_PRIMARY_EMAIL : (a.email || '').toLowerCase();
    const resolvedUsername =
      a.id === 'admin-super-primary'
        ? envMasterUsername || (isLegacyPrimarySeed ? SUPER_ADMIN_PRIMARY_EMAIL : a.username)
        : a.username;
    return {
      ...a,
      username: resolvedUsername,
      email: resolvedEmail,
      role,
      isActive: a.isActive !== false,
      permissions: sanitizeServerAdminPermissions(a.permissions, role)
    };
  });
}

function writeServerAdminAccounts(accounts: ServerAdminAccount[]): void {
  persistJsonSafe(ADMIN_ACCOUNTS_FILE, accounts);
}

function sanitizeServerAdminAccountOutput(acc: ServerAdminAccount) {
  return {
    id: acc.id,
    name: acc.name,
    username: acc.username,
    role: acc.role,
    email: acc.email,
    phone: acc.phone || '',
    hasCustomPassword: Boolean(acc.passwordHash),
    permissions: sanitizeServerAdminPermissions(acc.permissions, acc.role),
    isActive: acc.isActive !== false,
    createdAt: acc.createdAt,
    lastLoginAt: acc.lastLoginAt
  };
}

// Memory-hard scrypt password & PIN hashing + constant-time verification
function hashScryptSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyScryptSecret(plain: string, stored?: string | null): boolean {
  if (!plain || !stored || typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  try {
    const expectedBuf = Buffer.from(hexHash, 'hex');
    const actualBuf = crypto.scryptSync(plain, salt, expectedBuf.length);
    return expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
  } catch {
    return false;
  }
}

function timingSafeComparePlain(input: string, target: string | undefined): boolean {
  if (!input || !target) return false;
  const h1 = crypto.createHash('sha256').update(input).digest();
  const h2 = crypto.createHash('sha256').update(target).digest();
  return crypto.timingSafeEqual(h1, h2);
}

function readAdminSecrets(): AdminSecretsStore {
  return readJsonObjectSafe<AdminSecretsStore>(ADMIN_SECRETS_FILE, {});
}

function writeAdminSecrets(store: AdminSecretsStore): void {
  persistJsonSafe(ADMIN_SECRETS_FILE, store);
}

function normalizeDigitsServer(value: string): string {
  return value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function getEnvAdminSecrets() {
  // Admin credentials are managed via the hashed bootstrap store (.data/admin-secrets.json)
  // and synced Firestore vault rather than legacy env overrides that lock out password setup
  // or force unwanted PIN/MFA prompts.
  return {
    masterUsername: normalizeDigitsServer(process.env.ADMIN_MASTER_USERNAME?.trim() || '').toLowerCase(),
    gatePasscode: '',
    masterPassword: '',
    securityPin: '',
    mfaKey: ''
  };
}

function isAdminConfigured(): boolean {
  const store = readAdminSecrets();
  const env = getEnvAdminSecrets();
  return Boolean(
    store.gateHash ||
    store.roles?.SUPER_ADMIN?.passwordHash ||
    env.masterPassword
  );
}

function isPinRequired(): boolean {
  const store = readAdminSecrets();
  const env = getEnvAdminSecrets();
  if (env.securityPin) return true;
  if (store.claimedAt || store.gateHash || typeof store.requirePin === 'boolean') {
    return store.requirePin === true && Boolean(store.pinHash || store.roles?.SUPER_ADMIN?.pinHash);
  }
  return store.requirePin === true && Boolean(store.pinHash);
}

function verifyMasterGatePassword(plain: string): boolean {
  const clean = plain.trim();
  if (!clean) return false;
  const env = getEnvAdminSecrets();
  if (env.masterPassword) return timingSafeComparePlain(clean, env.masterPassword);
  const store = readAdminSecrets();
  if (store.gateHash) return verifyScryptSecret(clean, store.gateHash);
  if (store.roles?.SUPER_ADMIN?.passwordHash) {
    return verifyScryptSecret(clean, store.roles.SUPER_ADMIN.passwordHash);
  }
  return false;
}

function verifyPortalPreGatePasscode(plain: string): boolean {
  const clean = plain.trim();
  if (!clean) return false;
  const env = getEnvAdminSecrets();
  if (env.gatePasscode) return timingSafeComparePlain(clean, env.gatePasscode);
  const store = readAdminSecrets();
  if (store.portalPasscodeHash) return verifyScryptSecret(clean, store.portalPasscodeHash);
  // Fallback to master admin password if no separate pre-gate passcode was set
  return verifyMasterGatePassword(clean);
}

function verifyAdminPinForRole(plain: string, role?: AdminRoleKey): boolean {
  const clean = normalizeDigitsServer(plain.trim());
  if (!clean) return false;
  const env = getEnvAdminSecrets();
  if (env.securityPin) return timingSafeComparePlain(clean, env.securityPin);
  const store = readAdminSecrets();
  if (role && store.roles?.[role]?.pinHash) {
    return verifyScryptSecret(clean, store.roles[role]?.pinHash);
  }
  if (store.pinHash) return verifyScryptSecret(clean, store.pinHash);
  return false;
}

function verifyRolePasswordSecret(plain: string, role: AdminRoleKey): boolean {
  const clean = plain.trim();
  if (!clean) return false;
  const env = getEnvAdminSecrets();
  if (role === 'SUPER_ADMIN' && env.masterPassword) {
    return timingSafeComparePlain(clean, env.masterPassword);
  }
  const store = readAdminSecrets();
  if (store.roles?.[role]?.passwordHash) {
    return verifyScryptSecret(clean, store.roles[role]?.passwordHash);
  }
  if (role === 'SUPER_ADMIN') {
    return verifyMasterGatePassword(clean);
  }
  return false;
}

function verifyRoleMfaKeySecret(plain: string, role: AdminRoleKey): boolean {
  const clean = plain.trim().toUpperCase();
  if (!clean) return false;
  const env = getEnvAdminSecrets();
  if (env.mfaKey) return timingSafeComparePlain(clean, env.mfaKey.toUpperCase());
  const store = readAdminSecrets();
  if (store.roles?.[role]?.mfaKeyHash) {
    return verifyScryptSecret(clean, store.roles[role]?.mfaKeyHash);
  }
  if (store.mfaKeyHash) return verifyScryptSecret(clean, store.mfaKeyHash);
  return false;
}

async function verifyMasterGatePasswordAsync(plain: string): Promise<boolean> {
  const clean = plain.trim();
  if (!clean) return false;
  const env = getEnvAdminSecrets();
  if (env.masterPassword) return timingSafeComparePlain(clean, env.masterPassword);
  const store = readAdminSecrets();
  if (store.gateHash) return verifyScryptSecretAsync(clean, store.gateHash);
  if (store.roles?.SUPER_ADMIN?.passwordHash) {
    return verifyScryptSecretAsync(clean, store.roles.SUPER_ADMIN.passwordHash);
  }
  return false;
}

async function verifyPortalPreGatePasscodeAsync(plain: string): Promise<boolean> {
  const clean = plain.trim();
  if (!clean) return false;
  const env = getEnvAdminSecrets();
  if (env.gatePasscode) return timingSafeComparePlain(clean, env.gatePasscode);
  const store = readAdminSecrets();
  if (store.portalPasscodeHash) return verifyScryptSecretAsync(clean, store.portalPasscodeHash);
  return verifyMasterGatePasswordAsync(clean);
}

async function verifyAdminPinForRoleAsync(plain: string, role?: AdminRoleKey): Promise<boolean> {
  const clean = normalizeDigitsServer(plain.trim());
  if (!clean) return false;
  const env = getEnvAdminSecrets();
  if (env.securityPin) return timingSafeComparePlain(clean, env.securityPin);
  const store = readAdminSecrets();
  if (role && store.roles?.[role]?.pinHash) {
    return verifyScryptSecretAsync(clean, store.roles[role]?.pinHash);
  }
  if (store.pinHash) return verifyScryptSecretAsync(clean, store.pinHash);
  return false;
}

async function verifyRolePasswordSecretAsync(plain: string, role: AdminRoleKey): Promise<boolean> {
  const clean = plain.trim();
  if (!clean) return false;
  const env = getEnvAdminSecrets();
  if (role === 'SUPER_ADMIN' && env.masterPassword) {
    return timingSafeComparePlain(clean, env.masterPassword);
  }
  const store = readAdminSecrets();
  if (store.roles?.[role]?.passwordHash) {
    return verifyScryptSecretAsync(clean, store.roles[role]?.passwordHash);
  }
  if (role === 'SUPER_ADMIN') {
    return verifyMasterGatePasswordAsync(clean);
  }
  return false;
}

async function verifyRoleMfaKeySecretAsync(plain: string, role: AdminRoleKey): Promise<boolean> {
  const clean = plain.trim().toUpperCase();
  if (!clean) return false;
  const env = getEnvAdminSecrets();
  if (env.mfaKey) return timingSafeComparePlain(clean, env.mfaKey.toUpperCase());
  const store = readAdminSecrets();
  if (store.roles?.[role]?.mfaKeyHash) {
    return verifyScryptSecretAsync(clean, store.roles[role]?.mfaKeyHash);
  }
  if (store.mfaKeyHash) return verifyScryptSecretAsync(clean, store.mfaKeyHash);
  return false;
}

function signStructuredToken(prefix: 'TK_GATE_' | 'TK_SRV_' | 'TK_WKS_', payloadObj: Record<string, unknown>): string {
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const hmacHex = crypto
    .createHmac('sha256', SERVER_HMAC_SECRET)
    .update(`${prefix}${payloadB64}`)
    .digest('hex');
  return `${prefix}${payloadB64}.${hmacHex}`;
}

function verifyStructuredToken<T extends { jti?: string; exp?: number }>(
  rawToken: string | undefined,
  expectedPrefix: 'TK_GATE_' | 'TK_SRV_' | 'TK_WKS_'
): { valid: boolean; payload?: T; error?: string } {
  if (!rawToken || typeof rawToken !== 'string') {
    return { valid: false, error: 'رمز الجلسة مفقود' };
  }
  const clean = rawToken.replace(/^Bearer\s+/i, '').trim();
  if (!clean.startsWith(expectedPrefix)) {
    return { valid: false, error: 'رمز الجلسة غير موثق من الخادم' };
  }
  const body = clean.slice(expectedPrefix.length);
  const dotIdx = body.lastIndexOf('.');
  if (dotIdx <= 0) {
    return { valid: false, error: 'بنية رمز الجلسة غير مكتملة' };
  }
  const payloadB64 = body.slice(0, dotIdx);
  const providedHmac = body.slice(dotIdx + 1);
  if (!/^[a-f0-9]{64}$/i.test(providedHmac)) {
    return { valid: false, error: 'توقيع الجلسة غير صالح' };
  }

  const expectedHmac = crypto
    .createHmac('sha256', SERVER_HMAC_SECRET)
    .update(`${expectedPrefix}${payloadB64}`)
    .digest('hex');

  const providedBuf = Buffer.from(providedHmac.toLowerCase(), 'hex');
  const expectedBuf = Buffer.from(expectedHmac, 'hex');
  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return { valid: false, error: 'توقيع الجلسة غير مطابق' };
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as T;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.exp !== 'number') {
      return { valid: false, error: 'محتوى الجلسة غير صالح' };
    }
    if (Date.now() > parsed.exp || parsed.exp - Date.now() > 24 * 60 * 60 * 1000) {
      return { valid: false, error: 'انتهت صلاحية الجلسة أو غير صالحة' };
    }
    if (parsed.jti && revokedJtis.has(parsed.jti)) {
      return { valid: false, error: 'تم إبطال هذا الرمز مسبقاً' };
    }
    return { valid: true, payload: parsed };
  } catch {
    return { valid: false, error: 'تعذر قراءة رمز الجلسة' };
  }
}

interface VerifiedAdminPayload {
  jti: string;
  role: AdminRoleKey;
  id: string;
  permissions?: string[];
  iat: number;
  exp: number;
}

interface VerifiedGatePayload {
  jti: string;
  scope: 'admin_gate';
  iat: number;
  exp: number;
}

interface VerifiedWorkshopPayload {
  jti: string;
  userId: string;
  shopId: string;
  role: WorkshopRoleKey;
  permissions?: string[];
  email?: string;
  name?: string;
  isSimulation?: boolean;
  simulationMode?: 'readonly' | 'authorized_support';
  simulationReason?: string;
  impersonatorId?: string;
  isDemo?: boolean;
  isStressTest?: boolean;
  iat: number;
  exp: number;
}

function resolveEffectiveAdminContext(
  payload: VerifiedAdminPayload
): { active: boolean; role: AdminRoleKey; permissions: string[]; account?: ServerAdminAccount } {
  const accounts = readServerAdminAccounts();
  const syntheticGateIds = new Set(['admin-super_admin', 'admin-admin', 'admin-staff']);
  const exactMatch = accounts.find((a) => a.id === payload.id);
  if (!exactMatch && !syntheticGateIds.has(payload.id)) {
    return { active: false, role: payload.role, permissions: [] };
  }
  const matched =
    exactMatch ||
    accounts.find((a) => a.role === payload.role && a.isActive !== false);

  if (matched && matched.isActive === false) {
    return { active: false, role: payload.role, permissions: [] };
  }

  const resolvedRole: AdminRoleKey = matched ? matched.role : payload.role;
  const permissions = matched
    ? sanitizeServerAdminPermissions(matched.permissions, resolvedRole)
    : sanitizeServerAdminPermissions(payload.permissions, resolvedRole);

  return {
    active: true,
    role: resolvedRole,
    permissions,
    account: matched
  };
}

function verifyAdminToken(token: string | undefined): {
  valid: boolean;
  role?: AdminRoleKey;
  id?: string;
  permissions?: string[];
  jti?: string;
  iat?: number;
  exp?: number;
  error?: string;
} {
  const res = verifyStructuredToken<VerifiedAdminPayload>(token, 'TK_SRV_');
  if (!res.valid || !res.payload) return { valid: false, error: res.error };
  if (!ROLE_HIERARCHY[res.payload.role]) {
    return { valid: false, error: 'الدور الإداري في الرمز غير معروف' };
  }
  const store = readAdminSecrets();
  if (typeof store.minAllowedIat === 'number' && res.payload.iat < store.minAllowedIat) {
    return { valid: false, error: 'تم إنهاء الجلسة من لوحة الأمان المركزية. يرجى إعادة تسجيل الدخول.' };
  }
  const ctx = resolveEffectiveAdminContext(res.payload);
  if (!ctx.active) {
    return { valid: false, error: 'تم تعطيل هذا الحساب الإداري' };
  }
  if (typeof ctx.account?.passwordChangedAt === 'number' && res.payload.iat < ctx.account.passwordChangedAt) {
    return { valid: false, error: 'تم تغيير كلمة مرور الحساب الإداري. يرجى إعادة تسجيل الدخول.' };
  }
  return {
    valid: true,
    role: ctx.role,
    id: res.payload.id,
    permissions: ctx.permissions,
    jti: res.payload.jti,
    iat: res.payload.iat,
    exp: res.payload.exp
  };
}

function isWorkshopSubscriptionExpired(shop: ServerWorkshopRecord | undefined): boolean {
  if (!shop) return false;
  if (shop.id === DEMO_WORKSHOP_ID || shop.id === STRESS_WORKSHOP_ID) return false;
  const rawEnd = typeof shop.subscriptionEndDate === 'string' ? shop.subscriptionEndDate.trim() : '';
  if (!rawEnd || !/^\d{4}-\d{2}-\d{2}/.test(rawEnd)) return false;
  const endDay = rawEnd.slice(0, 10);
  const endMs = Date.parse(`${endDay}T23:59:59+03:00`);
  if (!Number.isFinite(endMs)) return false;
  return Date.now() > endMs;
}

function verifyWorkshopToken(token: string | undefined): { valid: boolean; user?: VerifiedWorkshopPayload; error?: string } {
  const res = verifyStructuredToken<VerifiedWorkshopPayload>(token, 'TK_WKS_');
  if (!res.valid || !res.payload) return { valid: false, error: res.error };
  if (!res.payload.shopId || !res.payload.userId) {
    return { valid: false, error: 'بيانات المشغل مفقودة في الرمز' };
  }
  const role = res.payload.role;
  if (role !== 'owner' && role !== 'tailor' && role !== 'receptionist' && role !== 'accountant') {
    return { valid: false, error: 'دور المشغل غير صالح' };
  }

  const liveShop = readWorkshopsRegistry().find((s) => s.id === res.payload!.shopId);

  if (!res.payload.isSimulation) {
    const liveUsers = readWorkshopUsers();
    const liveUser = liveUsers.find((u) => u.id === res.payload!.userId);
    if (!liveUser) {
      return { valid: false, error: 'تم حذف حساب المستخدم أو سحب صلاحيته' };
    }
    if (liveUser.isActive === false) {
      return { valid: false, error: 'تم إيقاف هذا الحساب مؤقتاً' };
    }
    if (liveUser.shopId !== res.payload.shopId) {
      return { valid: false, error: 'تم تغيير ارتباط الحساب بالمشغل' };
    }
    if (typeof liveUser.passwordChangedAt === 'number' && res.payload.iat < liveUser.passwordChangedAt) {
      return { valid: false, error: 'تم تغيير كلمة المرور أو رمز الدخول. يرجى إعادة تسجيل الدخول.' };
    }
    if (liveShop && liveShop.archivedAt) {
      return { valid: false, error: 'تم أرشفة هذا المشغل من إدارة المنصة. يرجى التواصل مع الإدارة للاستعادة.' };
    }
    if (liveShop && liveShop.isActive === false) {
      return { valid: false, error: 'تم تعليق هذا المشغل من إدارة المنصة' };
    }
    if (isWorkshopSubscriptionExpired(liveShop)) {
      return { valid: false, error: 'انتهت صلاحية اشتراك المشغل. يرجى التجديد للمتابعة.' };
    }
    return {
      valid: true,
      user: {
        ...res.payload,
        role: liveUser.role,
        permissions: sanitizeServerStaffPermissions(liveUser.permissions, liveUser.role),
        name: liveUser.name,
        email: liveUser.email
      }
    };
  }

  // Simulation tokens still verify that admin sessions weren't globally revoked and the target workshop still exists
  const adminSecrets = readAdminSecrets();
  if (typeof adminSecrets.minAllowedIat === 'number' && res.payload.iat < adminSecrets.minAllowedIat) {
    return { valid: false, error: 'تم إنهاء جلسة المحاكاة من لوحة الأمان المركزية.' };
  }
  if (!liveShop) {
    return { valid: false, error: 'المشغل المستهدف للمحاكاة لم يعد موجوداً.' };
  }

  return { valid: true, user: res.payload };
}

// Server Middleware: Require Verified Admin Session + Live Granular RBAC Permission
function requireAdminRole(minRole: AdminRoleKey, requiredPermission?: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    const verification = verifyAdminToken(authHeader);

    if (!verification.valid || !verification.role) {
      pushSecurityLog({
        id: `sec-rej-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        timestamp: new Date().toISOString(),
        type: 'unauthorized_admin_api_attempt',
        identifier: getClientIp(req),
        ip: getClientIp(req),
        details: `رفض وصول للواجهة الإدارية (${req.method} ${req.path}): ${verification.error || 'غير مصرح'}`
      });
      res.status(401).json({
        success: false,
        error: verification.error || 'جلسة الإدارة غير صالحة أو منتهية الصلاحية',
        code: 'ADMIN_UNAUTHORIZED'
      });
      return;
    }

    const roleLevel = ROLE_HIERARCHY[verification.role] || 0;
    const requiredLevel = ROLE_HIERARCHY[minRole] || 0;
    if (roleLevel < requiredLevel) {
      res.status(403).json({
        success: false,
        error: `غير مصرح: هذه العملية تتطلب مستوى (${minRole})، ودورك الحالي (${verification.role})`,
        code: 'INSUFFICIENT_ROLE'
      });
      return;
    }

    if (requiredPermission) {
      const effectivePerms = verification.permissions || ROLE_PERMISSIONS[verification.role] || [];
      if (verification.role !== 'SUPER_ADMIN' && !effectivePerms.includes(requiredPermission)) {
        res.status(403).json({
          success: false,
          error: `غير مصرح: حسابك يفتقر للإذن الإداري (${requiredPermission})`,
          code: 'MISSING_PERMISSION'
        });
        return;
      }
    }

    (req as any).adminUser = verification;
    next();
  };
}

const DEMO_WORKSHOP_ID = 'shop-demo-1';
const DEMO_WORKSHOP_USER_ID = 'usr-demo-alwessam';
const DEMO_WORKSHOP_USERNAME = 'alwessam';
const DEMO_WORKSHOP_NAME = 'مشغل الوسام الملكي للخياطة الرجالية';
const DEMO_WORKSHOP_OWNER = 'فهد بن عبد العزيز السديري';
const DEMO_WORKSHOP_PHONE = '0554123890';
const DEMO_WORKSHOP_EMAIL = 'alwessam@tailor.sa';

function getEnvDemoWorkshopPassword(): string {
  return process.env.DEMO_WORKSHOP_PASSWORD?.trim() || '';
}

function buildPersistentDemoWorkshopRecord(existing?: ServerWorkshopRecord | null): ServerWorkshopRecord {
  const oneYearFromNow = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const currentEnd = existing?.subscriptionEndDate || '';
  const resolvedEnd = currentEnd && currentEnd > new Date().toISOString().slice(0, 10) ? currentEnd : oneYearFromNow;
  return createDefaultWorkshopRecord(DEMO_WORKSHOP_ID, {
    ...(existing || {}),
    name: existing?.name || DEMO_WORKSHOP_NAME,
    ownerName: existing?.ownerName || DEMO_WORKSHOP_OWNER,
    username: existing?.username || DEMO_WORKSHOP_USERNAME,
    tagline: existing?.tagline || 'فخامة الثوب السعودي وأرقى الأقمشة الإنجليزية واليابانية',
    commercialReg: existing?.commercialReg || '1010482910',
    taxNumber: existing?.taxNumber || '300192837400003',
    city: existing?.city || 'الرياض',
    address: existing?.address || 'حي العليا - طريق الملك فهد - مجمع الرداء التجاري',
    phone: existing?.phone || DEMO_WORKSHOP_PHONE,
    whatsapp: existing?.whatsapp || DEMO_WORKSHOP_PHONE,
    businessType: existing?.businessType || 'thobe',
    planId: existing?.planId || 'enterprise',
    planName: existing?.planName || 'باقة الفروع والمصانع',
    planDurationDays: existing?.planDurationDays || 365,
    subscriptionPeriod: existing?.subscriptionPeriod || 'yearly',
    subscriptionStartDate: existing?.subscriptionStartDate || new Date().toISOString().slice(0, 10),
    subscriptionEndDate: resolvedEnd,
    isTrial: false,
    autoRenew: true,
    isActive: existing?.isActive !== false,
    adminNotes: existing?.adminNotes || 'المشغل التجريبي الثابت للمنصة (متاح للتجربة المباشرة بعد كل ريميكس).'
  });
}

function ensureDemoWorkshopUserInList(users: ServerWorkshopUser[]): { users: ServerWorkshopUser[]; changed: boolean } {
  const existingIdx = users.findIndex(
    (u) => u.id === DEMO_WORKSHOP_USER_ID || u.username.toLowerCase() === DEMO_WORKSHOP_USERNAME
  );
  if (existingIdx >= 0) {
    return { users, changed: false };
  }
  const nowIso = new Date().toISOString();
  const envPass = getEnvDemoWorkshopPassword();
  const demoUser: ServerWorkshopUser = {
    id: DEMO_WORKSHOP_USER_ID,
    name: DEMO_WORKSHOP_OWNER,
    username: DEMO_WORKSHOP_USERNAME,
    email: DEMO_WORKSHOP_EMAIL,
    phone: DEMO_WORKSHOP_PHONE,
    role: 'owner',
    shopId: DEMO_WORKSHOP_ID,
    shopName: DEMO_WORKSHOP_NAME,
    avatar: '',
    isActive: true,
    ...(envPass ? { passwordHash: hashScryptSecret(envPass) } : {}),
    createdAt: '2026-01-01',
    updatedAt: nowIso
  };
  const next = [demoUser, ...users];
  return { users: next, changed: true };
}

function ensureDemoWorkshopSeeded(): { demoShop: ServerWorkshopRecord; demoUser: ServerWorkshopUser } {
  const rawUsers = readJsonArraySafe<ServerWorkshopUser>(WORKSHOP_USERS_FILE);
  const { users, changed: usersChanged } = ensureDemoWorkshopUserInList(rawUsers);
  if (usersChanged) {
    persistJsonSafe(WORKSHOP_USERS_FILE, users);
  }
  const demoUser = users.find(
    (u) => u.id === DEMO_WORKSHOP_USER_ID || u.username.toLowerCase() === DEMO_WORKSHOP_USERNAME
  )!;

  const rawShops = readJsonArraySafe<ServerWorkshopRecord>(WORKSHOPS_FILE);
  const shopIdx = rawShops.findIndex((s) => s && s.id === DEMO_WORKSHOP_ID);
  let demoShop: ServerWorkshopRecord;
  if (shopIdx === -1) {
    demoShop = buildPersistentDemoWorkshopRecord(null);
    persistJsonSafe(WORKSHOPS_FILE, [demoShop, ...rawShops]);
  } else {
    demoShop = rawShops[shopIdx];
  }

  return { demoShop, demoUser };
}

const STRESS_WORKSHOP_ID = 'shop-stress-test';
const STRESS_WORKSHOP_USER_ID = 'usr-stress-tailor';
const STRESS_WORKSHOP_USERNAME = 'stress_tailor';
const STRESS_WORKSHOP_NAME = 'مشغل الضغط العالي للاختبار (سحب وحمل مكثف)';
const STRESS_WORKSHOP_OWNER = 'سلمان بن فهد العتيبي (اختبار القدرة)';
const STRESS_WORKSHOP_PHONE = '0559900112';
const STRESS_WORKSHOP_EMAIL = 'stress@tailor.sa';

function buildPersistentStressWorkshopRecord(existing?: ServerWorkshopRecord | null): ServerWorkshopRecord {
  const oneYearFromNow = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const currentEnd = existing?.subscriptionEndDate || '';
  const resolvedEnd = currentEnd && currentEnd > new Date().toISOString().slice(0, 10) ? currentEnd : oneYearFromNow;
  return createDefaultWorkshopRecord(STRESS_WORKSHOP_ID, {
    ...(existing || {}),
    name: existing?.name || STRESS_WORKSHOP_NAME,
    ownerName: existing?.ownerName || STRESS_WORKSHOP_OWNER,
    username: existing?.username || STRESS_WORKSHOP_USERNAME,
    tagline: existing?.tagline || 'بيئة اختبار تحمل النظام تحت مئات الطلبات والعملاء العشوائيين',
    commercialReg: existing?.commercialReg || '1010998877',
    taxNumber: existing?.taxNumber || '300998877600003',
    city: existing?.city || 'الرياض',
    address: existing?.address || 'طريق الملك فهد - برج الاختبار التقني',
    phone: existing?.phone || STRESS_WORKSHOP_PHONE,
    whatsapp: existing?.whatsapp || STRESS_WORKSHOP_PHONE,
    businessType: existing?.businessType || 'all',
    planId: existing?.planId || 'enterprise',
    planName: existing?.planName || 'باقة الفروع والمصانع',
    planDurationDays: existing?.planDurationDays || 365,
    subscriptionPeriod: existing?.subscriptionPeriod || 'yearly',
    subscriptionStartDate: existing?.subscriptionStartDate || new Date().toISOString().slice(0, 10),
    subscriptionEndDate: resolvedEnd,
    isTrial: false,
    autoRenew: true,
    isActive: existing?.isActive !== false,
    maxStaffAllowed: existing?.maxStaffAllowed ?? 50,
    maxOrdersMonthly: existing?.maxOrdersMonthly ?? 'unlimited',
    adminNotes: existing?.adminNotes || 'مشغل مخصص لاختبار قدرة النظام تحت الضغط العالي (مئات الطلبات والعملاء العشوائية).'
  });
}

function ensureStressWorkshopUserInList(users: ServerWorkshopUser[]): { users: ServerWorkshopUser[]; changed: boolean } {
  const existingIdx = users.findIndex(
    (u) => u.id === STRESS_WORKSHOP_USER_ID || u.username.toLowerCase() === STRESS_WORKSHOP_USERNAME
  );
  if (existingIdx >= 0) {
    return { users, changed: false };
  }
  const nowIso = new Date().toISOString();
  const stressUser: ServerWorkshopUser = {
    id: STRESS_WORKSHOP_USER_ID,
    name: STRESS_WORKSHOP_OWNER,
    username: STRESS_WORKSHOP_USERNAME,
    email: STRESS_WORKSHOP_EMAIL,
    phone: STRESS_WORKSHOP_PHONE,
    role: 'owner',
    shopId: STRESS_WORKSHOP_ID,
    shopName: STRESS_WORKSHOP_NAME,
    avatar: '',
    isActive: true,
    createdAt: '2026-01-01',
    updatedAt: nowIso
  };
  return { users: [stressUser, ...users], changed: true };
}

function ensureStressWorkshopSeeded(): { stressShop: ServerWorkshopRecord; stressUser: ServerWorkshopUser } {
  const rawUsers = readJsonArraySafe<ServerWorkshopUser>(WORKSHOP_USERS_FILE);
  const { users: withDemo, changed: demoChanged } = ensureDemoWorkshopUserInList(rawUsers);
  const { users, changed: stressChanged } = ensureStressWorkshopUserInList(withDemo);
  if (demoChanged || stressChanged) {
    persistJsonSafe(WORKSHOP_USERS_FILE, users);
  }
  const stressUser = users.find(
    (u) => u.id === STRESS_WORKSHOP_USER_ID || u.username.toLowerCase() === STRESS_WORKSHOP_USERNAME
  )!;

  const rawShops = readJsonArraySafe<ServerWorkshopRecord>(WORKSHOPS_FILE);
  const shopIdx = rawShops.findIndex((s) => s && s.id === STRESS_WORKSHOP_ID);
  let stressShop: ServerWorkshopRecord;
  if (shopIdx === -1) {
    stressShop = buildPersistentStressWorkshopRecord(null);
    persistJsonSafe(WORKSHOPS_FILE, [stressShop, ...rawShops]);
  } else {
    stressShop = rawShops[shopIdx];
  }

  return { stressShop, stressUser };
}

// Workshop Users Store (scrypt hashed, with auto-seeded persistent demo & stress workshops)
function readWorkshopUsers(): ServerWorkshopUser[] {
  const raw = readJsonArraySafe<ServerWorkshopUser>(WORKSHOP_USERS_FILE);
  const { users: withDemo, changed: demoChanged } = ensureDemoWorkshopUserInList(raw);
  const { users, changed: stressChanged } = ensureStressWorkshopUserInList(withDemo);
  if (demoChanged || stressChanged) {
    persistJsonSafe(WORKSHOP_USERS_FILE, users);
  }
  return users;
}

function writeWorkshopUsers(users: ServerWorkshopUser[]): void {
  persistJsonSafe(WORKSHOP_USERS_FILE, users);
}

function sanitizeWorkshopUserOutput(u: ServerWorkshopUser) {
  return {
    id: u.id,
    name: u.name,
    username: u.username,
    email: u.email,
    phone: u.phone,
    role: u.role,
    jobTitle: u.jobTitle || '',
    permissions: sanitizeServerStaffPermissions(u.permissions, u.role),
    hasPin: Boolean(u.pinHash),
    shopId: u.shopId,
    shopName: u.shopName,
    avatar: u.avatar || '',
    isActive: u.isActive !== false,
    createdAt: u.createdAt
  };
}

const DEFAULT_SERVER_SHOP_FEATURES: ServerShopFeatures = {
  fabricCalculator: true,
  tailorGuide: true,
  thobeCustomizer: true,
  whatsappAlerts: true,
  dataExport: true,
  staffManagement: true
};

function sanitizeShopFeatures(raw: unknown, fallback: ServerShopFeatures = DEFAULT_SERVER_SHOP_FEATURES): ServerShopFeatures {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback };
  }
  const f = raw as Record<string, unknown>;
  return {
    fabricCalculator: typeof f.fabricCalculator === 'boolean' ? f.fabricCalculator : fallback.fabricCalculator,
    tailorGuide: typeof f.tailorGuide === 'boolean' ? f.tailorGuide : fallback.tailorGuide,
    thobeCustomizer: typeof f.thobeCustomizer === 'boolean' ? f.thobeCustomizer : fallback.thobeCustomizer,
    whatsappAlerts: typeof f.whatsappAlerts === 'boolean' ? f.whatsappAlerts : fallback.whatsappAlerts,
    dataExport: typeof f.dataExport === 'boolean' ? f.dataExport : fallback.dataExport,
    staffManagement: typeof f.staffManagement === 'boolean' ? f.staffManagement : fallback.staffManagement
  };
}

const DEFAULT_SERVER_PRODUCT_TYPES: ServerShopProductTypes = {
  thobe: true,
  abaya: true,
  yalak: true,
  shirt: true,
  pants: true,
  suit: true
};

function sanitizeShopProductTypes(
  raw: unknown,
  fallback: ServerShopProductTypes = DEFAULT_SERVER_PRODUCT_TYPES
): ServerShopProductTypes {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback };
  }
  const obj = raw as Record<string, unknown>;
  return {
    thobe: typeof obj.thobe === 'boolean' ? obj.thobe : fallback.thobe,
    abaya: typeof obj.abaya === 'boolean' ? obj.abaya : fallback.abaya,
    yalak: typeof obj.yalak === 'boolean' ? obj.yalak : fallback.yalak,
    shirt: typeof obj.shirt === 'boolean' ? obj.shirt : fallback.shirt,
    pants: typeof obj.pants === 'boolean' ? obj.pants : fallback.pants,
    suit: typeof obj.suit === 'boolean' ? obj.suit : fallback.suit
  };
}

function hasAtLeastOneServerProductType(types: ServerShopProductTypes): boolean {
  return Boolean(types.thobe || types.abaya || types.yalak || types.shirt || types.pants || types.suit);
}

const VALID_SERVER_PLANS = new Set(['trial', 'basic', 'pro', 'enterprise', 'monthly', 'quarterly', 'yearly']);

function sanitizeIsoDateOnly(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val.trim())) {
    return val.trim().slice(0, 10);
  }
  return fallback;
}

function createDefaultWorkshopRecord(shopId: string, overrides: Partial<ServerWorkshopRecord> = {}): ServerWorkshopRecord {
  const nowDate = new Date().toISOString().slice(0, 10);
  const defaultEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return {
    id: shopId,
    name: sanitizeSecurityText(overrides.name || 'مشغل غُرزة للخياطة', 100) || 'مشغل غُرزة للخياطة',
    ownerName: overrides.ownerName ? sanitizeSecurityText(overrides.ownerName, 100) : undefined,
    username: overrides.username ? sanitizeSecurityText(overrides.username, 60) : undefined,
    tagline: overrides.tagline ? sanitizeSecurityText(overrides.tagline, 160) : undefined,
    commercialReg: overrides.commercialReg ? sanitizeSecurityText(overrides.commercialReg, 40) : undefined,
    taxNumber: overrides.taxNumber ? sanitizeSecurityText(overrides.taxNumber, 40) : undefined,
    city: sanitizeSecurityText(overrides.city || 'الرياض', 60) || 'الرياض',
    address: sanitizeSecurityText(overrides.address || '', 200),
    phone: sanitizeSecurityText(overrides.phone || '', 30),
    whatsapp: sanitizeSecurityText(overrides.whatsapp || overrides.phone || '', 30),
    workshopType: 'thobe',
    businessType: sanitizeSecurityText(overrides.businessType || 'thobe', 40) || 'thobe',
    planId: overrides.planId && VALID_SERVER_PLANS.has(overrides.planId) ? overrides.planId : 'monthly',
    planName: overrides.planName ? sanitizeSecurityText(overrides.planName, 80) : undefined,
    planDurationDays: typeof overrides.planDurationDays === 'number' && overrides.planDurationDays > 0 ? overrides.planDurationDays : undefined,
    subscriptionPeriod: overrides.subscriptionPeriod ? sanitizeSecurityText(overrides.subscriptionPeriod, 30) : undefined,
    subscriptionStartDate: sanitizeIsoDateOnly(overrides.subscriptionStartDate, nowDate),
    subscriptionEndDate: sanitizeIsoDateOnly(overrides.subscriptionEndDate, defaultEnd),
    isTrial: typeof overrides.isTrial === 'boolean' ? overrides.isTrial : false,
    autoRenew: typeof overrides.autoRenew === 'boolean' ? overrides.autoRenew : true,
    isActive: typeof overrides.isActive === 'boolean' ? overrides.isActive : true,
    status: overrides.isActive === false ? 'suspended' : (overrides.status || 'active'),
    suspensionReason: overrides.suspensionReason ? sanitizeSecurityText(overrides.suspensionReason, 300) : undefined,
    adminNotes: overrides.adminNotes ? sanitizeSecurityText(overrides.adminNotes, 500) : undefined,
    maxStaffAllowed: typeof overrides.maxStaffAllowed === 'number' && overrides.maxStaffAllowed >= 0 ? overrides.maxStaffAllowed : undefined,
    maxOrdersMonthly:
      overrides.maxOrdersMonthly === 'unlimited' || (typeof overrides.maxOrdersMonthly === 'number' && overrides.maxOrdersMonthly >= 0)
        ? overrides.maxOrdersMonthly
        : undefined,
    featuresEnabled: sanitizeShopFeatures(overrides.featuresEnabled),
    availableProductTypes: sanitizeShopProductTypes(overrides.availableProductTypes, DEFAULT_SERVER_PRODUCT_TYPES),
    createdAt: overrides.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

function readWorkshopsRegistry(): ServerWorkshopRecord[] {
  const stored = readJsonArraySafe<ServerWorkshopRecord>(WORKSHOPS_FILE);
  const byId = new Map<string, ServerWorkshopRecord>();
  let mutated = false;
  for (const raw of stored) {
    if (!raw || typeof raw.id !== 'string' || !raw.id.trim()) continue;
    const cleanId = sanitizeSecurityText(raw.id, 64);
    if (!cleanId) continue;
    byId.set(cleanId, {
      ...raw,
      id: cleanId,
      workshopType: 'thobe',
      featuresEnabled: sanitizeShopFeatures(raw.featuresEnabled),
      availableProductTypes: sanitizeShopProductTypes(raw.availableProductTypes, DEFAULT_SERVER_PRODUCT_TYPES)
    });
  }

  // Auto-discover any registered workshop owners missing from registry (and ensure demo & stress workshops)
  if (!byId.has(DEMO_WORKSHOP_ID)) {
    byId.set(DEMO_WORKSHOP_ID, buildPersistentDemoWorkshopRecord(null));
    mutated = true;
  }
  if (!byId.has(STRESS_WORKSHOP_ID)) {
    byId.set(STRESS_WORKSHOP_ID, buildPersistentStressWorkshopRecord(null));
    mutated = true;
  }
  const users = readWorkshopUsers();
  for (const u of users) {
    if (u.shopId && !byId.has(u.shopId)) {
      byId.set(
        u.shopId,
        createDefaultWorkshopRecord(u.shopId, {
          name: u.shopName || `مشغل ${u.name}`,
          ownerName: u.name,
          username: u.username,
          phone: u.phone,
          isActive: u.isActive !== false
        })
      );
      mutated = true;
    }
  }

  const list = Array.from(byId.values());
  if (mutated) {
    persistJsonSafe(WORKSHOPS_FILE, list);
  }
  return list;
}

function writeWorkshopsRegistry(shops: ServerWorkshopRecord[]): void {
  persistJsonSafe(WORKSHOPS_FILE, shops);
}

function upsertWorkshopInRegistry(shopId: string, updater: (existing: ServerWorkshopRecord | null) => ServerWorkshopRecord): ServerWorkshopRecord {
  const cleanId = sanitizeSecurityText(shopId, 64);
  const current = readWorkshopsRegistry();
  const idx = current.findIndex((s) => s.id === cleanId);
  const existing = idx >= 0 ? current[idx] : null;
  const next = updater(existing);
  if (idx >= 0) {
    current[idx] = next;
  } else {
    current.unshift(next);
  }
  writeWorkshopsRegistry(current);
  return next;
}

// ==========================================
// API ROUTES FOR ADMIN AUTHENTICATION & RBAC
// ==========================================

interface ServerCloudBootstrapFlag {
  initialized: boolean;
  pinRequired: boolean;
  hasPinConfigured: boolean;
  biometricConfigured: boolean;
  passkeyCount: number;
  hasRecoveryCodes: boolean;
}

type ServerCloudBootstrapProbe =
  | { status: 'initialized'; flag: ServerCloudBootstrapFlag }
  | { status: 'not_initialized' }
  | { status: 'unreachable' };

const SERVER_AUTHORIZED_ADMIN_EMAILS = new Set([
  'gssar982@gmail.com',
  'xxgssar123@gmail.com',
  'imamal.nawawi.mosque@gmail.com',
  'asem0177556@gmail.com'
]);

let serverFirebaseConfigCache: { projectId: string; firestoreDatabaseId: string; apiKey: string } | null = null;
let serverCloudBootstrapCache: { value: ServerCloudBootstrapProbe; expiresAt: number } | null = null;

function getServerFirebasePublicConfig(): { projectId: string; firestoreDatabaseId: string; apiKey: string } | null {
  if (serverFirebaseConfigCache) return serverFirebaseConfigCache;
  try {
    const cfgPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
      apiKey?: string;
    };
    if (!raw?.projectId || !raw?.firestoreDatabaseId) return null;
    serverFirebaseConfigCache = {
      projectId: String(raw.projectId).trim(),
      firestoreDatabaseId: String(raw.firestoreDatabaseId).trim(),
      apiKey: String(raw.apiKey || '').trim()
    };
    return serverFirebaseConfigCache;
  } catch {
    return null;
  }
}

async function verifyAuthorizedAdminFirebaseIdToken(idToken: string): Promise<{ ok: boolean; email?: string }> {
  const clean = String(idToken || '').trim();
  if (!clean || clean.length < 40) return { ok: false };
  const cfg = getServerFirebasePublicConfig();
  if (!cfg?.apiKey) return { ok: false };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cfg.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: clean }),
        signal: controller.signal
      }
    );
    if (!resp.ok) return { ok: false };
    const data = (await resp.json().catch(() => null)) as {
      users?: Array<{ email?: string; emailVerified?: boolean; disabled?: boolean }>;
    } | null;
    const user = data?.users?.[0];
    const email = typeof user?.email === 'string' ? user.email.trim().toLowerCase() : '';
    if (!email || !user?.emailVerified || user?.disabled) return { ok: false };
    if (!SERVER_AUTHORIZED_ADMIN_EMAILS.has(email)) return { ok: false };
    return { ok: true, email };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

function invalidateServerCloudBootstrapCache(): void {
  serverCloudBootstrapCache = null;
}

async function probeCloudAdminBootstrapFromServer(forceFresh = false): Promise<ServerCloudBootstrapProbe> {
  if (!forceFresh && serverCloudBootstrapCache && Date.now() < serverCloudBootstrapCache.expiresAt) {
    return serverCloudBootstrapCache.value;
  }
  const cfg = getServerFirebasePublicConfig();
  if (!cfg) {
    return { status: 'unreachable' };
  }
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/platformConfig/adminBootstrap`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });
    if (resp.status === 404) {
      const result: ServerCloudBootstrapProbe = { status: 'not_initialized' };
      serverCloudBootstrapCache = { value: result, expiresAt: Date.now() + 4000 };
      return result;
    }
    if (!resp.ok) {
      return { status: 'unreachable' };
    }
    const body = (await resp.json().catch(() => null)) as {
      fields?: Record<string, { booleanValue?: boolean; integerValue?: string; doubleValue?: number }>;
    } | null;
    const fields = body?.fields;
    if (!fields || typeof fields.initialized?.booleanValue !== 'boolean') {
      return { status: 'unreachable' };
    }
    if (!fields.initialized.booleanValue) {
      const result: ServerCloudBootstrapProbe = { status: 'not_initialized' };
      serverCloudBootstrapCache = { value: result, expiresAt: Date.now() + 4000 };
      return result;
    }
    const rawCount = fields.passkeyCount?.integerValue ?? fields.passkeyCount?.doubleValue ?? 0;
    const result: ServerCloudBootstrapProbe = {
      status: 'initialized',
      flag: {
        initialized: true,
        pinRequired: Boolean(fields.pinRequired?.booleanValue),
        hasPinConfigured: Boolean(fields.hasPinConfigured?.booleanValue),
        biometricConfigured: Boolean(fields.biometricConfigured?.booleanValue),
        passkeyCount: Math.max(0, Number(rawCount) || 0),
        hasRecoveryCodes: Boolean(fields.hasRecoveryCodes?.booleanValue)
      }
    };
    serverCloudBootstrapCache = { value: result, expiresAt: Date.now() + 15000 };
    return result;
  } catch {
    return { status: 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
}

app.get('/api/admin/bootstrap-status', apiRateLimiter(60), async (_req: Request, res: Response) => {
  const env = getEnvAdminSecrets();
  const store = readAdminSecrets();
  const policy = getEffectiveSecurityPolicy();
  const passkeys = Array.isArray(store.passkeys) ? store.passkeys : [];
  const recoveryHashes = Array.isArray(store.recoveryCodeHashes) ? store.recoveryCodeHashes : [];
  const localConfigured = isAdminConfigured();
  const cloudProbe: ServerCloudBootstrapProbe | null = localConfigured
    ? null
    : await probeCloudAdminBootstrapFromServer();
  const cloudFlag = cloudProbe?.status === 'initialized' ? cloudProbe.flag : null;
  const cloudCheckFailed = !localConfigured && cloudProbe?.status === 'unreachable';
  const needsSetup = !localConfigured && cloudProbe?.status === 'not_initialized';
  const effectivePinRequired = localConfigured ? isPinRequired() : Boolean(cloudFlag?.pinRequired);

  return res.json({
    needsSetup,
    cloudBootstrapInitialized: Boolean(cloudFlag?.initialized),
    cloudCheckFailed,
    envConfigured: Boolean(env.masterPassword),
    envMasterPasswordSet: Boolean(env.masterPassword),
    envGatePasscodeSet: Boolean(env.gatePasscode),
    hasCustomPortalPasscode: Boolean(env.gatePasscode || store.portalPasscodeHash),
    envSecurityPinSet: Boolean(env.securityPin),
    envMfaKeySet: Boolean(env.mfaKey),
    pinRequired: effectivePinRequired,
    hasPinConfigured: Boolean(env.securityPin || store.pinHash || store.roles?.SUPER_ADMIN?.pinHash || cloudFlag?.hasPinConfigured),
    requirePinSetting: effectivePinRequired,
    enforcePreGateLock: policy.enforcePreGateLock,
    biometricConfigured: passkeys.length > 0 || Boolean(cloudFlag?.biometricConfigured),
    passkeyCount: Math.max(passkeys.length, cloudFlag?.passkeyCount || 0),
    hasRecoveryCodes: recoveryHashes.length > 0 || Boolean(cloudFlag?.hasRecoveryCodes)
  });
});

// Protected admin directory: only accessible with an active admin session
app.get('/api/admin/login-profiles', apiRateLimiter(60), (req: Request, res: Response) => {
  const adminVer = verifyAdminToken(req.headers.authorization);

  if (!adminVer.valid) {
    return res.status(401).json({
      success: false,
      error: 'يرجى تسجيل الدخول للإدارة أولاً.'
    });
  }

  const accounts = readServerAdminAccounts()
    .filter((a) => a.isActive !== false)
    .map((a) => ({
      id: a.id,
      name: a.name,
      username: a.username,
      role: a.role
    }));
  return res.json({ success: true, profiles: accounts });
});

let adminBootstrapInProgress = false;

app.post('/api/admin/bootstrap-claim', apiRateLimiter(10), async (req: Request, res: Response) => {
  if (isAdminConfigured() || adminBootstrapInProgress) {
    return res.status(409).json({
      success: false,
      alreadyInitialized: true,
      error: 'تمت تهيئة إعدادات أمان الإدارة مسبقاً.'
    });
  }

  const firebaseAdminToken = String(req.headers['x-firebase-admin-token'] || '').trim();
  const firebaseAdminCheck = firebaseAdminToken
    ? await verifyAuthorizedAdminFirebaseIdToken(firebaseAdminToken)
    : { ok: false };

  if (!firebaseAdminCheck.ok) {
    const cloudProbe = await probeCloudAdminBootstrapFromServer(true);
    if (cloudProbe.status === 'initialized') {
      return res.status(409).json({
        success: false,
        alreadyInitialized: true,
        error: 'تم تفعيل كلمة مرور الإدارة مسبقاً على جهاز آخر ولا يمكن إعادة التعيين. يرجى تسجيل الدخول.'
      });
    }
    if (cloudProbe.status === 'unreachable') {
      return res.status(503).json({
        success: false,
        error: 'تعذر التحقق من حالة الأمان السحابية حالياً. يرجى المحاولة لاحقاً.'
      });
    }
  }
  invalidateServerCloudBootstrapCache();

  const requiredBootstrapToken = String(process.env.ADMIN_BOOTSTRAP_TOKEN || '').trim();
  if (requiredBootstrapToken) {
    const suppliedToken = String(req.headers['x-bootstrap-token'] || req.body?.bootstrapToken || '').trim();
    if (!suppliedToken || !timingSafeComparePlain(suppliedToken, requiredBootstrapToken)) {
      return res.status(403).json({
        success: false,
        error: 'رمز التهيئة الأولي غير صحيح أو مفقود.'
      });
    }
  } else if (process.env.NODE_ENV === 'production' && !firebaseAdminCheck.ok) {
    return res.status(403).json({
      success: false,
      error: 'تم تعطيل التهيئة المفتوحة في بيئة الإنتاج. يرجى ضبط ADMIN_MASTER_PASSWORD أو ADMIN_BOOTSTRAP_TOKEN في إعدادات الأسرار.'
    });
  }

  const { masterPassword, portalPasscode, securityPin, mfaKey, passkey, recoveryCodes } = req.body || {};
  const cleanPass = typeof masterPassword === 'string' ? normalizeDigitsServer(masterPassword.trim()) : '';
  const cleanPortalPass = typeof portalPasscode === 'string' ? normalizeDigitsServer(portalPasscode.trim()) : '';
  const cleanPin = typeof securityPin === 'string' ? normalizeDigitsServer(securityPin.trim()) : '';
  const cleanMfa = typeof mfaKey === 'string' ? mfaKey.trim().toUpperCase() : '';

  const passCheck = validatePasswordAgainstPolicy(cleanPass);
  if (!passCheck.ok) {
    return res.status(400).json({ success: false, error: passCheck.error || 'كلمة المرور الرئيسية لا تستوفي متطلبات الأمان.' });
  }
  if (cleanPortalPass && cleanPortalPass.length < 6) {
    return res.status(400).json({ success: false, error: 'كلمة مرور البوابة المبدئية يجب أن لا تقل عن 6 خانات.' });
  }
  if (cleanPin && !/^\d{4,8}$/.test(cleanPin)) {
    return res.status(400).json({ success: false, error: 'رمز PIN (في حال إدخاله) يجب أن يتكون من 4 إلى 8 أرقام.' });
  }
  if (cleanMfa && cleanMfa.length < 6) {
    return res.status(400).json({ success: false, error: 'مفتاح MFA يجب أن لا يقل عن 6 خانات.' });
  }

  const incomingPasskey =
    passkey &&
    typeof passkey === 'object' &&
    typeof passkey.credentialId === 'string' &&
    typeof passkey.publicKeySpkiB64 === 'string' &&
    passkey.credentialId.trim().length > 8 &&
    passkey.publicKeySpkiB64.trim().length > 16
      ? {
          id: sanitizeSecurityText(passkey.credentialId, 512),
          publicKeySpkiB64: String(passkey.publicKeySpkiB64).trim(),
          alg: typeof passkey.algorithm === 'number' ? passkey.algorithm : -7,
          adminId: 'admin-super-primary',
          role: 'SUPER_ADMIN' as AdminRoleKey,
          label: sanitizeSecurityText(passkey.deviceLabel || 'جهاز الإدارة الرئيسي', 120),
          createdAt: new Date().toISOString()
        }
      : null;

  const normalizedRecoveryInputs = Array.isArray(recoveryCodes)
    ? recoveryCodes
        .filter((c): c is string => typeof c === 'string')
        .map((c) => normalizeDigitsServer(c).trim().toLowerCase().replace(/[^a-z0-9]/g, ''))
        .filter((c) => c.length >= 8)
        .slice(0, 8)
    : [];

  adminBootstrapInProgress = true;
  try {
    if (isAdminConfigured()) {
      return res.status(409).json({
        success: false,
        error: 'تمت تهيئة إعدادات أمان الإدارة مسبقاً.'
      });
    }
    const nowIso = new Date().toISOString();
    const [portalHash, gateHash, pinHash, mfaHash, recoveryCodeHashes] = await Promise.all([
      cleanPortalPass ? hashScryptSecretAsync(cleanPortalPass) : Promise.resolve(undefined),
      hashScryptSecretAsync(cleanPass),
      cleanPin ? hashScryptSecretAsync(cleanPin) : Promise.resolve(undefined),
      cleanMfa ? hashScryptSecretAsync(cleanMfa) : Promise.resolve(undefined),
      normalizedRecoveryInputs.length > 0
        ? Promise.all(normalizedRecoveryInputs.map((c) => hashScryptSecretAsync(c)))
        : Promise.resolve(undefined)
    ]);
    const store: AdminSecretsStore = {
      ...(portalHash ? { portalPasscodeHash: portalHash } : {}),
      gateHash,
      requirePin: Boolean(cleanPin),
      ...(pinHash ? { pinHash } : {}),
      ...(mfaHash ? { mfaKeyHash: mfaHash } : {}),
      ...(incomingPasskey ? { passkeys: [incomingPasskey] } : {}),
      ...(recoveryCodeHashes && recoveryCodeHashes.length > 0 ? { recoveryCodeHashes } : {}),
      claimedAt: nowIso,
      updatedAt: nowIso
    };
    writeAdminSecrets(store);

    pushAuditLog({
      id: `srv-log-${crypto.randomUUID()}`,
      timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
      actor: 'system-bootstrap',
      actorRole: 'SUPER_ADMIN',
      action: 'تهيئة كلمة مرور الإدارة لأول مرة',
      targetShopName: 'بوابة الإدارة العليا',
      details: incomingPasskey
        ? 'تم إعداد دخول الإدارة وتفعيل بصمة الجهاز + كلمة المرور الاحتياطية.'
        : cleanPin
          ? 'تم إعداد كلمة المرور الرئيسية وتفعيل رمز PIN الأمان الاختياري.'
          : 'تم إعداد كلمة المرور الرئيسية الموحدة بنجاح.',
      ip: getClientIp(req),
      userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
    });

    return res.json({
      success: true,
      pinRequired: Boolean(cleanPin),
      hasCustomPortalPasscode: Boolean(cleanPortalPass),
      biometricConfigured: Boolean(incomingPasskey),
      hasRecoveryCodes: Boolean(recoveryCodeHashes && recoveryCodeHashes.length > 0)
    });
  } finally {
    adminBootstrapInProgress = false;
  }
});

// Unified Single-Step Admin Sign-In (verifies account/role + single password + optional PIN only if enabled)
app.post('/api/admin/login', apiRateLimiter(30), async (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const { role, adminId, username, password, pin, mfaKey } = req.body || {};
  const rawUsername = typeof username === 'string' ? normalizeDigitsServer(username.trim()) : '';
  const normalizedUsername = rawUsername.toLowerCase();
  const acctLockKey = normalizedUsername || (typeof adminId === 'string' ? adminId.trim().toLowerCase() : '') || (typeof role === 'string' ? role.toLowerCase() : 'super_admin');

  const ipLock = getLockoutState('admin_unified_login', clientIp);
  const acctLock = getLockoutState('admin_unified_acct', acctLockKey);
  if (ipLock.isLocked || acctLock.isLocked) {
    const remainingSeconds = Math.max(ipLock.remainingSeconds, acctLock.remainingSeconds);
    return res.status(429).json({
      success: false,
      isLocked: true,
      remainingSeconds,
      error: `بوابة الإدارة مقفلة مؤقتاً. يرجى الانتظار ${remainingSeconds} ثانية.`
    });
  }

  const recordAdminLoginFailure = () => {
    const ipAttempt = recordServerFailedAttempt('admin_unified_login', clientIp);
    const acctAttempt = recordServerFailedAttempt('admin_unified_acct', acctLockKey);
    const isLocked = ipAttempt.isLocked || acctAttempt.isLocked;
    return {
      isLocked,
      remainingSeconds: Math.max(ipAttempt.remainingSeconds, acctAttempt.remainingSeconds),
      remainingAttempts: Math.min(ipAttempt.remainingAttempts, acctAttempt.remainingAttempts)
    };
  };

  if (!isAdminConfigured()) {
    const cloudProbe = await probeCloudAdminBootstrapFromServer();
    if (cloudProbe.status === 'initialized') {
      return res.status(412).json({
        success: false,
        needsSetup: false,
        needsCloudSync: true,
        cloudBootstrapInitialized: true,
        error: 'تم تفعيل الإدارة مسبقاً على جهاز آخر. يرجى التحقق عبر حساب الإدارة المعتمد.'
      });
    }
    if (cloudProbe.status === 'unreachable') {
      return res.status(503).json({
        success: false,
        needsSetup: false,
        error: 'تعذر التحقق من حالة الأمان السحابية حالياً. يرجى إعادة المحاولة.'
      });
    }
    return res.status(412).json({
      success: false,
      needsSetup: true,
      error: 'لم تتم تهيئة كلمة مرور الإدارة بعد. يرجى ضبط كلمة المرور لأول مرة.'
    });
  }

  const cleanPass = typeof password === 'string' ? normalizeDigitsServer(password.trim()) : '';
  const cleanPin = typeof pin === 'string' ? normalizeDigitsServer(pin.trim()) : '';
  const cleanMfa = typeof mfaKey === 'string' ? mfaKey.trim().toUpperCase() : '';
  const cleanAdminId = typeof adminId === 'string' ? adminId.trim() : '';

  if (!cleanPass) {
    return res.status(400).json({ success: false, error: 'يرجى إدخال كلمة مرور الإدارة.' });
  }

  const accounts = readServerAdminAccounts();
  let targetAccount: ServerAdminAccount | undefined;
  if (normalizedUsername) {
    targetAccount = accounts.find(
      (a) =>
        a.username.toLowerCase() === normalizedUsername ||
        a.email.toLowerCase() === normalizedUsername
    );
    if (!targetAccount) {
      const attempt = recordAdminLoginFailure();
      pushSecurityLog({
        id: `sec-admin-fail-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        timestamp: new Date().toISOString(),
        type: 'admin_failed',
        identifier: sanitizeSecurityText(rawUsername, 64),
        ip: clientIp,
        details: `محاولة دخول إدارية باسم مستخدم غير مسجل (${sanitizeSecurityText(rawUsername, 64)}).`
      });
      return res.status(attempt.isLocked ? 429 : 401).json({
        success: false,
        isLocked: attempt.isLocked,
        remainingSeconds: attempt.remainingSeconds,
        remainingAttempts: attempt.remainingAttempts,
        error: attempt.isLocked
          ? 'تم استنفاد المحاولات. تم تعليق الدخول مؤقتاً لمدة 60 ثانية.'
          : `اسم المستخدم أو كلمة المرور غير صحيحة. متبقي (${attempt.remainingAttempts}) محاولات.`
      });
    }
  } else if (cleanAdminId) {
    targetAccount = accounts.find((a) => a.id === cleanAdminId);
  } else if (role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'STAFF') {
    targetAccount = accounts.find((a) => a.role === role && a.isActive !== false) || accounts.find((a) => a.role === role);
  } else {
    targetAccount = accounts.find((a) => a.id === 'admin-super-primary') || accounts[0];
  }

  if (!targetAccount) {
    const attempt = recordAdminLoginFailure();
    return res.status(attempt.isLocked ? 429 : 401).json({
      success: false,
      isLocked: attempt.isLocked,
      remainingSeconds: attempt.remainingSeconds,
      remainingAttempts: attempt.remainingAttempts,
      error: attempt.isLocked
        ? 'تم استنفاد المحاولات. تم تعليق الدخول مؤقتاً لمدة 60 ثانية.'
        : `اسم المستخدم أو كلمة المرور غير صحيحة. متبقي (${attempt.remainingAttempts}) محاولات.`
    });
  }

  const targetRole = targetAccount.role;
  const env = getEnvAdminSecrets();
  let passOk = false;
  if (targetAccount.id === 'admin-super-primary') {
    if (env.masterPassword) {
      passOk = timingSafeComparePlain(cleanPass, env.masterPassword);
    } else if (targetAccount.passwordHash) {
      passOk = await verifyScryptSecretAsync(cleanPass, targetAccount.passwordHash);
    } else {
      passOk = await verifyRolePasswordSecretAsync(cleanPass, 'SUPER_ADMIN');
    }
  } else if (targetAccount.passwordHash) {
    passOk = await verifyScryptSecretAsync(cleanPass, targetAccount.passwordHash);
  } else {
    return res.status(403).json({
      success: false,
      error: 'لم يتم تعيين كلمة مرور خاصة لهذا الحساب الإداري بعد. يرجى مراجعة المدير العام الأعلى.'
    });
  }

  if (!passOk) {
    const attempt = recordAdminLoginFailure();
    pushSecurityLog({
      id: `sec-admin-fail-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      timestamp: new Date().toISOString(),
      type: 'admin_failed',
      identifier: sanitizeSecurityText(targetAccount.username || targetRole, 64),
      ip: clientIp,
      details: `محاولة دخول إدارية بكلمة مرور غير صحيحة للحساب (${targetAccount.username}).`
    });
    return res.status(attempt.isLocked ? 429 : 401).json({
      success: false,
      isLocked: attempt.isLocked,
      remainingSeconds: attempt.remainingSeconds,
      remainingAttempts: attempt.remainingAttempts,
      error: attempt.isLocked
        ? 'تم استنفاد المحاولات. تم تعليق الدخول مؤقتاً لمدة 60 ثانية.'
        : `اسم المستخدم أو كلمة المرور غير صحيحة. متبقي (${attempt.remainingAttempts}) محاولات.`
    });
  }

  if (targetAccount.isActive === false) {
    return res.status(403).json({
      success: false,
      error: 'هذا الحساب الإداري معطل حالياً. يرجى مراجعة المدير العام الأعلى.'
    });
  }

  const pinRequiredNow = isPinRequired();
  if (pinRequiredNow) {
    if (!cleanPin) {
      return res.status(401).json({
        success: false,
        requiresPin: true,
        error: 'تم تفعيل التحقق الثنائي (PIN) على هذا النظام. يرجى إدخال رمز PIN للمتابعة.'
      });
    }
    if (!(await verifyAdminPinForRoleAsync(cleanPin, targetRole))) {
      const attempt = recordAdminLoginFailure();
      return res.status(attempt.isLocked ? 429 : 401).json({
        success: false,
        requiresPin: true,
        isLocked: attempt.isLocked,
        remainingSeconds: attempt.remainingSeconds,
        remainingAttempts: attempt.remainingAttempts,
        error: attempt.isLocked
          ? 'تم تعليق الدخول مؤقتاً لتجاوز محاولات PIN.'
          : `رمز PIN غير صحيح. متبقي (${attempt.remainingAttempts}) محاولات.`
      });
    }
  }

  if (cleanMfa && !(await verifyRoleMfaKeySecretAsync(cleanMfa, targetRole))) {
    return res.status(401).json({ success: false, error: 'مفتاح MFA غير صحيح.' });
  }

  clearServerFailedAttempts('admin_unified_login', clientIp);
  clearServerFailedAttempts('admin_unified_acct', acctLockKey);

  const policy = getEffectiveSecurityPolicy();
  const now = Date.now();
  const expiresAt = now + policy.adminSessionHours * 60 * 60 * 1000;
  const resolvedPermissions = sanitizeServerAdminPermissions(targetAccount.permissions, targetRole);
  const signedToken = signStructuredToken('TK_SRV_', {
    jti: crypto.randomBytes(12).toString('hex'),
    role: targetRole,
    id: targetAccount.id,
    permissions: resolvedPermissions,
    iat: now,
    exp: expiresAt
  });

  // Update lastLoginAt timestamp
  const updatedAccounts = accounts.map((a) =>
    a.id === targetAccount!.id
      ? { ...a, lastLoginAt: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }) }
      : a
  );
  writeServerAdminAccounts(updatedAccounts);

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: targetAccount.username,
    actorRole: targetRole,
    action: 'تسجيل دخول إداري موثق',
    targetShopName: 'لوحة القيادة الإدارية',
    details: `تم دخول الحساب (${targetAccount.name}) بنجاح (${resolvedPermissions.length} صلاحية).`,
    ip: clientIp,
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({
    success: true,
    token: signedToken,
    role: targetRole,
    adminId: targetAccount.id,
    adminProfile: sanitizeServerAdminAccountOutput(targetAccount),
    expiresAt,
    permissions: resolvedPermissions,
    pinRequired: pinRequiredNow
  });
});

// Step 1: Verify simple portal pre-gate passcode and issue short-lived gate token (hides admin RBAC distribution from customers)
app.post('/api/admin/gate', apiRateLimiter(30), async (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const lock = getLockoutState('admin_gate', clientIp);
  if (lock.isLocked) {
    return res.status(429).json({
      success: false,
      isLocked: true,
      remainingSeconds: lock.remainingSeconds,
      error: `بوابة الإدارة مقفلة مؤقتاً. يرجى الانتظار ${lock.remainingSeconds} ثانية.`
    });
  }

  if (!isAdminConfigured() && !getEnvAdminSecrets().gatePasscode && !readAdminSecrets().portalPasscodeHash) {
    const cloudProbe = await probeCloudAdminBootstrapFromServer();
    if (cloudProbe.status === 'initialized') {
      return res.status(412).json({
        success: false,
        needsSetup: false,
        needsCloudSync: true,
        cloudBootstrapInitialized: true,
        error: 'تم تفعيل الإدارة مسبقاً على جهاز آخر. يرجى التحقق عبر حساب الإدارة المعتمد.'
      });
    }
    if (cloudProbe.status === 'unreachable') {
      return res.status(503).json({
        success: false,
        needsSetup: false,
        error: 'تعذر التحقق من حالة الأمان السحابية حالياً.'
      });
    }
    return res.status(412).json({
      success: false,
      needsSetup: true,
      error: 'لم تتم تهيئة بيانات الإدارة بعد. يرجى إكمال التهيئة الأولية.'
    });
  }

  const cleanPass = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  if (!cleanPass || !(await verifyPortalPreGatePasscodeAsync(cleanPass))) {
    const attempt = recordServerFailedAttempt('admin_gate', clientIp);
    pushSecurityLog({
      id: `sec-gate-fail-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      timestamp: new Date().toISOString(),
      type: 'admin_failed',
      identifier: 'PORTAL_PRE_GATE',
      ip: clientIp,
      details: 'محاولة غير صحيحة لكلمة المرور المبدئية لإظهار بوابة الإدارة.'
    });
    return res.status(attempt.isLocked ? 429 : 401).json({
      success: false,
      isLocked: attempt.isLocked,
      remainingSeconds: attempt.remainingSeconds,
      remainingAttempts: attempt.remainingAttempts,
      error: attempt.isLocked
        ? 'تم استنفاد المحاولات. تم تعليق بوابة الإدارة مؤقتاً لمدة 60 ثانية.'
        : `كلمة المرور المبدئية غير صحيحة. متبقي (${attempt.remainingAttempts}) محاولات.`
    });
  }

  clearServerFailedAttempts('admin_gate', clientIp);
  const now = Date.now();
  const exp = now + 15 * 60 * 1000;
  const gateToken = signStructuredToken('TK_GATE_', {
    jti: crypto.randomBytes(12).toString('hex'),
    scope: 'admin_gate',
    iat: now,
    exp
  });

  return res.json({ success: true, gateToken, expiresAt: exp, pinRequired: isPinRequired() });
});

// Step 2: Issue HMAC-SHA256 signed admin session token after verifying gate token (+ optional PIN if enabled)
app.post('/api/admin/session', apiRateLimiter(30), async (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const lock = getLockoutState('admin_session', clientIp);
  if (lock.isLocked) {
    return res.status(429).json({
      success: false,
      isLocked: true,
      remainingSeconds: lock.remainingSeconds,
      error: `تم قفل التحقق مؤقتاً. يرجى الانتظار ${lock.remainingSeconds} ثانية.`
    });
  }

  const { role, adminId, pin, password, mfaKey, gateToken } = req.body || {};
  if (role !== 'SUPER_ADMIN' && role !== 'ADMIN' && role !== 'STAFF') {
    return res.status(400).json({ success: false, error: 'الدور الإداري غير صالح' });
  }

  const rawGate = typeof gateToken === 'string' ? gateToken : (req.headers['x-admin-gate'] as string | undefined);
  const gateVer = verifyStructuredToken<VerifiedGatePayload>(rawGate, 'TK_GATE_');
  if (!gateVer.valid || gateVer.payload?.scope !== 'admin_gate') {
    return res.status(401).json({
      success: false,
      error: 'يرجى اجتياز الخطوة الأولى (كلمة المرور الرئيسية) أولاً.'
    });
  }

  const cleanPin = typeof pin === 'string' ? normalizeDigitsServer(pin.trim()) : '';
  const cleanPass = typeof password === 'string' ? password.trim() : '';
  const cleanMfa = typeof mfaKey === 'string' ? mfaKey.trim().toUpperCase() : '';

  const accounts = readServerAdminAccounts();
  const matched =
    (adminId ? accounts.find((a) => a.id === adminId) : undefined) ||
    accounts.find((a) => a.role === role && a.isActive !== false);

  if (matched && matched.isActive === false) {
    return res.status(403).json({ success: false, error: 'هذا الحساب الإداري معطل.' });
  }

  const secretsStore = readAdminSecrets();
  const envSecrets = getEnvAdminSecrets();
  const hasSeparatePreGate = Boolean(envSecrets.gatePasscode || secretsStore.portalPasscodeHash);
  const pinRequiredNow = isPinRequired();
  const [pinOk, passOk, mfaOk] = await Promise.all([
    pinRequiredNow ? verifyAdminPinForRoleAsync(cleanPin, role) : Promise.resolve(true),
    cleanPass
      ? (matched?.id === 'admin-super-primary' && envSecrets.masterPassword
          ? Promise.resolve(timingSafeComparePlain(cleanPass, envSecrets.masterPassword))
          : matched?.passwordHash
            ? verifyScryptSecretAsync(cleanPass, matched.passwordHash)
            : verifyRolePasswordSecretAsync(cleanPass, role))
      : Promise.resolve(!hasSeparatePreGate && pinRequiredNow && role === 'SUPER_ADMIN'),
    cleanMfa ? verifyRoleMfaKeySecretAsync(cleanMfa, role) : Promise.resolve(true)
  ]);

  if (!pinOk || !passOk || !mfaOk) {
    const attempt = recordServerFailedAttempt('admin_session', clientIp);
    pushSecurityLog({
      id: `sec-auth-fail-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      timestamp: new Date().toISOString(),
      type: 'admin_session_denied',
      identifier: sanitizeSecurityText(adminId || role, 64),
      ip: clientIp,
      details: `فشل التحقق لإصدار جلسة خادم للدور (${role}).`
    });
    return res.status(attempt.isLocked ? 429 : 401).json({
      success: false,
      isLocked: attempt.isLocked,
      remainingSeconds: attempt.remainingSeconds,
      remainingAttempts: attempt.remainingAttempts,
      error: attempt.isLocked
        ? 'تم تجاوز الحد الأقصى للمحاولات. تم تعليق الدخول لمدة 60 ثانية.'
        : `رمز التحقق غير صحيح. متبقي (${attempt.remainingAttempts}) محاولات.`
    });
  }

  // Consume single-use gate token JTI
  revokeJti(gateVer.payload.jti, gateVer.payload.exp || Date.now() + 60_000);
  clearServerFailedAttempts('admin_session', clientIp);

  const policy = getEffectiveSecurityPolicy();
  const now = Date.now();
  const expiresAt = now + policy.adminSessionHours * 60 * 60 * 1000;
  const derivedAdminId = matched?.id || sanitizeSecurityText(adminId || `admin-${role.toLowerCase()}`, 64) || `admin-${role.toLowerCase()}`;
  const resolvedPermissions = matched
    ? sanitizeServerAdminPermissions(matched.permissions, role)
    : [...(ROLE_PERMISSIONS[role] || [])];

  const signedToken = signStructuredToken('TK_SRV_', {
    jti: crypto.randomBytes(12).toString('hex'),
    role,
    id: derivedAdminId,
    permissions: resolvedPermissions,
    iat: now,
    exp: expiresAt
  });

  return res.json({
    success: true,
    token: signedToken,
    role,
    adminId: derivedAdminId,
    adminProfile: matched ? sanitizeServerAdminAccountOutput(matched) : undefined,
    expiresAt,
    permissions: resolvedPermissions,
    pinRequired: pinRequiredNow
  });
});

app.post('/api/admin/verify-session', apiRateLimiter(60), (req: Request, res: Response) => {
  const verification = verifyAdminToken(req.headers.authorization);
  if (!verification.valid || !verification.role) {
    return res.status(401).json({
      valid: false,
      error: verification.error || 'جلسة غير صالحة'
    });
  }
  return res.json({
    valid: true,
    role: verification.role,
    adminId: verification.id,
    permissions: verification.permissions || ROLE_PERMISSIONS[verification.role] || [],
    pinRequired: isPinRequired()
  });
});

// Secure bridge: upgrades a verified authorized Admin Google Firebase ID Token (e.g., after Cloud Biometric passkey login on a fresh container) to a real HMAC-signed TK_SRV_ server session
app.post('/api/admin/cloud-session-bridge', apiRateLimiter(20), async (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const firebaseAdminToken = String(req.headers['x-firebase-admin-token'] || '').trim();
  const check = await verifyAuthorizedAdminFirebaseIdToken(firebaseAdminToken);
  if (!check.ok || !check.email) {
    return res.status(401).json({
      success: false,
      error: 'يتطلب التحقق من حساب جوجل المصرح للإدارة لربط الجلسة بالخادم.'
    });
  }

  const accounts = readServerAdminAccounts();
  const matched =
    accounts.find((a) => a.id === 'admin-super-primary' && a.isActive !== false) ||
    accounts.find((a) => a.role === 'SUPER_ADMIN' && a.isActive !== false);
  if (!matched) {
    return res.status(403).json({
      success: false,
      error: 'حساب المدير العام الرئيسي معطل حالياً.'
    });
  }

  const policy = getEffectiveSecurityPolicy();
  const now = Date.now();
  const expiresAt = now + policy.adminSessionHours * 60 * 60 * 1000;
  const resolvedRole: AdminRoleKey = matched.role;
  const resolvedPermissions = sanitizeServerAdminPermissions(matched.permissions, resolvedRole);

  const signedToken = signStructuredToken('TK_SRV_', {
    jti: crypto.randomBytes(12).toString('hex'),
    role: resolvedRole,
    id: matched.id,
    permissions: resolvedPermissions,
    iat: now,
    exp: expiresAt
  });

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(matched.id, 80),
    actorRole: resolvedRole,
    action: 'تفعيل جلسة إدارة عبر الربط السحابي الموثّق',
    targetShopName: check.email,
    details: 'تم التحقق من هوية جوجل المصرحة للإدارة وإصدار جلسة خادم موقّعة.',
    ip: clientIp,
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({
    success: true,
    token: signedToken,
    role: resolvedRole,
    adminId: matched.id,
    adminProfile: sanitizeServerAdminAccountOutput(matched),
    expiresAt,
    permissions: resolvedPermissions,
    pinRequired: isPinRequired()
  });
});

// Verified owner-only password reset: requires a valid Firebase ID token for an authorized Super Admin Google account
app.post('/api/admin/cloud-reset-password', apiRateLimiter(10), async (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const firebaseAdminToken = String(req.headers['x-firebase-admin-token'] || '').trim();
  const check = await verifyAuthorizedAdminFirebaseIdToken(firebaseAdminToken);
  if (!check.ok || !check.email) {
    return res.status(401).json({
      success: false,
      error: 'يتطلب تعيين كلمة المرور الجديدة تأكيد حساب جوجل المعتمد للإدارة.'
    });
  }

  const rawNewPass = typeof req.body?.newPassword === 'string' ? normalizeDigitsServer(req.body.newPassword.trim()) : '';
  if (rawNewPass.length < 6) {
    return res.status(400).json({
      success: false,
      error: 'كلمة المرور يجب أن لا تقل عن 6 خانات.'
    });
  }

  const accounts = readServerAdminAccounts();
  const matched =
    accounts.find((a) => a.id === 'admin-super-primary' && a.isActive !== false) ||
    accounts.find((a) => a.role === 'SUPER_ADMIN' && a.isActive !== false);
  if (!matched) {
    return res.status(403).json({
      success: false,
      error: 'حساب المدير العام الرئيسي معطل حالياً.'
    });
  }

  const newGateHash = await hashScryptSecretAsync(rawNewPass);
  const existingStore = readAdminSecrets();
  const nextRoles = existingStore.roles ? { ...existingStore.roles } : undefined;
  if (nextRoles?.SUPER_ADMIN) {
    const { passwordHash: _dropOldRolePass, ...restSuper } = nextRoles.SUPER_ADMIN;
    nextRoles.SUPER_ADMIN = restSuper;
  }
  const nowIso = new Date().toISOString();
  writeAdminSecrets({
    ...existingStore,
    gateHash: newGateHash,
    requirePin: false,
    ...(nextRoles ? { roles: nextRoles } : {}),
    claimedAt: existingStore.claimedAt || nowIso,
    updatedAt: nowIso
  });

  // Ensure primary super admin doesn't carry a stale per-account passwordHash overriding gateHash
  const cleanedAccounts = accounts.map((a) => {
    if (a.id !== matched.id) return a;
    const { passwordHash: _dropOldAccPass, ...rest } = a;
    return {
      ...rest,
      lastLoginAt: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' })
    };
  });
  writeServerAdminAccounts(cleanedAccounts);
  invalidateServerCloudBootstrapCache();

  clearServerFailedAttempts('admin_unified_login', clientIp);
  clearServerFailedAttempts('admin_unified_acct', matched.username.toLowerCase());
  clearServerFailedAttempts('admin_unified_acct', matched.email.toLowerCase());

  const policy = getEffectiveSecurityPolicy();
  const now = Date.now();
  const expiresAt = now + policy.adminSessionHours * 60 * 60 * 1000;
  const resolvedRole: AdminRoleKey = matched.role;
  const resolvedPermissions = sanitizeServerAdminPermissions(matched.permissions, resolvedRole);

  const signedToken = signStructuredToken('TK_SRV_', {
    jti: crypto.randomBytes(12).toString('hex'),
    role: resolvedRole,
    id: matched.id,
    permissions: resolvedPermissions,
    iat: now,
    exp: expiresAt
  });

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(matched.id, 80),
    actorRole: resolvedRole,
    action: 'إعادة تعيين كلمة مرور السوبر أدمن عبر التحقق السحابي',
    targetShopName: check.email,
    details: 'تم تحديث كلمة مرور السوبر أدمن بعد التحقق من حساب جوجل المعتمد وإصدار جلسة موثقة.',
    ip: clientIp,
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({
    success: true,
    token: signedToken,
    role: resolvedRole,
    adminId: matched.id,
    adminProfile: sanitizeServerAdminAccountOutput(matched),
    expiresAt,
    permissions: resolvedPermissions,
    pinRequired: false
  });
});

app.post('/api/admin/verify-pin', apiRateLimiter(30), requireAdminRole('STAFF'), async (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  if (!isPinRequired()) {
    return res.json({ success: true, pinSkipped: true });
  }
  const clientIp = getClientIp(req);
  const lock = getLockoutState(`admin_pin_${adminUser.role}`, clientIp);
  if (lock.isLocked) {
    return res.status(429).json({
      success: false,
      isLocked: true,
      remainingSeconds: lock.remainingSeconds,
      error: `تم تعليق التحقق مؤقتاً. يرجى الانتظار ${lock.remainingSeconds} ثانية.`
    });
  }

  const cleanPin = typeof req.body?.pin === 'string' ? normalizeDigitsServer(req.body.pin.trim()) : '';
  if (!cleanPin || !(await verifyAdminPinForRoleAsync(cleanPin, adminUser.role))) {
    const attempt = recordServerFailedAttempt(`admin_pin_${adminUser.role}`, clientIp);
    return res.status(attempt.isLocked ? 429 : 401).json({
      success: false,
      isLocked: attempt.isLocked,
      remainingSeconds: attempt.remainingSeconds,
      remainingAttempts: attempt.remainingAttempts,
      error: attempt.isLocked
        ? 'تم استنفاد المحاولات. تم تعليق التحقق مؤقتاً لمدة 60 ثانية.'
        : `رمز PIN غير صحيح. متبقي (${attempt.remainingAttempts}) محاولات.`
    });
  }

  clearServerFailedAttempts(`admin_pin_${adminUser.role}`, clientIp);
  return res.json({ success: true });
});

// ==========================================
// WEBAUTHN PASSKEY (BIOMETRIC) & RECOVERY ROUTES
// ==========================================
const passkeyChallengeStore = new Map<string, { challengeB64: string; expiresAt: number }>();

function pruneExpiredPasskeyChallenges(): void {
  const now = Date.now();
  for (const [k, v] of passkeyChallengeStore.entries()) {
    if (v.expiresAt <= now) passkeyChallengeStore.delete(k);
  }
}

function base64UrlToBufferServer(b64u: string): Buffer {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  return Buffer.from(b64 + pad, 'base64');
}

function verifyWebAuthnAssertionOnServer(params: {
  publicKeySpkiB64: string;
  expectedChallengeB64: string;
  expectedHosts: string[];
  expectedSignCount?: number;
  clientDataJSONB64: string;
  authenticatorDataB64: string;
  signatureB64: string;
}): { valid: boolean; signCount: number } {
  try {
    const clientDataBuf = base64UrlToBufferServer(params.clientDataJSONB64);
    const clientData = JSON.parse(clientDataBuf.toString('utf8')) as {
      type?: string;
      challenge?: string;
      origin?: string;
    };
    if (clientData.type !== 'webauthn.get') return { valid: false, signCount: 0 };
    if (clientData.challenge !== params.expectedChallengeB64) return { valid: false, signCount: 0 };
    if (typeof clientData.origin !== 'string' || !clientData.origin) return { valid: false, signCount: 0 };
    if (params.expectedHosts.length > 0) {
      let originHost = '';
      try {
        originHost = new URL(clientData.origin).hostname.toLowerCase();
      } catch {
        return { valid: false, signCount: 0 };
      }
      if (!params.expectedHosts.some((h) => h === originHost)) {
        return { valid: false, signCount: 0 };
      }
    }

    const authDataBuf = base64UrlToBufferServer(params.authenticatorDataB64);
    if (authDataBuf.length < 37) return { valid: false, signCount: 0 };
    // Both User Present (0x01) and User Verified (0x04) are required for biometric login
    if ((authDataBuf[32] & 0x05) !== 0x05) return { valid: false, signCount: 0 };

    const signCount = authDataBuf.readUInt32BE(33);
    if (
      typeof params.expectedSignCount === 'number' &&
      params.expectedSignCount > 0 &&
      signCount > 0 &&
      signCount <= params.expectedSignCount
    ) {
      return { valid: false, signCount };
    }

    if (params.expectedHosts.length > 0) {
      const rpIdHash = authDataBuf.subarray(0, 32);
      const hostMatches = params.expectedHosts.some((h) => {
        const expectedHash = crypto.createHash('sha256').update(h).digest();
        return crypto.timingSafeEqual(rpIdHash, expectedHash);
      });
      if (!hostMatches) return { valid: false, signCount };
    }

    const clientDataHash = crypto.createHash('sha256').update(clientDataBuf).digest();
    const signedPayload = Buffer.concat([authDataBuf, clientDataHash]);
    const sigBuf = base64UrlToBufferServer(params.signatureB64);
    const pubKeyObj = crypto.createPublicKey({
      key: Buffer.from(params.publicKeySpkiB64, 'base64'),
      format: 'der',
      type: 'spki'
    });
    return {
      valid: crypto.verify('sha256', signedPayload, pubKeyObj, sigBuf),
      signCount
    };
  } catch {
    return { valid: false, signCount: 0 };
  }
}

app.post('/api/admin/passkey/challenge', apiRateLimiter(30), (_req: Request, res: Response) => {
  pruneExpiredPasskeyChallenges();
  if (passkeyChallengeStore.size > 500) {
    passkeyChallengeStore.clear();
  }
  const challengeB64 = crypto
    .randomBytes(32)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  const challengeToken = crypto.randomBytes(18).toString('hex');
  passkeyChallengeStore.set(challengeToken, {
    challengeB64,
    expiresAt: Date.now() + 2 * 60 * 1000
  });
  const store = readAdminSecrets();
  // Return only opaque credential IDs needed for WebAuthn allowCredentials (never expose device labels unauthenticated)
  const credentials = (Array.isArray(store.passkeys) ? store.passkeys : []).map((p) => ({
    id: p.id
  }));
  return res.json({
    success: true,
    challengeToken,
    challengeB64,
    credentials
  });
});

app.get('/api/admin/passkeys', apiRateLimiter(30), requireAdminRole('SUPER_ADMIN'), (_req: Request, res: Response) => {
  const store = readAdminSecrets();
  const passkeys = (Array.isArray(store.passkeys) ? store.passkeys : []).map((p) => ({
    id: p.id,
    adminId: p.adminId,
    role: p.role,
    label: p.label,
    createdAt: p.createdAt,
    lastUsedAt: p.lastUsedAt
  }));
  const recoveryCodesCount = Array.isArray(store.recoveryCodeHashes) ? store.recoveryCodeHashes.length : 0;
  return res.json({ success: true, passkeys, recoveryCodesCount });
});

app.post('/api/admin/passkey/register', apiRateLimiter(15), requireAdminRole('SUPER_ADMIN'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const { credentialId, publicKeySpkiB64, algorithm, deviceLabel } = req.body || {};
  const cleanId = typeof credentialId === 'string' ? credentialId.trim() : '';
  const cleanPk = typeof publicKeySpkiB64 === 'string' ? publicKeySpkiB64.trim() : '';
  if (cleanId.length < 8 || cleanPk.length < 16) {
    return res.status(400).json({ success: false, error: 'بيانات مفتاح البصمة غير صالحة.' });
  }
  try {
    crypto.createPublicKey({
      key: Buffer.from(cleanPk, 'base64'),
      format: 'der',
      type: 'spki'
    });
  } catch {
    return res.status(400).json({ success: false, error: 'صيغة المفتاح العام للبصمة غير مدعومة.' });
  }

  const store = readAdminSecrets();
  const existing = Array.isArray(store.passkeys) ? store.passkeys : [];
  const nextEntry: ServerAdminPasskey = {
    id: sanitizeSecurityText(cleanId, 512),
    publicKeySpkiB64: cleanPk,
    alg: typeof algorithm === 'number' ? algorithm : -7,
    adminId: adminUser.id || 'admin-super-primary',
    role: adminUser.role || 'SUPER_ADMIN',
    label: sanitizeSecurityText(deviceLabel || 'جهاز الإدارة الموثوق', 120),
    createdAt: new Date().toISOString()
  };
  store.passkeys = [nextEntry, ...existing.filter((p) => p.id !== nextEntry.id)].slice(0, 10);
  store.updatedAt = new Date().toISOString();
  writeAdminSecrets(store);

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || 'superadmin', 64),
    actorRole: adminUser.role,
    action: 'تسجيل بصمة جهاز للدخول الإداري',
    targetShopName: 'بوابة الإدارة العليا',
    details: `تم ربط بصمة جديدة (${nextEntry.label}) بنجاح.`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({
    success: true,
    passkeys: store.passkeys.map((p) => ({
      id: p.id,
      adminId: p.adminId,
      role: p.role,
      label: p.label,
      createdAt: p.createdAt,
      lastUsedAt: p.lastUsedAt
    }))
  });
});

app.delete('/api/admin/passkey/:credentialId', apiRateLimiter(15), requireAdminRole('SUPER_ADMIN'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const targetId = String(req.params.credentialId || '').trim();
  const store = readAdminSecrets();
  const existing = Array.isArray(store.passkeys) ? store.passkeys : [];
  store.passkeys = existing.filter((p) => p.id !== targetId);
  store.updatedAt = new Date().toISOString();
  writeAdminSecrets(store);

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || 'superadmin', 64),
    actorRole: adminUser.role,
    action: 'حذف بصمة جهاز مسجلة',
    targetShopName: 'بوابة الإدارة العليا',
    details: 'تمت إزالة بصمة جهاز من بوابة الإدارة.',
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({
    success: true,
    passkeys: store.passkeys.map((p) => ({
      id: p.id,
      adminId: p.adminId,
      role: p.role,
      label: p.label,
      createdAt: p.createdAt,
      lastUsedAt: p.lastUsedAt
    }))
  });
});

app.post('/api/admin/passkey/login', apiRateLimiter(30), async (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const lock = getLockoutState('admin_unified_login', clientIp);
  if (lock.isLocked) {
    return res.status(429).json({
      success: false,
      isLocked: true,
      remainingSeconds: lock.remainingSeconds,
      error: `بوابة الإدارة مقفلة مؤقتاً. يرجى الانتظار ${lock.remainingSeconds} ثانية.`
    });
  }

  const { challengeToken, credentialId, clientDataJSONB64, authenticatorDataB64, signatureB64 } = req.body || {};
  if (
    typeof challengeToken !== 'string' ||
    typeof credentialId !== 'string' ||
    typeof clientDataJSONB64 !== 'string' ||
    typeof authenticatorDataB64 !== 'string' ||
    typeof signatureB64 !== 'string'
  ) {
    return res.status(400).json({ success: false, error: 'بيانات التحقق بالبصمة غير مكتملة.' });
  }

  const challengeEntry = passkeyChallengeStore.get(challengeToken);
  passkeyChallengeStore.delete(challengeToken); // single-use
  if (!challengeEntry || challengeEntry.expiresAt < Date.now()) {
    return res.status(401).json({ success: false, error: 'انتهت صلاحية جلسة التحقق بالبصمة. حاول مرة أخرى.' });
  }

  const store = readAdminSecrets();
  const passkeys = Array.isArray(store.passkeys) ? store.passkeys : [];
  const matchedCred = passkeys.find((p) => p.id === credentialId);
  if (!matchedCred) {
    const attempt = recordServerFailedAttempt('admin_unified_login', clientIp);
    return res.status(attempt.isLocked ? 429 : 401).json({
      success: false,
      isLocked: attempt.isLocked,
      remainingSeconds: attempt.remainingSeconds,
      remainingAttempts: attempt.remainingAttempts,
      error: 'هذه البصمة غير مسجلة في النظام. يمكنك الدخول بكلمة المرور أو رمز الاسترداد.'
    });
  }

  const parseHostnameSafe = (raw?: string): string => {
    const clean = String(raw || '').trim();
    if (!clean) return '';
    try {
      return new URL(clean.includes('://') ? clean : `https://${clean}`).hostname.toLowerCase();
    } catch {
      return clean.split(',')[0].trim().replace(/:\d+$/, '').toLowerCase();
    }
  };
  const forwardedHostRaw = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const hostHeaderRaw = String(req.headers.host || '').trim();
  const hostCandidates = Array.from(
    new Set(
      [
        parseHostnameSafe(req.hostname),
        parseHostnameSafe(forwardedHostRaw),
        parseHostnameSafe(hostHeaderRaw),
        parseHostnameSafe(process.env.APP_URL),
        parseHostnameSafe(process.env.SHARED_APP_URL)
      ].filter(Boolean)
    )
  );

  const verificationResult = verifyWebAuthnAssertionOnServer({
    publicKeySpkiB64: matchedCred.publicKeySpkiB64,
    expectedChallengeB64: challengeEntry.challengeB64,
    expectedHosts: hostCandidates,
    expectedSignCount: matchedCred.signCount,
    clientDataJSONB64,
    authenticatorDataB64,
    signatureB64
  });

  if (!verificationResult.valid) {
    const attempt = recordServerFailedAttempt('admin_unified_login', clientIp);
    return res.status(attempt.isLocked ? 429 : 401).json({
      success: false,
      isLocked: attempt.isLocked,
      remainingSeconds: attempt.remainingSeconds,
      remainingAttempts: attempt.remainingAttempts,
      error: 'تعذر التحقق من توقيع البصمة. حاول مرة أخرى أو استخدم كلمة المرور.'
    });
  }

  const accounts = readServerAdminAccounts();
  const targetAccount =
    accounts.find((a) => a.id === matchedCred.adminId) ||
    accounts.find((a) => a.id === 'admin-super-primary') ||
    accounts[0];

  if (!targetAccount || targetAccount.isActive === false) {
    return res.status(403).json({ success: false, error: 'الحساب الإداري المرتبط بهذه البصمة معطل حالياً.' });
  }

  clearServerFailedAttempts('admin_unified_login', clientIp);
  const targetRole = targetAccount.role;
  const policy = getEffectiveSecurityPolicy();
  const now = Date.now();
  const expiresAt = now + policy.adminSessionHours * 60 * 60 * 1000;
  const resolvedPermissions = sanitizeServerAdminPermissions(targetAccount.permissions, targetRole);
  const signedToken = signStructuredToken('TK_SRV_', {
    jti: crypto.randomBytes(12).toString('hex'),
    role: targetRole,
    id: targetAccount.id,
    permissions: resolvedPermissions,
    iat: now,
    exp: expiresAt
  });

  store.passkeys = passkeys.map((p) =>
    p.id === matchedCred.id
      ? {
          ...p,
          lastUsedAt: new Date().toISOString(),
          signCount: verificationResult.signCount > 0 ? verificationResult.signCount : p.signCount
        }
      : p
  );
  writeAdminSecrets(store);

  const updatedAccounts = accounts.map((a) =>
    a.id === targetAccount.id
      ? { ...a, lastLoginAt: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }) }
      : a
  );
  writeServerAdminAccounts(updatedAccounts);

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: targetAccount.username,
    actorRole: targetRole,
    action: 'تسجيل دخول إداري بالبصمة (WebAuthn)',
    targetShopName: 'لوحة القيادة الإدارية',
    details: `تم دخول (${targetAccount.name}) عبر بصمة الجهاز (${matchedCred.label}).`,
    ip: clientIp,
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({
    success: true,
    token: signedToken,
    role: targetRole,
    adminId: targetAccount.id,
    adminProfile: sanitizeServerAdminAccountOutput(targetAccount),
    expiresAt,
    permissions: resolvedPermissions,
    pinRequired: isPinRequired()
  });
});

app.post('/api/admin/recovery-codes/regenerate', apiRateLimiter(10), requireAdminRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const provided = Array.isArray(req.body?.codes)
    ? req.body.codes.filter((c: unknown): c is string => typeof c === 'string' && c.trim().length >= 8).slice(0, 6)
    : [];
  const plainCodes: string[] =
    provided.length >= 2
      ? provided.map((c: string) => c.trim().toUpperCase())
      : Array.from({ length: 4 }, () => {
          const bytes = crypto.randomBytes(8);
          const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
          return `GHRZ-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
        });

  const normalizedCodes = plainCodes
    .map((c) => normalizeDigitsServer(c).trim().toLowerCase().replace(/[^a-z0-9]/g, ''))
    .filter((c) => c.length >= 8);

  const hashes = await Promise.all(normalizedCodes.map((c) => hashScryptSecretAsync(c)));
  const store = readAdminSecrets();
  store.recoveryCodeHashes = hashes;
  store.updatedAt = new Date().toISOString();
  writeAdminSecrets(store);

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || 'superadmin', 64),
    actorRole: adminUser.role,
    action: 'توليد أكواد استرداد احتياطية للإدارة',
    targetShopName: 'بوابة الإدارة العليا',
    details: `تم إنشاء (${hashes.length}) أكواد استرداد لمرة واحدة.`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true, codes: plainCodes, recoveryCodesCount: hashes.length });
});

app.post('/api/admin/recovery-login', apiRateLimiter(15), async (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const lock = getLockoutState('admin_unified_login', clientIp);
  if (lock.isLocked) {
    return res.status(429).json({
      success: false,
      isLocked: true,
      remainingSeconds: lock.remainingSeconds,
      error: `بوابة الإدارة مقفلة مؤقتاً. يرجى الانتظار ${lock.remainingSeconds} ثانية.`
    });
  }

  const rawCode = typeof req.body?.recoveryCode === 'string' ? req.body.recoveryCode : '';
  const normalizedCode = normalizeDigitsServer(rawCode).trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!normalizedCode) {
    return res.status(400).json({ success: false, error: 'يرجى إدخال رمز الاسترداد.' });
  }

  const store = readAdminSecrets();
  const hashes = Array.isArray(store.recoveryCodeHashes) ? store.recoveryCodeHashes : [];
  if (hashes.length === 0) {
    return res.status(404).json({ success: false, error: 'لا توجد أكواد استرداد محفوظة. استخدم كلمة المرور.' });
  }

  let matchedIdx = -1;
  for (let i = 0; i < hashes.length; i++) {
    if (await verifyScryptSecretAsync(normalizedCode, hashes[i])) {
      matchedIdx = i;
      break;
    }
  }

  if (matchedIdx < 0) {
    const attempt = recordServerFailedAttempt('admin_unified_login', clientIp);
    return res.status(attempt.isLocked ? 429 : 401).json({
      success: false,
      isLocked: attempt.isLocked,
      remainingSeconds: attempt.remainingSeconds,
      remainingAttempts: attempt.remainingAttempts,
      error: attempt.isLocked
        ? 'تم تعليق الدخول مؤقتاً لتجاوز المحاولات.'
        : `رمز الاسترداد غير صحيح. متبقي (${attempt.remainingAttempts}) محاولات.`
    });
  }

  // Consume single-use recovery code
  store.recoveryCodeHashes = hashes.filter((_, idx) => idx !== matchedIdx);
  store.updatedAt = new Date().toISOString();
  writeAdminSecrets(store);

  clearServerFailedAttempts('admin_unified_login', clientIp);
  const accounts = readServerAdminAccounts();
  const targetAccount = accounts.find((a) => a.id === 'admin-super-primary') || accounts[0];
  if (!targetAccount || targetAccount.isActive === false) {
    return res.status(403).json({ success: false, error: 'الحساب الإداري معطل حالياً.' });
  }
  const targetRole = targetAccount.role;
  const policy = getEffectiveSecurityPolicy();
  const now = Date.now();
  const expiresAt = now + policy.adminSessionHours * 60 * 60 * 1000;
  const resolvedPermissions = sanitizeServerAdminPermissions(targetAccount.permissions, targetRole);
  const signedToken = signStructuredToken('TK_SRV_', {
    jti: crypto.randomBytes(12).toString('hex'),
    role: targetRole,
    id: targetAccount.id,
    permissions: resolvedPermissions,
    iat: now,
    exp: expiresAt
  });

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: targetAccount.username,
    actorRole: targetRole,
    action: 'تسجيل دخول إداري برمز الاسترداد الاحتياطي',
    targetShopName: 'لوحة القيادة الإدارية',
    details: `تم استخدام كود استرداد لمرة واحدة (المتبقي ${store.recoveryCodeHashes.length}).`,
    ip: clientIp,
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({
    success: true,
    token: signedToken,
    role: targetRole,
    adminId: targetAccount.id,
    adminProfile: sanitizeServerAdminAccountOutput(targetAccount),
    expiresAt,
    permissions: resolvedPermissions,
    pinRequired: isPinRequired(),
    remainingRecoveryCodes: store.recoveryCodeHashes.length
  });
});

app.post('/api/admin/logout', apiRateLimiter(30), (req: Request, res: Response) => {
  const adminVer = verifyAdminToken(req.headers.authorization);
  if (adminVer.valid && adminVer.jti) {
    revokeJti(adminVer.jti, adminVer.exp || Date.now() + 8 * 60 * 60 * 1000);
  }
  const rawGate = typeof req.body?.gateToken === 'string' ? req.body.gateToken : undefined;
  const gateVer = verifyStructuredToken<VerifiedGatePayload>(rawGate, 'TK_GATE_');
  if (gateVer.valid && gateVer.payload?.jti) {
    revokeJti(gateVer.payload.jti, gateVer.payload.exp || Date.now() + 15 * 60 * 1000);
  }
  return res.json({ success: true });
});

app.post('/api/admin/security-settings', apiRateLimiter(20), requireAdminRole('SUPER_ADMIN', 'MANAGE_SETTINGS'), async (req: Request, res: Response) => {
  const verification = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const { currentMasterPassword, newMasterPassword, newPortalPasscode, clearPortalPasscode, newSecurityPin, newMfaKey, requirePin } = req.body || {};
  const store = readAdminSecrets();
  let updatedLabel = '';

  const env = getEnvAdminSecrets();
  if (typeof clearPortalPasscode === 'boolean' && clearPortalPasscode) {
    if (verification.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, error: 'تعديل كلمة مرور البوابة المبدئية مخصص للمدير العام الأعلى فقط.' });
    }
    if (env.gatePasscode) {
      return res.status(409).json({ success: false, error: 'رمز البوابة المبدئية مُثبّت عبر إعدادات الأسرار (ADMIN_GATE_PASSCODE). عدّله من Settings -> Secrets.' });
    }
    delete store.portalPasscodeHash;
    store.claimedAt = store.claimedAt || new Date().toISOString();
    updatedLabel = 'إعادة ربط البوابة المبدئية بكلمة مرور الإدارة الموحدة';
  } else if (typeof newPortalPasscode === 'string' && newPortalPasscode.trim()) {
    if (verification.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, error: 'تعديل كلمة مرور البوابة المبدئية مخصص للمدير العام الأعلى فقط.' });
    }
    if (env.gatePasscode) {
      return res.status(409).json({ success: false, error: 'رمز البوابة المبدئية مُثبّت عبر إعدادات الأسرار (ADMIN_GATE_PASSCODE). عدّله من Settings -> Secrets.' });
    }
    const nextPortal = newPortalPasscode.trim();
    if (nextPortal.length < 4) {
      return res.status(400).json({ success: false, error: 'كلمة المرور المبدئية يجب أن لا تقل عن 4 خانات.' });
    }
    store.portalPasscodeHash = await hashScryptSecretAsync(nextPortal);
    store.claimedAt = store.claimedAt || new Date().toISOString();
    updatedLabel = 'تعيين كلمة مرور مبدئية بسيطة لإخفاء شاشة الإدارة عن العملاء';
  } else if (typeof requirePin === 'boolean') {
    if (requirePin) {
      const candidatePin = typeof newSecurityPin === 'string' ? normalizeDigitsServer(newSecurityPin.trim()) : '';
      if (candidatePin) {
        if (!/^\d{4,8}$/.test(candidatePin)) {
          return res.status(400).json({ success: false, error: 'رمز PIN يجب أن يتكون من 4 إلى 8 أرقام.' });
        }
        const nextPinHash = await hashScryptSecretAsync(candidatePin);
        store.pinHash = nextPinHash;
        store.roles = store.roles || {};
        store.roles.SUPER_ADMIN = { ...(store.roles.SUPER_ADMIN || {}), pinHash: nextPinHash };
      } else if (!store.pinHash && !store.roles?.SUPER_ADMIN?.pinHash && !env.securityPin) {
        return res.status(400).json({ success: false, error: 'يرجى تعيين رمز PIN (4-8 أرقام) قبل تفعيل التحقق الثنائي.' });
      }
      store.requirePin = true;
      store.claimedAt = store.claimedAt || new Date().toISOString();
      updatedLabel = 'تفعيل التحقق الثنائي برمز PIN';
    } else {
      if (env.securityPin) {
        return res.status(409).json({ success: false, error: 'رمز PIN مُثبّت ومُفعّل عبر إعدادات الأسرار (ADMIN_SECURITY_PIN). عدّله من Settings -> Secrets.' });
      }
      store.requirePin = false;
      store.claimedAt = store.claimedAt || new Date().toISOString();
      updatedLabel = 'تعطيل رمز PIN الإلزامي (دخول مباشر بكلمة المرور)';
    }
  } else if (typeof newMasterPassword === 'string' && newMasterPassword.trim()) {
    if (env.masterPassword) {
      return res.status(409).json({ success: false, error: 'كلمة المرور الرئيسية مُثبّتة عبر إعدادات الأسرار (ADMIN_MASTER_PASSWORD). عدّلها من Settings -> Secrets.' });
    }
    const cur = typeof currentMasterPassword === 'string' ? currentMasterPassword.trim() : '';
    if (!(await verifyMasterGatePasswordAsync(cur))) {
      return res.status(401).json({ success: false, error: 'كلمة المرور الرئيسية الحالية غير صحيحة.' });
    }
    const nextPass = newMasterPassword.trim();
    const passCheck = validatePasswordAgainstPolicy(nextPass);
    if (!passCheck.ok) {
      return res.status(400).json({ success: false, error: passCheck.error });
    }
    const nextHash = await hashScryptSecretAsync(nextPass);
    const changedAt = Date.now();
    store.gateHash = nextHash;
    store.roles = store.roles || {};
    store.roles.SUPER_ADMIN = { ...(store.roles.SUPER_ADMIN || {}), passwordHash: nextHash };
    store.claimedAt = store.claimedAt || new Date().toISOString();
    const accounts = readServerAdminAccounts();
    const superIdx = accounts.findIndex((a) => a.id === 'admin-super-primary');
    if (superIdx !== -1) {
      accounts[superIdx] = {
        ...accounts[superIdx],
        ...(accounts[superIdx].passwordHash ? { passwordHash: nextHash } : {}),
        passwordChangedAt: changedAt
      };
      writeServerAdminAccounts(accounts);
    }
    updatedLabel = 'تحديث كلمة المرور الرئيسية لبوابة الإدارة';
  } else if (typeof newSecurityPin === 'string' && newSecurityPin.trim()) {
    if (env.securityPin) {
      return res.status(409).json({ success: false, error: 'رمز PIN مُثبّت عبر إعدادات الأسرار (ADMIN_SECURITY_PIN). عدّله من Settings -> Secrets.' });
    }
    const nextPin = normalizeDigitsServer(newSecurityPin.trim());
    if (!/^\d{4,8}$/.test(nextPin)) {
      return res.status(400).json({ success: false, error: 'رمز PIN يجب أن يتكون من 4 إلى 8 أرقام.' });
    }
    const nextPinHash = await hashScryptSecretAsync(nextPin);
    store.pinHash = nextPinHash;
    store.roles = store.roles || {};
    store.roles.SUPER_ADMIN = { ...(store.roles.SUPER_ADMIN || {}), pinHash: nextPinHash };
    store.requirePin = true;
    store.claimedAt = store.claimedAt || new Date().toISOString();
    updatedLabel = 'تحديث رمز PIN الثنائي لبوابة الإدارة';
  } else if (typeof newMfaKey === 'string' && newMfaKey.trim()) {
    const nextKey = newMfaKey.trim().toUpperCase();
    if (nextKey.length < 6) {
      return res.status(400).json({ success: false, error: 'مفتاح التشفير يجب ألا يقل عن 6 خانات.' });
    }
    store.mfaKeyHash = await hashScryptSecretAsync(nextKey);
    store.claimedAt = store.claimedAt || new Date().toISOString();
    updatedLabel = 'تحديث مفتاح MFA المركزي';
  } else {
    return res.status(400).json({ success: false, error: 'لم يتم إرسال إعداد أمان صالح للتحديث.' });
  }

  store.updatedAt = new Date().toISOString();
  writeAdminSecrets(store);

  // If the master password changed, re-issue a fresh session token for the active primary SUPER_ADMIN caller while all older sessions stay invalidated
  let refreshedToken: string | undefined;
  let refreshedExpiresAt: number | undefined;
  if (typeof newMasterPassword === 'string' && newMasterPassword.trim() && verification.id === 'admin-super-primary') {
    const policy = getEffectiveSecurityPolicy();
    const issueTime = Date.now() + 1;
    refreshedExpiresAt = issueTime + policy.adminSessionHours * 60 * 60 * 1000;
    refreshedToken = signStructuredToken('TK_SRV_', {
      jti: crypto.randomBytes(12).toString('hex'),
      role: verification.role,
      id: verification.id,
      permissions: [...(ROLE_PERMISSIONS[verification.role] || [])],
      iat: issueTime,
      exp: refreshedExpiresAt
    });
  }

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(verification.id || 'super-admin', 80),
    actorRole: verification.role,
    action: updatedLabel,
    targetShopName: 'إعدادات أمان المنصة',
    details: 'تم تحديث إعدادات التحقق والأمان على الخادم بنجاح.',
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({
    success: true,
    pinRequired: isPinRequired(),
    hasPinConfigured: Boolean(env.securityPin || store.pinHash || store.roles?.SUPER_ADMIN?.pinHash),
    hasCustomPortalPasscode: Boolean(env.gatePasscode || store.portalPasscodeHash),
    envGatePasscodeSet: Boolean(env.gatePasscode),
    ...(refreshedToken ? { refreshedToken, refreshedExpiresAt } : {})
  });
});

app.post('/api/admin/role-credentials', apiRateLimiter(20), requireAdminRole('SUPER_ADMIN', 'MANAGE_ADMINS'), async (req: Request, res: Response) => {
  const verification = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const { role, factor, value } = req.body || {};
  if (role !== 'SUPER_ADMIN' && role !== 'ADMIN' && role !== 'STAFF') {
    return res.status(400).json({ success: false, error: 'الدور الإداري غير صالح.' });
  }
  const targetRole = role as AdminRoleKey;
  if (factor !== 'password' && factor !== 'pin' && factor !== 'mfaKey') {
    return res.status(400).json({ success: false, error: 'نوع عامل التحقق غير صالح.' });
  }
  const clean = typeof value === 'string' ? value.trim() : '';
  if (factor === 'pin' && !/^\d{4,8}$/.test(clean)) {
    return res.status(400).json({ success: false, error: 'رمز PIN يجب أن يتكون من 4 إلى 8 أرقام.' });
  }
  if (factor !== 'pin' && clean.length < 4) {
    return res.status(400).json({ success: false, error: 'القيمة يجب ألا تقل عن 4 خانات.' });
  }

  const store = readAdminSecrets();
  store.roles = store.roles || {};
  store.roles[targetRole] = store.roles[targetRole] || {};
  if (factor === 'password') store.roles[targetRole]!.passwordHash = await hashScryptSecretAsync(clean);
  if (factor === 'pin') store.roles[targetRole]!.pinHash = await hashScryptSecretAsync(clean);
  if (factor === 'mfaKey') store.roles[targetRole]!.mfaKeyHash = await hashScryptSecretAsync(clean.toUpperCase());
  store.updatedAt = new Date().toISOString();
  writeAdminSecrets(store);

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(verification.id || 'super-admin', 80),
    actorRole: verification.role,
    action: `تحديث عامل (${factor}) للدور (${targetRole})`,
    targetShopName: 'الصلاحيات الإدارية',
    details: 'تم حفظ عامل التحقق المشفر بالخادم.',
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true });
});

// ==========================================
// ENTERPRISE SECURITY OVERVIEW, POLICIES, LOCKOUTS & SESSION CONTROL
// ==========================================

app.get('/api/admin/security-overview', apiRateLimiter(60), requireAdminRole('STAFF'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string; iat?: number; exp?: number };
  const store = readAdminSecrets();
  const policy = getEffectiveSecurityPolicy();
  const accounts = readServerAdminAccounts();
  const now = Date.now();

  const activeLockouts: Array<{ scope: string; remainingSeconds: number }> = [];
  for (const [key, rec] of serverLockoutMap.entries()) {
    if (rec.lockedUntil > now) {
      const [scopePart] = key.split(':');
      activeLockouts.push({
        scope: scopePart || 'auth',
        remainingSeconds: Math.ceil((rec.lockedUntil - now) / 1000)
      });
    }
  }

  let revokedTokensCount = 0;
  for (const [, exp] of revokedJtis.entries()) {
    if (exp > now) revokedTokensCount++;
  }

  return res.json({
    success: true,
    policy,
    controls: {
      preGateEnabled: policy.enforcePreGateLock,
      hasCustomPortalPasscode: Boolean(store.portalPasscodeHash),
      scryptHashingActive: true,
      pinRequired: isPinRequired(),
      hasPinConfigured: Boolean(store.pinHash || store.roles?.SUPER_ADMIN?.pinHash),
      hasMfaKeyConfigured: Boolean(store.mfaKeyHash),
      rateLimiterActive: true,
      rbacSeparationActive: accounts.length > 0,
      auditTrailActive: true,
      secretsUpdatedAt: store.updatedAt || store.claimedAt || null,
      minAllowedIat: store.minAllowedIat || null
    },
    metrics: {
      activeLockoutsCount: activeLockouts.length,
      activeLockouts: activeLockouts.slice(0, 20),
      revokedTokensCount,
      activeAdminAccountsCount: accounts.filter((a) => a.isActive !== false).length,
      totalAdminAccountsCount: accounts.length,
      customPasswordAdminsCount: accounts.filter((a) => Boolean(a.passwordHash)).length,
      securityEventsCount: serverSecurityLogs.length,
      auditLogsCount: serverAuditLogs.length
    },
    activeSession: {
      role: adminUser.role,
      adminId: adminUser.id || adminUser.role,
      issuedAt: adminUser.iat || null,
      expiresAt: adminUser.exp || null
    },
    recentSecurityEvents: serverSecurityLogs.slice(0, 60)
  });
});

app.post('/api/admin/security-policy', apiRateLimiter(30), requireAdminRole('SUPER_ADMIN', 'MANAGE_SETTINGS'), (req: Request, res: Response) => {
  const actor = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const body = req.body || {};
  const store = readAdminSecrets();
  const current = getEffectiveSecurityPolicy();

  const pickNum = (v: unknown, allowed: number[], fallback: number) =>
    typeof v === 'number' && allowed.includes(v) ? v : fallback;

  const nextPolicy: AdminSecurityPolicy = {
    maxLoginAttempts: pickNum(body.maxLoginAttempts, [3, 5, 8, 10], current.maxLoginAttempts),
    lockoutDurationSeconds: pickNum(body.lockoutDurationSeconds, [60, 300, 900, 1800], current.lockoutDurationSeconds),
    adminSessionHours: pickNum(body.adminSessionHours, [4, 8, 12, 24], current.adminSessionHours),
    workshopSessionHours: pickNum(body.workshopSessionHours, [4, 8, 12, 24], current.workshopSessionHours),
    inactivityTimeoutMinutes: pickNum(body.inactivityTimeoutMinutes, [0, 15, 30, 60, 120], current.inactivityTimeoutMinutes),
    minPasswordLength: pickNum(body.minPasswordLength, [4, 6, 8, 10], current.minPasswordLength),
    requireStrongPasswords: typeof body.requireStrongPasswords === 'boolean' ? body.requireStrongPasswords : current.requireStrongPasswords,
    enforcePreGateLock: typeof body.enforcePreGateLock === 'boolean' ? body.enforcePreGateLock : current.enforcePreGateLock
  };

  store.policy = nextPolicy;
  store.claimedAt = store.claimedAt || new Date().toISOString();
  store.updatedAt = new Date().toISOString();
  writeAdminSecrets(store);

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(actor.id || 'super-admin', 80),
    actorRole: actor.role,
    action: 'تحديث سياسات الأمان والجلسات',
    targetShopName: 'إعدادات أمان المنصة',
    details: `محاولات الحظر: ${nextPolicy.maxLoginAttempts} · مدة الحظر: ${nextPolicy.lockoutDurationSeconds}ث · جلسة الإدارة: ${nextPolicy.adminSessionHours}س · طول المرور: ${nextPolicy.minPasswordLength}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true, policy: nextPolicy });
});

app.post('/api/admin/clear-lockouts', apiRateLimiter(30), requireAdminRole('ADMIN', 'MANAGE_SETTINGS'), (req: Request, res: Response) => {
  const actor = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const clearedLockouts = serverLockoutMap.size;
  serverLockoutMap.clear();
  apiRateLimitMap.clear();

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(actor.id || 'admin', 80),
    actorRole: actor.role,
    action: 'فك أقفال الحظر على الخادم',
    targetShopName: 'جدار الحماية والأمان',
    details: `تم تحرير (${clearedLockouts}) سجل حظر مؤقت ومحدد المعدل على الخادم.`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true, clearedLockouts });
});

app.post('/api/admin/revoke-all-sessions', apiRateLimiter(15), requireAdminRole('SUPER_ADMIN', 'MANAGE_SETTINGS'), (req: Request, res: Response) => {
  const actor = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const store = readAdminSecrets();
  const now = Date.now();
  const cutoff = now;
  const freshIat = now + 2;
  store.minAllowedIat = cutoff;
  store.claimedAt = store.claimedAt || new Date().toISOString();
  store.updatedAt = new Date().toISOString();
  writeAdminSecrets(store);

  const policy = getEffectiveSecurityPolicy();
  const expiresAt = freshIat + policy.adminSessionHours * 60 * 60 * 1000;
  const accounts = readServerAdminAccounts();
  const currentAcc = accounts.find((a) => a.id === actor.id) || accounts.find((a) => a.role === actor.role);
  const resolvedPermissions = currentAcc
    ? sanitizeServerAdminPermissions(currentAcc.permissions, actor.role)
    : [...(ROLE_PERMISSIONS[actor.role] || [])];

  const freshToken = signStructuredToken('TK_SRV_', {
    jti: crypto.randomBytes(12).toString('hex'),
    role: actor.role,
    id: actor.id || 'admin-super-primary',
    permissions: resolvedPermissions,
    iat: freshIat,
    exp: expiresAt
  });

  pushSecurityLog({
    id: `sec-revoke-all-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
    type: 'sessions_revoked',
    identifier: sanitizeSecurityText(actor.id || actor.role, 64),
    ip: getClientIp(req),
    details: 'تم إنهاء وإبطال كافة الجلسات الإدارية السابقة عبر جميع الأجهزة وإصدار جلسة جديدة موثقة.'
  });

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(actor.id || 'super-admin', 80),
    actorRole: actor.role,
    action: 'إنهاء كافة الجلسات الإدارية النشطة',
    targetShopName: 'الأمان السيادي للمنصة',
    details: 'تم إبطال جميع التوكنات الإدارية الصادرة قبل هذه اللحظة عبر جميع الأجهزة.',
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({
    success: true,
    token: freshToken,
    expiresAt,
    revokedBefore: cutoff
  });
});

app.get('/api/admin/security-logs', apiRateLimiter(60), requireAdminRole('STAFF', 'VIEW_LOGS'), (_req: Request, res: Response) => {
  return res.json({ success: true, logs: serverSecurityLogs });
});

app.get('/api/admin/security-snapshot', apiRateLimiter(20), requireAdminRole('ADMIN', 'EXPORT_BACKUPS'), (req: Request, res: Response) => {
  const actor = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const policy = getEffectiveSecurityPolicy();
  const accounts = readServerAdminAccounts().map(sanitizeServerAdminAccountOutput);
  const store = readAdminSecrets();

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(actor.id || 'admin', 80),
    actorRole: actor.role,
    action: 'تصدير لقطة حوكمة وأمان المنصة',
    targetShopName: 'مركز الأمان المركزي',
    details: 'تم تصدير تقرير حالة الأمان والسياسات وسجلات التدقيق بدون أي مفاتيح أو كلمات مرور.',
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({
    success: true,
    snapshot: {
      exportedAt: new Date().toISOString(),
      policy,
      controls: {
        preGateEnabled: policy.enforcePreGateLock,
        hasCustomPortalPasscode: Boolean(store.portalPasscodeHash),
        pinRequired: isPinRequired(),
        hasMfaKeyConfigured: Boolean(store.mfaKeyHash)
      },
      adminAccounts: accounts,
      securityLogs: serverSecurityLogs.slice(0, 200),
      auditLogs: serverAuditLogs.slice(0, 200)
    }
  });
});

// ==========================================
// SERVER-AUTHORITATIVE ADMIN ACCOUNTS & RBAC CRUD
// ==========================================

app.get('/api/admin/accounts', apiRateLimiter(60), requireAdminRole('STAFF'), (_req: Request, res: Response) => {
  const accounts = readServerAdminAccounts().map(sanitizeServerAdminAccountOutput);
  return res.json({ success: true, accounts });
});

app.post('/api/admin/accounts', apiRateLimiter(30), requireAdminRole('ADMIN', 'MANAGE_ADMINS'), async (req: Request, res: Response) => {
  const actor = (req as any).adminUser as { role: AdminRoleKey; id?: string; permissions?: string[] };
  const actorPerms = new Set(actor.permissions || ROLE_PERMISSIONS[actor.role] || []);
  const RESTRICTED_SUPER_PERMS = new Set(['PURGE_PLATFORM', 'DELETE_WORKSHOPS', 'MANAGE_PRODUCT_TYPES', 'MANAGE_ADMINS']);
  const { name, username, role, email, phone, password, permissions, isActive } = req.body || {};
  const cleanName = sanitizeSecurityText(name, 80);
  const cleanUsername = typeof username === 'string' ? username.trim().toLowerCase() : '';
  const targetRole: AdminRoleKey =
    role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'STAFF' ? role : 'STAFF';

  if (targetRole === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ success: false, error: 'إنشاء حساب مدير عام أعلى مخصص للمدير العام فقط.' });
  }
  const cleanEmail = sanitizeSecurityText(email || `${cleanUsername}@tailor.sa`, 120).toLowerCase();
  if (!cleanName || !cleanUsername || !/^[a-zA-Z0-9_.@-]{3,80}$/.test(cleanUsername)) {
    return res.status(400).json({ success: false, error: 'يرجى إدخال اسم صحيح ومعرف دخول أو بريد إلكتروني صالح (3 خانات فأكثر).' });
  }
  const cleanPass = typeof password === 'string' ? normalizeDigitsServer(password.trim()) : '';
  if (!cleanPass) {
    return res.status(400).json({ success: false, error: 'يرجى تعيين كلمة مرور مستقلة لهذا الحساب الإداري.' });
  }
  const passCheck = validatePasswordAgainstPolicy(cleanPass);
  if (!passCheck.ok) {
    return res.status(400).json({ success: false, error: passCheck.error });
  }

  const accounts = readServerAdminAccounts();
  if (
    accounts.some(
      (a) =>
        a.username.toLowerCase() === cleanUsername ||
        (cleanEmail && a.email.toLowerCase() === cleanEmail)
    )
  ) {
    return res.status(409).json({ success: false, error: 'اسم المستخدم أو البريد الإلكتروني الإداري مستخدم مسبقاً.' });
  }

  const resolvedPermissions = sanitizeServerAdminPermissions(permissions, targetRole);
  if (actor.role !== 'SUPER_ADMIN') {
    const forbiddenPerm = resolvedPermissions.find((p) => RESTRICTED_SUPER_PERMS.has(p) || !actorPerms.has(p));
    if (forbiddenPerm) {
      return res.status(403).json({
        success: false,
        error: `غير مصرح بمنح الصلاحية الإدارية (${forbiddenPerm}) بدون رتبة المدير العام الأعلى.`
      });
    }
  }
  const passwordHash = await hashScryptSecretAsync(cleanPass);
  const created: ServerAdminAccount = {
    id: `admin-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    name: cleanName,
    username: cleanUsername,
    role: targetRole,
    email: cleanEmail,
    phone: sanitizeSecurityText(phone || '', 30),
    passwordHash,
    permissions: resolvedPermissions,
    isActive: isActive !== false,
    createdAt: new Date().toISOString().slice(0, 10)
  };
  accounts.push(created);
  writeServerAdminAccounts(accounts);

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(actor.id || 'super-admin', 80),
    actorRole: actor.role,
    action: 'إنشاء حساب إداري جديد',
    targetShopName: `${created.name} (@${created.username})`,
    details: `الرتبة: ${targetRole} — الصلاحيات الممنوحة: ${resolvedPermissions.length}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true, account: sanitizeServerAdminAccountOutput(created) });
});

app.patch('/api/admin/accounts/:accountId', apiRateLimiter(40), requireAdminRole('ADMIN', 'MANAGE_ADMINS'), async (req: Request, res: Response) => {
  const actor = (req as any).adminUser as { role: AdminRoleKey; id?: string; permissions?: string[] };
  const actorPerms = new Set(actor.permissions || ROLE_PERMISSIONS[actor.role] || []);
  const RESTRICTED_SUPER_PERMS = new Set(['PURGE_PLATFORM', 'DELETE_WORKSHOPS', 'MANAGE_PRODUCT_TYPES', 'MANAGE_ADMINS']);
  const accountId = sanitizeSecurityText(req.params.accountId, 80);
  const accounts = readServerAdminAccounts();
  const idx = accounts.findIndex((a) => a.id === accountId);
  if (idx === -1) {
    return res.status(404).json({ success: false, error: 'الحساب الإداري غير موجود.' });
  }

  const target = accounts[idx];
  const { name, email, phone, role, permissions, isActive, password, clearCustomPassword } = req.body || {};

  if (target.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ success: false, error: 'تعديل حساب مدير عام مخصص للمدير العام الأعلى فقط.' });
  }

  if (actor.id && actor.id === target.id) {
    if (isActive === false) {
      return res.status(403).json({ success: false, error: 'لا يمكنك تعطيل حسابك الإداري أثناء الجلسة النشطة.' });
    }
    if (role && role !== target.role) {
      return res.status(403).json({ success: false, error: 'لا يمكنك تغيير رتبة حسابك الإداري أثناء الجلسة النشطة.' });
    }
    if (Array.isArray(permissions) && actor.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, error: 'لا يمكنك تعديل صلاحيات حسابك الإداري أثناء الجلسة النشطة.' });
    }
  }

  if (target.id === 'admin-super-primary') {
    if (isActive === false) {
      return res.status(403).json({ success: false, error: 'لا يمكن تعطيل حساب المدير العام الأساسي للنظام.' });
    }
    if (role && role !== 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, error: 'لا يمكن تخفيض رتبة المدير العام الأساسي.' });
    }
  }

  const nextRole: AdminRoleKey =
    target.id === 'admin-super-primary'
      ? 'SUPER_ADMIN'
      : role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'STAFF'
      ? role
      : target.role;

  if (nextRole === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ success: false, error: 'ترقية الحساب إلى مدير عام أعلى مخصصة للمدير العام فقط.' });
  }

  const candidatePerms = Array.isArray(permissions)
    ? sanitizeServerAdminPermissions(permissions, nextRole)
    : role
      ? sanitizeServerAdminPermissions(undefined, nextRole)
      : target.permissions;

  if (actor.role !== 'SUPER_ADMIN' && (Array.isArray(permissions) || role)) {
    const forbiddenPerm = candidatePerms.find((p) => RESTRICTED_SUPER_PERMS.has(p) || !actorPerms.has(p));
    if (forbiddenPerm) {
      return res.status(403).json({
        success: false,
        error: `غير مصرح بمنح الصلاحية الإدارية (${forbiddenPerm}) بدون رتبة المدير العام الأعلى.`
      });
    }
  }

  if (typeof password === 'string' && password.trim()) {
    const cleanUpdatedPass = normalizeDigitsServer(password.trim());
    if (target.id === 'admin-super-primary' && getEnvAdminSecrets().masterPassword) {
      return res.status(409).json({
        success: false,
        error: 'كلمة مرور المدير العام الأساسي مُثبّتة عبر إعدادات الأسرار (ADMIN_MASTER_PASSWORD). عدّلها من Settings -> Secrets.'
      });
    }
    const passCheck = validatePasswordAgainstPolicy(cleanUpdatedPass);
    if (!passCheck.ok) {
      return res.status(400).json({ success: false, error: passCheck.error });
    }
    target.passwordHash = await hashScryptSecretAsync(cleanUpdatedPass);
    target.passwordChangedAt = Date.now();
  } else if (clearCustomPassword === true && target.id === 'admin-super-primary') {
    if (getEnvAdminSecrets().masterPassword) {
      return res.status(409).json({
        success: false,
        error: 'كلمة مرور المدير العام الأساسي مُثبّتة عبر إعدادات الأسرار (ADMIN_MASTER_PASSWORD).'
      });
    }
    delete target.passwordHash;
    target.passwordChangedAt = Date.now();
  }

  if (typeof name === 'string' && name.trim()) target.name = sanitizeSecurityText(name, 80);
  if (typeof email === 'string') target.email = sanitizeSecurityText(email, 120).toLowerCase();
  if (typeof phone === 'string') target.phone = sanitizeSecurityText(phone, 30);
  if (typeof isActive === 'boolean' && target.id !== 'admin-super-primary') target.isActive = isActive;

  target.role = nextRole;
  target.permissions = candidatePerms;

  accounts[idx] = target;
  writeServerAdminAccounts(accounts);

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(actor.id || 'super-admin', 80),
    actorRole: actor.role,
    action: 'تحديث حساب وصلاحيات إداري',
    targetShopName: `${target.name} (@${target.username})`,
    details: `الرتبة: ${target.role} — الحالة: ${target.isActive ? 'نشط' : 'معطل'} — الصلاحيات: ${target.permissions.length}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true, account: sanitizeServerAdminAccountOutput(target) });
});

app.delete('/api/admin/accounts/:accountId', apiRateLimiter(30), requireAdminRole('ADMIN', 'MANAGE_ADMINS'), (req: Request, res: Response) => {
  const actor = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const accountId = sanitizeSecurityText(req.params.accountId, 80);
  if (accountId === 'admin-super-primary') {
    return res.status(403).json({ success: false, error: 'محظور: لا يمكن حذف حساب المدير العام الأساسي للمنصة.' });
  }
  if (actor.id && actor.id === accountId) {
    return res.status(403).json({ success: false, error: 'لا يمكنك حذف حسابك الإداري أثناء الجلسة النشطة.' });
  }

  const accounts = readServerAdminAccounts();
  const target = accounts.find((a) => a.id === accountId);
  if (!target) {
    return res.status(404).json({ success: false, error: 'الحساب الإداري غير موجود.' });
  }
  if (target.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ success: false, error: 'حذف حساب مدير عام مخصص للمدير العام الأعلى.' });
  }

  const filtered = accounts.filter((a) => a.id !== accountId);
  writeServerAdminAccounts(filtered);

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(actor.id || 'super-admin', 80),
    actorRole: actor.role,
    action: 'حذف حساب إداري',
    targetShopName: `${target.name} (@${target.username})`,
    details: 'تم إزالة الحساب الإداري وسحب كافة صلاحياته فوراً.',
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true });
});

app.post(
  '/api/admin/validate-action',
  apiRateLimiter(60),
  requireAdminRole('STAFF'),
  (req: Request, res: Response) => {
    const verification = (req as any).adminUser as { role: string; id?: string; permissions?: string[] };
    const { actionType, requiredPermission, targetId, targetName, details } = req.body || {};

    const effectivePerms = verification.permissions || ROLE_PERMISSIONS[verification.role] || [];
    const allowed = verification.role === 'SUPER_ADMIN' || effectivePerms.includes(requiredPermission);
    if (!allowed) {
      return res.status(403).json({
        success: false,
        error: `الحساب (${verification.id || verification.role}) لا يملك إذن تنفيذ العملية (${requiredPermission})`
      });
    }

    const logEntry: ServerAuditLog = {
      id: `srv-log-${crypto.randomUUID()}`,
      timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
      actor: sanitizeSecurityText(verification.id || 'admin', 80),
      actorRole: verification.role,
      action: sanitizeSecurityText(actionType || 'إجراء إداري', 100),
      targetShopName: sanitizeSecurityText(targetName || 'عام', 100),
      targetShopId: sanitizeSecurityText(targetId, 80),
      details: sanitizeSecurityText(details || 'تم التحقق من الصلاحيات بالخادم واعتماد العملية', 500),
      ip: getClientIp(req),
      userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
    };
    pushAuditLog(logEntry);

    return res.json({
      success: true,
      authorized: true,
      auditId: logEntry.id,
      timestamp: logEntry.timestamp
    });
  }
);

app.post('/api/admin/audit-log', apiRateLimiter(60), requireAdminRole('STAFF'), (req: Request, res: Response) => {
  const verification = (req as any).adminUser as { role: string; id?: string };
  const { action, targetShopName, targetShopId, details } = req.body || {};
  const logEntry: ServerAuditLog = {
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(verification.id || 'admin', 80),
    actorRole: verification.role,
    action: sanitizeSecurityText(action || 'عملية غير مسماة', 100),
    targetShopName: sanitizeSecurityText(targetShopName || 'المنصة', 100),
    targetShopId: sanitizeSecurityText(targetIdOrEmpty(targetShopId), 80),
    details: sanitizeSecurityText(details || '', 500),
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  };
  pushAuditLog(logEntry);

  return res.json({ success: true, log: logEntry });
});

function targetIdOrEmpty(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

app.get('/api/admin/audit-logs', apiRateLimiter(60), requireAdminRole('STAFF', 'VIEW_LOGS'), (_req: Request, res: Response) => {
  return res.json({ success: true, logs: serverAuditLogs });
});

app.delete('/api/admin/audit-logs', apiRateLimiter(20), requireAdminRole('SUPER_ADMIN', 'PURGE_PLATFORM'), (_req: Request, res: Response) => {
  serverAuditLogs.length = 0;
  persistJsonSafe(AUDIT_LOGS_FILE, serverAuditLogs);
  return res.json({ success: true });
});

interface ServerPlatformAnnouncement {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success';
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

app.get('/api/platform/announcement', apiRateLimiter(120), (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  const adminVer = verifyAdminToken(authHeader);
  const workshopVer = !adminVer.valid ? verifyWorkshopToken(authHeader) : { valid: false as const };
  if (!adminVer.valid && !workshopVer.valid) {
    return res.status(401).json({ success: false, error: 'غير مصرح بقراءة التعميمات.' });
  }
  const stored = readJsonObjectSafe<ServerPlatformAnnouncement | null>(PLATFORM_ANNOUNCEMENT_FILE, null);
  if (!stored || !stored.title || !stored.message) {
    return res.json({ success: true, announcement: null });
  }
  if (!adminVer.valid && !stored.isActive) {
    return res.json({ success: true, announcement: null });
  }
  return res.json({ success: true, announcement: stored });
});

app.put('/api/admin/announcement', apiRateLimiter(30), requireAdminRole('ADMIN', 'MANAGE_ANNOUNCEMENTS'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const body = (req.body || {}) as Partial<ServerPlatformAnnouncement> & { clear?: boolean };

  if (body.clear === true) {
    try {
      if (fs.existsSync(PLATFORM_ANNOUNCEMENT_FILE)) {
        fs.unlinkSync(PLATFORM_ANNOUNCEMENT_FILE);
      }
      serverJsonCache.invalidate(PLATFORM_ANNOUNCEMENT_FILE);
    } catch {
      persistJsonSafe(PLATFORM_ANNOUNCEMENT_FILE, {});
    }
    pushAuditLog({
      id: `srv-log-${crypto.randomUUID()}`,
      timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
      actor: sanitizeSecurityText(adminUser.id || 'admin', 80),
      actorRole: adminUser.role,
      action: 'مسح إعلان المنصة',
      targetShopName: 'كافة المشاغل',
      details: 'تم إزالة التعميم الإداري من المنصة.',
      ip: getClientIp(req),
      userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
    });
    return res.json({ success: true, announcement: null });
  }

  const title = sanitizeSecurityText(body.title, 120);
  const message = sanitizeSecurityText(body.message, 600);
  if (!title || !message) {
    return res.status(400).json({ success: false, error: 'عنوان التعميم ونصه مطلوبان.' });
  }
  const type: 'info' | 'warning' | 'success' =
    body.type === 'warning' || body.type === 'success' ? body.type : 'info';

  const saved: ServerPlatformAnnouncement = {
    id: sanitizeSecurityText(body.id, 64) || `ann-${crypto.randomUUID().slice(0, 8)}`,
    title,
    message,
    type,
    isActive: Boolean(body.isActive),
    createdAt: typeof body.createdAt === 'string' && body.createdAt.trim() ? body.createdAt.trim().slice(0, 20) : new Date().toISOString().slice(0, 10),
    updatedAt: new Date().toISOString()
  };

  persistJsonSafe(PLATFORM_ANNOUNCEMENT_FILE, saved);
  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || 'admin', 80),
    actorRole: adminUser.role,
    action: saved.isActive ? 'نشر/تحديث إعلان المنصة' : 'حفظ مسودة إعلان المنصة',
    targetShopName: 'كافة المشاغل',
    details: `${saved.title} (${saved.isActive ? 'نشط' : 'مخفي'})`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true, announcement: saved });
});

// Mint signed simulation workshop token strictly gated by SIMULATE_WORKSHOP permission with reason & mode audit
app.post('/api/admin/simulate-workshop', apiRateLimiter(30), requireAdminRole('ADMIN', 'SIMULATE_WORKSHOP'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const shopId = sanitizeSecurityText(req.body?.shopId, 64);
  const reason = sanitizeSecurityText(req.body?.reason, 240) || 'فحص فني ودعم المشغل';
  const mode: 'readonly' | 'authorized_support' =
    req.body?.mode === 'authorized_support' ? 'authorized_support' : 'readonly';

  if (!shopId) {
    return res.status(400).json({ success: false, error: 'معرّف المشغل مطلوب للمحاكاة' });
  }
  const targetShop = readWorkshopsRegistry().find((s) => s.id === shopId);
  if (!targetShop) {
    return res.status(404).json({ success: false, error: 'المشغل المطلوب غير موجود في سجل المنصة.' });
  }
  const now = Date.now();
  const expiresAt = now + 2 * 60 * 60 * 1000;
  const token = signStructuredToken('TK_WKS_', {
    jti: crypto.randomBytes(12).toString('hex'),
    userId: `sim-${shopId}`,
    shopId,
    role: 'owner',
    name: `محاكاة (${adminUser.id || 'admin'})`,
    isSimulation: true,
    simulationMode: mode,
    simulationReason: reason,
    impersonatorId: adminUser.id || 'admin',
    iat: now,
    exp: expiresAt
  });

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || 'admin', 80),
    actorRole: adminUser.role,
    action: 'بدء وضع المحاكاة لمشغل',
    targetShopName: targetShop.name || shopId,
    targetShopId: shopId,
    details: `الوضع: ${mode === 'readonly' ? 'معاينة للقراءة فقط' : 'دعم مفوّض'} — السبب: ${reason}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true, token, expiresAt, mode, reason });
});

app.post('/api/admin/simulate-workshop/end', apiRateLimiter(30), requireAdminRole('STAFF'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const shopId = sanitizeSecurityText(req.body?.shopId, 64);
  const shopName = sanitizeSecurityText(req.body?.shopName, 120) || shopId || 'مشغل';
  const simToken = typeof req.body?.simulationToken === 'string' ? req.body.simulationToken : undefined;
  if (simToken) {
    const ver = verifyStructuredToken<VerifiedWorkshopPayload>(simToken, 'TK_WKS_');
    if (ver.valid && ver.payload?.jti) {
      revokeJti(ver.payload.jti, ver.payload.exp || Date.now() + 60_000);
    }
  }
  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || 'admin', 80),
    actorRole: adminUser.role,
    action: 'إنهاء وضع محاكاة مشغل',
    targetShopName: shopName,
    targetShopId: shopId || undefined,
    details: 'تم إنهاء جلسة المحاكاة وإبطال رمزها والعودة للوحة الإدارة العليا.',
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });
  return res.json({ success: true });
});

// ==========================================
// ENTERPRISE SUPER ADMIN CONTROL CENTER APIs
// (Monitoring, Plans, Finance, Support, Global Settings, Alert Triage)
// ==========================================

app.get('/api/admin/monitoring', apiRateLimiter(60), requireAdminRole('STAFF', 'VIEW_MONITORING'), (_req: Request, res: Response) => {
  return res.json({ success: true, snapshot: getMonitoringSnapshot() });
});

app.patch('/api/admin/monitoring/errors/:errorId', apiRateLimiter(40), requireAdminRole('ADMIN', 'VIEW_MONITORING'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const errorId = sanitizeSecurityText(req.params.errorId, 80);
  const nextStatus = req.body?.status;
  if (nextStatus !== 'open' && nextStatus !== 'investigating' && nextStatus !== 'resolved') {
    return res.status(400).json({ success: false, error: 'حالة معالجة الخطأ غير صالحة.' });
  }
  const updated = updateSystemErrorStatus(errorId, nextStatus, adminUser.id || adminUser.role, req.body?.resolutionNote);
  if (!updated) {
    return res.status(404).json({ success: false, error: 'سجل الخطأ غير موجود.' });
  }
  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || adminUser.role, 80),
    actorRole: adminUser.role,
    action: 'تحديث حالة خطأ تقني',
    targetShopName: updated.module,
    details: `تغيير حالة الخطأ (${updated.endpoint}) إلى (${nextStatus})${updated.resolutionNote ? ` — ملاحظة: ${updated.resolutionNote}` : ''}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });
  return res.json({ success: true, errorRecord: updated });
});

app.get('/api/admin/plans', apiRateLimiter(60), requireAdminRole('STAFF', 'VIEW_WORKSHOPS'), (_req: Request, res: Response) => {
  return res.json({ success: true, plans: readPlatformPlans() });
});

app.post('/api/admin/plans', apiRateLimiter(30), requireAdminRole('ADMIN', 'MANAGE_FINANCE'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const result = upsertPlatformPlan(req.body || {}, true);
  if (!result.ok) {
    return res.status(400).json({ success: false, error: result.error });
  }
  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || adminUser.role, 80),
    actorRole: adminUser.role,
    action: 'إنشاء باقة اشتراك جديدة',
    targetShopName: result.plan.name,
    details: `معرف: ${result.plan.id} — السعر: ${result.plan.price} ر.س — المدة: ${result.plan.durationDays} يوم — الحد الأقصى للموظفين: ${result.plan.maxStaff}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });
  return res.json({ success: true, plan: result.plan, plans: readPlatformPlans() });
});

app.patch('/api/admin/plans/:planId', apiRateLimiter(30), requireAdminRole('ADMIN', 'MANAGE_FINANCE'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const planId = sanitizeSecurityText(req.params.planId, 40);
  const result = upsertPlatformPlan({ ...(req.body || {}), id: planId }, false);
  if (!result.ok) {
    return res.status(400).json({ success: false, error: result.error });
  }
  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || adminUser.role, 80),
    actorRole: adminUser.role,
    action: 'تعديل إعدادات باقة اشتراك',
    targetShopName: result.plan.name,
    details: `الباقة (${result.plan.id}) — السعر: ${result.plan.price} ر.س — المدة: ${result.plan.durationDays} يوم — الموظفون: ${result.plan.maxStaff}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });
  return res.json({ success: true, plan: result.plan, plans: readPlatformPlans() });
});

app.get('/api/admin/finance/ledger', apiRateLimiter(60), requireAdminRole('ADMIN', 'MANAGE_FINANCE'), (_req: Request, res: Response) => {
  return res.json({ success: true, entries: readFinanceLedger() });
});

app.post('/api/admin/finance/ledger', apiRateLimiter(40), requireAdminRole('ADMIN', 'MANAGE_FINANCE'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const body = req.body || {};
  const shop = readWorkshopsRegistry().find((s) => s.id === body.workshopId);
  const result = createFinanceLedgerEntry({
    workshopId: body.workshopId,
    workshopName: shop?.name || body.workshopName || body.workshopId,
    planId: body.planId || shop?.planId || 'monthly',
    planName: body.planName || shop?.planName || 'اشتراك منصة غُرزة',
    type: body.type,
    paymentStatus: body.paymentStatus,
    grossAmount: Number(body.grossAmount) || 0,
    discountAmount: Number(body.discountAmount) || 0,
    paymentMethod: body.paymentMethod,
    periodLabel: body.periodLabel,
    recordedBy: adminUser.id || adminUser.role,
    reason: body.reason,
    referenceCode: body.referenceCode
  });
  if (!result.ok) {
    return res.status(400).json({ success: false, error: result.error });
  }
  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || adminUser.role, 80),
    actorRole: adminUser.role,
    action: 'تسجيل عملية مالية لاشتراك',
    targetShopName: result.entry.workshopName,
    targetShopId: result.entry.workshopId,
    details: `فاتورة ${result.entry.invoiceNumber} — الصافي: ${result.entry.netAmount} ر.س (خصم: ${result.entry.discountAmount}) — الحالة: ${result.entry.paymentStatus} — السبب: ${result.entry.reason}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });
  return res.json({ success: true, entry: result.entry });
});

app.patch('/api/admin/finance/ledger/:entryId', apiRateLimiter(40), requireAdminRole('ADMIN', 'MANAGE_FINANCE'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const entryId = sanitizeSecurityText(req.params.entryId, 80);
  const updated = updateFinanceLedgerEntryStatus(entryId, req.body?.paymentStatus, req.body?.referenceCode);
  if (!updated) {
    return res.status(404).json({ success: false, error: 'السجل المالي غير موجود أو الحالة غير صالحة.' });
  }
  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || adminUser.role, 80),
    actorRole: adminUser.role,
    action: 'تحديث حالة تحصيل مالي',
    targetShopName: updated.workshopName,
    targetShopId: updated.workshopId,
    details: `تحديث الفاتورة (${updated.invoiceNumber}) إلى الحالة: ${updated.paymentStatus}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });
  return res.json({ success: true, entry: updated });
});

app.get('/api/admin/support/tickets', apiRateLimiter(60), requireAdminRole('STAFF', 'VIEW_WORKSHOPS'), (_req: Request, res: Response) => {
  return res.json({ success: true, tickets: readSupportTickets() });
});

app.post('/api/admin/support/tickets', apiRateLimiter(40), requireAdminRole('ADMIN', 'MANAGE_SUPPORT'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const body = req.body || {};
  const shop = readWorkshopsRegistry().find((s) => s.id === body.workshopId);
  const result = createSupportTicket({
    workshopId: body.workshopId,
    workshopName: shop?.name || body.workshopName || body.workshopId,
    subject: body.subject,
    description: body.description || '',
    category: body.category,
    priority: body.priority,
    assignedAdminId: body.assignedAdminId,
    assignedAdminName: body.assignedAdminName,
    createdBy: adminUser.id || adminUser.role
  });
  if (!result.ok) {
    return res.status(400).json({ success: false, error: result.error });
  }
  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || adminUser.role, 80),
    actorRole: adminUser.role,
    action: 'فتح تذكرة دعم فني',
    targetShopName: result.ticket.workshopName,
    targetShopId: result.ticket.workshopId,
    details: `التذكرة ${result.ticket.ticketNumber}: ${result.ticket.subject} (الأولوية: ${result.ticket.priority})`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });
  return res.json({ success: true, ticket: result.ticket });
});

app.patch('/api/admin/support/tickets/:ticketId', apiRateLimiter(40), requireAdminRole('ADMIN', 'MANAGE_SUPPORT'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const ticketId = sanitizeSecurityText(req.params.ticketId, 80);
  const updated = updateSupportTicket(ticketId, req.body || {});
  if (!updated) {
    return res.status(404).json({ success: false, error: 'تذكرة الدعم غير موجودة.' });
  }
  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || adminUser.role, 80),
    actorRole: adminUser.role,
    action: 'تحديث تذكرة دعم فني',
    targetShopName: updated.workshopName,
    targetShopId: updated.workshopId,
    details: `التذكرة ${updated.ticketNumber} — الحالة: ${updated.status} — الأولوية: ${updated.priority}${updated.assignedAdminName ? ` — المسؤول: ${updated.assignedAdminName}` : ''}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });
  return res.json({ success: true, ticket: updated });
});

app.post('/api/admin/support/tickets/:ticketId/replies', apiRateLimiter(40), requireAdminRole('ADMIN', 'MANAGE_SUPPORT'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const ticketId = sanitizeSecurityText(req.params.ticketId, 80);
  const accounts = readServerAdminAccounts();
  const actorAcc = accounts.find((a) => a.id === adminUser.id);
  const result = addSupportTicketReply(ticketId, {
    authorId: adminUser.id || adminUser.role,
    authorName: actorAcc?.name || adminUser.id || 'مشرف الدعم',
    authorRole: adminUser.role,
    message: req.body?.message,
    isInternalNote: Boolean(req.body?.isInternalNote)
  });
  if (!result.ok) {
    return res.status(400).json({ success: false, error: result.error });
  }
  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || adminUser.role, 80),
    actorRole: adminUser.role,
    action: result.reply.isInternalNote ? 'إضافة ملاحظة دعم داخلية' : 'تسجيل رد دعم للورشة',
    targetShopName: result.ticket.workshopName,
    targetShopId: result.ticket.workshopId,
    details: `على التذكرة ${result.ticket.ticketNumber}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });
  return res.json({ success: true, ticket: result.ticket, reply: result.reply });
});

app.get('/api/admin/platform-settings', apiRateLimiter(60), requireAdminRole('STAFF'), (_req: Request, res: Response) => {
  return res.json({ success: true, settings: readGlobalPlatformSettings() });
});

app.put('/api/admin/platform-settings', apiRateLimiter(20), requireAdminRole('ADMIN', 'MANAGE_SETTINGS'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const saved = saveGlobalPlatformSettings(req.body || {}, adminUser.id || adminUser.role);
  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || adminUser.role, 80),
    actorRole: adminUser.role,
    action: 'تحديث الإعدادات المركزية للمنصة',
    targetShopName: saved.platformName,
    details: `التسجيل العام: ${saved.allowPublicRegistration ? 'مفتوح' : 'مغلق'} — التجربة: ${saved.defaultTrialDays} يوم — المساعد الذكي: ${saved.aiAssistantEnabled ? 'مفعّل' : 'موقوف'}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });
  return res.json({ success: true, settings: saved });
});

app.get('/api/admin/alerts/triage', apiRateLimiter(60), requireAdminRole('STAFF'), (_req: Request, res: Response) => {
  return res.json({ success: true, triage: readAlertTriageMap() });
});

app.put('/api/admin/alerts/triage/:alertId', apiRateLimiter(40), requireAdminRole('ADMIN', 'EDIT_WORKSHOPS'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const alertId = sanitizeSecurityText(req.params.alertId, 120);
  const status = req.body?.status;
  if (status !== 'open' && status !== 'acknowledged' && status !== 'resolved') {
    return res.status(400).json({ success: false, error: 'حالة متابعة التنبيه غير صالحة.' });
  }
  const record = upsertAlertTriage(alertId, status, adminUser.id || adminUser.role, req.body?.note);
  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || adminUser.role, 80),
    actorRole: adminUser.role,
    action: 'تحديث حالة متابعة تنبيه إداري',
    targetShopName: alertId,
    details: `الحالة الجديدة: ${status}${record.note ? ` — ملاحظة: ${record.note}` : ''}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });
  return res.json({ success: true, record });
});

// ==========================================
// API ROUTES FOR WORKSHOP AUTH & TENANT ACCESS
// ==========================================

app.get('/api/workshops/bootstrap-status', apiRateLimiter(60), (_req: Request, res: Response) => {
  const { demoShop, demoUser } = ensureDemoWorkshopSeeded();
  const isProd = process.env.NODE_ENV === 'production';
  const allowPublicStress = String(process.env.ALLOW_PUBLIC_STRESS_LOGIN || '').trim().toLowerCase() === 'true';
  const exposeStressShortcut = !isProd || allowPublicStress;
  const stressData = exposeStressShortcut ? ensureStressWorkshopSeeded() : null;
  const envDemoPass = getEnvDemoWorkshopPassword();
  return res.json({
    needsOwnerSetup: false,
    registrationDisabled: true,
    demoWorkshop: {
      id: demoShop.id,
      name: demoShop.name,
      username: demoUser.username,
      phone: demoUser.phone,
      isActive: demoUser.isActive !== false && demoShop.isActive !== false,
      hasPasswordConfigured: Boolean(envDemoPass || demoUser.passwordHash),
      envPasswordSet: Boolean(envDemoPass)
    },
    ...(stressData
      ? {
          stressWorkshop: {
            id: stressData.stressShop.id,
            name: stressData.stressShop.name,
            username: stressData.stressUser.username,
            phone: stressData.stressUser.phone,
            isActive: stressData.stressUser.isActive !== false && stressData.stressShop.isActive !== false
          }
        }
      : {})
  });
});

app.post('/api/workshops/demo-login', apiRateLimiter(30), (_req: Request, res: Response) => {
  const { demoShop, demoUser } = ensureDemoWorkshopSeeded();
  if (demoUser.isActive === false || demoShop.isActive === false) {
    return res.status(403).json({
      success: false,
      error: 'المشغل التجريبي معطل حالياً من إدارة المنصة.'
    });
  }

  const wksPolicy = getEffectiveSecurityPolicy();
  const now = Date.now();
  const expiresAt = now + wksPolicy.workshopSessionHours * 60 * 60 * 1000;
  const token = signStructuredToken('TK_WKS_', {
    jti: crypto.randomBytes(12).toString('hex'),
    userId: demoUser.id,
    shopId: demoUser.shopId,
    role: demoUser.role,
    email: demoUser.email,
    name: demoUser.name,
    isDemo: true,
    iat: now,
    exp: expiresAt
  });

  return res.json({
    success: true,
    isDemo: true,
    user: sanitizeWorkshopUserOutput(demoUser),
    shop: demoShop,
    token,
    expiresAt
  });
});

app.post('/api/workshops/stress-login', apiRateLimiter(20), (req: Request, res: Response) => {
  const isProd = process.env.NODE_ENV === 'production';
  const allowPublicStress = String(process.env.ALLOW_PUBLIC_STRESS_LOGIN || '').trim().toLowerCase() === 'true';
  if (isProd && !allowPublicStress && !verifyAdminToken(req.headers.authorization).valid) {
    return res.status(403).json({
      success: false,
      error: 'مشغل اختبار الضغط متاح لإدارة المنصة فقط في بيئة الإنتاج.'
    });
  }

  const { stressShop, stressUser } = ensureStressWorkshopSeeded();
  if (stressUser.isActive === false || stressShop.isActive === false) {
    return res.status(403).json({
      success: false,
      error: 'مشغل اختبار الضغط معطل حالياً من إدارة المنصة.'
    });
  }

  const wksPolicy = getEffectiveSecurityPolicy();
  const now = Date.now();
  const expiresAt = now + wksPolicy.workshopSessionHours * 60 * 60 * 1000;
  const token = signStructuredToken('TK_WKS_', {
    jti: crypto.randomBytes(12).toString('hex'),
    userId: stressUser.id,
    shopId: stressUser.shopId,
    role: stressUser.role,
    email: stressUser.email,
    name: stressUser.name,
    isStressTest: true,
    iat: now,
    exp: expiresAt
  });

  return res.json({
    success: true,
    isStressTest: true,
    user: sanitizeWorkshopUserOutput(stressUser),
    shop: stressShop,
    token,
    expiresAt
  });
});

app.post('/api/workshops/demo-claim-password', apiRateLimiter(15), async (req: Request, res: Response) => {
  if (process.env.NODE_ENV === 'production' && !verifyAdminToken(req.headers.authorization).valid) {
    return res.status(403).json({
      success: false,
      error: 'تعيين كلمة مرور المشغل التجريبي متاح لإدارة المنصة فقط في بيئة الإنتاج.'
    });
  }
  const { demoShop, demoUser } = ensureDemoWorkshopSeeded();
  const envDemoPass = getEnvDemoWorkshopPassword();
  if (envDemoPass || demoUser.passwordHash) {
    return res.status(409).json({
      success: false,
      error: 'تم تعيين كلمة مرور المشغل التجريبي مسبقاً. يمكنك تسجيل الدخول بها أو استخدام الدخول المباشر.'
    });
  }

  const cleanPass = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  const passCheck = validatePasswordAgainstPolicy(cleanPass);
  if (!passCheck.ok) {
    return res.status(400).json({ success: false, error: passCheck.error });
  }

  const users = readWorkshopUsers();
  const nowIso = new Date().toISOString();
  const hashedPass = await hashScryptSecretAsync(cleanPass);
  let updatedDemoUser = demoUser;
  const updatedList = users.map((u) => {
    if (u.id === demoUser.id) {
      updatedDemoUser = {
        ...u,
        passwordHash: hashedPass,
        passwordChangedAt: Date.now(),
        updatedAt: nowIso
      };
      return updatedDemoUser;
    }
    return u;
  });
  writeWorkshopUsers(updatedList);

  const wksPolicy = getEffectiveSecurityPolicy();
  const now = Date.now();
  const expiresAt = now + wksPolicy.workshopSessionHours * 60 * 60 * 1000;
  const token = signStructuredToken('TK_WKS_', {
    jti: crypto.randomBytes(12).toString('hex'),
    userId: updatedDemoUser.id,
    shopId: updatedDemoUser.shopId,
    role: updatedDemoUser.role,
    email: updatedDemoUser.email,
    name: updatedDemoUser.name,
    isDemo: true,
    iat: now,
    exp: expiresAt
  });

  return res.json({
    success: true,
    isDemo: true,
    user: sanitizeWorkshopUserOutput(updatedDemoUser),
    shop: demoShop,
    token,
    expiresAt
  });
});

app.post('/api/workshops/register-owner', apiRateLimiter(20), (req: Request, res: Response) => {
  pushSecurityLog({
    id: `sec-reg-blocked-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
    type: 'self_registration_blocked',
    identifier: sanitizeSecurityText(req.body?.username || 'anonymous', 64),
    ip: getClientIp(req),
    details: 'محاولة إنشاء حساب ذاتي محجوبة؛ إنشاء الحسابات متاح لإدارة المنصة فقط.'
  });
  return res.status(403).json({
    success: false,
    error: 'تم إيقاف التسجيل الذاتي؛ إنشاء الحسابات الجديدة مخصص لإدارة المنصة فقط.'
  });
});

app.post('/api/workshops/login', apiRateLimiter(30), async (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const rawId = typeof req.body?.identifier === 'string' ? req.body.identifier : '';
  const cleanId = rawId
    .replace(/[٠-٩]/g, (d: string) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d: string) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
  const cleanPass = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

  const scope = `workshop_login:${cleanId || 'anon'}`;
  const lock = getLockoutState(scope, clientIp);
  if (lock.isLocked) {
    return res.status(429).json({
      success: false,
      isLocked: true,
      remainingSeconds: lock.remainingSeconds,
      error: `تم تعليق المحاولات مؤقتاً للأمان. يرجى الانتظار ${lock.remainingSeconds} ثانية.`
    });
  }

  const cleanPin = normalizeServerPin(req.body?.pin);
  const credentialCandidate = cleanPass || cleanPin;
  const normalizedPinCandidate = normalizeServerPin(credentialCandidate);

  if (!cleanId || !credentialCandidate) {
    return res.status(400).json({ success: false, error: 'يرجى إدخال اسم المستخدم ورمز PIN أو كلمة المرور.' });
  }

  const users = readWorkshopUsers();
  const matched = users.find(
    (u) =>
      u.username.toLowerCase() === cleanId ||
      u.email.toLowerCase() === cleanId ||
      (u.phone && u.phone === cleanId)
  );

  const isDemoUser = matched && (matched.id === DEMO_WORKSHOP_USER_ID || matched.username.toLowerCase() === DEMO_WORKSHOP_USERNAME);
  const isStressUser = matched && (matched.id === STRESS_WORKSHOP_USER_ID || matched.username.toLowerCase() === STRESS_WORKSHOP_USERNAME);
  const envDemoPass = isDemoUser ? getEnvDemoWorkshopPassword() : '';

  if (isDemoUser && !envDemoPass && !matched.passwordHash && !matched.pinHash) {
    return res.status(412).json({
      success: false,
      needsDemoSetup: true,
      error: 'لم تُعيّن كلمة مرور للمشغل التجريبي بعد — استخدم زر "دخول تجريبي مباشر" أو عيّن كلمة مرور الآن.'
    });
  }

  if (isStressUser && !matched.passwordHash && !matched.pinHash) {
    return res.status(412).json({
      success: false,
      error: 'مشغل اختبار الضغط متاح بالدخول المباشر عبر زر "دخول اختبار الضغط" في أسفل شاشة الدخول أو عبر محاكاة الإدارة.'
    });
  }

  let credentialValid = false;
  if (matched) {
    if (envDemoPass && timingSafeComparePlain(credentialCandidate, envDemoPass)) {
      credentialValid = true;
    } else if (matched.passwordHash && (await verifyScryptSecretAsync(credentialCandidate, matched.passwordHash))) {
      credentialValid = true;
    } else if (
      matched.pinHash &&
      /^\d{4,6}$/.test(normalizedPinCandidate) &&
      (await verifyScryptSecretAsync(normalizedPinCandidate, matched.pinHash))
    ) {
      credentialValid = true;
    }
  }

  if (!matched || !credentialValid) {
    const attempt = recordServerFailedAttempt(scope, clientIp);
    pushSecurityLog({
      id: `sec-wks-fail-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      timestamp: new Date().toISOString(),
      type: 'failed_login',
      identifier: sanitizeSecurityText(cleanId, 64),
      ip: clientIp,
      details: 'محاولة تسجيل دخول فاشلة لحساب مشغل.'
    });
    return res.status(attempt.isLocked ? 429 : 401).json({
      success: false,
      isLocked: attempt.isLocked,
      remainingSeconds: attempt.remainingSeconds,
      remainingAttempts: attempt.remainingAttempts,
      error: attempt.isLocked
        ? 'تم تعليق الدخول مؤقتاً لتجاوز المحاولات المسموحة.'
        : `بيانات الدخول غير صحيحة. متبقي (${attempt.remainingAttempts}) محاولات.`
    });
  }

  if (matched.isActive === false) {
    return res.status(403).json({
      success: false,
      error: 'هذا الحساب موقوف مؤقتاً، يرجى مراجعة مدير المشغل.'
    });
  }

  const rawMatchedShop = readWorkshopsRegistry().find((s) => s.id === matched.shopId);
  if (rawMatchedShop && rawMatchedShop.isActive === false) {
    return res.status(403).json({
      success: false,
      error: rawMatchedShop.suspensionReason
        ? `تم تعليق حساب المشغل: ${rawMatchedShop.suspensionReason}`
        : 'تم تعليق هذا المشغل من إدارة المنصة.'
    });
  }
  if (isWorkshopSubscriptionExpired(rawMatchedShop)) {
    return res.status(403).json({
      success: false,
      code: 'SUBSCRIPTION_EXPIRED',
      error: 'انتهت صلاحية اشتراك المشغل. يرجى التواصل مع إدارة المنصة لتجديد الاشتراك.'
    });
  }

  clearServerFailedAttempts(scope, clientIp);
  const wksPolicy = getEffectiveSecurityPolicy();
  const now = Date.now();
  const expiresAt = now + wksPolicy.workshopSessionHours * 60 * 60 * 1000;
  const token = signStructuredToken('TK_WKS_', {
    jti: crypto.randomBytes(12).toString('hex'),
    userId: matched.id,
    shopId: matched.shopId,
    role: matched.role,
    permissions: sanitizeServerStaffPermissions(matched.permissions, matched.role),
    email: matched.email,
    name: matched.name,
    iat: now,
    exp: expiresAt
  });
  const matchedShop = rawMatchedShop
    ? {
        id: rawMatchedShop.id,
        name: rawMatchedShop.name,
        tagline: rawMatchedShop.tagline,
        phone: rawMatchedShop.phone,
        whatsapp: rawMatchedShop.whatsapp,
        city: rawMatchedShop.city,
        address: rawMatchedShop.address,
        commercialReg: rawMatchedShop.commercialReg,
        taxNumber: rawMatchedShop.taxNumber,
        planId: rawMatchedShop.planId,
        planName: rawMatchedShop.planName,
        planDurationDays: rawMatchedShop.planDurationDays,
        subscriptionPeriod: rawMatchedShop.subscriptionPeriod,
        subscriptionStartDate: rawMatchedShop.subscriptionStartDate,
        subscriptionEndDate: rawMatchedShop.subscriptionEndDate,
        isTrial: rawMatchedShop.isTrial,
        isActive: rawMatchedShop.isActive,
        status: rawMatchedShop.status,
        suspensionReason: rawMatchedShop.suspensionReason,
        maxStaffAllowed: rawMatchedShop.maxStaffAllowed,
        maxOrdersMonthly: rawMatchedShop.maxOrdersMonthly,
        featuresEnabled: rawMatchedShop.featuresEnabled,
        availableProductTypes: sanitizeShopProductTypes(rawMatchedShop.availableProductTypes, DEFAULT_SERVER_PRODUCT_TYPES),
        workshopType: 'thobe' as const
      }
    : undefined;

  return res.json({
    success: true,
    user: sanitizeWorkshopUserOutput(matched),
    ...(matchedShop ? { shop: matchedShop } : {}),
    token,
    expiresAt
  });
});

app.post('/api/workshops/logout', apiRateLimiter(30), (req: Request, res: Response) => {
  const resTok = verifyStructuredToken<VerifiedWorkshopPayload>(req.headers.authorization, 'TK_WKS_');
  if (resTok.valid && resTok.payload?.jti) {
    revokeJti(resTok.payload.jti, resTok.payload.exp || Date.now() + 4 * 60 * 60 * 1000);
  }
  return res.json({ success: true });
});

// Workshop Staff & Admin User Management (server-backed scrypt store)
function authorizeWorkshopManager(req: Request, targetShopId: string): { ok: boolean; actor: string; isAdmin: boolean } {
  const adminVer = verifyAdminToken(req.headers.authorization);
  if (adminVer.valid && adminVer.role) {
    const perms = adminVer.permissions || ROLE_PERMISSIONS[adminVer.role] || [];
    if (adminVer.role === 'SUPER_ADMIN' || perms.includes('EDIT_USERS') || (req.method === 'GET' && perms.includes('VIEW_USERS'))) {
      return { ok: true, actor: adminVer.id || adminVer.role, isAdmin: true };
    }
  }
  const wksVer = verifyWorkshopToken(req.headers.authorization);
  if (wksVer.valid && wksVer.user && wksVer.user.role === 'owner' && wksVer.user.shopId === targetShopId) {
    const isMutation = req.method !== 'GET' && req.method !== 'HEAD';
    if (isMutation && wksVer.user.isSimulation && wksVer.user.simulationMode === 'readonly') {
      return { ok: false, actor: '', isAdmin: false };
    }
    return { ok: true, actor: wksVer.user.userId, isAdmin: false };
  }
  return { ok: false, actor: '', isAdmin: false };
}

app.get('/api/workshops/:workshopId/staff-roster', apiRateLimiter(60), (req: Request, res: Response) => {
  const workshopId = sanitizeSecurityText(req.params.workshopId, 64);
  const adminVer = verifyAdminToken(req.headers.authorization);
  const wksVer = !adminVer.valid ? verifyWorkshopToken(req.headers.authorization) : { valid: false as const };
  const allowed =
    (adminVer.valid && Boolean(adminVer.role)) ||
    (wksVer.valid && wksVer.user?.shopId === workshopId);
  if (!allowed) {
    return res.status(403).json({ success: false, error: 'غير مصرح بعرض طاقم هذا المشغل' });
  }
  const roster = readWorkshopUsers()
    .filter((u) => u.shopId === workshopId && u.isActive !== false)
    .map(sanitizeWorkshopUserOutput);
  return res.json({ success: true, staff: roster });
});

app.post('/api/workshops/switch-staff', apiRateLimiter(30), async (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const wksVer = verifyWorkshopToken(req.headers.authorization);
  if (!wksVer.valid || !wksVer.user) {
    return res.status(401).json({ success: false, error: 'جلسة المشغل غير صالحة للتبديل السريع.' });
  }

  const targetUserId = sanitizeSecurityText(req.body?.targetUserId, 128);
  const cleanPin = normalizeServerPin(req.body?.pin);
  const cleanPass = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

  if (!targetUserId) {
    return res.status(400).json({ success: false, error: 'يرجى اختيار الموظف المطلوب.' });
  }

  const scope = `workshop_pin_switch:${wksVer.user.shopId}:${targetUserId}`;
  const lock = getLockoutState(scope, clientIp);
  if (lock.isLocked) {
    return res.status(429).json({
      success: false,
      isLocked: true,
      remainingSeconds: lock.remainingSeconds,
      error: `تم تعليق محاولات التبديل مؤقتاً للأمان. يرجى الانتظار ${lock.remainingSeconds} ثانية.`
    });
  }

  const users = readWorkshopUsers();
  const target = users.find((u) => u.id === targetUserId && u.shopId === wksVer.user!.shopId);
  if (!target) {
    return res.status(404).json({ success: false, error: 'حساب الموظف غير موجود ضمن هذا المشغل.' });
  }
  if (target.isActive === false) {
    return res.status(403).json({ success: false, error: 'هذا الحساب موقوف حالياً من قِبل صاحب المشغل.' });
  }

  const isDemoOwnerNoSecret =
    target.id === DEMO_WORKSHOP_USER_ID &&
    !target.pinHash &&
    !target.passwordHash &&
    !getEnvDemoWorkshopPassword();

  let verified = false;
  if (isDemoOwnerNoSecret && wksVer.user.shopId === DEMO_WORKSHOP_ID) {
    verified = true;
  } else if (cleanPin && target.pinHash && /^\d{4,6}$/.test(cleanPin)) {
    verified = await verifyScryptSecretAsync(cleanPin, target.pinHash);
  } else if (cleanPass && target.passwordHash) {
    verified = await verifyScryptSecretAsync(cleanPass, target.passwordHash);
  } else if (cleanPin && target.passwordHash && (await verifyScryptSecretAsync(cleanPin, target.passwordHash))) {
    verified = true;
  } else if (
    target.id === DEMO_WORKSHOP_USER_ID &&
    getEnvDemoWorkshopPassword() &&
    cleanPass &&
    timingSafeComparePlain(cleanPass, getEnvDemoWorkshopPassword())
  ) {
    verified = true;
  }

  if (!verified) {
    const attempt = recordServerFailedAttempt(scope, clientIp);
    return res.status(attempt.isLocked ? 429 : 401).json({
      success: false,
      isLocked: attempt.isLocked,
      remainingSeconds: attempt.remainingSeconds,
      remainingAttempts: attempt.remainingAttempts,
      error: attempt.isLocked
        ? 'تم تعليق التبديل مؤقتاً لتجاوز المحاولات المسموحة.'
        : target.pinHash
        ? `رمز PIN غير صحيح. متبقي (${attempt.remainingAttempts}) محاولات.`
        : `كلمة المرور غير صحيحة. متبقي (${attempt.remainingAttempts}) محاولات.`
    });
  }

  clearServerFailedAttempts(scope, clientIp);
  const wksPolicy = getEffectiveSecurityPolicy();
  const now = Date.now();
  const expiresAt = now + wksPolicy.workshopSessionHours * 60 * 60 * 1000;
  const token = signStructuredToken('TK_WKS_', {
    jti: crypto.randomBytes(12).toString('hex'),
    userId: target.id,
    shopId: target.shopId,
    role: target.role,
    permissions: sanitizeServerStaffPermissions(target.permissions, target.role),
    email: target.email,
    name: target.name,
    isDemo: target.shopId === DEMO_WORKSHOP_ID,
    iat: now,
    exp: expiresAt
  });

  return res.json({
    success: true,
    user: sanitizeWorkshopUserOutput(target),
    token,
    expiresAt
  });
});

app.get('/api/workshops/:workshopId/users', apiRateLimiter(60), (req: Request, res: Response) => {
  const workshopId = sanitizeSecurityText(req.params.workshopId, 64);
  if (workshopId === 'all') {
    const adminVer = verifyAdminToken(req.headers.authorization);
    const adminPerms = adminVer.permissions || (adminVer.role ? ROLE_PERMISSIONS[adminVer.role] : []) || [];
    if (!adminVer.valid || !adminVer.role || (adminVer.role !== 'SUPER_ADMIN' && !adminPerms.includes('VIEW_USERS'))) {
      return res.status(403).json({ success: false, error: 'غير مصرح بعرض كافة المستخدمين' });
    }
    return res.json({ success: true, users: readWorkshopUsers().map(sanitizeWorkshopUserOutput) });
  }
  const authz = authorizeWorkshopManager(req, workshopId);
  if (!authz.ok) {
    return res.status(403).json({ success: false, error: 'غير مصرح بعرض مستخدمي هذا المشغل' });
  }
  const users = readWorkshopUsers().filter((u) => u.shopId === workshopId).map(sanitizeWorkshopUserOutput);
  return res.json({ success: true, users });
});

app.post('/api/workshops/users', apiRateLimiter(30), async (req: Request, res: Response) => {
  const { name, username, password, pin, phone, email, role, jobTitle, permissions, shopId, shopName } = req.body || {};
  const targetShopId = sanitizeSecurityText(shopId, 64);
  if (!targetShopId) {
    return res.status(400).json({ success: false, error: 'معرّف المشغل مطلوب.' });
  }
  const authz = authorizeWorkshopManager(req, targetShopId);
  if (!authz.ok) {
    return res.status(403).json({
      success: false,
      error: 'غير مصرح بإضافة مستخدمين لهذا المشغل.'
    });
  }
  const validRole: WorkshopRoleKey =
    role === 'owner' || role === 'tailor' || role === 'receptionist' || role === 'accountant'
      ? role
      : 'tailor';

  if (!authz.isAdmin && validRole === 'owner') {
    return res.status(403).json({
      success: false,
      error: 'يمكن لصاحب المشغل إضافة حسابات الموظفين (الاستقبال، الخياطين، المحاسبين) فقط.'
    });
  }

  const workshopVerForCreate = !authz.isAdmin ? verifyWorkshopToken(req.headers.authorization) : { valid: false as const };
  if (workshopVerForCreate.valid && workshopVerForCreate.user?.isSimulation && workshopVerForCreate.user.simulationMode === 'readonly') {
    return res.status(403).json({
      success: false,
      code: 'SIMULATION_READONLY',
      error: 'وضع المحاكاة الحالي للقراءة فقط ولا يسمح بإنشاء أو تعديل حسابات الموظفين.'
    });
  }

  const targetShop = readWorkshopsRegistry().find((s) => s.id === targetShopId);
  if (!authz.isAdmin && targetShop && targetShop.featuresEnabled?.staffManagement === false) {
    return res.status(403).json({
      success: false,
      code: 'FEATURE_DISABLED',
      error: 'ميزة إدارة طاقم العمل معطّلة لهذا المشغل من إدارة المنصة.'
    });
  }
  const users = readWorkshopUsers();
  if (!authz.isAdmin && targetShop && typeof targetShop.maxStaffAllowed === 'number' && targetShop.maxStaffAllowed >= 0) {
    const existingStaffCount = users.filter((u) => u.shopId === targetShopId && u.role !== 'owner').length;
    if (existingStaffCount >= targetShop.maxStaffAllowed) {
      return res.status(403).json({
        success: false,
        error: `وصل المشغل للحد الأقصى للموظفين (${targetShop.maxStaffAllowed}) ضمن الباقة الحالية.`
      });
    }
  }

  const cleanUsername = typeof username === 'string' ? username.trim().toLowerCase() : '';
  const cleanPass = typeof password === 'string' ? password.trim() : '';
  const cleanPin = normalizeServerPin(pin);
  const cleanName = sanitizeSecurityText(name, 100);
  if (!cleanName || !cleanUsername || !/^[a-zA-Z0-9_.-]{3,40}$/.test(cleanUsername)) {
    return res.status(400).json({ success: false, error: 'بيانات المستخدم غير صالحة (اسم المستخدم إنجليزي 3 أحرف على الأقل).' });
  }
  if (!cleanPass && !cleanPin) {
    return res.status(400).json({ success: false, error: 'يرجى تعيين رمز PIN (4 إلى 6 أرقام) أو كلمة مرور لحساب الموظف.' });
  }
  if (cleanPin && !/^\d{4,6}$/.test(cleanPin)) {
    return res.status(400).json({ success: false, error: 'رمز PIN يجب أن يتكون من 4 إلى 6 أرقام فقط.' });
  }
  if (cleanPass) {
    const passCheck = validatePasswordAgainstPolicy(cleanPass);
    if (!passCheck.ok) {
      return res.status(400).json({ success: false, error: passCheck.error });
    }
  }

  if (users.some((u) => u.username.toLowerCase() === cleanUsername)) {
    return res.status(409).json({ success: false, error: 'اسم المستخدم مسجل مسبقاً.' });
  }

  const nowIso = new Date().toISOString();
  const passwordHash = cleanPass ? await hashScryptSecretAsync(cleanPass) : undefined;
  const pinHash = cleanPin ? await hashScryptSecretAsync(cleanPin) : undefined;
  const sanitizedPerms = sanitizeServerStaffPermissions(permissions, validRole);

  const created: ServerWorkshopUser = {
    id: `usr-${crypto.randomUUID()}`,
    name: cleanName,
    username: cleanUsername,
    email: sanitizeSecurityText(email || `${cleanUsername}@tailor.sa`, 120).toLowerCase(),
    phone: sanitizeSecurityText(phone || '', 30),
    role: validRole,
    jobTitle: sanitizeSecurityText(jobTitle || '', 60),
    permissions: sanitizedPerms,
    shopId: targetShopId,
    shopName: sanitizeSecurityText(shopName || targetShop?.name || 'مشغل خياطة', 100),
    avatar: '',
    isActive: true,
    ...(passwordHash ? { passwordHash } : {}),
    ...(pinHash ? { pinHash } : {}),
    createdAt: nowIso,
    updatedAt: nowIso
  };
  users.unshift(created);
  writeWorkshopUsers(users);
  return res.json({ success: true, user: sanitizeWorkshopUserOutput(created) });
});

app.patch('/api/workshops/users/:userId', apiRateLimiter(30), async (req: Request, res: Response) => {
  const userId = sanitizeSecurityText(req.params.userId, 128);
  const users = readWorkshopUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) {
    return res.status(404).json({ success: false, error: 'المستخدم غير موجود' });
  }
  const target = users[idx];
  const authz = authorizeWorkshopManager(req, target.shopId);
  if (!authz.ok) {
    return res.status(403).json({ success: false, error: 'غير مصرح بتعديل هذا المستخدم' });
  }
  const isOwnerUpdatingSelfPinOnly =
    !authz.isAdmin &&
    target.id === authz.actor &&
    target.id === DEMO_WORKSHOP_USER_ID &&
    typeof req.body?.pin === 'string' &&
    req.body?.password === undefined &&
    req.body?.isActive === undefined;

  if (!authz.isAdmin && !isOwnerUpdatingSelfPinOnly) {
    if (target.id === DEMO_WORKSHOP_USER_ID) {
      return res.status(403).json({ success: false, error: 'لا يمكن تعديل حساب المشغل التجريبي.' });
    }
    if (target.role === 'owner' && target.id !== authz.actor) {
      return res.status(403).json({ success: false, error: 'غير مصرح بتعديل حساب مالك آخر للمشغل.' });
    }
    if (typeof req.body?.isActive === 'boolean' && target.id === authz.actor) {
      return res.status(403).json({ success: false, error: 'لا يمكنك تعطيل حسابك الخاص.' });
    }
  }

  const { name, phone, password, pin, clearPin, isActive, shopName, role, jobTitle, permissions } = req.body || {};
  if (typeof name === 'string' && name.trim()) target.name = sanitizeSecurityText(name, 100);
  if (typeof phone === 'string') target.phone = sanitizeSecurityText(phone, 30);
  if (typeof shopName === 'string' && shopName.trim()) target.shopName = sanitizeSecurityText(shopName, 100);
  if (typeof jobTitle === 'string') target.jobTitle = sanitizeSecurityText(jobTitle, 60);
  if (typeof isActive === 'boolean') target.isActive = isActive;

  if (typeof role === 'string' && target.role !== 'owner') {
    if (role === 'tailor' || role === 'receptionist' || role === 'accountant') {
      target.role = role;
    } else if (authz.isAdmin && role === 'owner') {
      target.role = 'owner';
    }
  }

  if (Array.isArray(permissions) && target.role !== 'owner') {
    target.permissions = sanitizeServerStaffPermissions(permissions, target.role);
  }

  if (typeof pin === 'string' && pin.trim()) {
    const cleanPin = normalizeServerPin(pin);
    if (!/^\d{4,6}$/.test(cleanPin)) {
      return res.status(400).json({ success: false, error: 'رمز PIN يجب أن يتكون من 4 إلى 6 أرقام فقط.' });
    }
    target.pinHash = await hashScryptSecretAsync(cleanPin);
    if (target.id !== authz.actor) {
      target.passwordChangedAt = Date.now();
    }
  } else if (clearPin === true && target.passwordHash) {
    delete target.pinHash;
  }

  if (typeof password === 'string' && password.trim()) {
    const passCheck = validatePasswordAgainstPolicy(password.trim());
    if (!passCheck.ok) {
      return res.status(400).json({ success: false, error: passCheck.error });
    }
    target.passwordHash = await hashScryptSecretAsync(password.trim());
    target.passwordChangedAt = Date.now();
  }
  target.updatedAt = new Date().toISOString();
  users[idx] = target;
  writeWorkshopUsers(users);
  return res.json({ success: true, user: sanitizeWorkshopUserOutput(target) });
});

app.delete('/api/workshops/users/:userId', apiRateLimiter(30), (req: Request, res: Response) => {
  const userId = sanitizeSecurityText(req.params.userId, 128);
  const users = readWorkshopUsers();
  const target = users.find((u) => u.id === userId);
  if (!target) {
    return res.status(404).json({ success: false, error: 'المستخدم غير موجود' });
  }
  if (target.id === DEMO_WORKSHOP_USER_ID) {
    return res.status(403).json({ success: false, error: 'لا يمكن حذف حساب المشغل التجريبي الأساسي.' });
  }
  const authz = authorizeWorkshopManager(req, target.shopId);
  if (!authz.ok) {
    return res.status(403).json({ success: false, error: 'غير مصرح بحذف هذا المستخدم' });
  }
  if (!authz.isAdmin && (target.role === 'owner' || target.id === authz.actor)) {
    return res.status(403).json({ success: false, error: 'حذف حسابات المالكين مخصص لإدارة المنصة فقط.' });
  }
  writeWorkshopUsers(users.filter((u) => u.id !== userId));
  return res.json({ success: true });
});

// Tenant Isolation Barrier: Verify Workshop Access strictly via signed Bearer tokens
app.get('/api/workshops/:workshopId/verify-access', apiRateLimiter(120), (req: Request, res: Response) => {
  const workshopId = sanitizeSecurityText(req.params.workshopId, 64);
  const authHeader = req.headers.authorization;

  // Case 1: Verified Admin Token
  const adminVer = verifyAdminToken(authHeader);
  if (adminVer.valid) {
    return res.json({ authorized: true, reason: 'platform_admin', role: adminVer.role });
  }

  // Case 2: Verified Workshop Token scoped strictly to this exact workshopId
  const workshopVer = verifyWorkshopToken(authHeader);
  if (workshopVer.valid && workshopVer.user && workshopVer.user.shopId === workshopId) {
    return res.json({
      authorized: true,
      reason: workshopVer.user.isSimulation ? 'simulation_active' : 'tenant_owner',
      role: workshopVer.user.role
    });
  }

  pushSecurityLog({
    id: `viol-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
    type: 'cross_tenant_access_denied',
    identifier: workshopVer.user?.shopId || 'UNAUTHENTICATED',
    ip: getClientIp(req),
    details: `محاولة وصول غير مصرح لبيانات المشغل (${workshopId}).`
  });

  return res.status(403).json({
    authorized: false,
    error: 'محظور أمنياً: لا يمكنك الوصول إلى بيانات مشغل آخر.',
    code: 'CROSS_TENANT_VIOLATION'
  });
});

// ==========================================
// ADMIN WORKSHOPS & FEATURE PERMISSIONS APIs
// ==========================================

app.get('/api/admin/shops', apiRateLimiter(60), requireAdminRole('STAFF', 'VIEW_WORKSHOPS'), (_req: Request, res: Response) => {
  return res.json({ success: true, shops: readWorkshopsRegistry() });
});

app.post('/api/admin/shops/sync-missing', apiRateLimiter(30), requireAdminRole('ADMIN', 'EDIT_WORKSHOPS'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string; permissions?: string[] };
  const perms = adminUser.permissions || ROLE_PERMISSIONS[adminUser.role] || [];
  const canManageProductTypes = adminUser.role === 'SUPER_ADMIN' || perms.includes('MANAGE_PRODUCT_TYPES');
  const canManageShopFeatures = adminUser.role === 'SUPER_ADMIN' || perms.includes('MANAGE_SHOP_FEATURES');
  const canManageSubs = adminUser.role === 'SUPER_ADMIN' || perms.includes('MANAGE_SUBSCRIPTIONS');

  const incomingList = Array.isArray(req.body?.shops) ? req.body.shops.slice(0, 200) : [];
  const current = readWorkshopsRegistry();
  const existingIds = new Set(current.map((s) => s.id));
  let addedCount = 0;

  for (const item of incomingList) {
    if (!item || typeof item !== 'object') continue;
    const rawItem = item as Partial<ServerWorkshopRecord>;
    const rawId = sanitizeSecurityText(rawItem.id, 64);
    if (!rawId || existingIds.has(rawId)) continue;

    const safeOverrides: Partial<ServerWorkshopRecord> = {
      name: rawItem.name,
      ownerName: rawItem.ownerName,
      username: rawItem.username,
      tagline: rawItem.tagline,
      commercialReg: rawItem.commercialReg,
      taxNumber: rawItem.taxNumber,
      city: rawItem.city,
      address: rawItem.address,
      phone: rawItem.phone,
      whatsapp: rawItem.whatsapp,
      businessType: rawItem.businessType,
      isActive: rawItem.isActive,
      status: rawItem.status,
      suspensionReason: rawItem.suspensionReason,
      adminNotes: rawItem.adminNotes,
      createdAt: rawItem.createdAt
    };

    if (canManageShopFeatures) {
      safeOverrides.featuresEnabled = rawItem.featuresEnabled;
      safeOverrides.maxStaffAllowed = rawItem.maxStaffAllowed;
      safeOverrides.maxOrdersMonthly = rawItem.maxOrdersMonthly;
    }
    if (canManageProductTypes && rawItem.availableProductTypes) {
      const candidate = sanitizeShopProductTypes(rawItem.availableProductTypes, DEFAULT_SERVER_PRODUCT_TYPES);
      if (hasAtLeastOneServerProductType(candidate)) {
        safeOverrides.availableProductTypes = candidate;
      }
    }
    if (canManageSubs) {
      safeOverrides.planId = rawItem.planId;
      safeOverrides.planName = rawItem.planName;
      safeOverrides.planDurationDays = rawItem.planDurationDays;
      safeOverrides.subscriptionPeriod = rawItem.subscriptionPeriod;
      safeOverrides.subscriptionStartDate = rawItem.subscriptionStartDate;
      safeOverrides.subscriptionEndDate = rawItem.subscriptionEndDate;
      safeOverrides.isTrial = rawItem.isTrial;
      safeOverrides.autoRenew = rawItem.autoRenew;
    }

    current.push(createDefaultWorkshopRecord(rawId, safeOverrides));
    existingIds.add(rawId);
    addedCount++;
  }

  if (addedCount > 0) {
    writeWorkshopsRegistry(current);
  }
  return res.json({ success: true, shops: current, addedCount });
});

app.post('/api/admin/shops', apiRateLimiter(30), requireAdminRole('ADMIN', 'EDIT_WORKSHOPS'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string; permissions?: string[] };
  const perms = adminUser.permissions || ROLE_PERMISSIONS[adminUser.role] || [];
  const canManageProductTypes = adminUser.role === 'SUPER_ADMIN' || perms.includes('MANAGE_PRODUCT_TYPES');
  const canManageShopFeatures = adminUser.role === 'SUPER_ADMIN' || perms.includes('MANAGE_SHOP_FEATURES');
  const canManageSubs = adminUser.role === 'SUPER_ADMIN' || perms.includes('MANAGE_SUBSCRIPTIONS');

  const body = (req.body || {}) as Partial<ServerWorkshopRecord>;
  const rawId = sanitizeSecurityText(body.id || `shop-${Date.now()}`, 64);
  if (!rawId || !sanitizeSecurityText(body.name, 100)) {
    return res.status(400).json({ success: false, error: 'بيانات المشغل غير مكتملة.' });
  }

  const incomingProductTypes = body.availableProductTypes;
  if (incomingProductTypes !== undefined && canManageProductTypes) {
    const candidate = sanitizeShopProductTypes(incomingProductTypes, DEFAULT_SERVER_PRODUCT_TYPES);
    if (!hasAtLeastOneServerProductType(candidate)) {
      return res.status(400).json({ success: false, error: 'يجب تفعيل نوع تفصيل واحد على الأقل للمشغل.' });
    }
  }

  const created = upsertWorkshopInRegistry(rawId, (existing) => {
    const baseProductTypes = existing?.availableProductTypes || DEFAULT_SERVER_PRODUCT_TYPES;
    const resolvedProductTypes =
      canManageProductTypes && incomingProductTypes !== undefined
        ? sanitizeShopProductTypes(incomingProductTypes, baseProductTypes)
        : baseProductTypes;

    const merged: Partial<ServerWorkshopRecord> = {
      ...(existing || {}),
      name: typeof body.name === 'string' && body.name.trim() ? body.name : existing?.name,
      ownerName: typeof body.ownerName === 'string' ? body.ownerName : existing?.ownerName,
      username: typeof body.username === 'string' ? body.username : existing?.username,
      tagline: typeof body.tagline === 'string' ? body.tagline : existing?.tagline,
      commercialReg: typeof body.commercialReg === 'string' ? body.commercialReg : existing?.commercialReg,
      taxNumber: typeof body.taxNumber === 'string' ? body.taxNumber : existing?.taxNumber,
      city: typeof body.city === 'string' ? body.city : existing?.city,
      address: typeof body.address === 'string' ? body.address : existing?.address,
      phone: typeof body.phone === 'string' ? body.phone : existing?.phone,
      whatsapp: typeof body.whatsapp === 'string' ? body.whatsapp : existing?.whatsapp,
      businessType: typeof body.businessType === 'string' ? body.businessType : existing?.businessType,
      isActive: typeof body.isActive === 'boolean' ? body.isActive : existing?.isActive,
      status: typeof body.status === 'string' ? body.status : existing?.status,
      suspensionReason: typeof body.suspensionReason === 'string' ? body.suspensionReason : existing?.suspensionReason,
      adminNotes: typeof body.adminNotes === 'string' ? body.adminNotes : existing?.adminNotes,
      availableProductTypes: resolvedProductTypes
    };

    if (canManageShopFeatures) {
      if (body.featuresEnabled) {
        merged.featuresEnabled = sanitizeShopFeatures(body.featuresEnabled, existing?.featuresEnabled || DEFAULT_SERVER_SHOP_FEATURES);
      }
      if (typeof body.maxStaffAllowed === 'number' && body.maxStaffAllowed >= 0) {
        merged.maxStaffAllowed = body.maxStaffAllowed;
      }
      if (body.maxOrdersMonthly === 'unlimited' || (typeof body.maxOrdersMonthly === 'number' && body.maxOrdersMonthly >= 0)) {
        merged.maxOrdersMonthly = body.maxOrdersMonthly;
      }
    }

    if (canManageSubs) {
      if (typeof body.planId === 'string' && VALID_SERVER_PLANS.has(body.planId)) merged.planId = body.planId;
      if (typeof body.planName === 'string') merged.planName = body.planName;
      if (typeof body.planDurationDays === 'number' && body.planDurationDays > 0) merged.planDurationDays = body.planDurationDays;
      if (typeof body.subscriptionPeriod === 'string') merged.subscriptionPeriod = body.subscriptionPeriod;
      if (typeof body.subscriptionStartDate === 'string') merged.subscriptionStartDate = body.subscriptionStartDate;
      if (typeof body.subscriptionEndDate === 'string') merged.subscriptionEndDate = body.subscriptionEndDate;
      if (typeof body.isTrial === 'boolean') merged.isTrial = body.isTrial;
      if (typeof body.autoRenew === 'boolean') merged.autoRenew = body.autoRenew;
    }

    return createDefaultWorkshopRecord(rawId, merged);
  });
  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || 'admin', 80),
    actorRole: adminUser.role,
    action: 'إنشاء/تسجيل مشغل على الخادم',
    targetShopName: created.name,
    targetShopId: created.id,
    details: 'تم حفظ بيانات المشغل وصلاحياته في قاعدة الخادم.',
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });
  return res.json({ success: true, shop: created });
});

app.patch('/api/admin/shops/:shopId/features', apiRateLimiter(60), requireAdminRole('ADMIN', 'MANAGE_SHOP_FEATURES'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const shopId = sanitizeSecurityText(req.params.shopId, 64);
  if (!shopId) {
    return res.status(400).json({ success: false, error: 'معرّف المشغل غير صالح.' });
  }
  const incomingFeatures = req.body?.featuresEnabled ?? req.body?.features;
  if (!incomingFeatures || typeof incomingFeatures !== 'object') {
    return res.status(400).json({ success: false, error: 'كائن الميزات غير صالح.' });
  }
  const fallbackName = sanitizeSecurityText(req.body?.shopName, 100);

  const updated = upsertWorkshopInRegistry(shopId, (existing) => {
    const base = existing || createDefaultWorkshopRecord(shopId, fallbackName ? { name: fallbackName } : {});
    return {
      ...base,
      featuresEnabled: sanitizeShopFeatures(incomingFeatures, base.featuresEnabled),
      updatedAt: new Date().toISOString()
    };
  });

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || 'admin', 80),
    actorRole: adminUser.role,
    action: 'تحديث ميزات وصلاحيات المشغل',
    targetShopName: updated.name,
    targetShopId: updated.id,
    details: JSON.stringify(updated.featuresEnabled),
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true, shop: updated });
});

app.patch('/api/admin/shops/:shopId/product-types', apiRateLimiter(60), requireAdminRole('ADMIN', 'MANAGE_PRODUCT_TYPES'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const shopId = sanitizeSecurityText(req.params.shopId, 64);
  if (!shopId) {
    return res.status(400).json({ success: false, error: 'معرّف المشغل غير صالح.' });
  }
  const incomingTypes = req.body?.availableProductTypes ?? req.body?.productTypes;
  if (!incomingTypes || typeof incomingTypes !== 'object') {
    return res.status(400).json({ success: false, error: 'كائن أنواع التفصيل غير صالح.' });
  }
  const candidateCheck = sanitizeShopProductTypes(incomingTypes, DEFAULT_SERVER_PRODUCT_TYPES);
  if (!hasAtLeastOneServerProductType(candidateCheck)) {
    return res.status(400).json({ success: false, error: 'يجب تفعيل نوع تفصيل واحد على الأقل للمشغل.' });
  }
  const fallbackName = sanitizeSecurityText(req.body?.shopName, 100);

  const updated = upsertWorkshopInRegistry(shopId, (existing) => {
    const base = existing || createDefaultWorkshopRecord(shopId, fallbackName ? { name: fallbackName } : {});
    return {
      ...base,
      availableProductTypes: sanitizeShopProductTypes(incomingTypes, base.availableProductTypes || DEFAULT_SERVER_PRODUCT_TYPES),
      updatedAt: new Date().toISOString()
    };
  });

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || 'admin', 80),
    actorRole: adminUser.role,
    action: 'تخصيص أنواع التفصيل المتاحة للمشغل',
    targetShopName: updated.name,
    targetShopId: updated.id,
    details: JSON.stringify(updated.availableProductTypes),
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true, shop: updated });
});

app.patch('/api/admin/shops/:shopId', apiRateLimiter(60), requireAdminRole('ADMIN', 'EDIT_WORKSHOPS'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string; permissions?: string[] };
  const shopId = sanitizeSecurityText(req.params.shopId, 64);
  if (!shopId) {
    return res.status(400).json({ success: false, error: 'معرّف المشغل غير صالح.' });
  }
  const existingShop = readWorkshopsRegistry().find((s) => s.id === shopId);
  if (!existingShop) {
    return res.status(404).json({ success: false, error: 'المشغل غير موجود.' });
  }
  const perms = adminUser.permissions || ROLE_PERMISSIONS[adminUser.role] || [];
  const canManageProductTypes = adminUser.role === 'SUPER_ADMIN' || perms.includes('MANAGE_PRODUCT_TYPES');
  const canManageShopFeatures = adminUser.role === 'SUPER_ADMIN' || perms.includes('MANAGE_SHOP_FEATURES');
  const canManageSubs = adminUser.role === 'SUPER_ADMIN' || perms.includes('MANAGE_SUBSCRIPTIONS');

  const body = (req.body || {}) as Partial<ServerWorkshopRecord>;
  if (body.availableProductTypes !== undefined) {
    if (!canManageProductTypes) {
      return res.status(403).json({
        success: false,
        error: 'غير مصرح: حسابك لا يملك صلاحية تخصيص أنواع التفصيل المتاحة للمشغل (MANAGE_PRODUCT_TYPES).'
      });
    }
    const candidate = sanitizeShopProductTypes(body.availableProductTypes, DEFAULT_SERVER_PRODUCT_TYPES);
    if (!hasAtLeastOneServerProductType(candidate)) {
      return res.status(400).json({ success: false, error: 'يجب تفعيل نوع تفصيل واحد على الأقل للمشغل.' });
    }
  }

  const updated = upsertWorkshopInRegistry(shopId, (existing) => {
    const base = existing || existingShop;
    const nextActive = typeof body.isActive === 'boolean' ? body.isActive : base.isActive;
    const next: ServerWorkshopRecord = {
      ...base,
      name: typeof body.name === 'string' && body.name.trim() ? sanitizeSecurityText(body.name, 100) : base.name,
      ownerName: typeof body.ownerName === 'string' ? sanitizeSecurityText(body.ownerName, 100) : base.ownerName,
      username: typeof body.username === 'string' ? sanitizeSecurityText(body.username, 60) : base.username,
      tagline: typeof body.tagline === 'string' ? sanitizeSecurityText(body.tagline, 160) : base.tagline,
      commercialReg: typeof body.commercialReg === 'string' ? sanitizeSecurityText(body.commercialReg, 40) : base.commercialReg,
      taxNumber: typeof body.taxNumber === 'string' ? sanitizeSecurityText(body.taxNumber, 40) : base.taxNumber,
      city: typeof body.city === 'string' ? sanitizeSecurityText(body.city, 60) : base.city,
      address: typeof body.address === 'string' ? sanitizeSecurityText(body.address, 200) : base.address,
      phone: typeof body.phone === 'string' ? sanitizeSecurityText(body.phone, 30) : base.phone,
      whatsapp: typeof body.whatsapp === 'string' ? sanitizeSecurityText(body.whatsapp, 30) : base.whatsapp,
      adminNotes: typeof body.adminNotes === 'string' ? sanitizeSecurityText(body.adminNotes, 500) : base.adminNotes,
      isActive: nextActive,
      status: !nextActive
        ? 'suspended'
        : (typeof body.isTrial === 'boolean' ? body.isTrial : (base.isTrial || base.status === 'trial'))
        ? 'trial'
        : 'active',
      suspensionReason: nextActive
        ? undefined
        : typeof body.suspensionReason === 'string'
        ? sanitizeSecurityText(body.suspensionReason, 300)
        : base.suspensionReason,
      featuresEnabled:
        canManageShopFeatures && body.featuresEnabled
          ? sanitizeShopFeatures(body.featuresEnabled, base.featuresEnabled)
          : base.featuresEnabled,
      availableProductTypes:
        canManageProductTypes && body.availableProductTypes !== undefined
          ? sanitizeShopProductTypes(body.availableProductTypes, base.availableProductTypes || DEFAULT_SERVER_PRODUCT_TYPES)
          : (base.availableProductTypes || { ...DEFAULT_SERVER_PRODUCT_TYPES }),
      updatedAt: new Date().toISOString()
    };

    if (canManageShopFeatures) {
      if (typeof body.maxStaffAllowed === 'number' && body.maxStaffAllowed >= 0) next.maxStaffAllowed = body.maxStaffAllowed;
      if (body.maxOrdersMonthly === 'unlimited' || (typeof body.maxOrdersMonthly === 'number' && body.maxOrdersMonthly >= 0)) {
        next.maxOrdersMonthly = body.maxOrdersMonthly;
      }
    }

    if (canManageSubs) {
      const dynamicPlanIds = new Set(readPlatformPlans().map((p) => p.id));
      if (typeof body.planId === 'string' && (VALID_SERVER_PLANS.has(body.planId) || dynamicPlanIds.has(body.planId))) {
        next.planId = body.planId;
      }
      if (typeof body.planName === 'string') next.planName = sanitizeSecurityText(body.planName, 80);
      if (typeof body.planDurationDays === 'number' && body.planDurationDays > 0) next.planDurationDays = body.planDurationDays;
      if (typeof body.subscriptionPeriod === 'string') next.subscriptionPeriod = sanitizeSecurityText(body.subscriptionPeriod, 30);
      if (typeof body.subscriptionStartDate === 'string') next.subscriptionStartDate = sanitizeIsoDateOnly(body.subscriptionStartDate, base.subscriptionStartDate);
      if (typeof body.subscriptionEndDate === 'string') next.subscriptionEndDate = sanitizeIsoDateOnly(body.subscriptionEndDate, base.subscriptionEndDate);
      if (typeof body.isTrial === 'boolean') {
        next.isTrial = body.isTrial;
        if (next.isActive) next.status = body.isTrial ? 'trial' : 'active';
      }
      if (typeof body.autoRenew === 'boolean') next.autoRenew = body.autoRenew;
    }

    const changeReason = sanitizeSecurityText((req.body as any)?.reason, 240) || 'تحديث إداري من لوحة التحكم';
    const actorName = sanitizeSecurityText(adminUser.id || adminUser.role, 80);
    const nowIso = new Date().toISOString();

    // Track structured subscription history whenever plan, expiry, trial, or active status changes
    const subChanged =
      next.planId !== base.planId ||
      next.subscriptionEndDate !== base.subscriptionEndDate ||
      next.isTrial !== base.isTrial ||
      next.isActive !== base.isActive;
    if (subChanged) {
      const actionType =
        next.isActive !== base.isActive
          ? next.isActive
            ? 'reactivate'
            : 'suspend'
          : next.planId !== base.planId
          ? 'upgrade'
          : next.isTrial && !base.isTrial
          ? 'trial'
          : 'extend';
      const historyEntry = {
        id: `subh-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        timestamp: nowIso,
        action: actionType,
        actor: actorName,
        reason: changeReason,
        previousPlanId: base.planId,
        newPlanId: next.planId,
        previousEndDate: base.subscriptionEndDate,
        newEndDate: next.subscriptionEndDate
      };
      next.subscriptionHistory = [historyEntry, ...(base.subscriptionHistory || [])].slice(0, 100);
    }

    const prevStage = base.archivedAt ? 'archived' : !base.isActive ? 'suspended' : base.isTrial ? 'trial' : 'active';
    const nextStage = next.archivedAt ? 'archived' : !next.isActive ? 'suspended' : next.isTrial ? 'trial' : 'active';
    if (prevStage !== nextStage) {
      const lifeEntry = {
        id: `life-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        timestamp: nowIso,
        actor: actorName,
        fromStage: prevStage,
        toStage: nextStage,
        reason: changeReason
      };
      next.lifecycleHistory = [lifeEntry, ...(base.lifecycleHistory || [])].slice(0, 60);
    }

    return next;
  });

  // Propagate active status changes to workshop user accounts as well
  if (typeof body.isActive === 'boolean') {
    const users = readWorkshopUsers();
    let userChanged = false;
    for (const u of users) {
      if (u.shopId === shopId && u.isActive !== body.isActive) {
        u.isActive = body.isActive;
        u.updatedAt = new Date().toISOString();
        userChanged = true;
      }
    }
    if (userChanged) writeWorkshopUsers(users);
  }

  const auditReason = sanitizeSecurityText((req.body as any)?.reason, 200);
  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || adminUser.role, 80),
    actorRole: adminUser.role,
    action: 'تحديث بيانات مشغل',
    targetShopName: updated.name,
    targetShopId: updated.id,
    details: `تم تعديل بيانات المشغل (الباقة: ${updated.planId} | الانتهاء: ${updated.subscriptionEndDate} | الحالة: ${updated.status || (updated.isActive ? 'active' : 'suspended')})${auditReason ? ` — السبب: ${auditReason}` : ''}.`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true, shop: updated });
});

app.post('/api/admin/shops/batch-features', apiRateLimiter(30), requireAdminRole('ADMIN', 'MANAGE_SHOP_FEATURES'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string; permissions?: string[] };
  const perms = adminUser.permissions || ROLE_PERMISSIONS[adminUser.role] || [];
  const canManageProductTypes = adminUser.role === 'SUPER_ADMIN' || perms.includes('MANAGE_PRODUCT_TYPES');
  const { shopIds, featuresEnabled, availableProductTypes, reason } = req.body || {};

  if (!Array.isArray(shopIds) || shopIds.length === 0) {
    return res.status(400).json({ success: false, error: 'يرجى تحديد مشغل واحد على الأقل لتطبيق الميزات.' });
  }
  if (availableProductTypes !== undefined && !canManageProductTypes) {
    return res.status(403).json({ success: false, error: 'تخصيص أقسام التفصيل يتطلب صلاحية MANAGE_PRODUCT_TYPES.' });
  }
  if (availableProductTypes !== undefined) {
    const candidate = sanitizeShopProductTypes(availableProductTypes, DEFAULT_SERVER_PRODUCT_TYPES);
    if (!hasAtLeastOneServerProductType(candidate)) {
      return res.status(400).json({ success: false, error: 'يجب إبقاء قسم تفصيل واحد مفعّل على الأقل.' });
    }
  }

  const targetIds = new Set(shopIds.map((id: unknown) => sanitizeSecurityText(id, 64)).filter(Boolean));
  const updatedShops: ServerWorkshopRecord[] = [];
  for (const id of targetIds) {
    const found = readWorkshopsRegistry().find((s) => s.id === id);
    if (!found) continue;
    const saved = upsertWorkshopInRegistry(id, (existing) => {
      const base = existing || found;
      return {
        ...base,
        featuresEnabled: featuresEnabled
          ? sanitizeShopFeatures(featuresEnabled, base.featuresEnabled)
          : base.featuresEnabled,
        availableProductTypes:
          availableProductTypes !== undefined
            ? sanitizeShopProductTypes(availableProductTypes, base.availableProductTypes)
            : base.availableProductTypes,
        updatedAt: new Date().toISOString()
      };
    });
    updatedShops.push(saved);
  }

  const cleanReason = sanitizeSecurityText(reason, 200) || 'تطبيق جماعي للوحدات والميزات';
  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser.id || adminUser.role, 80),
    actorRole: adminUser.role,
    action: 'تحديث جماعي للوحدات والميزات',
    targetShopName: `${updatedShops.length} مشغل`,
    details: `تم تطبيق إعدادات الميزات على (${updatedShops.length}) مشغل — السبب: ${cleanReason}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true, updatedCount: updatedShops.length, shops: updatedShops });
});

app.post('/api/admin/shops/:shopId/archive', apiRateLimiter(30), requireAdminRole('ADMIN', 'ARCHIVE_WORKSHOPS'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const shopId = sanitizeSecurityText(req.params.shopId, 64);
  const existingShop = readWorkshopsRegistry().find((s) => s.id === shopId);
  if (!existingShop) {
    return res.status(404).json({ success: false, error: 'المشغل غير موجود.' });
  }
  const reason = sanitizeSecurityText(req.body?.reason, 240) || 'أرشفة إدارية آمنة مع حفظ كامل البيانات';
  const nowIso = new Date().toISOString();
  const actor = sanitizeSecurityText(adminUser.id || adminUser.role, 80);

  const archived = upsertWorkshopInRegistry(shopId, (existing) => {
    const base = existing || existingShop;
    const prevStage = base.archivedAt ? 'archived' : !base.isActive ? 'suspended' : base.isTrial ? 'trial' : 'active';
    return {
      ...base,
      isActive: false,
      status: 'archived',
      archivedAt: nowIso,
      archivedBy: actor,
      archiveReason: reason,
      suspensionReason: reason,
      updatedAt: nowIso,
      lifecycleHistory: [
        {
          id: `life-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          timestamp: nowIso,
          actor,
          fromStage: prevStage,
          toStage: 'archived',
          reason
        },
        ...(base.lifecycleHistory || [])
      ].slice(0, 60)
    };
  });

  const users = readWorkshopUsers();
  let changed = false;
  for (const u of users) {
    if (u.shopId === shopId && u.isActive !== false) {
      u.isActive = false;
      u.updatedAt = nowIso;
      changed = true;
    }
  }
  if (changed) writeWorkshopUsers(users);

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor,
    actorRole: adminUser.role,
    action: 'أرشفة مشغل بأمان',
    targetShopName: archived.name,
    targetShopId: archived.id,
    details: `تمت أرشفة المشغل مع الاحتفاظ بكافة البيانات — السبب: ${reason}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true, shop: archived });
});

app.post('/api/admin/shops/:shopId/restore', apiRateLimiter(30), requireAdminRole('ADMIN', 'ARCHIVE_WORKSHOPS'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const shopId = sanitizeSecurityText(req.params.shopId, 64);
  const existingShop = readWorkshopsRegistry().find((s) => s.id === shopId);
  if (!existingShop) {
    return res.status(404).json({ success: false, error: 'المشغل غير موجود.' });
  }
  const reason = sanitizeSecurityText(req.body?.reason, 240) || 'استعادة مشغل مؤرشف وإعادة التفعيل';
  const nowIso = new Date().toISOString();
  const actor = sanitizeSecurityText(adminUser.id || adminUser.role, 80);

  const restored = upsertWorkshopInRegistry(shopId, (existing) => {
    const base = existing || existingShop;
    const nextStage = base.isTrial ? 'trial' : 'active';
    return {
      ...base,
      isActive: true,
      status: nextStage,
      archivedAt: undefined,
      archivedBy: undefined,
      archiveReason: undefined,
      suspensionReason: undefined,
      updatedAt: nowIso,
      lifecycleHistory: [
        {
          id: `life-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          timestamp: nowIso,
          actor,
          fromStage: 'archived',
          toStage: nextStage,
          reason
        },
        ...(base.lifecycleHistory || [])
      ].slice(0, 60)
    };
  });

  const users = readWorkshopUsers();
  let changed = false;
  for (const u of users) {
    if (u.shopId === shopId && u.isActive === false) {
      u.isActive = true;
      u.updatedAt = nowIso;
      changed = true;
    }
  }
  if (changed) writeWorkshopUsers(users);

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor,
    actorRole: adminUser.role,
    action: 'استعادة مشغل مؤرشف',
    targetShopName: restored.name,
    targetShopId: restored.id,
    details: `تمت استعادة المشغل وإعادة تفعيل حساباته — السبب: ${reason}`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true, shop: restored });
});

app.delete('/api/admin/shops/:shopId', apiRateLimiter(30), requireAdminRole('SUPER_ADMIN', 'DELETE_WORKSHOPS'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const shopId = sanitizeSecurityText(req.params.shopId, 64);
  const current = readWorkshopsRegistry();
  const deletedShop = current.find((s) => s.id === shopId);
  const filtered = current.filter((s) => s.id !== shopId);
  writeWorkshopsRegistry(filtered);
  const users = readWorkshopUsers().filter((u) => u.shopId !== shopId);
  writeWorkshopUsers(users);
  const trackingMap = readOrderTrackingMap();
  let trackingRemoved = false;
  for (const [trkToken, rec] of Object.entries(trackingMap)) {
    if (rec?.workshopId === shopId) {
      delete trackingMap[trkToken];
      trackingRemoved = true;
    }
  }
  if (trackingRemoved) {
    writeOrderTrackingMap(trackingMap);
  }

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser?.id || 'super-admin', 80),
    actorRole: adminUser?.role || 'SUPER_ADMIN',
    action: 'حذف مشغل نهائياً',
    targetShopName: deletedShop?.name || shopId,
    targetShopId: shopId,
    details: `تم حذف المشغل (${deletedShop?.name || shopId}) مع حسابات موظفيه وروابط التتبع المرتبطة.`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true });
});

app.post('/api/admin/shops/purge', apiRateLimiter(10), requireAdminRole('SUPER_ADMIN', 'PURGE_PLATFORM'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string };
  const shopCount = readWorkshopsRegistry().length;
  const userCount = readWorkshopUsers().length;
  writeWorkshopsRegistry([]);
  writeWorkshopUsers([]);
  writeOrderTrackingMap({});

  pushAuditLog({
    id: `srv-log-${crypto.randomUUID()}`,
    timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
    actor: sanitizeSecurityText(adminUser?.id || 'super-admin', 80),
    actorRole: adminUser?.role || 'SUPER_ADMIN',
    action: 'تطهير شامل لبيانات المشاغل',
    targetShopName: 'جميع المشاغل',
    details: `تم مسح (${shopCount}) مشغل و(${userCount}) حساب مستخدم وكافة روابط التتبع.`,
    ip: getClientIp(req),
    userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
  });

  return res.json({ success: true });
});

const SCRYPT_HASH_REGEX = /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/i;
const VAULT_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

// Export full admin platform vault (workshops + accounts with scrypt password hashes; zero plaintext)
app.get('/api/admin/vault', apiRateLimiter(30), requireAdminRole('ADMIN', 'VIEW_USERS'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string; permissions?: string[] };
  const perms = adminUser.permissions || ROLE_PERMISSIONS[adminUser.role] || [];
  if (adminUser.role !== 'SUPER_ADMIN' && !perms.includes('VIEW_WORKSHOPS')) {
    return res.status(403).json({ success: false, error: 'غير مصرح بالوصول إلى سجل المشاغل.' });
  }
  const shops = readWorkshopsRegistry();
  const users = readWorkshopUsers().map((u) => ({
    id: u.id,
    name: u.name,
    username: u.username,
    email: u.email,
    phone: u.phone,
    role: u.role,
    shopId: u.shopId,
    shopName: u.shopName,
    avatar: u.avatar || '',
    isActive: u.isActive !== false,
    passwordHash: typeof u.passwordHash === 'string' && SCRYPT_HASH_REGEX.test(u.passwordHash) ? u.passwordHash : undefined,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt || u.createdAt
  }));
  return res.json({
    success: true,
    vaultVersion: 1,
    exportedAt: new Date().toISOString(),
    shops,
    users
  });
});

// Restore or merge admin platform vault (shops + users + scrypt hashes)
app.post('/api/admin/vault/restore', apiRateLimiter(20), requireAdminRole('ADMIN', 'EDIT_USERS'), (req: Request, res: Response) => {
  const adminUser = (req as any).adminUser as { role: AdminRoleKey; id?: string; permissions?: string[] };
  const perms = adminUser.permissions || ROLE_PERMISSIONS[adminUser.role] || [];
  if (adminUser.role !== 'SUPER_ADMIN' && !perms.includes('EDIT_WORKSHOPS')) {
    return res.status(403).json({ success: false, error: 'غير مصرح بتعديل بيانات المشاغل.' });
  }

  const mode = req.body?.mode === 'replace' ? 'replace' : 'merge';
  if (mode === 'replace' && adminUser.role !== 'SUPER_ADMIN' && !perms.includes('PURGE_PLATFORM')) {
    return res.status(403).json({
      success: false,
      error: 'الاستبدال الكامل لقاعدة المنصة يتطلب صلاحية التصفير والاستعادة الشاملة.'
    });
  }

  const canManageProductTypes = adminUser.role === 'SUPER_ADMIN' || perms.includes('MANAGE_PRODUCT_TYPES');

  const incomingShopsRaw = Array.isArray(req.body?.shops) ? req.body.shops.slice(0, 500) : [];
  const incomingUsersRaw = Array.isArray(req.body?.users) ? req.body.users.slice(0, 2000) : [];

  const currentShops = mode === 'replace' ? [] : readWorkshopsRegistry();
  const shopMap = new Map<string, ServerWorkshopRecord>();
  for (const s of currentShops) {
    shopMap.set(s.id, s);
  }

  let addedShops = 0;
  let updatedShops = 0;
  for (const raw of incomingShopsRaw) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const rawId = typeof item.id === 'string' ? item.id.trim() : '';
    const rawName = sanitizeSecurityText(item.name, 100);
    if (!VAULT_ID_REGEX.test(rawId) || !rawName) continue;

    const existing = shopMap.get(rawId) || null;
    const incomingUpdatedMs = typeof item.updatedAt === 'string' ? Date.parse(item.updatedAt) : 0;
    const existingUpdatedMs = existing?.updatedAt ? Date.parse(existing.updatedAt) : 0;

    if (!existing) {
      const normalized = createDefaultWorkshopRecord(rawId, {
        ...(item as Partial<ServerWorkshopRecord>),
        name: rawName
      });
      if (typeof item.updatedAt === 'string' && item.updatedAt.trim()) {
        normalized.updatedAt = item.updatedAt.trim().slice(0, 64);
      }
      shopMap.set(rawId, normalized);
      addedShops++;
    } else if (Number.isFinite(incomingUpdatedMs) && incomingUpdatedMs > (Number.isFinite(existingUpdatedMs) ? existingUpdatedMs : 0)) {
      const merged = createDefaultWorkshopRecord(rawId, {
        ...existing,
        ...(item as Partial<ServerWorkshopRecord>),
        name: rawName,
        availableProductTypes:
          canManageProductTypes && item.availableProductTypes
            ? sanitizeShopProductTypes(item.availableProductTypes, existing.availableProductTypes)
            : existing.availableProductTypes
      });
      if (typeof item.updatedAt === 'string' && item.updatedAt.trim()) {
        merged.updatedAt = item.updatedAt.trim().slice(0, 64);
      }
      shopMap.set(rawId, merged);
      updatedShops++;
    }
  }

  const currentUsers = mode === 'replace' ? [] : readWorkshopUsers();
  const usersById = new Map<string, ServerWorkshopUser>();
  const usernameToId = new Map<string, string>();
  for (const u of currentUsers) {
    usersById.set(u.id, u);
    usernameToId.set(u.username.toLowerCase(), u.id);
  }

  let addedUsers = 0;
  let updatedUsers = 0;
  for (const raw of incomingUsersRaw) {
    if (!raw || typeof raw !== 'object') continue;
    const u = raw as Record<string, unknown>;
    const rawId = typeof u.id === 'string' ? u.id.trim() : '';
    const cleanUsername = typeof u.username === 'string' ? u.username.trim().toLowerCase() : '';
    const cleanName = sanitizeSecurityText(u.name, 100);
    const cleanShopId = typeof u.shopId === 'string' ? u.shopId.trim() : '';
    if (!VAULT_ID_REGEX.test(rawId) || !/^[a-zA-Z0-9_.-]{3,40}$/.test(cleanUsername) || !cleanName || !VAULT_ID_REGEX.test(cleanShopId)) {
      continue;
    }

    const validRole: WorkshopRoleKey =
      u.role === 'owner' || u.role === 'tailor' || u.role === 'receptionist' || u.role === 'accountant'
        ? u.role
        : 'tailor';
    const incomingHash =
      typeof u.passwordHash === 'string' && SCRYPT_HASH_REGEX.test(u.passwordHash.trim())
        ? u.passwordHash.trim()
        : undefined;
    if (!incomingHash) {
      // Vault restore never accepts unhashed/plaintext credentials
      continue;
    }

    const nowIso = new Date().toISOString();
    const createdAt = typeof u.createdAt === 'string' && u.createdAt.trim() ? u.createdAt.trim().slice(0, 64) : nowIso;
    const updatedAt = typeof u.updatedAt === 'string' && u.updatedAt.trim() ? u.updatedAt.trim().slice(0, 64) : createdAt;

    const mappedUser: ServerWorkshopUser = {
      id: rawId,
      name: cleanName,
      username: cleanUsername,
      email: sanitizeSecurityText(u.email || `${cleanUsername}@tailor.sa`, 120).toLowerCase(),
      phone: sanitizeSecurityText(u.phone || '', 30),
      role: validRole,
      shopId: cleanShopId,
      shopName: sanitizeSecurityText(u.shopName || shopMap.get(cleanShopId)?.name || 'مشغل خياطة', 100) || 'مشغل خياطة',
      avatar: typeof u.avatar === 'string' ? u.avatar.trim().slice(0, 500) : '',
      isActive: u.isActive !== false,
      passwordHash: incomingHash,
      createdAt,
      updatedAt
    };

    const existingIdForUsername = usernameToId.get(cleanUsername);
    const existing = usersById.get(rawId) || (existingIdForUsername ? usersById.get(existingIdForUsername) : undefined);

    if (!existing) {
      usersById.set(mappedUser.id, mappedUser);
      usernameToId.set(cleanUsername, mappedUser.id);
      addedUsers++;
    } else {
      const incomingUpdatedMs = Date.parse(updatedAt);
      const existingUpdatedMs = Date.parse(existing.updatedAt || existing.createdAt || '');
      const existingMissingHash = !existing.passwordHash || !SCRYPT_HASH_REGEX.test(existing.passwordHash);
      if (
        existingMissingHash ||
        (Number.isFinite(incomingUpdatedMs) && incomingUpdatedMs > (Number.isFinite(existingUpdatedMs) ? existingUpdatedMs : 0))
      ) {
        const mergedUser: ServerWorkshopUser = {
          ...existing,
          ...mappedUser,
          id: existing.id,
          createdAt: existing.createdAt || mappedUser.createdAt
        };
        usersById.set(existing.id, mergedUser);
        usernameToId.set(cleanUsername, existing.id);
        updatedUsers++;
      }
    }
  }

  const nextShops = Array.from(shopMap.values());
  const nextUsers = Array.from(usersById.values());
  writeWorkshopsRegistry(nextShops);
  writeWorkshopUsers(nextUsers);

  if (addedShops > 0 || updatedShops > 0 || addedUsers > 0 || updatedUsers > 0 || mode === 'replace') {
    pushAuditLog({
      id: `srv-log-${crypto.randomUUID()}`,
      timestamp: new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' }),
      actor: sanitizeSecurityText(adminUser.id || 'admin', 80),
      actorRole: adminUser.role,
      action: mode === 'replace' ? 'استعادة كاملة لخزينة المنصة' : 'مزامنة واستعادة خزينة المشاغل والحسابات',
      targetShopName: 'خزينة المشاغل والمستخدمين',
      details: `مشاغل (+${addedShops} / تحديث ${updatedShops})، حسابات (+${addedUsers} / تحديث ${updatedUsers}).`,
      ip: getClientIp(req),
      userAgent: sanitizeSecurityText(req.headers['user-agent'] || '', 200)
    });
  }

  return res.json({
    success: true,
    shops: nextShops,
    users: nextUsers.map(sanitizeWorkshopUserOutput),
    addedShops,
    updatedShops,
    addedUsers,
    updatedUsers
  });
});

// Active Workshop Authoritative Config (authenticated workshop member or admin)
app.get('/api/workshops/:workshopId/config', apiRateLimiter(120), (req: Request, res: Response) => {
  const workshopId = sanitizeSecurityText(req.params.workshopId, 64);
  const authHeader = req.headers.authorization;
  const adminVer = verifyAdminToken(authHeader);
  const workshopVer = !adminVer.valid ? verifyWorkshopToken(authHeader) : { valid: false as const };

  const authorized =
    adminVer.valid ||
    (workshopVer.valid && workshopVer.user && workshopVer.user.shopId === workshopId);

  if (!authorized) {
    return res.status(403).json({
      success: false,
      error: 'غير مصرح بقراءة إعدادات هذا المشغل.'
    });
  }

  const found = readWorkshopsRegistry().find((s) => s.id === workshopId);
  if (!found) {
    return res.json({ success: true, shop: null });
  }
  return res.json({
    success: true,
    shop: {
      id: found.id,
      name: found.name,
      tagline: found.tagline,
      phone: found.phone,
      whatsapp: found.whatsapp,
      city: found.city,
      address: found.address,
      commercialReg: found.commercialReg,
      taxNumber: found.taxNumber,
      planId: found.planId,
      planName: found.planName,
      planDurationDays: found.planDurationDays,
      subscriptionPeriod: found.subscriptionPeriod,
      subscriptionStartDate: found.subscriptionStartDate,
      subscriptionEndDate: found.subscriptionEndDate,
      isTrial: found.isTrial,
      isActive: found.isActive,
      status: found.status,
      suspensionReason: found.suspensionReason,
      maxStaffAllowed: found.maxStaffAllowed,
      maxOrdersMonthly: found.maxOrdersMonthly,
      featuresEnabled: found.featuresEnabled,
      availableProductTypes: sanitizeShopProductTypes(found.availableProductTypes, DEFAULT_SERVER_PRODUCT_TYPES)
    }
  });
});

// Safe Workshop Display Profile Update (never allows owner to override featuresEnabled, availableProductTypes, or subscription/status)
app.patch('/api/workshops/:workshopId/profile', apiRateLimiter(40), (req: Request, res: Response) => {
  const workshopId = sanitizeSecurityText(req.params.workshopId, 64);
  const authz = authorizeWorkshopManager(req, workshopId);
  if (!authz.ok) {
    return res.status(403).json({ success: false, error: 'غير مصرح بتحديث ملف هذا المشغل' });
  }
  const body = (req.body || {}) as Record<string, unknown>;
  const updated = upsertWorkshopInRegistry(workshopId, (existing) => {
    const base = existing || createDefaultWorkshopRecord(workshopId);
    return {
      ...base,
      name: typeof body.name === 'string' && body.name.trim() ? sanitizeSecurityText(body.name, 100) : base.name,
      tagline: typeof body.tagline === 'string' ? sanitizeSecurityText(body.tagline, 160) : base.tagline,
      commercialReg: typeof body.commercialReg === 'string' ? sanitizeSecurityText(body.commercialReg, 40) : base.commercialReg,
      taxNumber: typeof body.taxNumber === 'string' ? sanitizeSecurityText(body.taxNumber, 40) : base.taxNumber,
      city: typeof body.city === 'string' ? sanitizeSecurityText(body.city, 60) : base.city,
      address: typeof body.address === 'string' ? sanitizeSecurityText(body.address, 200) : base.address,
      phone: typeof body.phone === 'string' ? sanitizeSecurityText(body.phone, 30) : base.phone,
      whatsapp: typeof body.whatsapp === 'string' ? sanitizeSecurityText(body.whatsapp, 30) : base.whatsapp,
      updatedAt: new Date().toISOString()
    };
  });
  return res.json({ success: true, shop: updated });
});

// ==========================================
// PUBLIC ORDER BARCODE / QR TRACKING STORE
// ==========================================
const TRACKING_TOKEN_REGEX = /^trk_[A-Za-z0-9_-]{16,64}$/;
const ALLOWED_TRACKING_STATUSES = new Set([
  'received', 'cutting', 'sewing', 'fitting', 'ready', 'delivered', 'cancelled'
]);
const ALLOWED_TRACKING_TYPES = new Set(['thobe', 'abaya', 'yalak', 'shirt', 'pants', 'suit']);
const MAX_TRACKING_RECORDS = 20000;

interface ServerPublicTrackingRecord {
  trackingToken: string;
  workshopId: string;
  orderId: string;
  orderNumber: string;
  type: 'thobe' | 'abaya' | 'yalak' | 'shirt' | 'pants' | 'suit';
  garmentType: string;
  fabricDetails: string;
  fabricColor?: string;
  status: string;
  isUrgent: boolean;
  receivedDate: string;
  fittingDate?: string;
  deliveryDate: string;
  statusHistory: Array<{
    id: string;
    status: string;
    timestamp: string;
    changedBy?: string;
    notes?: string;
  }>;
  thobeDesign?: Record<string, string | number | boolean | undefined>;
  abayaDetails?: Record<string, string | number | boolean | undefined>;
  yalakDetails?: Record<string, string | number | boolean | undefined>;
  shirtDetails?: Record<string, string | number | boolean | undefined>;
  pantsDetails?: Record<string, string | number | boolean | undefined>;
  suitDetails?: {
    hasVest: boolean;
    pricingMode?: 'components' | 'package';
    packagePrice?: number;
    jacket: {
      measurements: { unit: 'cm' | 'inch' };
      design: Record<string, string | number | boolean>;
      price: number;
      status: string;
      fabricSource?: 'inventory' | 'client_provided';
      fabricDetails?: string;
      fabricMeters?: number;
    };
    pants: {
      measurements: { unit: 'cm' | 'inch' };
      design: Record<string, string | number | boolean>;
      price: number;
      status: string;
      fabricSource?: 'inventory' | 'client_provided';
      fabricDetails?: string;
      fabricMeters?: number;
    };
    vest?: {
      measurements: { unit: 'cm' | 'inch' };
      design: Record<string, string | number | boolean>;
      price: number;
      status: string;
      fabricSource?: 'inventory' | 'client_provided';
      fabricDetails?: string;
      fabricMeters?: number;
    };
  };
  shopName: string;
  shopCity?: string;
  shopTagline?: string;
  shopPhone?: string;
  shopWhatsapp?: string;
  updatedAt: string;
}

function readOrderTrackingMap(): Record<string, ServerPublicTrackingRecord> {
  return readJsonObjectSafe<Record<string, ServerPublicTrackingRecord>>(ORDER_TRACKING_FILE, {});
}

function writeOrderTrackingMap(map: Record<string, ServerPublicTrackingRecord>): void {
  const keys = Object.keys(map);
  if (keys.length > MAX_TRACKING_RECORDS) {
    const trimmed: Record<string, ServerPublicTrackingRecord> = {};
    for (const k of keys.slice(keys.length - MAX_TRACKING_RECORDS)) {
      trimmed[k] = map[k];
    }
    persistJsonSafe(ORDER_TRACKING_FILE, trimmed);
    return;
  }
  persistJsonSafe(ORDER_TRACKING_FILE, map);
}

function sanitizeFlatDesignObject(
  raw: unknown,
  allowedKeys: string[]
): Record<string, string | number | boolean> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const out: Record<string, string | number | boolean> = {};
  for (const key of allowedKeys) {
    const val = obj[key];
    if (typeof val === 'string') {
      out[key] = sanitizeSecurityText(val, 80);
    } else if (typeof val === 'number' && Number.isFinite(val)) {
      out[key] = val;
    } else if (typeof val === 'boolean') {
      out[key] = val;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizeSuitPieceForServer(
  rawPiece: unknown,
  allowedDesignKeys: string[],
  fallbackStatus: string
) {
  const piece = (rawPiece && typeof rawPiece === 'object' ? rawPiece : {}) as Record<string, unknown>;
  const rawMeasurements = (piece.measurements && typeof piece.measurements === 'object'
    ? piece.measurements
    : {}) as Record<string, unknown>;
  const unit: 'cm' | 'inch' = rawMeasurements.unit === 'inch' ? 'inch' : 'cm';
  const pieceStatus =
    typeof piece.status === 'string' && ALLOWED_TRACKING_STATUSES.has(piece.status.trim())
      ? piece.status.trim()
      : fallbackStatus;
  const rawPrice = Number(piece.price);
  const price = Number.isFinite(rawPrice) && rawPrice >= 0 ? Math.round(rawPrice * 100) / 100 : 0;
  const rawMeters = Number(piece.fabricMeters);
  const fabricMeters = Number.isFinite(rawMeters) && rawMeters > 0 ? Math.round(rawMeters * 100) / 100 : undefined;

  return {
    measurements: { unit },
    design: sanitizeFlatDesignObject(piece.design, allowedDesignKeys) || {},
    price,
    status: pieceStatus,
    fabricSource: (piece.fabricSource === 'client_provided' ? 'client_provided' : 'inventory') as 'inventory' | 'client_provided',
    ...(typeof piece.fabricDetails === 'string' && piece.fabricDetails.trim()
      ? { fabricDetails: sanitizeSecurityText(piece.fabricDetails, 120) }
      : {}),
    ...(fabricMeters !== undefined ? { fabricMeters } : {}),
  };
}

function sanitizeSuitDetailsForServer(
  raw: unknown,
  fallbackStatus: string
): ServerPublicTrackingRecord['suitDetails'] | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const s = raw as Record<string, unknown>;
  const hasVest = Boolean(s.hasVest);
  const pricingMode: 'components' | 'package' = s.pricingMode === 'package' ? 'package' : 'components';
  const rawPkg = Number(s.packagePrice);
  const packagePrice = Number.isFinite(rawPkg) && rawPkg > 0 ? Math.round(rawPkg * 100) / 100 : undefined;

  const jacketDesignKeys = [
    'collarStyle', 'collarName', 'frontOpeningStyle', 'frontOpeningName',
    'sleeveStyle', 'sleeveName', 'buttonStyle', 'buttonName',
    'pocketStyle', 'pocketName', 'fabricType', 'fabricTypeName',
    'fabricColor', 'fabricColorName', 'additionalNotes'
  ];
  const pantsDesignKeys = [
    'cutStyle', 'cutName', 'pocketStyle', 'pocketName',
    'waistClosureStyle', 'waistClosureName', 'waistStyle', 'waistName',
    'closureStyle', 'closureName', 'hemStyle', 'hemName',
    'fabricType', 'fabricTypeName', 'fabricColor', 'fabricColorName',
    'additionalNotes'
  ];
  const vestDesignKeys = [
    'collarStyle', 'collarName', 'buttonStyle', 'buttonName',
    'pocketStyle', 'pocketName', 'fabricType', 'fabricTypeName',
    'fabricColor', 'fabricColorName', 'additionalNotes'
  ];

  const jacket = sanitizeSuitPieceForServer(s.jacket, jacketDesignKeys, fallbackStatus);
  const pants = sanitizeSuitPieceForServer(s.pants, pantsDesignKeys, fallbackStatus);
  const vest = hasVest && s.vest ? sanitizeSuitPieceForServer(s.vest, vestDesignKeys, fallbackStatus) : undefined;

  return {
    hasVest,
    pricingMode,
    ...(packagePrice !== undefined ? { packagePrice } : {}),
    jacket,
    pants,
    ...(vest ? { vest } : {}),
  };
}

function sanitizePublicTrackingInput(
  raw: unknown,
  enforcedWorkshopId: string
): ServerPublicTrackingRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const token = typeof r.trackingToken === 'string' ? r.trackingToken.trim() : '';
  if (!TRACKING_TOKEN_REGEX.test(token)) return null;

  const orderId = sanitizeSecurityText(r.orderId, 128);
  const orderNumber = sanitizeSecurityText(r.orderNumber, 50);
  if (!orderId || !orderNumber) return null;

  const rawType = typeof r.type === 'string' ? r.type.trim() : 'thobe';
  const type = ALLOWED_TRACKING_TYPES.has(rawType)
    ? (rawType as 'thobe' | 'abaya' | 'yalak' | 'shirt' | 'pants' | 'suit')
    : 'thobe';
  const rawStatus = typeof r.status === 'string' ? r.status.trim() : 'received';
  const status = ALLOWED_TRACKING_STATUSES.has(rawStatus) ? rawStatus : 'received';

  const historyRaw = Array.isArray(r.statusHistory) ? r.statusHistory.slice(-30) : [];
  const statusHistory = historyRaw
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const st = typeof entry.status === 'string' && ALLOWED_TRACKING_STATUSES.has(entry.status)
        ? entry.status
        : status;
      return {
        id: sanitizeSecurityText(entry.id, 64) || `st-${idx}`,
        status: st,
        timestamp: sanitizeSecurityText(entry.timestamp, 64) || new Date().toISOString(),
        changedBy: typeof entry.changedBy === 'string' ? sanitizeSecurityText(entry.changedBy, 60) : undefined,
        notes: typeof entry.notes === 'string' ? sanitizeSecurityText(entry.notes, 120) : undefined,
      };
    });

  const thobeDesign =
    type === 'thobe'
      ? sanitizeFlatDesignObject(r.thobeDesign, [
          'ageCategory', 'cutStyle', 'cutName', 'collarStyle', 'collarName',
          'collarButtons', 'collarHeight', 'sleeveStyle', 'sleeveName',
          'cuffStyle', 'cuffName', 'cuffWidth', 'pocketStyle', 'pocketName',
          'hasPocket', 'placketStyle', 'placketName', 'fabricTexture',
          'fabricTextureName', 'fabricFinish', 'fabricFinishName',
          'fabricPattern', 'fabricPatternName', 'thobeColor', 'thobeColorName',
          'buttonType', 'buttonTypeName', 'buttonCount', 'embroideryInitial',
          'hasEmbroidery', 'embroideryPlacement', 'embroideryThreadColor',
          'chestCutWidth', 'backPleatStyle', 'lighting', 'lightingName'
        ])
      : undefined;

  const abayaDetails =
    type === 'abaya'
      ? sanitizeFlatDesignObject(r.abayaDetails, [
          'modelId', 'modelName', 'cutStyle', 'cutName',
          'closureStyle', 'closureName', 'sleeveStyle', 'sleeveName',
          'collarStyle', 'collarName', 'fabricType', 'fabricTypeName',
          'fabricColor', 'fabricColorName', 'embroideryStyle', 'embroideryName',
          'embroideryColor', 'embroideryColorName', 'sheilaStyle', 'sheilaName',
          'sheilaColor', 'sheilaColorName', 'lighting', 'additionalNotes'
        ])
      : undefined;

  const yalakDetails =
    type === 'yalak'
      ? sanitizeFlatDesignObject(r.yalakDetails, [
          'modelId', 'modelName', 'isReversible', 'faceOneColor', 'faceOneColorName',
          'faceTwoColor', 'faceTwoColorName', 'fabricType', 'fabricTypeName',
          'collarStyle', 'collarName', 'frontOpeningStyle', 'frontOpeningName',
          'buttonType', 'buttonTypeName', 'buttonCount',
          'edgeTrimStyle', 'edgeTrimName', 'edgeTrimColor', 'pocketStyle', 'pocketName',
          'additionalNotes', 'lighting'
        ])
      : undefined;

  const shirtDetails =
    type === 'shirt'
      ? sanitizeFlatDesignObject(r.shirtDetails, [
          'collarStyle', 'collarName', 'cuffStyle', 'cuffName',
          'cuffClosure', 'cuffClosureName', 'cufflinkStyle', 'cufflinkName', 'cufflinkNote',
          'placketStyle', 'placketName',
          'pocketStyle', 'pocketName', 'buttonType', 'buttonTypeName',
          'fabricType', 'fabricTypeName', 'fabricColor', 'fabricColorName',
          'additionalNotes'
        ])
      : undefined;

  const pantsDetails =
    type === 'pants'
      ? sanitizeFlatDesignObject(r.pantsDetails, [
          'cutStyle', 'cutName', 'riseStyle', 'riseName',
          'pleatStyle', 'pleatName', 'pocketStyle', 'pocketName',
          'waistClosureStyle', 'waistClosureName',
          'waistStyle', 'waistName', 'closureStyle', 'closureName',
          'hemStyle', 'hemName', 'creaseStyle', 'creaseName',
          'fabricType', 'fabricTypeName', 'fabricColor', 'fabricColorName',
          'additionalNotes'
        ])
      : undefined;

  const suitDetails =
    type === 'suit'
      ? sanitizeSuitDetailsForServer(r.suitDetails, status)
      : undefined;

  const workshopShop = readWorkshopsRegistry().find((s) => s.id === enforcedWorkshopId);

  return {
    trackingToken: token,
    workshopId: enforcedWorkshopId,
    orderId,
    orderNumber,
    type,
    garmentType:
      sanitizeSecurityText(r.garmentType, 80) ||
      (type === 'yalak'
        ? 'يلق (سديري)'
        : type === 'abaya'
          ? 'عباية تفصيل'
          : type === 'shirt'
            ? 'قميص رجالي'
            : type === 'suit'
              ? 'بدلة رجالية'
              : type === 'pants'
                ? 'بنطال رجالي'
                : 'ثوب رجالي'),
    fabricDetails: sanitizeSecurityText(r.fabricDetails, 200) || 'قماش مختار',
    fabricColor: typeof r.fabricColor === 'string' ? sanitizeSecurityText(r.fabricColor, 60) : undefined,
    status,
    isUrgent: Boolean(r.isUrgent),
    receivedDate: sanitizeSecurityText(r.receivedDate, 32) || new Date().toISOString().slice(0, 10),
    fittingDate: typeof r.fittingDate === 'string' ? sanitizeSecurityText(r.fittingDate, 32) : undefined,
    deliveryDate: sanitizeSecurityText(r.deliveryDate, 32) || '',
    statusHistory,
    ...(thobeDesign ? { thobeDesign } : {}),
    ...(abayaDetails ? { abayaDetails } : {}),
    ...(yalakDetails ? { yalakDetails } : {}),
    ...(shirtDetails ? { shirtDetails } : {}),
    ...(pantsDetails ? { pantsDetails } : {}),
    ...(suitDetails ? { suitDetails } : {}),
    shopName: sanitizeSecurityText(workshopShop?.name || r.shopName, 100) || 'دار الخياطة الراقية',
    shopCity: sanitizeSecurityText(workshopShop?.city || r.shopCity, 60) || undefined,
    shopTagline: sanitizeSecurityText(workshopShop?.tagline || r.shopTagline, 160) || undefined,
    shopPhone: sanitizeSecurityText(workshopShop?.phone || r.shopPhone, 30) || undefined,
    shopWhatsapp: sanitizeSecurityText(workshopShop?.whatsapp || r.shopWhatsapp, 30) || undefined,
    updatedAt: typeof r.updatedAt === 'string' ? sanitizeSecurityText(r.updatedAt, 64) : new Date().toISOString(),
  };
}

function authorizeWorkshopStaffOrAdmin(req: Request, workshopId: string): boolean {
  const authHeader = req.headers.authorization;
  const adminVer = verifyAdminToken(authHeader);
  if (adminVer.valid) return true;
  const workshopVer = verifyWorkshopToken(authHeader);
  if (!workshopVer.valid || !workshopVer.user || workshopVer.user.shopId !== workshopId) {
    return false;
  }
  const isMutation = req.method !== 'GET' && req.method !== 'HEAD';
  if (isMutation && workshopVer.user.isSimulation && workshopVer.user.simulationMode === 'readonly') {
    return false;
  }
  return true;
}

// Upsert single or batch order tracking snapshot for a workshop
app.put('/api/workshops/:workshopId/tracking', apiRateLimiter(120), (req: Request, res: Response) => {
  const workshopId = sanitizeSecurityText(req.params.workshopId, 64);
  if (!workshopId || !authorizeWorkshopStaffOrAdmin(req, workshopId)) {
    return res.status(403).json({
      success: false,
      error: 'غير مصرح بتحديث بيانات تتبع هذا المشغل.'
    });
  }
  const targetShop = readWorkshopsRegistry().find((s) => s.id === workshopId);
  if (targetShop && targetShop.isActive === false) {
    return res.status(403).json({
      success: false,
      error: 'تم تعليق هذا المشغل ولا يمكن تحديث بيانات التتبع حالياً.'
    });
  }

  const body = (req.body || {}) as { record?: unknown; records?: unknown[] };
  const rawList = Array.isArray(body.records)
    ? body.records.slice(0, 500)
    : body.record
      ? [body.record]
      : [];

  if (rawList.length === 0) {
    return res.status(400).json({ success: false, error: 'لا توجد سجلات تتبع صالحة.' });
  }

  const map = readOrderTrackingMap();
  let savedCount = 0;

  for (const item of rawList) {
    const clean = sanitizePublicTrackingInput(item, workshopId);
    if (!clean) continue;
    // Prevent overwriting another workshop's existing token collision
    const existing = map[clean.trackingToken];
    if (existing && existing.workshopId !== workshopId) {
      continue;
    }
    map[clean.trackingToken] = clean;
    savedCount++;
  }

  if (savedCount > 0) {
    writeOrderTrackingMap(map);
  }

  return res.json({ success: true, savedCount });
});

// Delete tracking snapshot when order is deleted
app.delete('/api/workshops/:workshopId/tracking/:token', apiRateLimiter(60), (req: Request, res: Response) => {
  const workshopId = sanitizeSecurityText(req.params.workshopId, 64);
  const token = typeof req.params.token === 'string' ? req.params.token.trim() : '';

  if (!workshopId || !authorizeWorkshopStaffOrAdmin(req, workshopId)) {
    return res.status(403).json({ success: false, error: 'غير مصرح بحذف رمز التتبع.' });
  }
  if (!TRACKING_TOKEN_REGEX.test(token)) {
    return res.status(400).json({ success: false, error: 'رمز التتبع غير صالح.' });
  }

  const map = readOrderTrackingMap();
  if (map[token] && map[token].workshopId === workshopId) {
    delete map[token];
    writeOrderTrackingMap(map);
  }

  return res.json({ success: true });
});

// Public customer barcode lookup (strictly high-entropy token, zero PII, no listing)
app.get('/api/public/track/:token', apiRateLimiter(120), (req: Request, res: Response) => {
  const token = typeof req.params.token === 'string' ? req.params.token.trim() : '';
  if (!TRACKING_TOKEN_REGEX.test(token)) {
    return res.status(400).json({
      success: false,
      error: 'رمز التتبع غير صالح.',
      code: 'INVALID_TRACKING_TOKEN'
    });
  }

  const map = readOrderTrackingMap();
  const record = map[token];
  if (!record) {
    return res.status(404).json({
      success: false,
      error: 'لم يتم العثور على طلب مطابق لهذا الباركود.',
      code: 'TRACKING_NOT_FOUND'
    });
  }

  res.setHeader('Cache-Control', 'no-store');
  return res.json({
    success: true,
    tracking: record
  });
});

const SERVER_BOOT_ID = crypto.randomBytes(6).toString('hex');
let activeViteDevServer: {
  environments?: {
    client?: {
      depsOptimizer?: {
        metadata?: {
          browserHash?: string;
          optimized?: Record<string, { browserHash?: string }>;
        };
      };
    };
  };
} | null = null;
let cachedViteDepsMtimeMs = -1;
let cachedViteDepsHash: string | null = null;

function readCurrentViteDepsHash(): string | null {
  try {
    const liveMetadata = activeViteDevServer?.environments?.client?.depsOptimizer?.metadata;
    const liveReactHash = liveMetadata?.optimized?.['react']?.browserHash;
    if (typeof liveReactHash === 'string' && liveReactHash) {
      return liveReactHash;
    }
    const liveHash = liveMetadata?.browserHash;
    if (typeof liveHash === 'string' && liveHash) {
      return liveHash;
    }
    const metaPath = path.resolve(process.cwd(), 'node_modules', '.vite', 'deps', '_metadata.json');
    if (!fs.existsSync(metaPath)) return null;
    const stat = fs.statSync(metaPath);
    if (stat.mtimeMs !== cachedViteDepsMtimeMs) {
      const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
      cachedViteDepsHash =
        (typeof parsed?.optimized?.['react']?.browserHash === 'string' && parsed.optimized['react'].browserHash) ||
        (typeof parsed?.browserHash === 'string' ? parsed.browserHash : null);
      cachedViteDepsMtimeMs = stat.mtimeMs;
    }
    return cachedViteDepsHash;
  } catch {
    return null;
  }
}

// Health check endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'Ghorzah Platform Engine',
    timestamp: new Date().toISOString()
  });
});

// Dev bundle synchronization check (prevents split React instances across server restarts)
app.get('/api/dev-boot-meta', (_req: Request, res: Response) => {
  const distIndexPath = path.resolve(process.cwd(), 'dist', 'index.html');
  const isProdMode = process.env.NODE_ENV === 'production' && fs.existsSync(distIndexPath);
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.json({
    dev: !isProdMode,
    bootId: SERVER_BOOT_ID,
    viteDepsHash: isProdMode ? null : readCurrentViteDepsHash(),
  });
});

// ==========================================
// KHAYAT SMART ASSISTANT (مساعد غُرزة الذكي)
// ==========================================

function classifyGeminiError(err: any): { status: number; code: string; error: string; retryable: boolean } {
  const statusCode = Number(err?.status ?? err?.statusCode ?? err?.response?.status ?? 0);
  const rawMsg = String(err?.message || err || '').toLowerCase();

  if (statusCode === 401 || statusCode === 403 || rawMsg.includes('permission_denied') || rawMsg.includes('unauthenticated')) {
    const needsBilling =
      rawMsg.includes('free tier') || rawMsg.includes('billing') || rawMsg.includes('paid tier');
    return {
      status: 502,
      code: 'AI_AUTH_ERROR',
      error: needsBilling
        ? 'خدمة الذكاء الاصطناعي على مشروع الخادم تتطلب تفعيل الفوترة أو اختيار مفتاح مدفوع في إعدادات AI Studio.'
        : 'تعذر التحقق من صلاحية الاتصال بخدمة الذكاء الاصطناعي على الخادم.',
      retryable: false,
    };
  }
  if (statusCode === 404 || rawMsg.includes('not_found') || rawMsg.includes('model not found')) {
    return {
      status: 502,
      code: 'AI_MODEL_UNAVAILABLE',
      error: 'نموذج الذكاء الاصطناعي المطلوب غير متاح حالياً.',
      retryable: false,
    };
  }
  if (statusCode === 429 || rawMsg.includes('resource_exhausted') || rawMsg.includes('rate limit') || rawMsg.includes('quota')) {
    return {
      status: 429,
      code: 'AI_RATE_LIMIT',
      error: 'تم تجاوز الحد المؤقت لطلبات الذكاء الاصطناعي، يرجى الانتظار لحظات ثم إعادة المحاولة.',
      retryable: true,
    };
  }
  if (
    rawMsg.includes('timeout') ||
    rawMsg.includes('timed out') ||
    rawMsg.includes('aborted') ||
    rawMsg.includes('etimedout') ||
    statusCode === 504
  ) {
    return {
      status: 504,
      code: 'AI_TIMEOUT',
      error: 'استغرق الرد وقتاً أطول من المعتاد، يرجى إعادة المحاولة.',
      retryable: true,
    };
  }
  if (
    statusCode === 500 ||
    statusCode === 502 ||
    statusCode === 503 ||
    statusCode === 529 ||
    rawMsg.includes('unavailable') ||
    rawMsg.includes('overloaded') ||
    rawMsg.includes('econnreset') ||
    rawMsg.includes('epipe') ||
    rawMsg.includes('enotfound') ||
    rawMsg.includes('fetch failed') ||
    rawMsg.includes('socket') ||
    rawMsg.includes('network')
  ) {
    return {
      status: 503,
      code: 'AI_UPSTREAM_UNAVAILABLE',
      error: 'خدمة الذكاء الاصطناعي مشغولة أو غير متاحة مؤقتاً، يرجى إعادة المحاولة.',
      retryable: true,
    };
  }
  if (statusCode === 400 || rawMsg.includes('invalid_argument')) {
    return {
      status: 400,
      code: 'AI_BAD_REQUEST',
      error: 'تعذر معالجة صيغة الرسالة المرسلة، يرجى إعادة صياغتها.',
      retryable: false,
    };
  }

  return {
    status: 502,
    code: 'AI_UPSTREAM_ERROR',
    error: 'حدث خطأ أثناء الاتصال بخدمة الذكاء الاصطناعي، يرجى المحاولة مرة أخرى.',
    retryable: true,
  };
}

const FAST_ASSISTANT_MODEL = 'gemini-3.5-flash-lite';
const DEEP_ASSISTANT_MODEL = 'gemini-4-hydrogen';
const modelCooldownUntil: Record<string, number> = {};

function getOrderedAssistantModels(
  mode: 'fast' | 'deep',
  hasImages = false,
  preferSmartModel = false
): string[] {
  const preferred =
    mode === 'deep' || hasImages || preferSmartModel
      ? [DEEP_ASSISTANT_MODEL, FAST_ASSISTANT_MODEL]
      : [FAST_ASSISTANT_MODEL, DEEP_ASSISTANT_MODEL];
  const now = Date.now();
  const active = preferred.filter((m) => (modelCooldownUntil[m] || 0) <= now);
  return active.length > 0 ? active : preferred;
}

function getThinkingLevelForModel(modelName: string, mode: 'fast' | 'deep'): ThinkingLevel {
  if (modelName === FAST_ASSISTANT_MODEL) {
    return mode === 'deep' ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL;
  }
  return mode === 'deep' ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW;
}

function isModelFailoverEligible(code: string): boolean {
  return (
    code === 'AI_UPSTREAM_UNAVAILABLE' ||
    code === 'AI_UPSTREAM_ERROR' ||
    code === 'AI_RATE_LIMIT' ||
    code === 'AI_TIMEOUT' ||
    code === 'AI_MODEL_UNAVAILABLE' ||
    code === 'AI_EMPTY_RESPONSE' ||
    code === 'AI_BAD_REQUEST'
  );
}

function shouldCooldownModel(code: string): boolean {
  return (
    code === 'AI_UPSTREAM_UNAVAILABLE' ||
    code === 'AI_RATE_LIMIT' ||
    code === 'AI_TIMEOUT' ||
    code === 'AI_MODEL_UNAVAILABLE'
  );
}

function getRetryDelayMs(code: string, attemptIdx = 0): number {
  const jitter = Math.floor(Math.random() * 180);
  if (code === 'AI_RATE_LIMIT') {
    return 650 + attemptIdx * 450 + jitter;
  }
  if (code === 'AI_UPSTREAM_UNAVAILABLE' || code === 'AI_TIMEOUT') {
    return 350 + attemptIdx * 250 + jitter;
  }
  return 200 + jitter;
}

function buildCompactFallbackContents(
  recentMessages: AssistantInputMessage[],
  stripImages = false
): Array<{ role: 'user' | 'model'; parts: Part[] }> {
  return buildValidatedGeminiContents(recentMessages.slice(-2), { stripImages });
}

async function runWithGeminiTimeout<T>(
  operation: () => Promise<T>,
  timeoutMs = 30000
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Gemini request timeout')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

let geminiProjectBlockedUntil = 0;
let geminiBlockedKeySnapshot = '';
const openRouterCooldownUntil: Record<string, number> = {};

function getOpenRouterApiKey(): string {
  return String(process.env.OPENROUTER_API_KEY || '').trim();
}

function getOpenRouterModels(
  mode: 'fast' | 'deep',
  hasImages = false,
  preferSmartModel = false
): string[] {
  const configured = String(process.env.OPENROUTER_MODEL || '').trim();
  const baseList = hasImages
    ? mode === 'deep' || preferSmartModel
      ? [
          'google/gemma-4-31b-it:free',
          'google/gemma-4-26b-a4b-it:free',
          'meta/muse-ember-1.1:free',
          'nvidia/nemotron-3.5-super-vl:free',
          'openrouter/free',
        ]
      : [
          'google/gemma-4-26b-a4b-it:free',
          'meta/muse-ember-1.1:free',
          'google/gemma-4-31b-it:free',
          'nvidia/nemotron-3.5-super-vl:free',
          'openrouter/free',
        ]
    : mode === 'deep' || preferSmartModel
    ? [
        'google/gemma-4-31b-it:free',
        'google/gemma-4-26b-a4b-it:free',
        'nvidia/nemotron-3.5-lightning:free',
        'meta/muse-ember-1.1:free',
        'openrouter/free',
      ]
    : [
        'google/gemma-4-26b-a4b-it:free',
        'nvidia/nemotron-3.5-lightning:free',
        'google/gemma-4-31b-it:free',
        'meta/muse-ember-1.1:free',
        'openrouter/free',
      ];

  const ordered =
    configured && configured !== 'openrouter/free'
      ? [configured, ...baseList.filter((m) => m !== configured)]
      : baseList;

  const now = Date.now();
  const active = ordered.filter((m) => (openRouterCooldownUntil[m] || 0) <= now);
  return active.length > 0 ? active : ordered;
}

function convertGeminiSchemaToJsonSchema(schema: any): Record<string, unknown> {
  if (!schema || typeof schema !== 'object') return { type: 'object', properties: {} };
  const rawType = String(schema.type || 'OBJECT').toLowerCase();
  const typeMap: Record<string, string> = {
    object: 'object',
    string: 'string',
    number: 'number',
    integer: 'integer',
    boolean: 'boolean',
    array: 'array',
  };
  const out: Record<string, unknown> = {
    type: typeMap[rawType] || 'string',
  };
  if (typeof schema.description === 'string' && schema.description) {
    out.description = schema.description;
  }
  if (Array.isArray(schema.enum)) {
    out.enum = schema.enum;
  }
  if (schema.properties && typeof schema.properties === 'object') {
    const props: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(schema.properties)) {
      props[k] = convertGeminiSchemaToJsonSchema(v);
    }
    out.properties = props;
  }
  if (schema.items && typeof schema.items === 'object') {
    out.items = convertGeminiSchemaToJsonSchema(schema.items);
  }
  if (Array.isArray(schema.required) && schema.required.length > 0) {
    out.required = schema.required;
  }
  return out;
}

function buildOpenRouterToolDefinitions(
  declarations: FunctionDeclaration[]
): Array<Record<string, unknown>> {
  return declarations
    .filter((d) => Boolean(d?.name))
    .map((d) => ({
      type: 'function',
      function: {
        name: d.name,
        description: d.description || '',
        parameters: convertGeminiSchemaToJsonSchema(d.parameters),
      },
    }));
}

type OpenRouterMessage = Record<string, unknown>;

function buildOpenRouterMessages(
  systemInstruction: string,
  recentMessages: AssistantInputMessage[],
  options?: { stripImages?: boolean; singleTurnOnly?: boolean }
): OpenRouterMessage[] {
  const normalized = options?.singleTurnOnly
    ? buildSingleTurnFallbackContents(recentMessages)
    : buildValidatedGeminiContents(recentMessages, { stripImages: options?.stripImages });

  const out: OpenRouterMessage[] = [{ role: 'system', content: systemInstruction }];
  for (const turn of normalized) {
    const role = turn.role === 'model' ? 'assistant' : 'user';
    const textParts: string[] = [];
    const imageParts: Array<{ type: 'image_url'; image_url: { url: string } }> = [];
    for (const p of turn.parts || []) {
      const textVal = (p as { text?: string })?.text;
      if (typeof textVal === 'string' && textVal.trim()) {
        textParts.push(textVal);
      }
      const inlineData = (p as { inlineData?: { mimeType?: string; data?: string } })?.inlineData;
      if (!options?.stripImages && inlineData?.mimeType && inlineData?.data) {
        imageParts.push({
          type: 'image_url',
          image_url: { url: `data:${inlineData.mimeType};base64,${inlineData.data}` },
        });
      }
    }
    if (role === 'user' && imageParts.length > 0) {
      const contentArr: Array<Record<string, unknown>> = [...imageParts];
      contentArr.push({ type: 'text', text: textParts.join('\n') || 'حلل الصورة المرفقة.' });
      out.push({ role, content: contentArr });
    } else {
      out.push({ role, content: textParts.join('\n') || 'مرحباً' });
    }
  }
  return out;
}

function classifyOpenRouterFailure(status: number, bodyText: string): {
  status: number;
  code: string;
  error: string;
} {
  const lower = String(bodyText || '').toLowerCase();
  if (status === 401 || status === 403 || lower.includes('invalid api key') || lower.includes('unauthorized')) {
    return {
      status: 502,
      code: 'AI_AUTH_ERROR',
      error: 'مفتاح OpenRouter غير صالح أو منتهي الصلاحية، يرجى مراجعته في Settings > Secrets.',
    };
  }
  if (status === 429 || lower.includes('rate limit') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'AI_RATE_LIMIT',
      error: 'تم تجاوز الحد المؤقت لطلبات OpenRouter المجانية، يرجى الانتظار لحظات ثم إعادة المحاولة.',
    };
  }
  if (status === 402 || lower.includes('insufficient credits')) {
    return {
      status: 502,
      code: 'AI_AUTH_ERROR',
      error: 'رصيد أو حصة النموذج المختار في OpenRouter غير كافية، جرب استخدام النموذج المجاني openrouter/free.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 502,
    code: 'AI_UPSTREAM_UNAVAILABLE',
    error: 'تعذر الحصول على رد من OpenRouter حالياً، يرجى إعادة المحاولة.',
  };
}

async function runOpenRouterAssistant(params: {
  openRouterKey: string;
  systemInstruction: string;
  conciseFallbackInstruction: string;
  recentMessages: AssistantInputMessage[];
  effectiveMode: 'fast' | 'deep';
  preferSmartModel: boolean;
  hasImages: boolean;
  functionDeclarations: FunctionDeclaration[];
  derivedRole: WorkshopRoleKey;
  sanitizedRecordsIndex: ShopRecordsIndexPayload;
  isStream: boolean;
  res: Response;
  isClientClosed: () => boolean;
  upstreamAbort: AbortController;
}): Promise<{
  ok: boolean;
  reply?: string;
  executableActions?: ValidatedExecutableAction[];
  status?: number;
  code?: string;
  error?: string;
}> {
  const {
    openRouterKey,
    systemInstruction,
    conciseFallbackInstruction,
    recentMessages,
    effectiveMode,
    preferSmartModel,
    hasImages,
    functionDeclarations,
    derivedRole,
    sanitizedRecordsIndex,
    isStream,
    res,
    isClientClosed,
    upstreamAbort,
  } = params;

  const startMs = Date.now();
  const models = getOpenRouterModels(effectiveMode, hasImages, preferSmartModel);
  const primaryModel = models[0] || 'openrouter/free';
  const serverSideFallbacks = models.filter((m) => m !== primaryModel).slice(0, 2);
  const openRouterTools =
    functionDeclarations.length > 0 ? buildOpenRouterToolDefinitions(functionDeclarations) : [];
  const referer = String(process.env.APP_URL || 'https://ghorzah.app').trim();

  const primaryTimeoutMs = hasImages
    ? 28000
    : effectiveMode === 'deep' || preferSmartModel
    ? 24000
    : openRouterTools.length > 0
    ? 16000
    : 12000;
  const maxTokens = effectiveMode === 'deep' ? 2400 : 1400;
  const temperature = effectiveMode === 'deep' ? 0.35 : 0.3;

  const passes: Array<{
    label: string;
    model: string;
    fallbackModels?: string[];
    messages: OpenRouterMessage[];
    tools: Array<Record<string, unknown>>;
    allowStream: boolean;
    timeoutMs: number;
    reasoningConfig?: Record<string, unknown>;
    useLatencySort: boolean;
  }> = [
    {
      label: `${primaryModel}:${effectiveMode}`,
      model: primaryModel,
      ...(serverSideFallbacks.length > 0 ? { fallbackModels: serverSideFallbacks } : {}),
      messages: buildOpenRouterMessages(systemInstruction, recentMessages, { stripImages: false }),
      tools: openRouterTools,
      allowStream: isStream,
      timeoutMs: primaryTimeoutMs,
      reasoningConfig:
        effectiveMode === 'deep' || preferSmartModel
          ? { effort: 'low', exclude: true }
          : { effort: 'minimal', exclude: true },
      useLatencySort: true,
    },
    ...(openRouterTools.length > 0
      ? [
          {
            label: 'openrouter/free:tools-clean',
            model: 'openrouter/free',
            messages: buildOpenRouterMessages(systemInstruction, recentMessages, { stripImages: false }),
            tools: openRouterTools,
            allowStream: isStream,
            timeoutMs: 16000,
            useLatencySort: false,
          },
        ]
      : []),
    {
      label: 'openrouter/free:fast-plain',
      model: 'openrouter/free',
      messages: buildOpenRouterMessages(conciseFallbackInstruction, recentMessages.slice(-2), {
        stripImages: hasImages,
      }),
      tools: [],
      allowStream: isStream,
      timeoutMs: 14000,
      useLatencySort: true,
    },
    {
      label: 'openrouter/free:single-turn',
      model: 'openrouter/free',
      messages: buildOpenRouterMessages(conciseFallbackInstruction, recentMessages, {
        stripImages: true,
        singleTurnOnly: true,
      }),
      tools: [],
      allowStream: false,
      timeoutMs: 14000,
      useLatencySort: false,
    },
  ];

  let lastStatus = 502;
  let lastBodyText = '';
  let streamedAny = false;
  let ttftMs = 0;
  const collectedActions: ValidatedExecutableAction[] = [];
  const seenActionKeys = new Set<string>();

  for (let pIdx = 0; pIdx < passes.length; pIdx++) {
    const pass = passes[pIdx];
    if (isClientClosed() || upstreamAbort.signal.aborted) break;
    if (pIdx > 0 && lastStatus === 429) {
      await new Promise((r) => setTimeout(r, 250));
      if (isClientClosed() || upstreamAbort.signal.aborted) break;
    }

    const conversation: OpenRouterMessage[] = [...pass.messages];
    let passText = '';
    let usedModel = pass.model;
    const maxRounds = pass.tools.length > 0 ? 4 : 1;

    try {
      for (let round = 0; round < maxRounds; round++) {
        if (isClientClosed() || upstreamAbort.signal.aborted) break;
        const isFinalRound = round === maxRounds - 1;
        const useTools = pass.tools.length > 0 && !isFinalRound;

        const attemptAbort = new AbortController();
        const onParentAbort = () => attemptAbort.abort();
        upstreamAbort.signal.addEventListener('abort', onParentAbort, { once: true });
        let timer: ReturnType<typeof setTimeout> | undefined;
        const resetTimer = (ms: number) => {
          if (timer) clearTimeout(timer);
          timer = setTimeout(() => attemptAbort.abort(), ms);
        };
        resetTimer(pass.timeoutMs);

        try {
          const bodyPayload: Record<string, unknown> = {
            model: pass.model,
            messages: conversation,
            stream: pass.allowStream,
            temperature,
            max_tokens: maxTokens,
            ...(pass.useLatencySort ? { provider: { sort: 'latency' } } : {}),
            ...(pass.reasoningConfig ? { reasoning: pass.reasoningConfig } : {}),
            ...(useTools ? { tools: pass.tools, tool_choice: 'auto' } : {}),
          };

          const upstreamRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${openRouterKey}`,
              'HTTP-Referer': referer,
              'X-Title': 'Ghorzah Smart Assistant',
            },
            body: JSON.stringify(bodyPayload),
            signal: attemptAbort.signal,
          });

          if (!upstreamRes.ok) {
            lastStatus = upstreamRes.status;
            lastBodyText = await upstreamRes.text().catch(() => '');
            if (lastStatus === 401 || lastStatus === 403) {
              const authFail = classifyOpenRouterFailure(lastStatus, lastBodyText);
              return { ok: false, ...authFail };
            }
            if (lastStatus === 429 || lastStatus >= 500) {
              openRouterCooldownUntil[pass.model] = Date.now() + 25_000;
            }
            console.warn(
              `[Khayat Assistant OpenRouter Fail] pass=${pass.label} status=${lastStatus} msg=${lastBodyText.slice(0, 160)}`
            );
            throw new Error(`OpenRouter HTTP ${lastStatus}`);
          }

          if (pass.allowStream && upstreamRes.body) {
            const reader = upstreamRes.body.getReader();
            const decoder = new TextDecoder('utf-8');
            let buf = '';
            let roundText = '';
            const toolCallAcc = new Map<
              number,
              { id: string; name: string; argumentsStr: string }
            >();

            try {
              while (!isClientClosed()) {
                const { value, done } = await reader.read();
                if (done) {
                  buf += decoder.decode();
                  break;
                }
                resetTimer(pass.timeoutMs);
                buf += decoder.decode(value, { stream: true });
                const lines = buf.split('\n');
                buf = lines.pop() || '';
                for (const line of lines) {
                  const trimmed = line.trim();
                  if (!trimmed.startsWith('data:')) continue;
                  const payload = trimmed.slice(5).trim();
                  if (!payload || payload === '[DONE]') continue;
                  try {
                    const parsed = JSON.parse(payload);
                    if (parsed?.model) usedModel = String(parsed.model);
                    if (parsed?.error?.message) {
                      lastStatus = Number(parsed?.error?.code || 502);
                      lastBodyText = String(parsed.error.message);
                      throw new Error(lastBodyText);
                    }
                    const delta = parsed?.choices?.[0]?.delta;
                    if (typeof delta?.content === 'string' && delta.content) {
                      if (!streamedAny) {
                        streamedAny = true;
                        ttftMs = Date.now() - startMs;
                      }
                      roundText += delta.content;
                      passText += delta.content;
                      res.write(`data: ${JSON.stringify({ text: delta.content })}\n\n`);
                    }
                    if (Array.isArray(delta?.tool_calls)) {
                      for (const tc of delta.tool_calls) {
                        const idx = typeof tc?.index === 'number' ? tc.index : 0;
                        const entry = toolCallAcc.get(idx) || {
                          id: tc?.id || `call_${round}_${idx}`,
                          name: '',
                          argumentsStr: '',
                        };
                        if (tc?.id) entry.id = String(tc.id);
                        if (tc?.function?.name) entry.name += String(tc.function.name);
                        if (typeof tc?.function?.arguments === 'string') {
                          entry.argumentsStr += tc.function.arguments;
                        }
                        toolCallAcc.set(idx, entry);
                      }
                    }
                  } catch (parseErr: any) {
                    if (parseErr?.message && parseErr.message === lastBodyText) throw parseErr;
                  }
                }
              }
            } finally {
              try {
                reader.releaseLock();
              } catch {}
            }

            if (useTools && toolCallAcc.size > 0 && !isClientClosed()) {
              const callsList = Array.from(toolCallAcc.values()).filter((c) => c.name);
              if (callsList.length > 0) {
                res.write(
                  `data: ${JSON.stringify({ status: 'tool', label: getArabicToolLabel(callsList[0].name) })}\n\n`
                );
                conversation.push({
                  role: 'assistant',
                  content: roundText || '',
                  tool_calls: callsList.map((c) => ({
                    id: c.id,
                    type: 'function',
                    function: { name: c.name, arguments: c.argumentsStr || '{}' },
                  })),
                });
                for (const c of callsList) {
                  let parsedArgs: Record<string, unknown> = {};
                  try {
                    parsedArgs = c.argumentsStr ? JSON.parse(c.argumentsStr) : {};
                  } catch {
                    parsedArgs = {};
                  }
                  let toolExecResult: {
                    toolResult: Record<string, unknown>;
                    executableAction?: ValidatedExecutableAction;
                  };
                  try {
                    toolExecResult = executeKhayatToolCall({
                      name: c.name,
                      args: parsedArgs,
                      role: derivedRole,
                      recordsIndex: sanitizedRecordsIndex,
                    });
                  } catch {
                    toolExecResult = {
                      toolResult: { ok: false, error: 'تعذر تنفيذ الأداة بالمعطيات الحالية.' },
                    };
                  }
                  if (toolExecResult.executableAction && collectedActions.length < 4) {
                    const key = `${toolExecResult.executableAction.type}:${toolExecResult.executableAction.title}:${toolExecResult.executableAction.summary}`;
                    if (!seenActionKeys.has(key)) {
                      seenActionKeys.add(key);
                      collectedActions.push(toolExecResult.executableAction);
                    }
                  }
                  conversation.push({
                    role: 'tool',
                    tool_call_id: c.id,
                    content: JSON.stringify(toolExecResult.toolResult),
                  });
                }
                continue;
              }
            }
            break;
          } else {
            const jsonData = await upstreamRes.json().catch(() => null);
            if (jsonData?.model) usedModel = String(jsonData.model);
            if (jsonData?.error?.message) {
              lastStatus = Number(jsonData?.error?.code || 502);
              lastBodyText = String(jsonData.error.message);
              throw new Error(lastBodyText);
            }
            const msg = jsonData?.choices?.[0]?.message;
            const msgContent = typeof msg?.content === 'string' ? msg.content.trim() : '';
            if (msgContent) {
              passText = msgContent;
              if (isStream && !isClientClosed()) {
                if (!streamedAny) {
                  streamedAny = true;
                  ttftMs = Date.now() - startMs;
                }
                res.write(`data: ${JSON.stringify({ text: msgContent })}\n\n`);
              }
            }
            const msgToolCalls = Array.isArray(msg?.tool_calls) ? msg.tool_calls : [];
            if (useTools && msgToolCalls.length > 0 && !isClientClosed()) {
              if (isStream) {
                const firstName = msgToolCalls[0]?.function?.name || '';
                res.write(
                  `data: ${JSON.stringify({ status: 'tool', label: getArabicToolLabel(firstName) })}\n\n`
                );
              }
              conversation.push({
                role: 'assistant',
                content: msgContent || '',
                tool_calls: msgToolCalls,
              });
              for (const tc of msgToolCalls) {
                const callName = String(tc?.function?.name || '');
                if (!callName) continue;
                let parsedArgs: Record<string, unknown> = {};
                try {
                  parsedArgs = tc?.function?.arguments ? JSON.parse(String(tc.function.arguments)) : {};
                } catch {
                  parsedArgs = {};
                }
                let toolExecResult: {
                  toolResult: Record<string, unknown>;
                  executableAction?: ValidatedExecutableAction;
                };
                try {
                  toolExecResult = executeKhayatToolCall({
                    name: callName,
                    args: parsedArgs,
                    role: derivedRole,
                    recordsIndex: sanitizedRecordsIndex,
                  });
                } catch {
                  toolExecResult = {
                    toolResult: { ok: false, error: 'تعذر تنفيذ الأداة بالمعطيات الحالية.' },
                  };
                }
                if (toolExecResult.executableAction && collectedActions.length < 4) {
                  const key = `${toolExecResult.executableAction.type}:${toolExecResult.executableAction.title}:${toolExecResult.executableAction.summary}`;
                  if (!seenActionKeys.has(key)) {
                    seenActionKeys.add(key);
                    collectedActions.push(toolExecResult.executableAction);
                  }
                }
                conversation.push({
                  role: 'tool',
                  tool_call_id: String(tc?.id || callName),
                  content: JSON.stringify(toolExecResult.toolResult),
                });
              }
              continue;
            }
            break;
          }
        } finally {
          if (timer) clearTimeout(timer);
          upstreamAbort.signal.removeEventListener('abort', onParentAbort);
        }
      }

      if (streamedAny || passText.trim() || collectedActions.length > 0) {
        console.info(
          `[Khayat Assistant OpenRouter Perf] pass=${pass.label} model=${usedModel} mode=${effectiveMode} ttft=${ttftMs || Date.now() - startMs}ms total=${Date.now() - startMs}ms chars=${passText.length} actions=${collectedActions.length}`
        );
        return {
          ok: true,
          reply: passText.trim() || 'تم تجهيز بطاقة التنفيذ المباشر أدناه للمراجعة والتطبيق فوراً.',
          executableActions: collectedActions,
        };
      }
    } catch (err: any) {
      if (streamedAny) {
        return {
          ok: true,
          reply: passText.trim(),
          executableActions: collectedActions,
        };
      }
      if (!lastBodyText) lastBodyText = String(err?.message || err || '');
      console.warn(
        `[Khayat Assistant OpenRouter PassError] pass=${pass.label} msg=${String(err?.message || err).slice(0, 140)}`
      );
    }
  }

  return { ok: false, ...classifyOpenRouterFailure(lastStatus, lastBodyText) };
}

app.post('/api/assistant/chat', apiRateLimiter(60), async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  const adminVer = verifyAdminToken(authHeader);
  const workshopVer = !adminVer.valid ? verifyWorkshopToken(authHeader) : { valid: false as const };

  if (!adminVer.valid && !workshopVer.valid) {
    return res.status(401).json({
      success: false,
      error: 'يرجى تسجيل الدخول لاستخدام المساعد الذكي.',
      code: 'ASSISTANT_UNAUTHORIZED'
    });
  }

  const globalSettingsNow = readGlobalPlatformSettings();
  if (!adminVer.valid && !globalSettingsNow.aiAssistantEnabled) {
    return res.status(403).json({
      success: false,
      code: 'FEATURE_DISABLED',
      error: 'المساعد الذكي موقوف مؤقتاً من إعدادات المنصة المركزية.'
    });
  }

  // Strictly cap unauthenticated demo/stress sessions to prevent paid AI quota abuse
  const isDemoOrStressSession = Boolean(
    !adminVer.valid &&
      workshopVer.valid &&
      (workshopVer.user?.isDemo ||
        workshopVer.user?.isStressTest ||
        workshopVer.user?.shopId === DEMO_WORKSHOP_ID ||
        workshopVer.user?.shopId === STRESS_WORKSHOP_ID)
  );
  if (isDemoOrStressSession) {
    const demoKey = `assistant_demo:${getClientIp(req)}`;
    const nowMs = Date.now();
    const demoWindowMs = 60 * 60 * 1000;
    const configuredLimit = Math.max(1, Number(globalSettingsNow.aiDemoHourlyLimit) || 5);
    const demoHourlyMax = process.env.NODE_ENV === 'production' ? configuredLimit : Math.max(configuredLimit, 15);
    const rec = apiRateLimitMap.get(demoKey);
    if (!rec || nowMs > rec.resetTime) {
      apiRateLimitMap.set(demoKey, { count: 1, resetTime: nowMs + demoWindowMs });
    } else if (rec.count >= demoHourlyMax) {
      return res.status(429).json({
        success: false,
        code: 'DEMO_ASSISTANT_QUOTA_EXCEEDED',
        error: `وصل الحساب التجريبي إلى الحد الأقصى لرسائل المساعد الذكي (${demoHourlyMax} رسائل/ساعة). يرجى تسجيل الدخول بحساب مشغل معتمد للمتابعة.`
      });
    } else {
      rec.count += 1;
    }
  }

  const isStream =
    req.query.stream === 'true' ||
    req.body?.stream === true ||
    (req.headers.accept && req.headers.accept.includes('text/event-stream'));

  let clientClosed = false;
  const upstreamAbort = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
      upstreamAbort.abort();
    }
  });

  try {
    const { messages, workshopType, shopContext: rawShopContext, mode, focus } = req.body as {
      messages?: AssistantInputMessage[];
      workshopType?: string;
      shopContext?: ShopContextPayload;
      mode?: 'fast' | 'deep';
      focus?: AssistantFocusMode;
    };

    const effectiveMode: 'fast' | 'deep' = mode === 'deep' ? 'deep' : 'fast';
    const validFocusSet = new Set<AssistantFocusMode>(['general', 'financial', 'tailor', 'client_care']);
    const effectiveFocus: AssistantFocusMode = focus && validFocusSet.has(focus) ? focus : 'general';

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'يجب توفير قائمة الرسائل لإجراء المحادثة.',
        code: 'ASSISTANT_EMPTY_MESSAGES'
      });
    }

    const client = getGeminiClient();
    const openRouterKey = getOpenRouterApiKey();
    if (!client && !openRouterKey) {
      return res.status(503).json({
        success: false,
        code: 'AI_SERVICE_UNCONFIGURED',
        error: 'خدمة المساعد الذكي غير مفعّلة حالياً على الخادم. يرجى تهيئة الخدمة والمحاولة مجدداً.'
      });
    }

    const currentGeminiKey = String(process.env.GEMINI_API_KEY || '');
    const skipBlockedGemini =
      Boolean(openRouterKey) &&
      geminiBlockedKeySnapshot === currentGeminiKey &&
      Date.now() < geminiProjectBlockedUntil;

    // Derive authoritative role exclusively from the verified token
    const derivedRole: WorkshopRoleKey = adminVer.valid
      ? 'owner'
      : workshopVer.user?.role || 'tailor';

    const rawMatched = rawShopContext?.matchedQueryContext;
    const sanitizedMatched = rawMatched && typeof rawMatched === 'object'
      ? {
          orders: Array.isArray(rawMatched.orders)
            ? rawMatched.orders.slice(0, 5).map((o) => ({
                orderNumber: sanitizeSecurityText(o.orderNumber, 24),
                clientName: sanitizeSecurityText(o.clientName, 50),
                clientPhone: o.clientPhone ? sanitizeSecurityText(o.clientPhone, 24) : undefined,
                garmentType: sanitizeSecurityText(o.garmentType, 30),
                fabricDetails: sanitizeSecurityText(o.fabricDetails, 40),
                deliveryDate: sanitizeSecurityText(o.deliveryDate, 20),
                fittingDate: o.fittingDate ? sanitizeSecurityText(o.fittingDate, 20) : undefined,
                statusLabel: sanitizeSecurityText(o.statusLabel, 24),
                isUrgent: Boolean(o.isUrgent),
                designSummary: o.designSummary ? sanitizeSecurityText(o.designSummary, 180) : undefined,
                measurementsSummary: o.measurementsSummary ? sanitizeSecurityText(o.measurementsSummary, 220) : undefined,
                totalPrice: derivedRole !== 'tailor' && typeof o.totalPrice === 'number' ? o.totalPrice : undefined,
                paidPrice: derivedRole !== 'tailor' && typeof o.paidPrice === 'number' ? o.paidPrice : undefined,
                remainingPrice: derivedRole !== 'tailor' && typeof o.remainingPrice === 'number' ? o.remainingPrice : undefined,
              }))
            : undefined,
          clients: Array.isArray(rawMatched.clients)
            ? rawMatched.clients.slice(0, 4).map((c) => ({
                name: sanitizeSecurityText(c.name, 50),
                phone: c.phone ? sanitizeSecurityText(c.phone, 24) : undefined,
                ordersCount: Number(c.ordersCount) || 0,
                remainingBalance: derivedRole !== 'tailor' && typeof c.remainingBalance === 'number' ? c.remainingBalance : undefined,
                totalSpent: derivedRole !== 'tailor' && typeof c.totalSpent === 'number' ? c.totalSpent : undefined,
                hasMeasurements: Boolean(c.hasMeasurements),
                measurementsSummary: c.measurementsSummary ? sanitizeSecurityText(c.measurementsSummary, 240) : undefined,
                recentOrderNumbers: Array.isArray(c.recentOrderNumbers)
                  ? c.recentOrderNumbers.slice(0, 4).map((n) => sanitizeSecurityText(n, 20)).filter(Boolean)
                  : undefined,
              }))
            : undefined,
          fabrics: Array.isArray(rawMatched.fabrics)
            ? rawMatched.fabrics.slice(0, 4).map((f) => ({
                name: sanitizeSecurityText(f.name, 50),
                color: sanitizeSecurityText(f.color, 25),
                quantity: Number(f.quantity) || 0,
                threshold: typeof f.threshold === 'number' ? f.threshold : undefined,
                unit: sanitizeSecurityText(f.unit, 16),
                location: f.location ? sanitizeSecurityText(f.location, 32) : undefined,
                purchasePrice: derivedRole === 'owner' && typeof f.purchasePrice === 'number' ? f.purchasePrice : undefined,
              }))
            : undefined,
        }
      : undefined;

    const lastRawUserMsg = [...messages].reverse().find((m) => m?.role !== 'assistant' && m?.role !== 'model');
    const lastUserTextPreview =
      typeof lastRawUserMsg?.content === 'string'
        ? lastRawUserMsg.content
        : lastRawUserMsg?.parts?.[0]?.text || '';
    const hasAnyImageAttachment = messages
      .slice(-(effectiveMode === 'fast' ? 6 : 12))
      .some((m) => Array.isArray(m?.attachments) && m.attachments.length > 0);
    const routingPlan = analyzeKhayatPromptRouting(
      String(lastUserTextPreview || ''),
      effectiveMode,
      hasAnyImageAttachment
    );

    const sanitizedRecordsIndex = routingPlan.needsTools
      ? sanitizeShopRecordsIndex(rawShopContext?.recordsIndex, derivedRole)
      : { orders: [], clients: [], fabrics: [] };

    const rawUiContext =
      rawShopContext?.uiContext && typeof rawShopContext.uiContext === 'object'
        ? (rawShopContext.uiContext as Record<string, any>)
        : null;
    const sanitizedUiContext = rawUiContext
      ? {
          activeTab: sanitizeSecurityText(rawUiContext.activeTab, 32) || undefined,
          openScreen: sanitizeSecurityText(rawUiContext.openScreen, 48) || undefined,
          wizardStep:
            rawUiContext.wizardStep && typeof rawUiContext.wizardStep === 'object'
              ? {
                  mode: sanitizeSecurityText(rawUiContext.wizardStep.mode, 16) || undefined,
                  stepNumber:
                    typeof rawUiContext.wizardStep.stepNumber === 'number'
                      ? rawUiContext.wizardStep.stepNumber
                      : undefined,
                  label: sanitizeSecurityText(rawUiContext.wizardStep.label, 48) || undefined,
                }
              : null,
          lastError:
            rawUiContext.lastError && typeof rawUiContext.lastError === 'object'
              ? {
                  source: sanitizeSecurityText(rawUiContext.lastError.source, 32) || undefined,
                  message: sanitizeSecurityText(rawUiContext.lastError.message, 200) || undefined,
                }
              : null,
          activeTourTitle: sanitizeSecurityText(rawUiContext.activeTourTitle, 64) || undefined,
          pausedTourTitle: sanitizeSecurityText(rawUiContext.pausedTourTitle, 64) || undefined,
        }
      : undefined;

    const sanitizedContext: ShopContextPayload = rawShopContext && typeof rawShopContext === 'object'
      ? {
          name: sanitizeSecurityText(rawShopContext.name, 80),
          city: sanitizeSecurityText(rawShopContext.city, 60),
          role: derivedRole,
          liveStats: rawShopContext.liveStats,
          analytics: rawShopContext.analytics ? { ...rawShopContext.analytics } : undefined,
          matchedQueryContext: sanitizedMatched,
          recordsIndex: sanitizedRecordsIndex,
          uiContext: sanitizedUiContext,
        }
      : { role: derivedRole, recordsIndex: sanitizedRecordsIndex };

    if (sanitizedContext.analytics) {
      if (sanitizedContext.analytics.authorized === false) {
        return res.status(403).json({
          success: false,
          error: 'غير مصرح بالوصول إلى بيانات هذا المشغل.',
          code: 'ASSISTANT_FORBIDDEN'
        });
      }
      sanitizedContext.analytics.user = {
        ...(sanitizedContext.analytics.user || {}),
        role: derivedRole,
        permissions: {
          canViewFinancials: derivedRole === 'owner' || derivedRole === 'receptionist',
          canViewProfitAndCost: derivedRole === 'owner',
          canRecordPayments: derivedRole === 'owner' || derivedRole === 'receptionist',
          canDeleteRecords: derivedRole === 'owner'
        }
      };

      // Enforce least-privilege data scrubbing for non-financial roles
      if (derivedRole === 'tailor') {
        delete sanitizedContext.analytics.financials;
        if (sanitizedContext.analytics.operations?.recentActiveOrdersSample) {
          sanitizedContext.analytics.operations = {
            ...sanitizedContext.analytics.operations,
            recentActiveOrdersSample: sanitizedContext.analytics.operations.recentActiveOrdersSample.map((o) => ({
              orderNumber: o.orderNumber,
              clientName: o.clientName,
              garmentType: o.garmentType,
              fabricDetails: o.fabricDetails,
              deliveryDate: o.deliveryDate,
              statusLabel: o.statusLabel,
              isUrgent: o.isUrgent,
            }))
          };
        }
        if (sanitizedContext.analytics.clients) {
          sanitizedContext.analytics.clients = {
            ...sanitizedContext.analytics.clients,
            topByDebt: undefined,
            topByOrders: sanitizedContext.analytics.clients.topByOrders?.map((c) => ({
              name: sanitizeSecurityText(c.name, 80),
              ordersCount: Number(c.ordersCount) || 0
            }))
          };
        }
      } else if (derivedRole === 'receptionist' && sanitizedContext.analytics.financials?.dataBoundaries) {
        sanitizedContext.analytics.financials = {
          ...sanitizedContext.analytics.financials,
          dataBoundaries: {
            ...sanitizedContext.analytics.financials.dataBoundaries,
            recordedExpensesTotal: undefined,
            netCashFlow: undefined,
            estimatedConsumedFabricCost: undefined,
            scrappedFabricEstimatedLoss: undefined
          }
        };
      }
    }

    // Retain compact turn window (6 turns for fast mode to maximize TTFT, 12 for deep)
    const turnLimit = effectiveMode === 'fast' ? 6 : 12;
    const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const recentMessages: AssistantInputMessage[] = messages.slice(-turnLimit).map((m) => {
      const rawText = typeof m?.content === 'string' ? m.content : (m?.parts?.[0]?.text || '');
      const validAttachments: AssistantAttachmentPayload[] = Array.isArray(m?.attachments)
        ? m.attachments
            .slice(0, 2)
            .map((att) => {
              if (!att || typeof att.mimeType !== 'string' || !allowedMimeTypes.has(att.mimeType)) {
                return null;
              }
              if (typeof att.data !== 'string') return null;
              const cleanedData = att.data
                .replace(/^data:image\/[a-zA-Z0-9.+_-]+;base64,/i, '')
                .replace(/\s+/g, '');
              if (cleanedData.length < 16 || cleanedData.length > 5_500_000) {
                return null;
              }
              return {
                mimeType: att.mimeType,
                data: cleanedData,
              } as AssistantAttachmentPayload;
            })
            .filter((att): att is AssistantAttachmentPayload => att !== null)
        : [];
      return {
        role: m?.role === 'assistant' || m?.role === 'model' ? 'assistant' : 'user',
        content: safeTruncateUnicode(String(rawText), 2400),
        attachments: validAttachments.length > 0 ? validAttachments : undefined,
      };
    });

    const hasImages = recentMessages.some((m) => Boolean(m.attachments && m.attachments.length > 0));

    const contextualSystemInstruction = buildKhayatSystemInstruction(
      workshopType,
      sanitizedContext,
      effectiveMode,
      effectiveFocus,
      hasImages
    );
    const conciseFallbackInstruction = buildConciseFallbackSystemInstruction(
      workshopType,
      sanitizedContext
    );

    const contents = buildValidatedGeminiContents(recentMessages);

    const functionDeclarations = routingPlan.needsTools
      ? buildKhayatTools(derivedRole, routingPlan.toolSubset)
      : [];
    const tools = functionDeclarations.length > 0 ? [{ functionDeclarations }] : undefined;

    const historyContents = contents.slice(0, -1);
    const latestUserParts: Part[] = (contents[contents.length - 1]?.parts as Part[] | undefined) || [
      { text: 'مرحباً' },
    ];

    const candidateModels = getOrderedAssistantModels(
      effectiveMode,
      hasImages,
      routingPlan.preferSmartModel
    );
    const firstChunkTimeoutMs =
      effectiveMode === 'deep' || hasImages ? 35000 : tools ? 24000 : 18000;
    const chunkIdleTimeoutMs =
      effectiveMode === 'deep' || hasImages ? 35000 : 24000;

    // 1. STREAMING MODE (with native Gemini function calling, SSE keepalive pings, and activity-based timeout)
    if (isStream) {
      res.socket?.setNoDelay(true);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      // Flush 2KB SSE comment padding so Cloud Run / Envoy / NGINX proxies stream tokens live without buffering
      res.write(`:${' '.repeat(2048)}\n\n`);
      res.write(`data: ${JSON.stringify({ status: 'thinking' })}\n\n`);

      let lastErr: any = null;
      let streamedAny = false;
      const reqStartMs = Date.now();
      let finalExecutableActions: ValidatedExecutableAction[] = [];

      const heartbeatInterval = setInterval(() => {
        if (!clientClosed && !res.writableEnded) {
          try {
            res.write(`: keepalive\n\n`);
          } catch {
            // ignore write errors if socket closed
          }
        }
      }, 4000);

      try {
        if (client && !skipBlockedGemini) {
          for (let mIdx = 0; mIdx < candidateModels.length; mIdx++) {
          if (clientClosed) break;
          const modelName = candidateModels[mIdx];
          const thinkingLevel = getThinkingLevelForModel(modelName, effectiveMode);

          const attemptAbort = new AbortController();
          const onParentAbort = () => attemptAbort.abort();
          upstreamAbort.signal.addEventListener('abort', onParentAbort, { once: true });

          let timedOutOnStream = false;
          let inactivityTimer: ReturnType<typeof setTimeout> | undefined;
          const resetInactivityTimer = (ms: number) => {
            if (inactivityTimer) clearTimeout(inactivityTimer);
            inactivityTimer = setTimeout(() => {
              timedOutOnStream = true;
              attemptAbort.abort();
            }, ms);
          };

          resetInactivityTimer(firstChunkTimeoutMs);

          try {
            const baseChatConfig = {
              systemInstruction: contextualSystemInstruction,
              ...(tools ? { tools } : {}),
              thinkingConfig: {
                thinkingLevel,
              },
            };

            let ttftMs = 0;
            let totalChars = 0;
            let currentRound = 0;
            const modelCollectedActions: ValidatedExecutableAction[] = [];
            const seenActionKeys = new Set<string>();

            try {
              if (!tools) {
                // Ultra-fast direct streaming path (zero tool-schema / chat-session overhead)
                resetInactivityTimer(firstChunkTimeoutMs);
                const directStream = await runWithGeminiTimeout(
                  () =>
                    client.models.generateContentStream({
                      model: modelName,
                      contents,
                      config: {
                        systemInstruction: contextualSystemInstruction,
                        thinkingConfig: {
                          thinkingLevel,
                        },
                        abortSignal: attemptAbort.signal,
                      },
                    }),
                  firstChunkTimeoutMs
                );

                for await (const chunk of directStream) {
                  if (clientClosed) break;
                  resetInactivityTimer(chunkIdleTimeoutMs);
                  const chunkText = chunk.text;
                  if (chunkText) {
                    if (!streamedAny) {
                      streamedAny = true;
                      ttftMs = Date.now() - reqStartMs;
                    }
                    totalChars += chunkText.length;
                    res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`);
                  }
                }
              } else {
                const chat = client.chats.create({
                  model: modelName,
                  history: historyContents,
                  config: baseChatConfig,
                });

                let nextMessage: Part[] = latestUserParts;
                const maxRounds = 5;

                for (let round = 0; round < maxRounds; round++) {
                  currentRound = round;
                  if (clientClosed) break;
                  resetInactivityTimer(firstChunkTimeoutMs);
                  const isFinalSynthesisRound = round === maxRounds - 1;

                  const responseStream = await runWithGeminiTimeout(
                    () =>
                      chat.sendMessageStream({
                        message: nextMessage,
                        config: {
                          abortSignal: attemptAbort.signal,
                          ...(isFinalSynthesisRound
                            ? { toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.NONE } } }
                            : {}),
                        },
                      }),
                    firstChunkTimeoutMs
                  );

                  const roundCalls: Array<{
                    id?: string;
                    name?: string;
                    args?: Record<string, unknown>;
                  }> = [];

                  for await (const chunk of responseStream) {
                    if (clientClosed) break;
                    // Refresh idle watchdog on ANY incoming chunk (including thinking/tool chunks before text)
                    resetInactivityTimer(chunkIdleTimeoutMs);

                    if (!isFinalSynthesisRound && Array.isArray(chunk.functionCalls) && chunk.functionCalls.length > 0) {
                      for (const fc of chunk.functionCalls) {
                        if (fc?.name) {
                          roundCalls.push({
                            id: fc.id,
                            name: fc.name,
                            args: (fc.args && typeof fc.args === 'object' ? fc.args : {}) as Record<string, unknown>,
                          });
                        }
                      }
                    }

                    const chunkText = chunk.text;
                    if (chunkText) {
                      if (!streamedAny) {
                        streamedAny = true;
                        ttftMs = Date.now() - reqStartMs;
                      }
                      totalChars += chunkText.length;
                      res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`);
                    }
                  }

                  if (roundCalls.length > 0 && !isFinalSynthesisRound && !clientClosed) {
                    const firstToolLabel = getArabicToolLabel(roundCalls[0].name || '');
                    res.write(`data: ${JSON.stringify({ status: 'tool', label: firstToolLabel })}\n\n`);

                    const functionResponseParts: Part[] = [];
                    for (const fc of roundCalls) {
                      const callName = fc.name || '';
                      let toolExecResult: {
                        toolResult: Record<string, unknown>;
                        executableAction?: ValidatedExecutableAction;
                      };
                      try {
                        toolExecResult = executeKhayatToolCall({
                          name: callName,
                          args: fc.args || {},
                          role: derivedRole,
                          recordsIndex: sanitizedRecordsIndex,
                        });
                      } catch (toolErr: any) {
                        console.warn(`[Khayat Assistant Tool Error] ${callName}:`, toolErr?.message || toolErr);
                        toolExecResult = {
                          toolResult: { ok: false, error: 'تعذر تنفيذ الأداة بالمعطيات الحالية.' },
                        };
                      }

                      const { toolResult, executableAction } = toolExecResult;
                      if (executableAction && modelCollectedActions.length < 4) {
                        const dedupKey = `${executableAction.type}:${executableAction.title}:${executableAction.summary}`;
                        if (!seenActionKeys.has(dedupKey)) {
                          seenActionKeys.add(dedupKey);
                          modelCollectedActions.push(executableAction);
                        }
                      }

                      functionResponseParts.push({
                        functionResponse: {
                          ...(fc.id ? { id: fc.id } : {}),
                          name: callName,
                          response: toolResult,
                        },
                      });
                    }

                    nextMessage = functionResponseParts;
                    continue;
                  }

                  break;
                }
              }
            } catch (roundErr: any) {
              if (modelCollectedActions.length > 0) {
                finalExecutableActions = modelCollectedActions;
              }
              if (currentRound > 0 && streamedAny && !clientClosed) {
                // Preliminary text was streamed before a tool-continuation round failed; notify clearly instead of silent truncation
                res.write(
                  `data: ${JSON.stringify({
                    text: '\n\n> تعذر إكمال باقي الخطوات بسبب انقطاع مؤقت بالاتصال، يمكنك إعادة المحاولة أو تطبيق ما تم تجهيزه أعلاه.',
                  })}\n\n`
                );
                if (inactivityTimer) clearTimeout(inactivityTimer);
                lastErr = null;
                break;
              }
              throw roundErr;
            }

            if (modelCollectedActions.length > 0) {
              finalExecutableActions = modelCollectedActions;
              if (!streamedAny) {
                streamedAny = true;
                ttftMs = Date.now() - reqStartMs;
              }
            }

            if (inactivityTimer) clearTimeout(inactivityTimer);
            if (streamedAny || clientClosed) {
              lastErr = null;
              if (streamedAny) {
                console.info(
                  `[Khayat Assistant Perf] model=${modelName} mode=${effectiveMode} ttft=${ttftMs}ms total=${Date.now() - reqStartMs}ms chars=${totalChars} actions=${finalExecutableActions.length}`
                );
              }
              break;
            }
            throw new Error('AI_EMPTY_RESPONSE');
          } catch (attemptErr: any) {
            if (inactivityTimer) clearTimeout(inactivityTimer);
            const effectiveErr = timedOutOnStream
              ? new Error('Gemini request timeout')
              : attemptErr;
            lastErr = effectiveErr;
            if (streamedAny || clientClosed) break;

            const isEmpty = effectiveErr?.message === 'AI_EMPTY_RESPONSE';
            const classified = isEmpty
              ? { status: 502, code: 'AI_EMPTY_RESPONSE', error: 'لم يصل رد من خدمة الذكاء الاصطناعي، يرجى إعادة المحاولة.', retryable: true }
              : classifyGeminiError(effectiveErr);

            if (isModelFailoverEligible(classified.code) && mIdx + 1 < candidateModels.length) {
              if (shouldCooldownModel(classified.code)) {
                modelCooldownUntil[modelName] = Date.now() + 25_000;
              }
              console.warn(`[Khayat Assistant] Model ${modelName} (${classified.code}) -> failing over to ${candidateModels[mIdx + 1]}`);
              await new Promise((r) => setTimeout(r, getRetryDelayMs(classified.code, mIdx)));
              continue;
            }
            break;
          } finally {
            if (inactivityTimer) clearTimeout(inactivityTimer);
            upstreamAbort.signal.removeEventListener('abort', onParentAbort);
          }
          }
        }

        // Tier 3 Fallback: Progressive clean streaming without tools (compact history -> ultra-clean single-turn text rescue)
        if (client && !skipBlockedGemini && !streamedAny && !clientClosed) {
          const fallbackErrCode =
            lastErr && lastErr?.message !== 'AI_EMPTY_RESPONSE'
              ? classifyGeminiError(lastErr).code
              : 'AI_EMPTY_RESPONSE';
          if (fallbackErrCode !== 'AI_AUTH_ERROR') {
            const fallbackPasses: Array<{
              label: string;
              models: string[];
              contents: Array<{ role: 'user' | 'model'; parts: Part[] }>;
              systemInstruction: string;
              timeoutMs: number;
              delayBeforeMs: number;
            }> = [
              {
                label: 'compact-plain',
                models: [FAST_ASSISTANT_MODEL, DEEP_ASSISTANT_MODEL],
                contents: buildCompactFallbackContents(recentMessages, fallbackErrCode === 'AI_BAD_REQUEST'),
                systemInstruction:
                  fallbackErrCode === 'AI_BAD_REQUEST' ? conciseFallbackInstruction : contextualSystemInstruction,
                timeoutMs: 22000,
                delayBeforeMs: fallbackErrCode === 'AI_RATE_LIMIT' ? 750 : 150,
              },
              {
                label: 'clean-single-turn',
                models: [FAST_ASSISTANT_MODEL, DEEP_ASSISTANT_MODEL],
                contents: buildSingleTurnFallbackContents(recentMessages),
                systemInstruction: conciseFallbackInstruction,
                timeoutMs: 22000,
                delayBeforeMs: 550,
              },
            ];

            for (const pass of fallbackPasses) {
              if (streamedAny || clientClosed) break;
              if (pass.delayBeforeMs > 0) {
                await new Promise((r) => setTimeout(r, pass.delayBeforeMs));
              }
              for (const plainModel of pass.models) {
                if (streamedAny || clientClosed) break;
                const plainAbort = new AbortController();
                const onPlainParentAbort = () => plainAbort.abort();
                upstreamAbort.signal.addEventListener('abort', onPlainParentAbort, { once: true });
                let plainTimer: ReturnType<typeof setTimeout> | undefined;
                const resetPlainTimer = (ms: number) => {
                  if (plainTimer) clearTimeout(plainTimer);
                  plainTimer = setTimeout(() => plainAbort.abort(), ms);
                };
                resetPlainTimer(pass.timeoutMs);
                try {
                  const directStream = await runWithGeminiTimeout(
                    () =>
                      client.models.generateContentStream({
                        model: plainModel,
                        contents: pass.contents,
                        config: {
                          systemInstruction: pass.systemInstruction,
                          abortSignal: plainAbort.signal,
                        },
                      }),
                    pass.timeoutMs
                  );
                  for await (const chunk of directStream) {
                    if (clientClosed) break;
                    resetPlainTimer(pass.timeoutMs);
                    const chunkText = chunk.text;
                    if (chunkText) {
                      if (!streamedAny) streamedAny = true;
                      res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`);
                    }
                  }
                  if (streamedAny) {
                    lastErr = null;
                    console.info(`[Khayat Assistant Fallback Stream:${pass.label}] recovered via ${plainModel}`);
                    break;
                  }
                } catch (plainErr: any) {
                  lastErr = plainErr;
                } finally {
                  if (plainTimer) clearTimeout(plainTimer);
                  upstreamAbort.signal.removeEventListener('abort', onPlainParentAbort);
                }
              }
            }
          }
        }
        if (!streamedAny && !clientClosed && openRouterKey) {
          const geminiCode = lastErr ? classifyGeminiError(lastErr).code : '';
          if (geminiCode === 'AI_AUTH_ERROR' || skipBlockedGemini) {
            geminiBlockedKeySnapshot = currentGeminiKey;
            geminiProjectBlockedUntil = Date.now() + 30 * 60_000;
          }
          const orResult = await runOpenRouterAssistant({
            openRouterKey,
            systemInstruction: contextualSystemInstruction,
            conciseFallbackInstruction,
            recentMessages,
            effectiveMode,
            preferSmartModel: routingPlan.preferSmartModel,
            hasImages,
            functionDeclarations,
            derivedRole,
            sanitizedRecordsIndex,
            isStream: true,
            res,
            isClientClosed: () => clientClosed,
            upstreamAbort,
          });
          if (orResult.ok) {
            streamedAny = true;
            lastErr = null;
            if (orResult.executableActions && orResult.executableActions.length > 0) {
              finalExecutableActions = orResult.executableActions;
            }
          } else if (orResult.error) {
            lastErr = Object.assign(new Error(orResult.error), {
              _openRouterClassified: orResult,
            });
          }
        }
      } finally {
        clearInterval(heartbeatInterval);
      }

      if (!clientClosed && finalExecutableActions.length > 0) {
        res.write(`data: ${JSON.stringify({ executableActions: finalExecutableActions })}\n\n`);
      }

      if (!clientClosed && !streamedAny) {
        const classified =
          (lastErr as any)?._openRouterClassified
            ? (lastErr as any)._openRouterClassified
            : lastErr && lastErr?.message !== 'AI_EMPTY_RESPONSE'
            ? classifyGeminiError(lastErr)
            : {
                code: 'AI_EMPTY_RESPONSE',
                error: 'لم يصل رد من خدمة الذكاء الاصطناعي، يرجى إعادة المحاولة.',
              };
        if (lastErr && classified.code !== 'AI_AUTH_ERROR' && classified.code !== 'AI_RATE_LIMIT') {
          console.error(`[Khayat Assistant Stream Error] (${classified.code}):`, lastErr?.message || lastErr);
        }
        res.write(`data: ${JSON.stringify({ error: classified.error, code: classified.code })}\n\n`);
      }

      if (!clientClosed) {
        res.write(`data: [DONE]\n\n`);
      }
      return res.end();
    }

    // 2. REGULAR JSON MODE (with transparent model failover + tool calling)
    let lastJsonErr: any = null;
    if (client && !skipBlockedGemini) {
      for (let mIdx = 0; mIdx < candidateModels.length; mIdx++) {
      if (clientClosed) break;
      const modelName = candidateModels[mIdx];
      const thinkingLevel = getThinkingLevelForModel(modelName, effectiveMode);

      try {
        const baseChatConfig = {
          systemInstruction: contextualSystemInstruction,
          ...(tools ? { tools } : {}),
          thinkingConfig: {
            thinkingLevel,
          },
        };

        const chat = client.chats.create({
          model: modelName,
          history: historyContents,
          config: baseChatConfig,
        });

        let nextMessage: Part[] = latestUserParts;
        let replyText = '';
        const collectedActions: ValidatedExecutableAction[] = [];
        const seenActionKeys = new Set<string>();
        const maxJsonRounds = 5;

        for (let round = 0; round < maxJsonRounds; round++) {
          const isFinalSynthesisRound = round === maxJsonRounds - 1;
          const response = await runWithGeminiTimeout(
            () =>
              chat.sendMessage({
                message: nextMessage,
                config: {
                  abortSignal: upstreamAbort.signal,
                  ...(isFinalSynthesisRound
                    ? { toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.NONE } } }
                    : {}),
                },
              }),
            effectiveMode === 'deep' || hasImages ? 45000 : 28000
          );

          if (response.text?.trim()) {
            replyText = response.text.trim();
          }

          if (!isFinalSynthesisRound && Array.isArray(response.functionCalls) && response.functionCalls.length > 0) {
            const functionResponseParts: Part[] = [];
            for (const fc of response.functionCalls) {
              const callName = fc?.name || '';
              if (!callName) continue;
              let toolExecResult: {
                toolResult: Record<string, unknown>;
                executableAction?: ValidatedExecutableAction;
              };
              try {
                toolExecResult = executeKhayatToolCall({
                  name: callName,
                  args: (fc.args && typeof fc.args === 'object' ? fc.args : {}) as Record<string, unknown>,
                  role: derivedRole,
                  recordsIndex: sanitizedRecordsIndex,
                });
              } catch (toolErr: any) {
                console.warn(`[Khayat Assistant JSON Tool Error] ${callName}:`, toolErr?.message || toolErr);
                toolExecResult = {
                  toolResult: { ok: false, error: 'تعذر تنفيذ الأداة بالمعطيات الحالية.' },
                };
              }
              const { toolResult, executableAction } = toolExecResult;
              if (executableAction && collectedActions.length < 4) {
                const dedupKey = `${executableAction.type}:${executableAction.title}:${executableAction.summary}`;
                if (!seenActionKeys.has(dedupKey)) {
                  seenActionKeys.add(dedupKey);
                  collectedActions.push(executableAction);
                }
              }
              functionResponseParts.push({
                functionResponse: {
                  ...(fc.id ? { id: fc.id } : {}),
                  name: callName,
                  response: toolResult,
                },
              });
            }
            if (functionResponseParts.length > 0) {
              nextMessage = functionResponseParts;
              continue;
            }
          }
          break;
        }

        if (!replyText && collectedActions.length === 0) {
          throw new Error('AI_EMPTY_RESPONSE');
        }

        return res.json({
          success: true,
          reply: replyText || 'تم تجهيز بطاقة التنفيذ المباشر أدناه للمراجعة والتطبيق فوراً.',
          ...(collectedActions.length > 0 ? { executableActions: collectedActions } : {}),
        });
      } catch (attemptErr: any) {
        lastJsonErr = attemptErr;
        if (clientClosed) break;
        const isEmpty = attemptErr?.message === 'AI_EMPTY_RESPONSE';
        const classified = isEmpty
          ? { status: 502, code: 'AI_EMPTY_RESPONSE', error: 'لم يصل رد من خدمة الذكاء الاصطناعي، يرجى إعادة المحاولة.', retryable: true }
          : classifyGeminiError(attemptErr);

        if (isModelFailoverEligible(classified.code) && mIdx + 1 < candidateModels.length) {
          if (shouldCooldownModel(classified.code)) {
            modelCooldownUntil[modelName] = Date.now() + 25_000;
          }
          console.warn(`[Khayat Assistant] Model ${modelName} (${classified.code}) -> failing over to ${candidateModels[mIdx + 1]}`);
          await new Promise((r) => setTimeout(r, getRetryDelayMs(classified.code, mIdx)));
          continue;
        }
        break;
      }
      }
    }

    // Tier 3 JSON Fallback: Progressive direct generateContent without tools if primary attempts failed
    if (client && !skipBlockedGemini && !clientClosed) {
      const jsonErrCode =
        lastJsonErr && lastJsonErr?.message !== 'AI_EMPTY_RESPONSE'
          ? classifyGeminiError(lastJsonErr).code
          : 'AI_EMPTY_RESPONSE';
      if (jsonErrCode !== 'AI_AUTH_ERROR') {
        const jsonFallbackPasses: Array<{
          label: string;
          models: string[];
          contents: Array<{ role: 'user' | 'model'; parts: Part[] }>;
          systemInstruction: string;
          timeoutMs: number;
          delayBeforeMs: number;
        }> = [
          {
            label: 'compact-plain',
            models: [FAST_ASSISTANT_MODEL, DEEP_ASSISTANT_MODEL],
            contents: buildCompactFallbackContents(recentMessages, jsonErrCode === 'AI_BAD_REQUEST'),
            systemInstruction:
              jsonErrCode === 'AI_BAD_REQUEST' ? conciseFallbackInstruction : contextualSystemInstruction,
            timeoutMs: 22000,
            delayBeforeMs: jsonErrCode === 'AI_RATE_LIMIT' ? 750 : 150,
          },
          {
            label: 'clean-single-turn',
            models: [FAST_ASSISTANT_MODEL, DEEP_ASSISTANT_MODEL],
            contents: buildSingleTurnFallbackContents(recentMessages),
            systemInstruction: conciseFallbackInstruction,
            timeoutMs: 22000,
            delayBeforeMs: 550,
          },
        ];

        for (const pass of jsonFallbackPasses) {
          if (clientClosed) break;
          if (pass.delayBeforeMs > 0) {
            await new Promise((r) => setTimeout(r, pass.delayBeforeMs));
          }
          for (const plainModel of pass.models) {
            if (clientClosed) break;
            try {
              const directResp = await runWithGeminiTimeout(
                () =>
                  client.models.generateContent({
                    model: plainModel,
                    contents: pass.contents,
                    config: {
                      systemInstruction: pass.systemInstruction,
                      abortSignal: upstreamAbort.signal,
                    },
                  }),
                pass.timeoutMs
              );
              const fallbackReply = directResp.text?.trim();
              if (fallbackReply) {
                console.info(`[Khayat Assistant Fallback JSON:${pass.label}] recovered via ${plainModel}`);
                return res.json({
                  success: true,
                  reply: fallbackReply,
                });
              }
            } catch (plainErr: any) {
              lastJsonErr = plainErr;
            }
          }
        }
      }
    }

    if (!clientClosed && openRouterKey) {
      const geminiJsonCode = lastJsonErr ? classifyGeminiError(lastJsonErr).code : '';
      if (geminiJsonCode === 'AI_AUTH_ERROR' || skipBlockedGemini) {
        geminiBlockedKeySnapshot = currentGeminiKey;
        geminiProjectBlockedUntil = Date.now() + 30 * 60_000;
      }
      const orJsonRes = await runOpenRouterAssistant({
        openRouterKey,
        systemInstruction: contextualSystemInstruction,
        conciseFallbackInstruction,
        recentMessages,
        effectiveMode,
        preferSmartModel: routingPlan.preferSmartModel,
        hasImages,
        functionDeclarations,
        derivedRole,
        sanitizedRecordsIndex,
        isStream: false,
        res,
        isClientClosed: () => clientClosed,
        upstreamAbort,
      });
      if (orJsonRes.ok && orJsonRes.reply) {
        return res.json({
          success: true,
          reply: orJsonRes.reply,
          ...(orJsonRes.executableActions && orJsonRes.executableActions.length > 0
            ? { executableActions: orJsonRes.executableActions }
            : {}),
        });
      }
      if (orJsonRes.error) {
        lastJsonErr = Object.assign(new Error(orJsonRes.error), {
          _openRouterClassified: orJsonRes,
        });
      }
    }

    const classified =
      (lastJsonErr as any)?._openRouterClassified
        ? (lastJsonErr as any)._openRouterClassified
        : lastJsonErr && lastJsonErr?.message !== 'AI_EMPTY_RESPONSE'
        ? classifyGeminiError(lastJsonErr)
        : {
            status: 502,
            code: 'AI_EMPTY_RESPONSE',
            error: 'لم يصل رد من خدمة الذكاء الاصطناعي، يرجى إعادة المحاولة.',
          };
    if (lastJsonErr && classified.code !== 'AI_AUTH_ERROR' && classified.code !== 'AI_RATE_LIMIT') {
      console.error(`[Khayat Assistant Error] (${classified.code}):`, lastJsonErr?.message || lastJsonErr);
    }
    return res.status(classified.status).json({
      success: false,
      code: classified.code,
      error: classified.error
    });
  } catch (err: any) {
    console.error('[Khayat Assistant Fatal Error]:', err);
    if (isStream && res.headersSent) {
      if (!clientClosed) {
        res.write(
          `data: ${JSON.stringify({
            error: 'حدث خطأ غير متوقع أثناء الاتصال بالمساعد الذكي. يرجى إعادة المحاولة.',
            code: 'AI_INTERNAL_ERROR'
          })}\n\n`
        );
        res.write(`data: [DONE]\n\n`);
      }
      return res.end();
    }
    return res.status(500).json({
      success: false,
      code: 'AI_INTERNAL_ERROR',
      error: 'حدث خطأ أثناء معالجة استفسارك عبر المساعد الذكي. يرجى المحاولة مرة أخرى.'
    });
  }
});

// Robust Service Worker provider for offline-first PWA operation
function serveFallbackSW(res: Response) {
  if (!res.headersSent) {
    res.setHeader('Content-Type', 'application/javascript');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Service-Worker-Allowed', '/');
  }

  const publicSwPath = path.resolve(process.cwd(), 'public', 'sw.js');
  if (fs.existsSync(publicSwPath)) {
    try {
      const swContent = fs.readFileSync(publicSwPath, 'utf-8');
      return res.status(200).send(swContent);
    } catch {
      // Fall through to embedded script if file read fails
    }
  }

  res.status(200).send(`// Ghorzah PWA Offline-First Service Worker
const CACHE_NAME = 'ghorzah-cache-v2.4';
const PRECACHE = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg', '/apple-touch-icon.png', '/pwa-192x192.png', '/pwa-512x512.png', '/pwa-maskable-512x512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(PRECACHE.map((url) => fetch(url, { cache: 'no-cache' }).then((res) => res.ok && cache.put(url, res)).catch(() => {})));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.map((k) => k !== CACHE_NAME && caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // HTML Navigation
  if (event.request.mode === 'navigate' || event.request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      (async () => {
        try {
          const controller = new AbortController();
          const tid = setTimeout(() => controller.abort(), 2500);
          const res = await fetch(event.request, { signal: controller.signal });
          clearTimeout(tid);
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => {
              c.put('/index.html', clone);
              c.put('/', res.clone());
            });
            return res;
          }
        } catch {}
        const cached =
          (await caches.match(event.request, { ignoreSearch: true })) ||
          (await caches.match('/index.html', { ignoreSearch: true })) ||
          (await caches.match('/', { ignoreSearch: true }));
        if (cached) return cached;
        return new Response('<h1>غير متصل بالإنترنت</h1>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      })()
    );
    return;
  }

  // API endpoints
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(event.request).catch(() => new Response(JSON.stringify({ offline: true, error: 'وضع عدم الاتصال' }), { headers: { 'Content-Type': 'application/json' } }))
    );
    return;
  }

  // Static assets (Stale-While-Revalidate)
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((res) => {
          if (res && res.status === 200) {
            caches.open(CACHE_NAME).then((c) => c.put(event.request, res.clone()));
          }
          return res;
        })
        .catch(() => null);
      return cached || fetchPromise.then((res) => res || new Response('', { status: 408 }));
    })
  );
});

self.addEventListener('message', (e) => {
  if (e.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
`);
}

// Dedicated routes for PWA Service Worker & Manifest (safe in both dev and production)
app.get('/sw.js', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  res.setHeader('Service-Worker-Allowed', '/');

  const distSwPath = path.resolve(process.cwd(), 'dist', 'sw.js');
  const publicSwPath = path.resolve(process.cwd(), 'public', 'sw.js');
  const isProdMode =
    process.env.NODE_ENV === 'production' &&
    fs.existsSync(path.resolve(process.cwd(), 'dist', 'index.html'));

  // In dev mode, serve a self-destructing cleanup worker that clears code caches
  // while preserving ghorzah-images-cache-v2 so images never re-download unnecessarily.
  if (!isProdMode) {
    const devSwBody = `// Ghorzah Dev Service Worker Cleanup
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => !k.startsWith('ghorzah-images-cache'))
          .map((k) => caches.delete(k))
      );
    } catch {}
    try {
      await self.registration.unregister();
    } catch {}
  })());
});
`;
    const devEtag = `W/"${crypto.createHash('sha1').update(devSwBody).digest('hex').slice(0, 16)}"`;
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.setHeader('ETag', devEtag);
    if (matchesIfNoneMatch(req.headers['if-none-match'], devEtag)) {
      res.status(304).end();
      return;
    }
    res.status(200).send(devSwBody);
    return;
  }

  const targetPath = fs.existsSync(distSwPath)
    ? distSwPath
    : fs.existsSync(publicSwPath)
    ? publicSwPath
    : null;

  if (targetPath) {
    try {
      const rawBuf = fs.readFileSync(targetPath);
      const etag = `W/"${crypto.createHash('sha1').update(rawBuf).digest('hex').slice(0, 16)}"`;
      res.setHeader('ETag', etag);
      if (matchesIfNoneMatch(req.headers['if-none-match'], etag)) {
        res.status(304).end();
        return;
      }
      const acceptEncoding = String(req.headers['accept-encoding'] || '').toLowerCase();
      if (acceptEncoding.includes('gzip') && rawBuf.length >= 1024) {
        const gz = zlib.gzipSync(rawBuf, { level: 6 });
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(gz.length));
        res.status(200).send(gz);
        return;
      }
      res.setHeader('Content-Length', String(rawBuf.length));
      res.status(200).send(rawBuf);
      return;
    } catch {
      if (!res.headersSent) serveFallbackSW(res);
      return;
    }
  } else {
    serveFallbackSW(res);
  }
});

// Fallback Web Manifest for dev mode or when dist/manifest.webmanifest is missing
function serveFallbackManifest(res: Response) {
  if (!res.headersSent) {
    res.setHeader('Content-Type', 'application/manifest+json');
    res.setHeader('Cache-Control', 'no-cache');
  }
  res.status(200).json({
    id: '/',
    name: 'غرزة — المنصة السحابية لإدارة المشاغل والخياطة',
    short_name: 'غرزة',
    description: 'منصة غرزة السحابية لإدارة مشاغل الخياطة الرجالية، إدارة الطلبات والمقاسات، ومخزون الأقمشة.',
    lang: 'ar',
    dir: 'rtl',
    theme_color: '#141E26',
    background_color: '#E6DBC7',
    display: 'standalone',
    start_url: '/',
    scope: '/',
    icons: [
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any'
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any'
      },
      {
        src: '/pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable'
      }
    ]
  });
}

app.get('/manifest.webmanifest', (req: Request, res: Response) => {
  const manifestPath = path.resolve(process.cwd(), 'dist', 'manifest.webmanifest');
  if (fs.existsSync(manifestPath)) {
    try {
      const rawBuf = fs.readFileSync(manifestPath);
      const etag = `W/"${crypto.createHash('sha1').update(rawBuf).digest('hex').slice(0, 16)}"`;
      res.setHeader('Content-Type', 'application/manifest+json');
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      res.setHeader('ETag', etag);
      if (matchesIfNoneMatch(req.headers['if-none-match'], etag)) {
        res.status(304).end();
        return;
      }
      res.setHeader('Content-Length', String(rawBuf.length));
      res.status(200).send(rawBuf);
    } catch {
      if (!res.headersSent) serveFallbackManifest(res);
    }
  } else {
    serveFallbackManifest(res);
  }
});

// Ensure unknown /api/* routes always return JSON 404 instead of SPA index.html
app.use('/api', (_req: Request, res: Response) => {
  return res.status(404).json({
    success: false,
    error: 'نقطة النهاية غير موجودة.',
    code: 'API_NOT_FOUND'
  });
});

// ==========================================
// VITE DEV SERVER OR PRODUCTION STATIC
// ==========================================
async function startServer() {
  const distPath = path.resolve(process.cwd(), 'dist');
  const indexHtmlPath = path.resolve(distPath, 'index.html');
  const hasDist = fs.existsSync(indexHtmlPath);
  const isProduction = process.env.NODE_ENV === 'production' && hasDist;

  if (isProduction) {
    console.log('[Ghorzah Server] Serving production PWA build from dist/ with full offline service worker support');

    const COMPRESSIBLE_EXT_RE = /\.(?:js|mjs|cjs|css|html|svg|json|webmanifest|txt)$/i;
    const compressedStaticCache = new Map<string, { mtimeMs: number; etag: string; buf: Buffer }>();
    const MAX_COMPRESSED_CACHE_ENTRIES = 160;

    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path.startsWith('/api/')) return next();
      const acceptEncoding = String(req.headers['accept-encoding'] || '').toLowerCase();
      const encoding: 'gzip' | 'deflate' | null = acceptEncoding.includes('gzip')
        ? 'gzip'
        : acceptEncoding.includes('deflate')
          ? 'deflate'
          : null;
      if (!encoding) return next();

      const relPath = req.path === '/' ? '/index.html' : req.path;
      if (!COMPRESSIBLE_EXT_RE.test(relPath)) return next();

      const resolvedFile = path.resolve(distPath, `.${relPath}`);
      if (!resolvedFile.startsWith(`${distPath}${path.sep}`)) return next();

      fs.stat(resolvedFile, (statErr, stats) => {
        if (statErr || !stats.isFile() || stats.size < 512 || stats.size > 4 * 1024 * 1024) {
          return next();
        }
        const cacheKey = `${encoding}:${resolvedFile}`;
        const cached = compressedStaticCache.get(cacheKey);
        const sendCompressed = (buf: Buffer, etag: string) => {
          if (res.headersSent) return;
          const isNoCacheFile =
            resolvedFile.endsWith('index.html') ||
            resolvedFile.endsWith('sw.js') ||
            resolvedFile.endsWith('manifest.webmanifest') ||
            resolvedFile.endsWith('hmr-guard.js');
          if (isNoCacheFile) {
            res.setHeader('Cache-Control', 'no-cache, must-revalidate');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
          res.setHeader('ETag', etag);
          res.setHeader('Vary', 'Accept-Encoding');
          if (matchesIfNoneMatch(req.headers['if-none-match'], etag)) {
            res.status(304).end();
            return;
          }
          res.type(path.extname(resolvedFile));
          res.setHeader('Content-Encoding', encoding);
          res.setHeader('Content-Length', String(buf.length));
          if (req.method === 'HEAD') {
            res.status(200).end();
            return;
          }
          res.status(200).send(buf);
        };

        if (cached && cached.mtimeMs === stats.mtimeMs) {
          sendCompressed(cached.buf, cached.etag);
          return;
        }

        fs.readFile(resolvedFile, (readErr, rawBuf) => {
          if (readErr) return next();
          const etag = `W/"${crypto.createHash('sha1').update(rawBuf).digest('hex').slice(0, 16)}"`;
          if (matchesIfNoneMatch(req.headers['if-none-match'], etag)) {
            const isNoCacheFile =
              resolvedFile.endsWith('index.html') ||
              resolvedFile.endsWith('sw.js') ||
              resolvedFile.endsWith('manifest.webmanifest') ||
              resolvedFile.endsWith('hmr-guard.js');
            res.setHeader('Cache-Control', isNoCacheFile ? 'no-cache, must-revalidate' : 'public, max-age=31536000, immutable');
            res.setHeader('ETag', etag);
            res.setHeader('Vary', 'Accept-Encoding');
            res.status(304).end();
            return;
          }
          const compressor = encoding === 'gzip' ? zlib.gzip : zlib.deflate;
          compressor(rawBuf, { level: 6 }, (compErr, outBuf) => {
            if (compErr || !outBuf || outBuf.length >= rawBuf.length) return next();
            if (compressedStaticCache.size >= MAX_COMPRESSED_CACHE_ENTRIES) {
              const oldest = compressedStaticCache.keys().next().value;
              if (oldest) compressedStaticCache.delete(oldest);
            }
            compressedStaticCache.set(cacheKey, { mtimeMs: stats.mtimeMs, etag, buf: outBuf });
            sendCompressed(outBuf, etag);
          });
        });
      });
    });

    app.use(express.static(distPath, {
      maxAge: '1y',
      immutable: true,
      etag: true,
      setHeaders: (res, filePath) => {
        if (
          filePath.endsWith('index.html') ||
          filePath.endsWith('sw.js') ||
          filePath.endsWith('manifest.webmanifest') ||
          filePath.endsWith('hmr-guard.js')
        ) {
          res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        } else if (isImmutableImageAssetPath(filePath.replace(distPath, '').replace(/\\/g, '/'))) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      }
    }));

    const STATIC_ASSET_EXT_RE = /\.(?:js|mjs|cjs|css|map|png|jpg|jpeg|webp|gif|svg|ico|woff|woff2|ttf|otf|json|webmanifest)$/i;

    app.use((req: Request, res: Response, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return next();
      }
      // Never serve index.html (200 text/html) for missing assets — causes MIME errors & blank screens
      if (
        req.path.startsWith('/assets/') ||
        STATIC_ASSET_EXT_RE.test(req.path)
      ) {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.status(404).send('Not Found');
        return;
      }

      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      if (fs.existsSync(indexHtmlPath)) {
        res.sendFile(indexHtmlPath, (err) => {
          if (err && !res.headersSent) {
            res.status(500).send('Server Error');
          }
        });
      } else {
        res.status(404).send('Not Found');
      }
    });
  } else {
    console.log('[Ghorzah Server] Starting Vite dev middleware');
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null
      },
      appType: 'spa',
    });
    activeViteDevServer = vite;
    if (vite.ws) {
      vite.ws.on('error', (err: any) => {
        console.warn('[Ghorzah Server] Vite WS notice (non-fatal):', err?.message || err);
      });
    }
    // Keep entry HTML and JS/TS modules no-store across restarts, while caching static images so they never re-download
    app.use((req: Request, res: Response, next: NextFunction) => {
      const cacheControl = getDevCacheControlHeader(req.originalUrl || req.path);
      if (cacheControl) {
        res.setHeader('Cache-Control', cacheControl);
        if (cacheControl.startsWith('no-store')) {
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        } else {
          res.removeHeader('Pragma');
          res.removeHeader('Expires');
        }
      }
      next();
    });
    app.use(vite.middlewares);
  }

  // Global Express error handler to catch any unexpected errors gracefully
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Ghorzah Server Error]', err);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: 'حدث خطأ في معالجة الطلب.',
        code: 'INTERNAL_SERVER_ERROR'
      });
    }
  });

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Ghorzah Server] Listening on http://0.0.0.0:${PORT} (Node: ${process.version})`);
  });
  httpServer.keepAliveTimeout = 65000;
  httpServer.headersTimeout = 66000;
}

startServer().catch((err) => {
  console.error('[Khayat Server] Failed to start:', err);
  process.exit(1);
});
