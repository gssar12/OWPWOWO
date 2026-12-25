import { PANTS_CUT_STUDIO_PHOTOS } from '../data/pantsCutPhotos';
import { NECKTIE_STUDIO_PRESETS } from '../data/necktieOptions';
import atelierHeroBgImg from '../assets/images/atelier_hero_bg_v2_1798130219068.jpg';
import ordersTailoringHeroImg from '../assets/images/orders_tailoring_hero_v2_1798130217626.jpg';
import clientsBespokeHeroImg from '../assets/images/clients_bespoke_hero_v2_1798130214722.jpg';
import fabricVaultHeroImg from '../assets/images/fabric_vault_hero_1797713274244.jpg';
import fabricEmptyAtelierImg from '../assets/images/fabric_empty_atelier_1797713273428.jpg';
import accountingLedgerHeroImg from '../assets/images/accounting_ledger_hero_v2_1798130218132.jpg';
import graduationCeremonyHeroImg from '../assets/images/graduation_ceremony_hero_v2_1798130219384.jpg';
import necktiesAtelierHeroImg from '../assets/images/neckties_atelier_hero_1798038965884.jpg';
import yalakVestHeroImg from '../assets/images/yalak_vest_hero_v2_1798130219029.jpg';
import luxuryAtelierEditorialImg from '../assets/images/luxury_atelier_editorial_1796031003403.jpg';
import {
  dedupeAndPrioritizeImageUrls,
  partitionIntoBatches,
  shouldEagerlyPreloadAllImages,
  type NetworkConnectionHint,
} from './imageCacheHelpers';

const IMAGE_CACHE_NAME = 'ghorzah-images-cache-v2';
const CRITICAL_BATCH_SIZE = 3;
const BACKGROUND_BATCH_SIZE = 3;

const CRITICAL_IMAGE_URLS: readonly string[] = [
  atelierHeroBgImg,
  luxuryAtelierEditorialImg,
  ordersTailoringHeroImg,
  clientsBespokeHeroImg,
  fabricVaultHeroImg,
  fabricEmptyAtelierImg,
];

const SECONDARY_BANNER_URLS: readonly string[] = [
  accountingLedgerHeroImg,
  graduationCeremonyHeroImg,
  necktiesAtelierHeroImg,
  yalakVestHeroImg,
];

const STUDIO_AND_ICON_URLS: readonly string[] = [
  ...Object.values(PANTS_CUT_STUDIO_PHOTOS)
    .map((item) => item?.src)
    .filter((src): src is string => Boolean(src)),
  ...NECKTIE_STUDIO_PRESETS.map((item) => item.src),
  '/icon.svg',
  '/pwa-192x192.png',
];

// Ordered by user interaction priority: primary banners first, then section banners, then studio cards & icons
export const SYSTEM_OFFLINE_IMAGE_URLS: readonly string[] = dedupeAndPrioritizeImageUrls([
  CRITICAL_IMAGE_URLS,
  SECONDARY_BANNER_URLS,
  STUDIO_AND_ICON_URLS,
]);

// Pinned in-memory decoded images prevent eviction and eliminate re-decode flicker across tab switches
const decodedImages = new Map<string, HTMLImageElement>();
const inFlightDecodes = new Map<string, Promise<boolean>>();
const cachedStorageUrls = new Set<string>();

let preloadInitialized = false;
let warmupPromise: Promise<void> | null = null;

function isRasterOrVectorUrl(url: string): boolean {
  const clean = url.trim();
  return Boolean(clean) && !clean.startsWith('preset:');
}

/**
 * Checks whether an image URL is already loaded and decoded in memory for instant display.
 */
export function isImagePreloaded(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const img = decodedImages.get(url.trim());
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

/**
 * Returns a snapshot of current in-memory and Cache Storage preload progress.
 */
export function getImagePreloadSnapshot(): {
  total: number;
  decoded: number;
  cached: number;
} {
  return {
    total: SYSTEM_OFFLINE_IMAGE_URLS.length,
    decoded: decodedImages.size,
    cached: cachedStorageUrls.size,
  };
}

/**
 * Loads and decodes a single image into the pinned in-memory cache so re-mounting views
 * render it instantaneously without network re-fetching or decode flash.
 */
export function preloadAndDecodeImage(
  rawUrl: string,
  priority: 'high' | 'low' = 'low'
): Promise<boolean> {
  if (typeof window === 'undefined' || !isRasterOrVectorUrl(rawUrl)) {
    return Promise.resolve(false);
  }
  const url = rawUrl.trim();
  if (isImagePreloaded(url)) {
    return Promise.resolve(true);
  }
  const existingPromise = inFlightDecodes.get(url);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = new Promise<boolean>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    try {
      (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = priority;
    } catch {
      // Ignore unsupported fetchPriority property
    }

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      inFlightDecodes.delete(url);
      if (ok && img.naturalWidth > 0) {
        decodedImages.set(url, img);
      }
      resolve(ok);
    };

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(() => finish(true)).catch(() => finish(true));
      } else {
        finish(true);
      }
    };
    img.onerror = () => finish(false);
    img.src = url;
  });

  inFlightDecodes.set(url, promise);
  return promise;
}

