import React, { Component, type ComponentType, type ErrorInfo, type ReactNode } from 'react';

const RELOAD_GUARD_KEY = 'ghorzah_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 10_000;
const DEV_HASH_RELOAD_AT_KEY = 'ghorzah_dev_hash_reload_at';
const DEV_HASH_RELOAD_TARGET_KEY = 'ghorzah_dev_hash_reload_target';

let bootServerId: string | null = null;
let bootServerDepsHash: string | null = null;
let lastSyncVerifiedAt = 0;
let inflightSyncPromise: Promise<boolean> | null = null;
let devSyncInitialized = false;

function reloadForNewDevHash(targetSignature: string): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  try {
    const lastReloadAt = Number(sessionStorage.getItem(DEV_HASH_RELOAD_AT_KEY) || '0');
    const lastTarget = sessionStorage.getItem(DEV_HASH_RELOAD_TARGET_KEY) || '';
    const now = Date.now();
    if (lastReloadAt && (now - lastReloadAt < 15_000 || lastTarget === targetSignature)) {
      return false;
    }
    sessionStorage.setItem(DEV_HASH_RELOAD_AT_KEY, String(now));
    sessionStorage.setItem(DEV_HASH_RELOAD_TARGET_KEY, targetSignature);
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

async function fetchServerDevMeta(): Promise<{ dev?: boolean; bootId?: string; viteDepsHash?: string | null } | null> {
  if (typeof window === 'undefined') return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? window.setTimeout(() => controller.abort(), 3000) : 0;

  try {
    const res = await fetch('/api/dev-boot-meta', {
      method: 'GET',
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
      signal: controller?.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as { dev?: boolean; bootId?: string; viteDepsHash?: string | null };
  } catch {
    return null;
  } finally {
    if (timeoutId) window.clearTimeout(timeoutId);
  }
}

/**
 * Captures the server bootId and Vite pre-bundled deps hash at page boot and verifies
 * on demand that the server has not restarted or rotated React's bundle since this tab loaded.
 * Returning false means a reload has been triggered to prevent split React instances.
 */
export async function ensureDevBundleSynced(): Promise<boolean> {
  if (!import.meta.env.DEV || typeof window === 'undefined') return true;

  const now = Date.now();
  if (bootServerId && now - lastSyncVerifiedAt < 1500) {
    return true;
  }

  if (inflightSyncPromise) {
    return inflightSyncPromise;
  }

  inflightSyncPromise = (async () => {
    const meta = await fetchServerDevMeta();
    if (!meta || !meta.dev) {
      return true;
    }

    const latestBootId = typeof meta.bootId === 'string' && meta.bootId ? meta.bootId : null;
    const latestDepsHash = typeof meta.viteDepsHash === 'string' && meta.viteDepsHash ? meta.viteDepsHash : null;

    if (!bootServerId && latestBootId) {
      bootServerId = latestBootId;
      bootServerDepsHash = latestDepsHash;
      lastSyncVerifiedAt = Date.now();
      return true;
    }

    const bootIdChanged = Boolean(bootServerId && latestBootId && latestBootId !== bootServerId);
    const depsHashChanged = Boolean(bootServerDepsHash && latestDepsHash && latestDepsHash !== bootServerDepsHash);

    if (bootIdChanged || depsHashChanged) {
      const targetSig = `${latestBootId || ''}:${latestDepsHash || ''}`;
      const reloading = reloadForNewDevHash(targetSig);
      if (reloading) {
        return false;
      }
      bootServerId = latestBootId ?? bootServerId;
      bootServerDepsHash = latestDepsHash ?? bootServerDepsHash;
    }

    lastSyncVerifiedAt = Date.now();
    return true;
  })().finally(() => {
    inflightSyncPromise = null;
  });

  return inflightSyncPromise;
}

export function initDevSyncMonitor(): void {
  if (!import.meta.env.DEV || typeof window === 'undefined' || devSyncInitialized) return;
  devSyncInitialized = true;
  try {
    if (typeof performance !== 'undefined' && typeof performance.setResourceTimingBufferSize === 'function') {
      performance.setResourceTimingBufferSize(1000);
    }
  } catch {
    // ignore
  }
  void ensureDevBundleSynced();
}

export function isDynamicImportError(err: unknown): boolean {
  const msg = String((err as Error)?.message || err || '').toLowerCase();
  const name = String((err as Error)?.name || '').toLowerCase();
  return (
    name.includes('chunkloaderror') ||
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('loading chunk') ||
    msg.includes('loading css chunk')
  );
}

export function isStaleReactChunkError(err: unknown): boolean {
  const msg = String((err as Error)?.message || err || '').toLowerCase();
  return (
    msg.includes('invalid hook call') ||
    msg.includes("cannot read properties of null (reading 'use") ||
    msg.includes('cannot read properties of null (reading "use')
  );
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function trySingleSafeReload(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  try {
    const lastReload = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    const now = Date.now();
    if (!lastReload || now - lastReload > RELOAD_COOLDOWN_MS) {
      sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
      window.location.reload();
      return true;
    }
  } catch {
    // ignore storage errors
  }
  return false;
}

/**
 * Background chunk pre-warming safe against Vite dev hash rotation.
 */
export async function preloadChunk(importer: () => Promise<unknown>): Promise<void> {
  try {
    const synced = await ensureDevBundleSynced();
    if (!synced) return;
    await importer();
  } catch {
    // Silent background pre-warm failure is harmless
  }
}

/**
 * Wraps React.lazy with Vite dev hash synchronization, automatic exponential retries,
 * and a loop-guarded reload if a stale/restarted server module chunk temporarily fails to fetch.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  maxRetries = 3
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    const synced = await ensureDevBundleSynced();
    if (!synced) {
      // Page is reloading to align React module version; suspend cleanly without loading stale module
      await waitMs(10_000);
    }

    let lastError: unknown;
    const delays = [300, 750, 1500];

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await importer();
      } catch (err) {
        lastError = err;
        if (!isDynamicImportError(err) || attempt === maxRetries) {
          break;
        }
        await waitMs(delays[attempt] ?? 1200);
      }
    }

    if (isDynamicImportError(lastError)) {
      const reloaded = trySingleSafeReload();
      if (reloaded) {
        // Give the browser time to finish reloading without flashing AppErrorBoundary
        await waitMs(5000);
      }
    }

    throw lastError;
  });
}

interface LazyChunkErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  resetKey?: string | number;
  asModalOverlay?: boolean;
  onDismiss?: () => void;
}

interface LazyChunkErrorBoundaryState {
  hasError: boolean;
  errorMsg: string;
}

export class LazyChunkErrorBoundary extends Component<
  LazyChunkErrorBoundaryProps,
  LazyChunkErrorBoundaryState
> {
  constructor(props: LazyChunkErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error: Error): LazyChunkErrorBoundaryState {
    return {
      hasError: true,
      errorMsg: error?.message || 'تعذر تحميل هذا القسم حالياً.',
    };
  }

  componentDidUpdate(prevProps: LazyChunkErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMsg: '' });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (isDynamicImportError(error) || isStaleReactChunkError(error)) {
      const reloaded = trySingleSafeReload();
      if (reloaded) return;
    }
    console.error('[LazyChunkErrorBoundary]:', error, info);
  }

  render() {
    if (this.state.hasError) {
      const isOfflineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
      const card = React.createElement(
        'div',
        {
          dir: 'rtl',
          className:
            'rounded-2xl border border-[#C9B99B] dark:border-[#334448] bg-[#F3EBD9] dark:bg-[#1D2B33] p-6 text-center space-y-3 max-w-md w-full mx-auto shadow-xl',
        },
        React.createElement(
          'p',
          { className: 'text-sm font-black text-stone-900 dark:text-white' },
          isOfflineNow
            ? 'هذا القسم غير محفوظ في الذاكرة المحلية بعد'
            : this.props.fallbackTitle || 'تعذر تحميل هذا القسم مؤقتاً'
        ),
        React.createElement(
          'p',
          { className: 'text-xs text-stone-600 dark:text-[#93A1AA] max-w-md mx-auto leading-relaxed' },
          isOfflineNow
            ? 'أنت الآن دون اتصال بالإنترنت ولم يتم فتح هذا القسم مسبقاً أثناء الاتصال. افتح القسم لمرة واحدة عند توفر الشبكة ليتم حفظه للعمل دائماً بدون نت.'
            : 'قد يكون السبب انقطاعاً مؤقتاً في الاتصال أو تحديثاً جارياً في الخادم. يمكنك إعادة المحاولة مباشرة دون فقدان جلستك.'
        ),
        React.createElement(
          'div',
          { className: 'flex flex-wrap items-center justify-center gap-2 pt-1' },
          React.createElement(
            'button',
            {
              type: 'button',
              onClick: () => this.setState({ hasError: false, errorMsg: '' }),
              className:
                'px-4 py-2 rounded-xl bg-[#143C42] hover:bg-[#1C4D54] text-white text-xs font-bold cursor-pointer transition-colors',
            },
            'إعادة المحاولة'
          ),
          React.createElement(
            'button',
            {
              type: 'button',
              onClick: () => window.location.reload(),
              className:
                'px-4 py-2 rounded-xl border border-stone-300 dark:border-[#3A525B] text-stone-700 dark:text-[#C5CDD2] text-xs font-bold cursor-pointer transition-colors',
            },
            'تحديث الصفحة'
          ),
          this.props.onDismiss
            ? React.createElement(
                'button',
                {
                  type: 'button',
                  onClick: () => {
                    this.setState({ hasError: false, errorMsg: '' });
                    this.props.onDismiss?.();
                  },
                  className:
                    'px-4 py-2 rounded-xl border border-stone-200 dark:border-[#304750] text-stone-500 dark:text-[#93A1AA] text-xs font-bold cursor-pointer transition-colors',
                },
                'إغلاق'
              )
            : null
        )
      );

      if (this.props.asModalOverlay) {
        return React.createElement(
          'div',
          {
            className: 'fixed inset-0 z-[130] bg-[#0A171D]/80 flex items-center justify-center p-4',
            role: 'alertdialog',
            'aria-modal': 'true',
          },
          card
        );
      }

      return card;
    }

    return this.props.children;
  }
}
