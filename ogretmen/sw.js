// portal/web/ogretmen – sw.js – Sürüm 0.31.0 – 26.12.2026 – Hazırlayan: mindinanio
// Çevrimdışı kopya; yalnız bu klasörün dosyaları.
// Önce ağ, olmazsa önbellek: internet varken her zaman en yeni arayüz gelir; yokken son görülen açılır.
// Okuma ucuna (başka adres) hiç dokunmaz, onun önbelleği uygulama içinde 12 saat kuralıyla yönetilir.
var APP_SW_AD = 'ogretmen-kabuk-v310';
var APP_SW_DOSYALAR = ['./', 'index.html', 'app.css', 'app.js', 'erisim.js', 'acilis.js', 'app_bag.js', 'app_kilit.js', 'app_sinav.js', 'app_anket.js', 'app_veli.js', 'app_egitim.js', 'app_kat.js', 'config.js', 'tutanak.html', 'app_tutanak.js', 'kilavuz.js', 'kilavuz.html', 'manifest.webmanifest', 'kazanim/index.json', 'ikon/logo.png', 'ikon/ikon-192.png',
  'fonts/baloo-latin.woff2', 'fonts/baloo-latin-ext.woff2'];
var APP_SW_YAVAS = 0; // ağ takıldıysa sonraki 20 sn dosyalar beklemeden kopyadan gelir
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(APP_SW_AD).then(function (c) { return Promise.all(APP_SW_DOSYALAR.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () {}); })); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== APP_SW_AD && x.indexOf('ogretmen-kabuk') === 0; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  var kopyadan = function () { return caches.match(r, { ignoreSearch: true }).then(function (m) { return m || (r.mode === 'navigate' ? caches.match('index.html') : undefined); }); };
  e.respondWith(new Promise(function (coz) {
    var bitti = false; function ver(x) { if (!bitti && x) { bitti = true; coz(x); } }
    fetch(r, { cache: 'no-cache' }).then(function (res) {
      if (bitti) return; // geç geldi: ekrandaki kopyayla karışmasın diye önbelleğe de yazılmaz
      if (res && res.ok) { var kopya = res.clone(); caches.open(APP_SW_AD).then(function (c) { c.put(r, kopya); }); }
      ver(res);
    }, function () { kopyadan().then(function (m) { return m || caches.match('index.html'); }).then(function (m) { ver(m || Response.error()); }); });
    setTimeout(function () { if (!bitti) kopyadan().then(function (m) { if (m && !bitti) { APP_SW_YAVAS = Date.now(); ver(m); } }); }, Date.now() - APP_SW_YAVAS < 20000 ? 150 : 3500);
  }));
});
