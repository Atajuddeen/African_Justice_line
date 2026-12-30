const CACHE_NAME = 'justiceline-africa-offline-v1';
const OFFLINE_URLS = ['/', '/learn', '/child-protection', '/rights', '/about'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(OFFLINE_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.url.includes('/api/v1/')) return; // Never cache private API responses
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request).then((r) => r || caches.match('/learn')))
  );
});
