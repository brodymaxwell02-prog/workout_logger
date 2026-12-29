// Keeps a complete copy of the app on the phone so it opens without a connection.
// tools/web/finish.mjs fills in FILES: every file in this version, with its fingerprint.
const FILES = __FILES__;
const VERSION = '__VERSION__';
const BASE = '__BASE__';
const CACHE = `workout-logger-${VERSION}`;

const save = async (cache, [path, sha]) => {
  const res = await fetch(BASE + path, { cache: 'reload' });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  const hash = await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer());
  const hex = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
  // A half-updated website must not become the saved copy. The phone tries again next time.
  if (hex !== sha) throw new Error(`${path} is from another version`);
  await cache.put(BASE + path, res);
};

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const results = await Promise.allSettled(Object.entries(FILES).map((f) => save(cache, f)));
      const failed = results.find((r) => r.status === 'rejected');
      if (!failed) return;
      await caches.delete(CACHE);
      throw failed.reason;
    })(),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('workout-logger-') && key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'update') self.skipWaiting();
});

const pageFor = (path) => {
  const name = path.replace(/\/$/, '') || 'index';
  return [name, `${name}.html`].find((p) => p in FILES) ?? '+not-found.html';
};

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;
  const path = decodeURIComponent(url.pathname.slice(BASE.length));
  const file = e.request.mode === 'navigate' ? pageFor(path) : path;
  if (!(file in FILES)) return;
  e.respondWith(
    caches
      .open(CACHE)
      .then((c) => c.match(BASE + file))
      .then((hit) => hit ?? fetch(e.request)),
  );
});
