import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeAssetPathname,
  hasViteModuleQuery,
  isImmutableImageAssetPath,
  isStaticMediaPath,
  isNoStoreDevPath,
  getDevCacheControlHeader,
  matchesIfNoneMatch,
  isProtectedImageCacheName,
  dedupeAndPrioritizeImageUrls,
  partitionIntoBatches,
  shouldEagerlyPreloadAllImages,
  shouldRunCooldownTask,
} from '../src/utils/imageCacheHelpers.ts';

describe('Image Cache Helpers', () => {
  it('normalizes asset paths by removing query strings and hashes', () => {
    assert.equal(normalizeAssetPathname('src/assets/images/hero.jpg?v=1#top'), '/src/assets/images/hero.jpg');
    assert.equal(normalizeAssetPathname('/icon.svg'), '/icon.svg');
    assert.equal(normalizeAssetPathname(''), '/');
  });

  it('distinguishes raw image bytes from Vite module wrapper queries', () => {
    assert.equal(hasViteModuleQuery('/src/assets/images/hero.jpg'), false);
    assert.equal(hasViteModuleQuery('/src/assets/images/hero.jpg?import'), true);
    assert.equal(hasViteModuleQuery('/src/assets/images/hero.jpg?url&t=123'), true);
    assert.equal(hasViteModuleQuery('/src/assets/images/hero.jpg?t=999'), true);
    assert.equal(hasViteModuleQuery('/src/App.tsx?v=abc'), true);
  });

  it('classifies immutable bundled images and excludes temporary aistudio uploads', () => {
    assert.equal(isImmutableImageAssetPath('/src/assets/images/ghurza_dashboard_hero_4k.jpg'), true);
    assert.equal(isImmutableImageAssetPath('/assets/atelier_hero-abc123.jpg'), true);
    assert.equal(isImmutableImageAssetPath('/assets/aistudio/temp_photo.jpg'), false);
    assert.equal(isImmutableImageAssetPath('/src/App.tsx'), false);
    assert.equal(isImmutableImageAssetPath('/api/orders'), false);
  });

  it('classifies static media and keeps dev source modules no-store', () => {
    assert.equal(isStaticMediaPath('/icon.svg'), true);
    assert.equal(isStaticMediaPath('/pwa-192x192.png'), true);
    assert.equal(isStaticMediaPath('/src/assets/images/necktie_classic.jpg'), true);
    assert.equal(isStaticMediaPath('/api/logo.png'), false);
    assert.equal(isStaticMediaPath('/assets/aistudio/sample.png'), false);

    assert.equal(isNoStoreDevPath('/src/assets/images/atelier.jpg'), false);
    assert.equal(isNoStoreDevPath('/src/App.tsx'), true);
    assert.equal(isNoStoreDevPath('/index.html'), true);
    assert.equal(isNoStoreDevPath('/'), true);
  });

  it('returns strong Cache-Control for raw images and ETag-revalidated no-cache for code modules in dev', () => {
    assert.equal(
      getDevCacheControlHeader('/src/assets/images/ghurza_dashboard_hero_4k.jpg'),
      'public, max-age=604800, immutable'
    );
    assert.equal(
      getDevCacheControlHeader('/assets/hero-hash.webp'),
      'public, max-age=604800, immutable'
    );
    assert.equal(
      getDevCacheControlHeader('/icon.svg'),
      'public, max-age=86400'
    );
    assert.equal(
      getDevCacheControlHeader('/src/assets/images/hero.jpg?import'),
      'no-cache, must-revalidate'
    );
    assert.equal(
      getDevCacheControlHeader('/src/main.tsx'),
      'no-cache, must-revalidate'
    );
    assert.equal(
      getDevCacheControlHeader('/api/workshops'),
      null
    );
  });

  it('matches If-None-Match headers using RFC 9110 weak comparison', () => {
    assert.equal(matchesIfNoneMatch(undefined, 'W/"abc123"'), false);
    assert.equal(matchesIfNoneMatch('', 'W/"abc123"'), false);
    assert.equal(matchesIfNoneMatch('W/"abc123"', ''), false);
    assert.equal(matchesIfNoneMatch('W/"abc123"', 'W/"abc123"'), true);
    assert.equal(matchesIfNoneMatch('"abc123"', 'W/"abc123"'), true);
    assert.equal(matchesIfNoneMatch('W/"abc123"', '"abc123"'), true);
    assert.equal(matchesIfNoneMatch('"other", W/"abc123", "third"', 'W/"abc123"'), true);
    assert.equal(matchesIfNoneMatch('*', 'W/"abc123"'), true);
    assert.equal(matchesIfNoneMatch('W/"xyz999"', 'W/"abc123"'), false);
  });

  it('identifies protected image cache names so cleanup never wipes preloaded images', () => {
    assert.equal(isProtectedImageCacheName('ghorzah-images-cache-v6'), true);
    assert.equal(isProtectedImageCacheName('ghorzah-images-cache-v2'), true);
    assert.equal(isProtectedImageCacheName('ghorzah-images-cache'), true);
    assert.equal(isProtectedImageCacheName('ghorzah-static-v1'), false);
    assert.equal(isProtectedImageCacheName('workbox-precache-v2-https://example.com/'), false);
    assert.equal(isProtectedImageCacheName(''), false);
  });

  it('deduplicates and preserves priority ordering for image preload queues', () => {
    const ordered = dedupeAndPrioritizeImageUrls([
      ['/hero.jpg', ' /login.jpg ', '', null, '/hero.jpg'],
      ['/orders.jpg', '/login.jpg', undefined],
      ['/tie.jpg'],
    ]);
    assert.deepEqual(ordered, ['/hero.jpg', '/login.jpg', '/orders.jpg', '/tie.jpg']);
  });

  it('partitions image lists into safe fixed-size batches', () => {
    assert.deepEqual(partitionIntoBatches([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
    assert.deepEqual(partitionIntoBatches([1, 2], 0), [[1], [2]]);
    assert.deepEqual(partitionIntoBatches([], 3), []);
  });

  it('respects Data Saver and slow cellular connections when deciding eager preload', () => {
    assert.equal(shouldEagerlyPreloadAllImages(undefined), true);
    assert.equal(shouldEagerlyPreloadAllImages({ saveData: false, effectiveType: '4g' }), true);
    assert.equal(shouldEagerlyPreloadAllImages({ saveData: false, effectiveType: '3g' }), true);
    assert.equal(shouldEagerlyPreloadAllImages({ saveData: true, effectiveType: '4g' }), false);
    assert.equal(shouldEagerlyPreloadAllImages({ saveData: false, effectiveType: '2g' }), false);
    assert.equal(shouldEagerlyPreloadAllImages({ saveData: false, effectiveType: 'slow-2g' }), false);
  });

  it('gates repeated background network checks by cooldown interval', () => {
    assert.equal(shouldRunCooldownTask(0, 1000, 10_000), true);
    assert.equal(shouldRunCooldownTask(1000, 5000, 10_000), false);
    assert.equal(shouldRunCooldownTask(1000, 11_000, 10_000), true);
  });
});
