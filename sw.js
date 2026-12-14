/* sw.js — mise en cache de l'application pour un fonctionnement hors connexion.
   Seuls les fichiers de l'application sont mis en cache ; les appels à
   OpenFoodFacts passent directement par le réseau, leurs résultats étant
   déjà conservés côté application.                                         */
const CACHE = 'kcal-v2';
const SHELL = [
  './',
  'index.html',
  'css/app.css',
  'js/nutrition.js',
  'js/foods.js',
  'js/store.js',
  'js/off.js',
  'js/scanner.js',
  'js/ui.js',
  'js/app.js',
  'vendor/zxing-browser.min.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  /* Hors de l'application (API, images produits) : réseau seul. */
  if (url.origin !== self.location.origin) return;

  /* Le document : réseau d'abord, pour recevoir les mises à jour tout de
     suite, avec repli sur le cache quand la connexion manque. */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put('index.html', c)); return r; })
        .catch(() => caches.match('index.html'))
    );
    return;
  }

  /* Le reste : cache d'abord, puis rafraîchissement en arrière-plan. */
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((r) => {
        if (r && r.status === 200) {
          const c = r.clone();
          caches.open(CACHE).then((x) => x.put(req, c));
        }
        return r;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
