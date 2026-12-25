// Session-scoped Bearer Token Registry (module memory + sessionStorage mirror)
// Security tokens are never persisted to localStorage and clear automatically when the browser session ends.

const SS_KEYS = {
  ADMIN_GATE: 'ghorzah_ss_admin_gate_tok',
  ADMIN_BEARER: 'ghorzah_ss_admin_bearer_tok',
  WORKSHOP_BEARER: 'ghorzah_ss_workshop_bearer_tok',
  OFFLINE_ADMIN_ACTIVE: 'ghorzah_ss_offline_admin_active',
};

function readSS(key: string): string | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const v = sessionStorage.getItem(key);
    return v && v.trim() ? v.trim() : null;
  } catch {
    return null;
  }
}

function writeSS(key: string, val: string | null): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (val && val.trim()) {
      sessionStorage.setItem(key, val.trim());
    } else {
      sessionStorage.removeItem(key);
    }
  } catch {
    // ignore storage quota / privacy mode
  }
}

let adminGateToken: string | null = readSS(SS_KEYS.ADMIN_GATE);
let adminBearerToken: string | null = readSS(SS_KEYS.ADMIN_BEARER);
let workshopBearerToken: string | null = readSS(SS_KEYS.WORKSHOP_BEARER);
let offlineAdminSessionFlag = readSS(SS_KEYS.OFFLINE_ADMIN_ACTIVE) === '1';

export function setOfflineAdminSessionFlag(active: boolean): void {
  offlineAdminSessionFlag = active;
  writeSS(SS_KEYS.OFFLINE_ADMIN_ACTIVE, active ? '1' : null);
}

export function hasOfflineAdminSessionFlag(): boolean {
  if (!offlineAdminSessionFlag) {
    offlineAdminSessionFlag = readSS(SS_KEYS.OFFLINE_ADMIN_ACTIVE) === '1';
  }
  return offlineAdminSessionFlag;
}

export function setAdminGateToken(token: string | null): void {
  adminGateToken = token && token.trim() ? token.trim() : null;
  writeSS(SS_KEYS.ADMIN_GATE, adminGateToken);
}

export function getAdminGateToken(): string | null {
  if (!adminGateToken) adminGateToken = readSS(SS_KEYS.ADMIN_GATE);
  return adminGateToken;
}

export function setAdminBearerToken(token: string | null): void {
  adminBearerToken = token && token.trim() ? token.trim() : null;
  writeSS(SS_KEYS.ADMIN_BEARER, adminBearerToken);
}

export function getAdminBearerToken(): string | null {
  if (!adminBearerToken) adminBearerToken = readSS(SS_KEYS.ADMIN_BEARER);
  return adminBearerToken;
}

export function setWorkshopBearerToken(token: string | null): void {
  workshopBearerToken = token && token.trim() ? token.trim() : null;
  writeSS(SS_KEYS.WORKSHOP_BEARER, workshopBearerToken);
}

export function getWorkshopBearerToken(): string | null {
  if (!workshopBearerToken) workshopBearerToken = readSS(SS_KEYS.WORKSHOP_BEARER);
  return workshopBearerToken;
}

export function getPreferredAuthHeader(): string | null {
  return getAdminBearerToken() || getWorkshopBearerToken() || null;
}

export function clearAdminTokens(): void {
  adminGateToken = null;
  adminBearerToken = null;
  offlineAdminSessionFlag = false;
  writeSS(SS_KEYS.ADMIN_GATE, null);
  writeSS(SS_KEYS.ADMIN_BEARER, null);
  writeSS(SS_KEYS.OFFLINE_ADMIN_ACTIVE, null);
}

export function clearWorkshopToken(): void {
  workshopBearerToken = null;
  writeSS(SS_KEYS.WORKSHOP_BEARER, null);
}

export function clearAllSessionTokens(): void {
  clearAdminTokens();
  clearWorkshopToken();
}
