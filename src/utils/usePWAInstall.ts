import { useEffect, useState } from 'react';
import { shouldRunCooldownTask } from './imageCacheHelpers';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let swRegistered = false;
let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(hasPrompt: boolean) => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    promptListeners.forEach((listener) => listener(true));
  });

  window.addEventListener('appinstalled', () => {
    globalDeferredPrompt = null;
    promptListeners.forEach((listener) => listener(false));
  });
}

let waitingRegistration: ServiceWorkerRegistration | null = null;
let updateAvailableState = false;
let userRequestedUpdate = false;
const updateListeners = new Set<(available: boolean) => void>();

function notifyUpdateListeners(available: boolean) {
  updateAvailableState = available;
  updateListeners.forEach((fn) => fn(available));
}

function attachRegistrationUpdateMonitor(reg: ServiceWorkerRegistration) {
  if (reg.waiting && navigator.serviceWorker.controller) {
    waitingRegistration = reg;
    notifyUpdateListeners(true);
  }

  reg.addEventListener('updatefound', () => {
    const newWorker = reg.installing;
    if (!newWorker) return;
    newWorker.addEventListener('statechange', () => {
      if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
        waitingRegistration = reg;
        notifyUpdateListeners(true);
      }
    });
  });
}

// Clean, non-invasive Service Worker initialization with silent update detection (production only)
export function initPWAServiceWorker() {
  if (typeof window === 'undefined' || swRegistered) return;
  swRegistered = true;

  if (!('serviceWorker' in navigator)) return;

  if (import.meta.env.DEV) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
    return;
  }

  const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);
  let reloadingOnControllerChange = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Only reload automatically when the user explicitly approved the update banner.
    if (!userRequestedUpdate || !hadControllerAtBoot || reloadingOnControllerChange) return;
    reloadingOnControllerChange = true;
    window.location.reload();
  });

  const registerWorker = () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        attachRegistrationUpdateMonitor(reg);
        // Silent periodic check every 15 minutes while online
        let lastSwCheckAt = Date.now();
        const SW_FOCUS_COOLDOWN_MS = 10 * 60 * 1000;
        window.setInterval(() => {
          if (navigator.onLine !== false) {
            lastSwCheckAt = Date.now();
            reg.update().catch(() => {});
          }
        }, 15 * 60 * 1000);
        // Check when returning to the app tab at most once every 10 minutes
        document.addEventListener('visibilitychange', () => {
          const now = Date.now();
          if (
            document.visibilityState === 'visible' &&
            navigator.onLine !== false &&
            shouldRunCooldownTask(lastSwCheckAt, now, SW_FOCUS_COOLDOWN_MS)
          ) {
            lastSwCheckAt = now;
            reg.update().catch(() => {});
          }
        });
      })
      .catch(() => {
        // Allow retry on next mount if initial attempt failed
        swRegistered = false;
      });
  };

  if (document.readyState === 'complete') {
    registerWorker();
  } else {
    window.addEventListener('load', registerWorker, { once: true });
  }
}

export function applyPendingPWAUpdate(): void {
  if (typeof window === 'undefined') return;
  userRequestedUpdate = true;
  const waiting = waitingRegistration?.waiting;
  if (waiting) {
    notifyUpdateListeners(false);
    waiting.postMessage({ type: 'SKIP_WAITING' });
    // Safety fallback if controllerchange does not fire within 1.5s
    window.setTimeout(() => {
      window.location.reload();
    }, 1500);
  } else {
    window.location.reload();
  }
}

export function usePWAUpdate() {
  const [updateAvailable, setUpdateAvailable] = useState<boolean>(updateAvailableState);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    initPWAServiceWorker();
    const listener = (available: boolean) => {
      setUpdateAvailable(available);
      if (available) setIsDismissed(false);
    };
    updateListeners.add(listener);
    if (updateAvailableState) {
      setUpdateAvailable(true);
    }
    return () => {
      updateListeners.delete(listener);
    };
  }, []);

  return {
    updateAvailable: updateAvailable && !isDismissed,
    applyUpdate: applyPendingPWAUpdate,
    dismissUpdate: () => setIsDismissed(true),
  };
}

/**
 * دالة إجبارية لتنظيف الكاش القديم وتحديث التطبيق لأحدث إصدار فوراً
 */
export async function forceAppUpdate() {
  try {
    if (typeof window !== 'undefined') {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        window.location.reload();
        return;
      }
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (const reg of registrations) {
          await reg.update().catch(() => {});
          await reg.unregister().catch(() => {});
        }
      }
      if ('caches' in window) {
        const cacheKeys = await caches.keys();
        await Promise.all(cacheKeys.map((key) => caches.delete(key)));
      }
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
}

export function usePWAInstall() {
  const [isInstallable, setIsInstallable] = useState<boolean>(() => Boolean(globalDeferredPrompt));
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    initPWAServiceWorker();

    const checkStandalone = () => {
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;
      setIsInstalled(standalone);
    };

    checkStandalone();

    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIOSDevice =
      /iphone|ipad|ipod/.test(userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setIsIOS(isIOSDevice);

    const listener = (hasPrompt: boolean) => {
      setIsInstallable(hasPrompt);
      if (!hasPrompt) {
        checkStandalone();
      }
    };

    promptListeners.add(listener);
    if (globalDeferredPrompt) {
      setIsInstallable(true);
    }

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleMediaChange = (e: MediaQueryListEvent) => {
      setIsInstalled(e.matches);
    };
    mediaQuery.addEventListener?.('change', handleMediaChange);

    return () => {
      promptListeners.delete(listener);
      mediaQuery.removeEventListener?.('change', handleMediaChange);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    if (!globalDeferredPrompt) return false;
    try {
      await globalDeferredPrompt.prompt();
      const { outcome } = await globalDeferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        globalDeferredPrompt = null;
        setIsInstallable(false);
        promptListeners.forEach((listener) => listener(false));
        return true;
      }
    } catch {
      // Ignore prompt failure
    }
    return false;
  };

  return {
    isInstallable,
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [justRestored, setJustRestored] = useState(false);

  useEffect(() => {
    let restoreTimer: ReturnType<typeof setTimeout> | null = null;
    let offlineConfirmTimer: ReturnType<typeof setTimeout> | null = null;
    let wasEverOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

    const clearOfflineTimer = () => {
      if (offlineConfirmTimer) {
        clearTimeout(offlineConfirmTimer);
        offlineConfirmTimer = null;
      }
    };

    const scheduleOfflineConfirmation = (delayMs = 200) => {
      clearOfflineTimer();
      offlineConfirmTimer = setTimeout(() => {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          wasEverOffline = true;
          setIsOnline(false);
          setJustRestored(false);
        }
      }, delayMs);
    };

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      wasEverOffline = true;
      setIsOnline(false);
    }

    const handleOnline = () => {
      clearOfflineTimer();
      setIsOnline(true);
      if (wasEverOffline) {
        wasEverOffline = false;
        setJustRestored(true);
        if (restoreTimer) clearTimeout(restoreTimer);
        restoreTimer = setTimeout(() => setJustRestored(false), 4000);
      }
    };

    const handleOffline = () => {
      scheduleOfflineConfirmation(150);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearOfflineTimer();
      if (restoreTimer) clearTimeout(restoreTimer);
    };
  }, []);

  return { isOnline, justRestored };
}