async function persistUrlInCacheStorage(url: string, cache: Cache | null): Promise<boolean> {
  if (cachedStorageUrls.has(url)) return true;
  if (!cache || url.startsWith('data:') || url.startsWith('blob:')) return false;

  try {
    const existing = await cache.match(url);
    if (existing) {
      cachedStorageUrls.add(url);
      return true;
    }
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      // Use force-cache so this reuses the bytes just downloaded by preloadAndDecodeImage
      const response = await fetch(url, { cache: 'force-cache' });
      if (response.ok) {
        await cache.put(url, response.clone());
        cachedStorageUrls.add(url);
        return true;
      }
    }
  } catch {
    // Ignore cache API failures in restricted contexts
  }

  return false;
}

async function openImageCache(): Promise<Cache | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    return await window.caches.open(IMAGE_CACHE_NAME);
  } catch {
    return null;
  }
}

async function warmGroup(
  urls: readonly string[],
  batchSize: number,
  priority: 'high' | 'low',
  cache: Cache | null
): Promise<void> {
  const unique = dedupeAndPrioritizeImageUrls([urls]);
  const batches = partitionIntoBatches(unique, batchSize);
  for (const batch of batches) {
    await Promise.allSettled(
      batch.map(async (url) => {
        const decoded = await preloadAndDecodeImage(url, priority);
        if (decoded) {
          await persistUrlInCacheStorage(url, cache);
        }
      })
    );
  }
}

async function runImageWarmupPass(): Promise<void> {
  if (warmupPromise || typeof window === 'undefined') return;
  warmupPromise = (async () => {
    try {
      const cache = await openImageCache();
      const connection = (navigator as Navigator & { connection?: NetworkConnectionHint }).connection;
      if (!shouldEagerlyPreloadAllImages(connection)) {
        // Data-Saver / 2G mode: only warm the main hero banner and icon; other images load on demand and stay cached
        await warmGroup([atelierHeroBgImg, '/icon.svg'], 2, 'low', cache);
        return;
      }
      // Tier 1: Critical login & main navigation banners first
      await warmGroup(CRITICAL_IMAGE_URLS, CRITICAL_BATCH_SIZE, 'high', cache);
      // Tier 2: Secondary section hero banners
      await warmGroup(SECONDARY_BANNER_URLS, BACKGROUND_BATCH_SIZE, 'low', cache);
      // Tier 3: Pants & necktie studio cards + app icons
      await warmGroup(STUDIO_AND_ICON_URLS, BACKGROUND_BATCH_SIZE, 'low', cache);
    } finally {
      warmupPromise = null;
    }
  })();
  await warmupPromise;
}

/**
 * Preloads, decodes, and caches all built-in system images into BOTH memory
 * (pinned HTMLImageElement cache) and Cache Storage (`ghorzah-images-cache`)
 * so navigating across tabs never re-downloads or flashes images.
 */
export function preloadAllSystemImages(): void {
  if (typeof window === 'undefined' || preloadInitialized) return;
  preloadInitialized = true;

  const scheduleWarmup = () => {
    const startCriticalAndRest = () => {
      void runImageWarmupPass();
    };
    const idleApi = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    // Kick off shortly after initial paint so hero images and tab banners are ready immediately
    window.requestAnimationFrame(() => {
      if (typeof idleApi.requestIdleCallback === 'function') {
        idleApi.requestIdleCallback(startCriticalAndRest, { timeout: 600 });
      } else {
        window.setTimeout(startCriticalAndRest, 150);
      }
    });
  };

  if (document.readyState === 'interactive' || document.readyState === 'complete') {
    scheduleWarmup();
  } else {
    document.addEventListener('DOMContentLoaded', scheduleWarmup, { once: true });
  }

  // If the app initially opened offline, complete caching any remaining images once online
  window.addEventListener('online', () => {
    if (
      decodedImages.size < SYSTEM_OFFLINE_IMAGE_URLS.length ||
      cachedStorageUrls.size < SYSTEM_OFFLINE_IMAGE_URLS.length
    ) {
      void runImageWarmupPass();
    }
  });
}
