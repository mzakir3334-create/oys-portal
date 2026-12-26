// portal/web/ogretmen – app_bag.js – Sürüm 0.6.0 – 26.12.2026 – Hazırlayan: mindinanio
// Okul bağlantısı: uygulama bütün okullar için ortaktır, hangi okula bağlanacağını idarenin verdiği bağlantıdan (karekod) öğrenir.
// Bağlantı: ogretmen/#u=<okuma ucu>&p=<portal ucu>&k=<öğretmen kodu>&a=<kişisel anahtar>&y=<enlem,boylam>
//   u zorunlu; p, k, a yalnız Ders talebi için ve üçü birlikte; y isteğe bağlı (gün doğumu ekranı).
// 0.2.0: u ile p aynıysa (portal ucu öğretmen okumasını da yapar) giriş karekoddaki anahtarla olur, kod istenmez (app_bagAnahtarli).
// Parça (#…) sunucuya gitmez. Uç yalnız Google Apps Script adresi olabilir: sahte bağlantı kodları başka siteye yollayamaz.

var APP_BAG_DEPO = 'ogr_bag', APP_BAG_GORULEN = 'ogr_bag_gorulen', APP_BAG_TALEP = 'ogr_talep', APP_BAG_CIKIS = 'ogr_bag_cikis';
// 0.3.0: okul ya da öğretmen değişince ve çıkışta sınav takvimi ile işaretler de silinir.
// 0.4.0: anket listesi de silinir.
// 0.5.0: veli bilgileri menü işareti de silinir.
// 0.5.1: hiç giriş yapılmamış anahtarsız kaydın yerine karekod sorusuz geçer; onaylanmayan bağlantı yeniden denenebilir.
// 0.6.0: yarım kalan tutanak ve anket taslağı; 1 gün durur, öğretmen değişince ve çıkışta silinir.
var APP_BAG_TASLAK = 'ogr_taslak', APP_BAG_TASLAK_MS = 24 * 3600 * 1000;
var APP_BAG_SINAV = ['ogr_sinav', 'ogr_sinav_isaret', 'ogr_anket', 'ogr_veli', 'ogr_isler', APP_BAG_TASLAK];
var APP_BAG_UC = /^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/;

