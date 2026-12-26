// portal/web/ogretmen – app_sinav.js – Sürüm 0.2.0 – 26.12.2026 – Hazırlayan: mindinanio
// Sınavlar (menüde Tutanak'ın altında): takvimi herkes görür; gözetmen sınav saati gelince girmeyenlere dokunur.
// Öğrenci adları telefonda saklanmaz (yalnız bellekte); saklanan: takvim, kendi sınavları ve işaretlenen okul numaraları.
// 0.2.0: sınavlar Takvim'de, bugünkü gözetmenlik ve bildirilmemiş sınav ana ekranda görünür.

var APP_SINAV_DEPO = 'ogr_sinav', APP_SINAV_ISARET = 'ogr_sinav_isaret';
var APP_SINAV_HATA = {
  giris: 'Bağlantın geçersiz. Okul yönetiminden yeni karekod iste.', kapali: 'Sınav yayını kapatıldı.',
  yetki: 'Bu sınavın gözetmeni sen görünmüyorsun. Okul yönetimine başvur.', erken: 'Sınav henüz başlamadı.',
  yabanci: 'Listedeki bir öğrenci artık bu şubede değil. Listeyi yeniden aç.'
};

function app_sinavBasladi(s, simdi) {
  return new Date(s.tarih + 'T' + (s.bas || '00:00') + ':00').getTime() <= (simdi || Date.now());
}

function app_sinavTur(t) { return { yazili: 'Yazılı', uygulama: 'Uygulama' }[t] || String(t || ''); }

// Uygulama takvimine gidecek kayıtlar. Gözetmeni olduğu sınav genel satırla birleşir, iki kez görünmez.
function app_sinavOlaylar(veri) {
  if (!veri || !veri.yayinda) return [];
  var ayni = function (a, b) { return a.tarih === b.tarih && String(a.saat) === String(b.saat) && a.ders === b.ders; };
  var kayit = function (s, ad, sinif, benim) {
    return { bas: s.tarih, bit: s.tarih, k: 'sinav', ad: ad, benim: !!benim,
      alt: [benim ? 'Gözetmensin: ' + benim.sube : '', s.bas, s.saat + '. ders', app_sinavTur(s.tur)].filter(Boolean).join(' · '),
      x: { saat: s.bas, ders: s.ders, sinif: sinif } };
  };
  var takvim = veri.takvim || [], benim = veri.benim || [];
  return takvim.map(function (s) {
    var sinif = s.siniflar.join(', ') + '. sınıflar';
    return kayit(s, s.ders + ' · ' + sinif, sinif, benim.filter(function (b) { return ayni(b, s); })[0]);
  }).concat(benim.filter(function (b) { return !takvim.some(function (s) { return ayni(b, s); }); })
    .map(function (b) { return kayit(b, b.ders + ' · ' + b.sube, b.sube, b); }));
}

// Bugün gözetmeni olduğu, bildirimi yapılmamış sınavlar (ana ekranın üst satırı).
function app_sinavBugun(veri, bugun) {
  return ((veri && veri.yayinda && veri.benim) || []).filter(function (s) { return s.tarih === bugun && !s.bildirim; });
}

// Son 7 günden bildirimi eksik kalanlar (Bekleyen işlerin); daha eskisi yalnız Sınavlar'da görünür.
function app_sinavGeciken(veri, bugun) {
  var ilk = new Date(new Date(bugun + 'T12:00:00Z').getTime() - 7 * 864e5).toISOString().slice(0, 10);
  return ((veri && veri.yayinda && veri.benim) || []).filter(function (s) { return s.tarih >= ilk && s.tarih < bugun && !s.bildirim; });
}

// Menüdeki sayı: saati gelmiş, henüz bildirilmemiş kendi sınavları.
function app_sinavBekleyen(veri, simdi) {
  return ((veri && veri.benim) || []).filter(function (s) { return !s.bildirim && app_sinavBasladi(s, simdi); }).length;
}

// Telefonda saklanacak biçim: öğrenci listesi atılır.
function app_sinavSaklanacak(y) {
  return { yayinda: !!y.yayinda, takvim: y.takvim || [], benim: (y.benim || []).map(function (s) {
    var k = {};
    Object.keys(s).forEach(function (a) { if (a !== 'ogrenciler') k[a] = s[a]; });
    return k;
  }) };
}

