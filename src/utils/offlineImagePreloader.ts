import { PANTS_CUT_STUDIO_PHOTOS } from '../data/pantsCutPhotos';
import { NECKTIE_STUDIO_PRESETS } from '../data/necktieOptions';
import atelierHeroBgImg from '../assets/images/ghurza_petrol_atelier_hero_1798299651870.jpg';
import ordersTailoringHeroImg from '../assets/images/ghurza_orders_craft_4k_1798299654514.jpg';
import clientsBespokeHeroImg from '../assets/images/ghurza_clients_salon_4k_1798299657188.jpg';
import fabricVaultHeroImg from '../assets/images/ghurza_fabric_vault_4k_1798299654348.jpg';
import fabricEmptyAtelierImg from '../assets/images/ghurza_empty_atelier_4k_1798351353380.jpg';
import accountingLedgerHeroImg from '../assets/images/ghurza_ledger_reports_4k_1798299660395.jpg';
import graduationCeremonyHeroImg from '../assets/images/ghurza_couture_graduation_4k_1798300840640.jpg';
import necktiesAtelierHeroImg from '../assets/images/ghurza_neckties_couture_4k_1798351348603.jpg';
import yalakVestHeroImg from '../assets/images/ghurza_couture_yalak_4k_1798300835426.jpg';
import luxuryAtelierEditorialImg from '../assets/images/ghurza_editorial_login_4k_1798299659856.jpg';
import coutureThobeImg from '../assets/images/ghurza_couture_thobe_4k_1798300837344.jpg';
import coutureSuitImg from '../assets/images/ghurza_couture_suit_4k_1798300838006.jpg';
import coutureShirtImg from '../assets/images/ghurza_couture_shirt_4k_1798300841273.jpg';
import couturePantsImg from '../assets/images/ghurza_couture_pants_4k_1798300839868.jpg';
import stageSewingImg from '../assets/images/ghurza_stage_sewing_4k_1798351353230.jpg';
import stageFittingImg from '../assets/images/ghurza_stage_fitting_4k_1798351344602.jpg';
import stageReadyImg from '../assets/images/ghurza_stage_ready_4k_1798351354552.jpg';
import posCashierBannerImg from '../assets/images/ghurza_pos_cashier_4k_1798351349738.jpg';
import {
  dedupeAndPrioritizeImageUrls,
  partitionIntoBatches,
  shouldEagerlyPreloadAllImages,
  type NetworkConnectionHint,
} from './imageCacheHelpers';

const IMAGE_CACHE_NAME = 'ghorzah-images-cache-v6';
const CRITICAL_BATCH_SIZE = 3;
const BACKGROUND_BATCH_SIZE = 3;

const CRITICAL_IMAGE_URLS: readonly string[] = [
  atelierHeroBgImg,
  coutureThobeImg,
  coutureSuitImg,
  fabricVaultHeroImg,
  clientsBespokeHeroImg,
  ordersTailoringHeroImg,
  luxuryAtelierEditorialImg,
];

const SECONDARY_BANNER_URLS: readonly string[] = [
  accountingLedgerHeroImg,
  yalakVestHeroImg,
  coutureShirtImg,
  couturePantsImg,
  graduationCeremonyHeroImg,
  necktiesAtelierHeroImg,
  fabricEmptyAtelierImg,
  stageSewingImg,
  stageFittingImg,
  stageReadyImg,
  posCashierBannerImg,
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