function app_bagParca(metin) {
  var s = String(metin || ''), p = {}, i = s.indexOf('#');
  s.slice(i + 1).trim().split('&').forEach(function (x) {
    var j = x.indexOf('=');
    if (j > 0) { try { p[x.slice(0, j)] = decodeURIComponent(x.slice(j + 1)); } catch (e) { /* bozuk parça */ } }
  });
  if (!APP_BAG_UC.test(p.u || '')) return null;
  var b = { uc: p.u, portal: '', kod: '', anahtar: '', yer: null };
  if (APP_BAG_UC.test(p.p || '') && p.k && p.a) {
    b.portal = p.p; b.kod = p.k.trim().toUpperCase(); b.anahtar = p.a.replace(/[\s"',]/g, '');
  }
  var y = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(p.y || '');
  if (y) b.yer = [+y[1], +y[2]];
  return b;
}

// Portal ucuyla anahtarlı giriş mümkün mü? Değilse eski okuma ucu: okul kodu ve kişisel kod.
function app_bagAnahtarli(b) { return !!(b && b.portal && b.uc === b.portal); }

function app_bagOku(depo, anahtar) {
  try { return JSON.parse(depo.getItem(anahtar || APP_BAG_DEPO)) || null; } catch (e) { return null; }
}

function app_bagYaz(depo, anahtar, deger) {
  try { depo.setItem(anahtar, JSON.stringify(deger)); } catch (e) { /* depo yok */ }
}

// Kayıtlı bağlantı anahtarsız ve kodla da girilmemişse korunacak bir giriş yoktur.
function app_bagBos(depo, eski) {
  return !app_bagAnahtarli(eski) && !depo.getItem('ogr_okul') && !depo.getItem('ogr_kod');
}

// Yeni bağlantıyı kaydeder. Kayıtlı okuldan farklıysa sor() ile onay ister; okuma ucu ya da öğretmen değişirse eski giriş silinir.
function app_bagKaydet(depo, b, sor) {
  var eski = app_bagOku(depo);
  if (eski && JSON.stringify(eski) === JSON.stringify(b)) return eski;
  if (eski && !(app_bagAnahtarli(b) && app_bagBos(depo, eski)) && !sor()) return eski;
  if (eski && (eski.uc !== b.uc || (app_bagAnahtarli(b) && eski.kod !== b.kod))) {
    ['ogr_okul', 'ogr_kod', 'ogr_onbellek', 'ogr_jeton'].forEach(function (k) { try { depo.removeItem(k); } catch (e) { /* depo yok */ } });
  }
  [APP_BAG_TALEP, APP_BAG_CIKIS].concat(APP_BAG_SINAV).forEach(function (k) { try { depo.removeItem(k); } catch (e) { /* depo yok */ } });
  app_bagYaz(depo, APP_BAG_DEPO, b);
  return b;
}

// Açılış: adresteki bağlantı işlenir. iPhone'da ana ekran simgesi açılış adresini saklar; aynı bağlantı her açılışta yeniden
// gelir. Daha önce işlenmiş bağlantı bu yüzden atlanır: sonradan yenilenen anahtarı eskisi ezmez.
function app_bagBaslat(konum, gecmis, depo, sor, adresKalsin) {
  var b = String(konum.hash || '').length > 1 ? app_bagParca(konum.hash) : null, sonuc = app_bagOku(depo);
  // iPhone simgesi: bu cihazda bilerek kaldırılan bağlantı kendiliğinden geri gelmez.
  if (b && adresKalsin && !sonuc && app_bagOku(depo, APP_BAG_CIKIS) === JSON.stringify(b)) return null;
  // 0.6.0: kilit denemesi bitip silinen bağlantılar da simgeden geri gelmez (app_kilit.js).
  if (b && adresKalsin && !sonuc && (app_bagOku(depo, 'ogr_kilit_red') || []).indexOf(JSON.stringify(b)) >= 0) return null;
  if (b) {
    var gorulen = app_bagOku(depo, APP_BAG_GORULEN) || [], iz = JSON.stringify(b);
    // iPhone dışında bağlantı adresten silinir; yeniden geldiyse kullanıcı bilerek açmıştır.
    if (!sonuc || !adresKalsin || gorulen.indexOf(iz) < 0 || (app_bagAnahtarli(b) && app_bagBos(depo, sonuc))) {
      sonuc = app_bagKaydet(depo, b, sor);
      if (gorulen.indexOf(iz) < 0) app_bagYaz(depo, APP_BAG_GORULEN, gorulen.concat(iz).slice(-10));
    }
    if (!adresKalsin) { try { gecmis.replaceState(null, '', konum.pathname + konum.search); } catch (e) { /* eski tarayıcı */ } }
  }
  return sonuc;
}

// "Bu cihazdan çık": anahtarlı girişte bağlantı da silinir, yoksa uygulama kendiliğinden yeniden girerdi.
function app_bagSil(depo) {
  var b = app_bagOku(depo);
  if (b) app_bagYaz(depo, APP_BAG_CIKIS, JSON.stringify(b));
  [APP_BAG_DEPO, APP_BAG_TALEP].concat(APP_BAG_SINAV).forEach(function (k) { try { depo.removeItem(k); } catch (e) { /* depo yok */ } });
}

// Taslaklar: {kimlik: {t, d}}. Süresi geçen her okumada depodan da silinir.
function app_bagTaslaklar(depo, simdi) {
  var hepsi = app_bagOku(depo, APP_BAG_TASLAK) || {}, kalan = {}, degisti = false;
  Object.keys(hepsi).forEach(function (k) {
    var yas = simdi - (hepsi[k] && hepsi[k].t);
    if (yas >= 0 && yas < APP_BAG_TASLAK_MS) kalan[k] = hepsi[k]; else degisti = true;
  });
  if (degisti) app_bagTaslakKoy(depo, kalan);
  return kalan;
}
function app_bagTaslakKoy(depo, t) {
  if (Object.keys(t).length) app_bagYaz(depo, APP_BAG_TASLAK, t);
  else { try { depo.removeItem(APP_BAG_TASLAK); } catch (e) { /* depo yok */ } }
}
function app_bagTaslakOku(depo, kimlik, simdi) {
  var x = app_bagTaslaklar(depo, simdi || Date.now())[kimlik];
  return x ? x.d : null;
}
// deger boşsa (null) taslak silinir.
function app_bagTaslakYaz(depo, kimlik, deger, simdi) {
  simdi = simdi || Date.now();
  var t = app_bagTaslaklar(depo, simdi);
  if (deger) t[kimlik] = { t: simdi, d: deger }; else delete t[kimlik];
  app_bagTaslakKoy(depo, t);
}

function app_bagTalepAdres(b) {
  return '../talep.html#k=' + encodeURIComponent(b.kod) + '&a=' + encodeURIComponent(b.anahtar) + '&u=' + encodeURIComponent(b.portal);
}

// Talep dönemi açık mı? Portal ucuna sorulur; ulaşılamazsa son bilinen durum kalır. bitti(degisti)
function app_bagTalepSor(b, depo, getir, bitti) {
  if (!b || !b.portal) return;
  var eski = app_bagOku(depo, APP_BAG_TALEP) || { acik: false };
  getir(b.portal, { islem: 'talep', kod: b.kod, anahtar: b.anahtar }).then(function (y) {
    var acik = !!(y && y.ok && y.donemAcik);
    app_bagYaz(depo, APP_BAG_TALEP, { acik: acik });
    bitti(acik !== eski.acik);
  }, function () { /* çevrimdışı: son bilinen durum kalır */ });
}

function app_bagUca(url, govde) {
  // text/plain: Apps Script'e CORS ön isteği gönderilmez.
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(govde) })
    .then(function (r) { return r.json(); });
}

if (typeof module !== 'undefined') {
  module.exports = { app_bagParca: app_bagParca, app_bagOku: app_bagOku, app_bagKaydet: app_bagKaydet, app_bagBaslat: app_bagBaslat,
    app_bagAnahtarli: app_bagAnahtarli, app_bagSil: app_bagSil, app_bagTaslakOku: app_bagTaslakOku, app_bagTaslakYaz: app_bagTaslakYaz,
    app_bagTalepAdres: app_bagTalepAdres, app_bagTalepSor: app_bagTalepSor };
}
