// Ghorzah PWA Offline-First Service Worker
// Provides 100% offline functionality for workshops, orders, fabrics, and clients

const CACHE_VERSION = 'ghorzah-pwa-v3.5';
const STATIC_CACHE = `ghorzah-static-${CACHE_VERSION}`;
const RUNTIME_CACHE = `ghorzah-runtime-${CACHE_VERSION}`;
const IMAGE_CACHE = 'ghorzah-images-cache-v6';

function isSafeStaticResponse(request, url, response) {
  if (!response || response.status !== 200) return false;
  const ct = (response.headers.get('content-type') || '').toLowerCase();
  // Never cache or serve HTML responses for JS, CSS, image, or font requests
  if (
    request.destination === 'script' ||
    request.destination === 'style' ||
    request.destination === 'image' ||
    request.destination === 'font' ||
    /\.(?:js|mjs|cjs|ts|tsx|css|svg|png|jpg|jpeg|webp|ico|woff|woff2)$/i.test(url.pathname)
  ) {
    if (ct.includes('text/html')) {
      return false;
    }
  }
  return true;
}

// Core assets to pre-cache on service worker installation
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/apple-touch-icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png'
];

// Install Event: Precache core app shell assets immediately
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      // Use individual puts so a single failure (e.g. missing optional icon) doesn't abort the entire install
      return Promise.allSettled(
        PRECACHE_ASSETS.map(async (url) => {
          try {
            const response = await fetch(url, { cache: 'no-cache' });
            if (response.ok) {
              await cache.put(url, response);
            }
          } catch {
            // Silently continue if an asset isn't ready at install time
          }
        })
      );
    })
  );
});

// Activate Event: Clean up outdated caches while preserving image cache
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (
            cacheName !== STATIC_CACHE &&
            cacheName !== RUNTIME_CACHE &&
            cacheName !== IMAGE_CACHE &&
            !cacheName.startsWith('ghorzah-images-cache')
          ) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});

