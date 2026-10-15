const CACHE_NAME = 'ai-plantgraphy-legacy-v9';
const CORE_ASSETS = [
  '/', '/plants', '/observations', '/review', '/upload', '/pending-local', '/settings',
  '/static/style.css?v=legacy-fixes-20261015',
  '/static/app.js?v=legacy-fixes-20261015',
  '/static/offline-drafts.js?v=legacy-fixes-20261015',
  '/static/upload-session.js?v=legacy-fixes-20261015',
  '/static/manifest.webmanifest', '/static/brand/ai-plantgraphy-icon.png',
  '/static/brand/ai-plantgraphy-header.jpg',
  '/static/icons/icon-192.png', '/static/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys
    .filter((key) => key !== CACHE_NAME && (key.startsWith('ai-plantgraphy-legacy-') || key === 'ai-plantgraphy-v8'))
    .map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'AI_PLANTGRAPHY_SW_STATUS') {
    event.source?.postMessage({type: 'AI_PLANTGRAPHY_SW_STATUS', version: CACHE_NAME, coreAssets: CORE_ASSETS});
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  // API responses and writes must reach the server; static Pages has its own worker.
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')
      || url.pathname.startsWith('/app/') || url.pathname.endsWith('service-worker.js')) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME).catch(() => null);
    try {
      const response = await fetch(request);
      if (response.ok && (request.mode === 'navigate' || url.pathname.startsWith('/static/') || url.pathname.startsWith('/media/'))) {
        await cache?.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch (error) {
      const cached = cache ? await cache.match(request).catch(() => null) : null;
      if (cached) {
        if (request.mode === 'navigate' && (cached.headers.get('Content-Type') || '').includes('text/html')) {
          const html = (await cached.text()).replace('<body', '<body data-offline-view="true"');
          return new Response(html, {headers: {'Content-Type': 'text/html; charset=utf-8'}});
        }
        return cached;
      }
      if (request.mode === 'navigate') {
        return new Response('<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>オフライン | AI Plantgraphy</title><h1>このページはまだ保存されていません</h1><p>PCの起動後に開き直してください。</p><a href="/upload">写真を追加する</a> / <a href="/pending-local">未送信を開く</a></html>', {headers: {'Content-Type': 'text/html; charset=utf-8'}});
      }
      return Response.error();
    }
  })());
});
