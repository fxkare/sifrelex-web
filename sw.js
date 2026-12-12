// sifrelex çevrimdışı önbelleği. Uygulama dosyaları ilk açılışta saklanır;
// sonra internet olmadan da çalışır. Kasa burada değil, IndexedDB'de durur.
// SURUM, derle-web.cmd'nin dosyaların özetinden ürettiği değerdir: dosyalar
// değişince yeni önbellek kurulur, eskisi silinir.
const SURUM = '9dd3ed72ac27';
const ONBELLEK = 'sifrelex-' + SURUM;
const DOSYALAR = [
  './',
  'index.html',
  'app.js',
  'style.css',
  'sifrelex_web.js',
  'sifrelex_web_bg.wasm',
  'manifest.webmanifest',
  'simge-180.png',
  'simge-192.png',
  'simge-512.png',
  'simge-maskable-512.png',
  'favicon-32.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(ONBELLEK).then((c) => c.addAll(DOSYALAR.map((d) => new Request(d, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('sifrelex-') && k !== ONBELLEK).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Sayfa "güncellemeyi uygula" deyince bekleyen sürüm hemen devreye girer
self.addEventListener('message', (e) => {
  if (e.data === 'guncelle') self.skipWaiting();
});

// Önce önbellek: uygulama ağa hiç gitmeden açılır. Yalnız kendi dosyalarımız.
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(
    caches.open(ONBELLEK).then((c) =>
      c.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)),
    ),
  );
});