// Fetch Event: Offline-first strategies based on request type
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Ignore non-GET requests (cannot be cached via Cache API)
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);

  // Never intercept Vite dev server / HMR / source code modules (allow raw images under /src/assets/images/)
  const isRawImagePath = /\.(?:jpe?g|png|webp|gif|svg|ico|avif)$/i.test(url.pathname);
  if (
    url.pathname.startsWith('/__vite_ping') ||
    url.pathname.startsWith('/@vite/') ||
    url.pathname.startsWith('/@react-refresh') ||
    (url.pathname.startsWith('/src/') && !isRawImagePath) ||
    url.pathname.startsWith('/node_modules/') ||
    url.pathname.includes('/.vite/')
  ) {
    return;
  }

  // Strategy 1: HTML Navigation Requests (App Shell fallback)
  // Try network first with a 2.5-second timeout; if offline or fails, return cached index.html immediately!
  if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      (async () => {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 2500);

          const networkResponse = await fetch(request, { signal: controller.signal });
          clearTimeout(timeoutId);

          if (networkResponse && networkResponse.status === 200) {
            const cache = await caches.open(STATIC_CACHE);
            cache.put('/index.html', networkResponse.clone()).catch(() => {});
            cache.put('/', networkResponse.clone()).catch(() => {});
            return networkResponse;
          }
        } catch {
          // Network failed or timed out — device is offline!
        }

        // Return cached App Shell (ignoring search params like ?source=pwa)
        const cachedHtml =
          (await caches.match(request, { ignoreSearch: true })) ||
          (await caches.match('/index.html', { ignoreSearch: true })) ||
          (await caches.match('/', { ignoreSearch: true }));
        if (cachedHtml) {
          return cachedHtml;
        }

        // Fallback minimal offline page if cache somehow empty
        return new Response(
          `<!doctype html>
          <html lang="ar" dir="rtl">
            <head>
              <meta charset="UTF-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>غرزة — وضع عدم الاتصال</title>
              <style>
                body { font-family: system-ui, sans-serif; background: #FAF7F2; color: #0F1E36; text-align: center; padding: 40px 20px; }
                .card { max-width: 420px; margin: 40px auto; background: white; padding: 24px; border-radius: 20px; box-shadow: 0 10px 25px rgba(0,0,0,0.05); }
                h1 { font-size: 20px; margin-bottom: 8px; color: #0F1E36; }
                p { font-size: 14px; color: #64748B; line-height: 1.6; }
                button { background: #0F1E36; color: #F59E0B; border: none; padding: 12px 24px; border-radius: 12px; font-weight: bold; cursor: pointer; margin-top: 16px; }
              </style>
            </head>
            <body>
              <div class="card">
                <h1>أنت في وضع عدم الاتصال (Offline)</h1>
                <p>تطبيق «غرزة» يعمل محلياً. يرجى إعادة تحميل التطبيق مرة واحدة أثناء الاتصال بالإنترنت لتثبيت كافة الملفات محلياً.</p>
                <button onclick="window.location.reload()">إعادة المحاولة</button>
              </div>
            </body>
          </html>`,
          { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      })()
    );
    return;
  }

  // Strategy 2: API Endpoints (/api/*)
  // Network first; if offline, return structured offline response so UI doesn't crash with TypeError
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          return new Response(
            JSON.stringify({
              success: false,
              offline: true,
              error: 'أنت في وضع عدم الاتصال بالإنترنت. البيانات محفوظة محلياً.',
              timestamp: new Date().toISOString()
            }),
            {
              status: 200,
              headers: { 'Content-Type': 'application/json' }
            }
          );
        }
      })()
    );
    return;
  }

  // Strategy 2.5: Image Assets (Cache-First via shared ghorzah-images-cache)
  // Once cached, images are served instantly with ZERO redundant background network requests.
  const isImageAsset =
    request.destination === 'image' ||
    /\.(?:png|jpe?g|webp|gif|svg|ico|avif)$/i.test(url.pathname);

  if (isImageAsset && !url.pathname.startsWith('/api/')) {
    event.respondWith(
      (async () => {
        const rawCached = await caches.match(request);
        if (rawCached && isSafeStaticResponse(request, url, rawCached)) {
          return rawCached;
        }
        if (rawCached) {
          caches.open(IMAGE_CACHE).then((cache) => cache.delete(request)).catch(() => {});
        }
        try {
          const networkResponse = await fetch(request);
          if (isSafeStaticResponse(request, url, networkResponse)) {
            const cache = await caches.open(IMAGE_CACHE);
            cache.put(request, networkResponse.clone()).catch(() => {});
          }
          return networkResponse;
        } catch {
          const fallbackIcon = await caches.match('/icon.svg');
          if (fallbackIcon) return fallbackIcon;
          return Response.error();
        }
      })()
    );
    return;
  }

  // Strategy 3: Static Assets (Scripts, Styles, Fonts, JSON)
  // Stale-While-Revalidate: Return cached response immediately for lightning speed,
  // while updating the cache in the background when network is available.
  const isStaticAsset =
    request.destination === 'script' ||
    request.destination === 'style' ||
    request.destination === 'font' ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.ts') ||
    url.pathname.endsWith('.tsx') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.woff') ||
    url.pathname.endsWith('.woff2') ||
    url.pathname.endsWith('.webmanifest') ||
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com');

  if (isStaticAsset) {
    event.respondWith(
      (async () => {
        const rawCached = await caches.match(request);
        const cachedResponse =
          rawCached && isSafeStaticResponse(request, url, rawCached) ? rawCached : null;

        // Purge poisoned cache entry (e.g. text/html cached under a .js/.css URL)
        if (rawCached && !cachedResponse) {
          caches.open(RUNTIME_CACHE).then((cache) => cache.delete(request)).catch(() => {});
        }

        // Fetch from network to update cache in background (or serve if not in cache)
        const fetchPromise = fetch(request)
          .then(async (networkResponse) => {
            if (isSafeStaticResponse(request, url, networkResponse)) {
              const cache = await caches.open(RUNTIME_CACHE);
              cache.put(request, networkResponse.clone()).catch(() => {});
            }
            return networkResponse;
          })
          .catch(() => {
            // When offline, network fails quietly
            return null;
          });

        // If we have a valid cached version, return it immediately!
        if (cachedResponse) {
          return cachedResponse;
        }

        // If not in cache, await network
        const networkResponse = await fetchPromise;
        if (networkResponse) {
          return networkResponse;
        }

        // Graceful empty CSS when offline so system Arabic fonts take over cleanly without console 408 noise
        if (url.hostname.includes('fonts.googleapis.com') || request.destination === 'style') {
          return new Response('', {
            status: 200,
            headers: { 'Content-Type': 'text/css; charset=utf-8' }
          });
        }

        return Response.error();
      })()
    );
    return;
  }

  // Default: Network with Cache Fallback
  event.respondWith(
    caches.match(request).then((cached) => {
      return (
        cached ||
        fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              const responseToCache = response.clone();
              caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, responseToCache));
            }
            return response;
          })
          .catch(() => cached || new Response('', { status: 503 }))
      );
    })
  );
});

// Support for messaging (e.g. skipWaiting trigger from frontend)
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
