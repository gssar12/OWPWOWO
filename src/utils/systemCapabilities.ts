import { useEffect, useRef } from 'react';

/* ============================================================================
 * OS / PWA Native Capabilities for غُرزة
 *  - #2 App Badge API (urgent orders count on installed PWA icon)
 *  - #5 Screen Wake Lock API (keeps screen awake during measuring & tailoring)
 * ============================================================================ */

const WAKE_LOCK_PREF_KEY = 'ghorzah_wake_lock_enabled_v1';

interface NavigatorWithBadge {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
}

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

/**
 * Updates or clears the installed PWA icon badge count (#2).
 * Safely no-ops on browsers that do not support the Badging API.
 */
export function syncAppBadge(count: number): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as unknown as NavigatorWithBadge;
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  try {
    if (safeCount > 0 && typeof nav.setAppBadge === 'function') {
      nav.setAppBadge(safeCount).catch(() => {});
    } else if (typeof nav.clearAppBadge === 'function') {
      nav.clearAppBadge().catch(() => {});
    }
  } catch {
    // Gracefully ignore permission or unsupported context errors
  }
}

export function isWakeLockPreferenceEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = localStorage.getItem(WAKE_LOCK_PREF_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setWakeLockPreferenceEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(WAKE_LOCK_PREF_KEY, String(enabled));
    window.dispatchEvent(new CustomEvent('ghorzah:wakelock-pref', { detail: enabled }));
  } catch {
    // Ignore storage write errors
  }
}

export function isScreenWakeLockSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  return Boolean((navigator as unknown as NavigatorWithWakeLock).wakeLock?.request);
}

/**
 * Keeps the device screen awake automatically while `active` is true (#5),
 * e.g., during measurement entry, order wizards, or visual customization.
 * Re-acquires automatically when returning to the visible tab, and releases cleanly.
 */
export function useScreenWakeLock(active: boolean): void {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
    const nav = navigator as unknown as NavigatorWithWakeLock;
    if (!nav.wakeLock?.request) return;

    let cancelled = false;

    const releaseLock = async () => {
      const current = sentinelRef.current;
      sentinelRef.current = null;
      if (current && !current.released) {
        try {
          await current.release();
        } catch {
          // Ignore release failures
        }
      }
    };

    const requestLock = async () => {
      if (cancelled || !active || !isWakeLockPreferenceEnabled()) return;
      if (document.visibilityState !== 'visible') return;
      if (sentinelRef.current && !sentinelRef.current.released) return;
      try {
        const sentinel = await nav.wakeLock!.request('screen');
        if (cancelled) {
          sentinel.release().catch(() => {});
          return;
        }
        sentinelRef.current = sentinel;
        sentinel.addEventListener?.('release', () => {
          if (sentinelRef.current === sentinel) {
            sentinelRef.current = null;
          }
        });
      } catch {
        // Low-battery or permission policy may decline wake lock silently
      }
    };

    if (active && isWakeLockPreferenceEnabled()) {
      void requestLock();
    } else {
      void releaseLock();
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && active && isWakeLockPreferenceEnabled()) {
        void requestLock();
      } else if (document.visibilityState !== 'visible') {
        void releaseLock();
      }
    };

    const handlePrefChange = () => {
      if (active && isWakeLockPreferenceEnabled()) {
        void requestLock();
      } else {
        void releaseLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('ghorzah:wakelock-pref', handlePrefChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('ghorzah:wakelock-pref', handlePrefChange);
      void releaseLock();
    };
  }, [active]);
}