// h: {bag(), dtGoster(baslik, html), dtAcik(), esc, tarih(yyyy-MM-dd) → metin, bildir(metin), menuYenile()}
function app_sinavKur(h) {
  var liste = {}, acikId = null, son = 0, BASLIK = 'Sınavlar';
  var oku = function (k) { return app_bagOku(localStorage, k); };
  var yaz = function (k, v) { app_bagYaz(localStorage, k, v); };
  var veri = function () { return oku(APP_SINAV_DEPO); };

  function sor(bitti, zorla) {
    var b = h.bag();
    if (!b || !b.portal || (!zorla && Date.now() - son < 60000)) return;
    son = Date.now();
    app_bagUca(b.portal, { islem: 'sinav', alt: 'liste', ogretmen: b.kod, anahtar: b.anahtar }).then(function (y) {
      if (!y || !y.ok) return;
      liste = {};
      (y.benim || []).forEach(function (s) { if (s.ogrenciler) liste[s.id] = s.ogrenciler; });
      yaz(APP_SINAV_DEPO, app_sinavSaklanacak(y));
      bitti();
    }, function () { son = 0; }); // çevrimdışı: son bilinen takvim kalır
  }

  function satir(s, benim) {
    var acik = benim && app_sinavBasladi(s), d = !benim ? '' : s.bildirim ? 'Bildirildi' : acik ? 'Listeyi aç' : 'Gözetmensin';
    var ad = benim ? s.sube + ' ' + s.ders : s.ders + ' · ' + s.siniflar.join(', ') + '. sınıflar';
    return '<div class="rw"' + (acik ? ' role="button" tabindex="0" data-sinav="ac:' + h.esc(s.id) + '" style="cursor:pointer"' : '')
      + '><div class="a"><b>' + h.esc(ad) + '</b><span class="s">' + h.esc((s.bas ? s.bas + ' · ' : '') + s.saat + '. ders · ' + app_sinavTur(s.tur)) + '</span></div>'
      + (d ? '<span class="ekd">' + d + '</span>' : '') + '</div>';
  }

  function gunlu(a, benim) {
    var gun = '';
    return a.map(function (s) {
      var baslik = s.tarih === gun ? '' : '<div class="dsub" style="margin-top:14px">' + h.esc(h.tarih(s.tarih)) + '</div>';
      gun = s.tarih;
      return baslik + '<div class="rows">' + satir(s, benim) + '</div>';
    }).join('');
  }

  function takvimCiz() {
    var v = veri() || {}, benim = v.benim || [], t = v.takvim || [], m = '';
    acikId = null;
    if (benim.length) m += '<h4 class="ekq">Gözetmen olduğun sınavlar</h4><p class="dmt">Sınav başlayınca listeyi açıp girmeyen öğrencileri işaretle.</p>' + gunlu(benim, true);
    m += t.length ? '<h4 class="ekq">Sınav takvimi</h4>' + gunlu(t, false) : '<p class="dmt">Yayınlanmış sınav takvimi yok.</p>';
    h.dtGoster(BASLIK, m);
  }

  // İşaretler: telefonda kalan taslak; yoksa sunucudaki durum.
  function isaretler(s) {
    var t = (oku(APP_SINAV_ISARET) || {})[s.id], m = {};
    if (t) t.forEach(function (n) { m[n] = true; });
    (liste[s.id] || []).forEach(function (o) { if (o.kilit || (!t && o.girmedi)) m[o.no] = true; });
    return m;
  }

  function isaretYaz(id, nolar) {
    var t = oku(APP_SINAV_ISARET) || {};
    if (nolar) t[id] = nolar; else delete t[id];
    yaz(APP_SINAV_ISARET, t);
  }

  function sinavBul(id) { return ((veri() || {}).benim || []).filter(function (x) { return x.id === id; })[0]; }

  function listeCiz() {
    var s = sinavBul(acikId);
    if (!s || !app_sinavBasladi(s)) return takvimCiz();
    var og = liste[s.id];
    var bas = '<div class="dbig d" style="font-size:26px;line-height:1.15">' + h.esc(s.sube + ' ' + s.ders) + '</div><div class="dsub">'
      + h.esc(h.tarih(s.tarih) + (s.bas ? ' · ' + s.bas : '') + (og ? ' · mevcut ' + og.length : '')) + '</div>';
    if (!og) {
      return h.dtGoster(BASLIK, bas + '<p class="dmt">' + (navigator.onLine === false ? 'Öğrenci listesi için internet bağlantısı gerekir. İşaretlerin saklanır.' : 'Liste yükleniyor…')
        + '</p><button class="fin" type="button" data-sinav="ac:' + h.esc(s.id) + '">Yeniden dene</button>');
    }
    var m = isaretler(s), n = og.filter(function (o) { return m[o.no]; }).length;
    var ayni = !!s.bildirim && og.every(function (o) { return !!m[o.no] === !!o.girmedi; });
    var eski = h.govde(), kay = eski ? eski.scrollTop : 0;
    h.dtGoster(BASLIK, bas + '<p class="dmt">Yalnız sınava girmeyen öğrencilere dokun.</p>'
      + (s.bildirim ? '<p class="dmt"><b>' + h.esc(s.bildirim.zaman.slice(11)) + '</b> itibarıyla bildirdin. Yanlış varsa düzeltip yeniden gönderebilirsin.</p>' : '')
      + og.map(function (o) {
        return '<button type="button" class="eks eko" data-sinav="ogr:' + h.esc(o.no) + '" aria-pressed="' + !!m[o.no] + '"' + (o.kilit ? ' disabled' : '') + '><b>'
          + h.esc(o.no) + '</b><span>' + h.esc(o.ad) + '</span><i>' + (o.kilit ? 'İdare işledi' : m[o.no] ? 'Girmedi' : '') + '</i></button>';
      }).join('')
      + '<button class="fin" type="button" style="margin-top:18px" data-sinav="gonder"' + (ayni ? ' disabled' : '') + '>'
      + (ayni ? 'Bildirildi' : n ? n + ' öğrenciyi girmedi olarak bildir' : 'Herkes girdi olarak bildir') + '</button>');
    var yeni = h.govde();
    if (yeni) yeni.scrollTop = kay;
  }

  function ac(id) {
    acikId = id;
    listeCiz();
    if (!liste[id]) sor(function () { if (acikId === id && h.dtAcik()) listeCiz(); }, true);
  }

  var mesgul = false;
  function gonder() {
    var s = sinavBul(acikId), b = h.bag();
    if (mesgul || !s || !liste[s.id]) return;
    var m = isaretler(s), nolar = liste[s.id].filter(function (o) { return m[o.no]; }).map(function (o) { return o.no; });
    isaretYaz(s.id, nolar);
    mesgul = true;
    app_bagUca(b.portal, { islem: 'sinav', alt: 'gonder', ogretmen: b.kod, anahtar: b.anahtar, id: s.id, girmeyen: nolar }).then(function (y) {
      mesgul = false;
      if (!y || !y.ok) { h.bildir((y && APP_SINAV_HATA[y.hata]) || 'Gönderilemedi, biraz sonra yeniden dene. İşaretlerin saklandı.'); return; }
      var v = veri();
      v.benim.forEach(function (x) { if (x.id === s.id) x.bildirim = { zaman: y.zaman, sayi: y.sayi }; });
      yaz(APP_SINAV_DEPO, v);
      liste[s.id].forEach(function (o) { o.girmedi = nolar.indexOf(o.no) >= 0; });
      isaretYaz(s.id, null);
      h.menuYenile();
      if (h.dtAcik()) takvimCiz();
      h.bildir(y.sayi ? y.sayi + ' öğrenci bildirildi.' : 'Herkes girdi olarak bildirildi.');
    }, function () {
      mesgul = false;
      h.bildir('İnternet yok. İşaretlerin telefonda saklandı; bağlanınca yeniden gönder.');
    });
  }

  return {
    menu: function () {
      var v = veri();
      if (!h.bag() || !h.bag().portal || !v || !v.yayinda) return '';
      var n = app_sinavBekleyen(v);
      return '<button type="button" data-sinav="menu"><svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13l2 2 4-4"/></svg>Sınavlar'
        + (n ? '<span class="ekn" aria-label="' + n + ' bildirim bekliyor">' + n + '</span>' : '') + '</button>';
    },
    sor: function () { sor(h.menuYenile); },
    olaylar: function () { return app_sinavOlaylar(veri()); },
    bugun: function (gun) { return app_sinavBugun(veri(), gun); },
    geciken: function (gun) { return app_sinavGeciken(veri(), gun); },
    tikla: function (deger) {
      var k = deger.slice(0, deger.indexOf(':') < 0 ? deger.length : deger.indexOf(':')), p = deger.slice(k.length + 1);
      if (k === 'menu') {
        takvimCiz();
        sor(function () { if (!acikId && h.dtAcik()) takvimCiz(); }, true);
      }
      if (k === 'ac') ac(p);
      if (k === 'ogr') {
        var s = sinavBul(acikId); if (!s) return;
        var m = isaretler(s);
        if (m[p]) delete m[p]; else m[p] = true;
        isaretYaz(s.id, Object.keys(m));
        listeCiz();
      }
      if (k === 'gonder') gonder();
    }
  };
}

if (typeof module !== 'undefined') {
  module.exports = { app_sinavBasladi: app_sinavBasladi, app_sinavBekleyen: app_sinavBekleyen, app_sinavSaklanacak: app_sinavSaklanacak,
    app_sinavOlaylar: app_sinavOlaylar, app_sinavBugun: app_sinavBugun, app_sinavGeciken: app_sinavGeciken, app_sinavTur: app_sinavTur };
}
