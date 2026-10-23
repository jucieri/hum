const CACHE = 'hum-shell-__CACHE_VERSION__';
const SHELL = '__PRECACHE__';
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((key) => key.startsWith('hum-shell-') && key !== CACHE)
              .map((key) => caches.delete(key)),
          ),
        ),
      self.clients.claim(),
    ]),
  );
});
self.addEventListener('fetch', (event) => {
  if (
    event.request.method !== 'GET' ||
    new URL(event.request.url).origin !== self.location.origin
  )
    return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(event.request, { ignoreSearch: true });
      if (cached) return cached;
      if (event.request.mode === 'navigate')
        return (await cache.match('./index.html')) ?? fetch(event.request);
      const response = await fetch(event.request);
      const audioRoot = new URL('./audio/', self.registration.scope).pathname;
      if (
        response.ok &&
        new URL(event.request.url).pathname.startsWith(audioRoot)
      ) {
        try {
          await cache.put(event.request, response.clone());
        } catch {
          /* A full cache must not interrupt an available recording. */
        }
      }
      return response;
    }),
  );
});
