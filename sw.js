/* Service worker: uygulama dosyalarını önbelleğe alır, internetsiz açılmayı sağlar.
   Güncelleme yayınlarken VERSION'ı artırın; eski önbellek silinir. Hava istekleri önbelleğe alınmaz. */
const VERSION = 'v5';
const CACHE = 'hayat-' + VERSION;
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/date.js', 'js/model.js', 'js/store.js', 'js/recur.js', 'js/slots.js', 'js/hedef.js',
  'js/parse-tr.js', 'js/secretary.js', 'js/sync.js', 'js/ics.js',
  'js/weather/provider.js', 'js/weather/mgm.js', 'js/weather/openmeteo.js',
  'js/ui/dom.js', 'js/ui/bugun.js', 'js/ui/hafta.js', 'js/ui/ay.js', 'js/ui/hedefler.js', 'js/ui/ekle.js', 'js/ui/hava.js', 'js/ui/ayarlar.js',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
];

// cache: 'reload' → HTTP önbelleğindeki (GitHub Pages 10 dk) eski dosyalar alınmasın
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('hayat-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Önce önbellek; yoksa ağ. Yalnızca aynı kaynaktaki GET istekleri.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).catch(() => caches.match('index.html')))
  );
});
