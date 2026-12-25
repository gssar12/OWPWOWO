// Same-origin GET /api/* offline JSON fallback for VitePWA / Workbox service worker
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith('/api/')) return;

  event.respondWith(
    fetch(request).catch(() => {
      return new Response(
        JSON.stringify({
          success: false,
          offline: true,
          error: 'أنت في وضع عدم الاتصال بالإنترنت. البيانات محفوظة محلياً.',
          timestamp: new Date().toISOString(),
        }),
        {
          status: 503,
          statusText: 'Service Unavailable',
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        }
      );
    })
  );
});
