// Offline after first load: cache-first for the app shell (bump CACHE when files change).
const CACHE = 'naapbolo-v5';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/speech.js', 'js/parser.js', 'js/store.js',
  'js/validate.js', 'js/whatsapp.js', 'js/demo.js', 'js/ai.js', 'icon.svg', 'manifest.webmanifest',
  'fonts/baloo2.woff2', 'fonts/caveat.woff2', 'fonts/mukta-400.woff2', 'fonts/mukta-500.woff2',
  'fonts/mukta-600.woff2', 'fonts/mukta-700.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match('index.html'))),
  );
});
