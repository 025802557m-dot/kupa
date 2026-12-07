// The phone app's offline helper (written into dist-web/sw.js by scripts/build-web.mjs).
// - Keeps a copy of the app (index.html, manifest, icons) so it opens without internet.
// - Serves the app from that copy first; only version.json always goes to the site, never stored.
// - A new version waits until the page asks for it ("לעדכן עכשיו" sends SKIP_WAITING). No automatic skipWaiting;
//   the browser's own rule still applies: once every window of the old version is closed, the next opening uses the new one.
// - Never touches IndexedDB: the family's data is not in these caches and is never read or deleted here.
/* eslint-disable no-restricted-globals */
const VERSION = "1.0.0";
const BUILD = "2b25ba7db6c1";
const PREFIX = 'kupa-';
const CACHE = `${PREFIX}${VERSION}-${BUILD}`;
const PRECACHE = ["./","index.html","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/icon-512-maskable.png","icons/apple-touch-icon.png"];
const INDEX = new URL('./index.html', self.location).href;
const VERSION_JSON = new URL('./version.json', self.location).pathname;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      // cache: 'reload' skips the browser's short-term copy, so the new version is really the new one.
      cache.addAll(PRECACHE.map((path) => new Request(new URL(path, self.location).href, { cache: 'reload' }))),
    ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Always ask the site; never stored, so "is there a new version?" is always a true answer.
  if (url.pathname === VERSION_JSON) {
    event.respondWith(fetch(req, { cache: 'no-store' }).catch(() => new Response('{}', { status: 503, headers: { 'Content-Type': 'application/json' } })));
    return;
  }

  // Opening the app (any address inside it): the stored copy first, the site only if there is none.
  if (req.mode === 'navigate') {
    event.respondWith(caches.open(CACHE).then((c) => c.match(INDEX)).then((hit) => hit || fetch(req)));
    return;
  }

  event.respondWith(caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true })).then((hit) => hit || fetch(req)));
});
