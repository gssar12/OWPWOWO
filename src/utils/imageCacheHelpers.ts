const IMAGE_EXT_RE = /\.(?:jpe?g|png|webp|gif|svg|avif)$/i;
const STATIC_MEDIA_EXT_RE = /\.(?:jpe?g|png|webp|gif|svg|ico|avif|woff2?)$/i;

/**
 * Normalizes a request path (strips query/hash, ensures leading slash) for safe cache classification.
 */
export function normalizeAssetPathname(rawPath: string): string {
  if (!rawPath) return '/';
  const withoutQuery = rawPath.split('?')[0]?.split('#')[0] || '/';
  return withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
}

/**
 * Returns true when the request URL represents a Vite JS module wrapper rather than raw binary bytes.
 */
export function hasViteModuleQuery(rawUrl: string): boolean {
  const qIndex = rawUrl.indexOf('?');
  if (qIndex === -1) return false;
  const query = rawUrl.slice(qIndex + 1).split('#')[0] || '';
  if (!query) return false;
  return /(?:^|&)(?:import|raw|inline|worker|sharedworker|t|v)=?(?:$|&|[^&]*)/.test(query)
    && (
      /(?:^|&)(?:import|raw|inline|worker|sharedworker)(?:=|&|$)/.test(query) ||
      /(?:^|&)(?:t|v)=/.test(query)
    );
}

/**
 * Returns true for bundled or versioned image assets under /src/assets/images/ or /assets/
 * (excluding temporary /assets/aistudio/ uploads).
 */
export function isImmutableImageAssetPath(rawPath: string): boolean {
  const pathname = normalizeAssetPathname(rawPath).toLowerCase();
  if (pathname.startsWith('/assets/aistudio/')) return false;
  if (!IMAGE_EXT_RE.test(pathname)) return false;
  return pathname.startsWith('/src/assets/images/') || pathname.startsWith('/assets/');
}

/**
 * Returns true for static images, icons, and font files served directly (non-API, non-aistudio).
 */
export function isStaticMediaPath(rawPath: string): boolean {
  const pathname = normalizeAssetPathname(rawPath).toLowerCase();
  if (pathname.startsWith('/api/')) return false;
  if (pathname.startsWith('/assets/aistudio/')) return false;
  return STATIC_MEDIA_EXT_RE.test(pathname);
}

/**
 * Returns true for dev-server entry HTML and source modules that must never be cached across restarts.
 */
export function isNoStoreDevPath(rawPath: string): boolean {
  const pathname = normalizeAssetPathname(rawPath);
  if (isStaticMediaPath(pathname)) return false;
  return (
    pathname === '/' ||
    pathname === '/index.html' ||
    pathname === '/hmr-guard.js' ||
    pathname.startsWith('/src/') ||
    pathname.startsWith('/@vite/') ||
    pathname.endsWith('/_metadata.json')
  );
}

/**
 * Computes the appropriate Cache-Control header for the Vite dev middleware.
 * Static images get strong cache headers so navigating between tabs never re-downloads them.
 * Code modules use `no-cache, must-revalidate` (instead of `no-store`) so browsers always
 * revalidate against the server (never serving stale code) while reusing unchanged files via HTTP 304.
 */
export function getDevCacheControlHeader(rawUrl: string): string | null {
  const pathname = normalizeAssetPathname(rawUrl);
  if (hasViteModuleQuery(rawUrl)) {
    return 'no-cache, must-revalidate';
  }
  if (isImmutableImageAssetPath(pathname)) {
    return 'public, max-age=604800, immutable';
  }
  if (isStaticMediaPath(pathname)) {
    return 'public, max-age=86400';
  }
  if (isNoStoreDevPath(pathname)) {
    return 'no-cache, must-revalidate';
  }
  return null;
}

/**
 * Flattens priority groups of image URLs, removes empty/invalid entries, and preserves first-seen order.
 */
export function dedupeAndPrioritizeImageUrls(
  groups: ReadonlyArray<ReadonlyArray<string | null | undefined>>
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const group of groups) {
    for (const raw of group) {
      if (typeof raw !== 'string') continue;
      const clean = raw.trim();
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      result.push(clean);
    }
  }
  return result;
}

/**
 * Splits a list into sequential batches of bounded concurrency.
 */
export function partitionIntoBatches<T>(items: readonly T[], batchSize: number): T[][] {
  const size = Math.max(1, Math.floor(batchSize) || 1);
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    batches.push(items.slice(i, i + size));
  }
  return batches;
}

export interface NetworkConnectionHint {
  saveData?: boolean;
  effectiveType?: string;
}

/**
 * Returns false when the user enabled Data Saver or is on a very slow cellular link (2g / slow-2g),
 * so background preloading avoids wasting limited mobile bandwidth.
 */
export function shouldEagerlyPreloadAllImages(connection?: NetworkConnectionHint | null): boolean {
  if (!connection) return true;
  if (connection.saveData === true) return false;
  const eff = (connection.effectiveType || '').toLowerCase();
  if (eff === 'slow-2g' || eff === '2g') return false;
  return true;
}

/**
 * Returns true if the given cooldown interval has elapsed since the last background network check.
 */
export function shouldRunCooldownTask(
  lastRunAtMs: number,
  nowMs: number,
  cooldownMs: number
): boolean {
  if (!Number.isFinite(lastRunAtMs) || lastRunAtMs <= 0) return true;
  return nowMs - lastRunAtMs >= Math.max(0, cooldownMs);
}

/**
 * Weak-comparison matcher for HTTP If-None-Match headers (RFC 9110 §13.1.2).
 * Returns true if any tag in `ifNoneMatch` matches `currentEtag` or is `*`.
 */
export function matchesIfNoneMatch(
  ifNoneMatch: string | string[] | undefined,
  currentEtag: string
): boolean {
  if (!ifNoneMatch || !currentEtag) return false;
  const raw = Array.isArray(ifNoneMatch) ? ifNoneMatch.join(',') : ifNoneMatch;
  const normalize = (tag: string) => tag.trim().replace(/^W\//i, '');
  const target = normalize(currentEtag);
  if (!target) return false;
  return raw
    .split(',')
    .map((part) => part.trim())
    .some((part) => part === '*' || normalize(part) === target);
}

/**
 * Returns true for image caches that should be preserved across code-cache cleanups.
 */
export function isProtectedImageCacheName(cacheName: string): boolean {
  if (!cacheName) return false;
  return cacheName === 'ghorzah-images-cache' || /^ghorzah-images-cache-v\d+$/.test(cacheName);
}
