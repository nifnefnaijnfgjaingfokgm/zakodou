// Offline support. Files with a version stamp (?v=...) never change, so they come from the cache once kept.
// Everything else (the page, data files) is fetched fresh when online and kept, and the kept copy is used offline.
// Settings → Advanced → "Make available offline" keeps every lesson and the dictionary at once (offline.json).
// Only this site's own files are kept; sign-in and sync (other sites) always go to the network.
const CACHE = 'zakodou';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function fetchAndKeep(req) {
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') { const c = await caches.open(CACHE); c.put(req, res.clone()); }
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/tests/')) return;
  if (url.searchParams.has('v')) { e.respondWith(caches.match(req).then(hit => hit || fetchAndKeep(req))); return; }
  e.respondWith(fetchAndKeep(req).catch(async () => (await caches.match(req, { ignoreSearch: true }))
    || (req.mode === 'navigate' && await caches.match(new URL('./', self.registration.scope).href, { ignoreSearch: true }))
    || Response.error()));
});

// The page sends its version stamp: drop kept files from older versions.
self.addEventListener('message', e => {
  const v = e.data?.prune; if (!v) return;
  e.waitUntil(caches.open(CACHE).then(async c => {
    for (const k of await c.keys()) { const s = new URL(k.url).searchParams.get('v'); if (s && s !== v) await c.delete(k); }
  }));
});
