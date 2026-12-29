// NakilMola service worker: uygulama kabuğunu önbelleğe alır, API isteklerini her zaman ağdan yapar
const SURUM = 'nakilmola-v2';
const DOSYALAR = ['./', './index.html', './app.js', './manifest.json', './ikon-192.png', '../img/logo.svg',
  '../js/veri.js', '../js/planlayici.js', '../js/api.js', '../js/qrcode.js', '../js/ornek_tesisler.js', '../js/ornek_rapor.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(SURUM).then(c => c.addAll(DOSYALAR)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== SURUM).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || e.request.url.includes('/api/')) return;
  e.respondWith(fetch(e.request).then(r => { const k = r.clone(); caches.open(SURUM).then(c => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request)));
});
