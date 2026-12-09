/* ClearPath kill-switch service worker (/tv/).
 * ClearPath Cinema was permanently removed. Older builds may still control
 * this scope with a cache-first worker. This script replaces that worker:
 * drop Cache Storage, unregister, network only. Do not register a new one.
 */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.registration.unregister();
      const windows = await self.clients.matchAll({ type: 'window' });
      await Promise.all(windows.map((client) => client.navigate('/')));
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
});
