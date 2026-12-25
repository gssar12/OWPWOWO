export function isDeviceOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init?: RequestInit,
  timeoutMs = 5000
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init?.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs = 10_000,
  label = 'operation'
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Timeout after ${timeoutMs}ms (${label})`));
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

interface CachedGetEntry<T> {
  value: T;
  expiresAt: number;
}

const inFlightGetMap = new Map<string, Promise<unknown>>();
const cachedGetMap = new Map<string, CachedGetEntry<unknown>>();
const MAX_CACHED_GET_KEYS = 200;

export async function coalescedCachedGet<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs = 15_000
): Promise<T> {
  const now = Date.now();
  const hit = cachedGetMap.get(key) as CachedGetEntry<T> | undefined;
  if (hit && hit.expiresAt > now) {
    return hit.value;
  }

  const pending = inFlightGetMap.get(key) as Promise<T> | undefined;
  if (pending) {
    return pending;
  }

  const run = (async () => {
    try {
      const value = await fetcher();
      if (value !== null && value !== undefined && ttlMs > 0) {
        if (cachedGetMap.size >= MAX_CACHED_GET_KEYS) {
          const oldest = cachedGetMap.keys().next().value;
          if (oldest) cachedGetMap.delete(oldest);
        }
        cachedGetMap.set(key, { value, expiresAt: Date.now() + ttlMs });
      }
      return value;
    } finally {
      inFlightGetMap.delete(key);
    }
  })();

  inFlightGetMap.set(key, run);
  return run;
}

export function invalidateCachedGet(keyPrefix?: string): void {
  if (!keyPrefix) {
    cachedGetMap.clear();
    inFlightGetMap.clear();
    return;
  }
  for (const key of cachedGetMap.keys()) {
    if (key.startsWith(keyPrefix)) cachedGetMap.delete(key);
  }
}

export function isOfflineOrGatewayFailure(resp?: Response | null, data?: any): boolean {
  if (isDeviceOffline()) return true;
  if (data && data.offline === true) return true;
  if (!resp) return true;
  const contentType = resp.headers?.get?.('content-type')?.toLowerCase() || '';
  if (contentType.includes('text/html')) {
    return true;
  }
  if (
    resp.status === 0 ||
    resp.status === 404 ||
    resp.status === 405 ||
    resp.status === 408 ||
    resp.status === 502 ||
    resp.status === 503 ||
    resp.status === 504
  ) {
    return true;
  }
  if (!resp.ok && (!data || typeof data.success !== 'boolean')) {
    return true;
  }
  return false;
}
