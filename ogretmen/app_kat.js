// portal/web/ogretmen – app_kat.js – Sürüm 0.2.0 – 27.12.2026 – Hazırlayan: mindinanio
// İSG kat denetimi (menüde İSG eğitimlerim'in altında): yalnız kat sorumlusu öğretmen görür, formu doldurup idareye gönderir.
// 0.2.0: her katın kendi soruları; kantin denetim ekibine yalnız uyarı ve "yapıldı" işareti (form kâğıtta doldurulur).
// Denetim her ayın 1–15'i arasında yapılır; o günlerde ve gecikince ana ekranda "Bekleyen işlerin" altında görünür.
// Telefonda kat adı ve durumu saklanır; gönderilmemiş cevap taslak olarak yalnız telefonda durur.

var APP_KAT_DEPO = 'ogr_kat', APP_KAT_ILK = 1, APP_KAT_SON = 15;
var APP_KAT_HATA = {
  giris: 'Bağlantın geçersiz. Okul yönetiminden yeni karekod iste.', kat: 'Bu katın sorumlusu artık sen değilsin.',
  kantin: 'Kantin denetim ekibinde artık görünmüyorsun.',
  eksik: 'Her maddeyi işaretle.', cok: 'Bu kat için bu ay çok form gönderdin. Okul yönetimine haber ver.'
};

// Bugün (yyyy-MM-dd) uyarı verilecek işler: [{ad, gecikti}]. Yedek yalnız gecikince uyarılır; temmuz ve ağustosta uyarı yok.
function app_katUyari(veri, bugun) {
  var ay = bugun.slice(0, 7), gun = Number(bugun.slice(8, 10)), m = Number(bugun.slice(5, 7)), gecikti = gun > APP_KAT_SON;
  if (!veri || gun < APP_KAT_ILK || m === 7 || m === 8) return [];
  var bekler = function (k) { return veri.ay !== ay || k.hal === 'bekliyor'; };
  return veri.katlar.filter(function (k) { return bekler(k) && (k.rol !== 'yedek' || gecikti); })
    .map(function (k) { return { ad: k.kat + ' İSG kat denetimi', gecikti: gecikti }; })
    .concat(veri.kantin && bekler(veri.kantin) ? [{ ad: 'Kantin denetimi', gecikti: gecikti }] : []);
}

function app_katTamam(maddeler, cevap) { return maddeler.every(function (m, i) { return !!(cevap[i] && cevap[i].durum); }); }

// h: {bag(), dtGoster(baslik, html), dtAcik(), govde(), esc, bildir(metin), menuYenile()}
function app_katKur(h) {
  var veri = null, acikKat = null, sorular = [], cevap = [], son = 0, mesgul = false;
  var baslik = function (d) { return !d || !d.kantin ? 'İSG kat denetimi' : d.katlar.length ? 'İSG denetimlerim' : 'Kantin denetimi'; };
  var HAL = { yapildi: 'Yapıldı', gonderildi: 'Gönderildi', bekliyor: 'Doldur' };
  var oku = function () { return app_bagOku(localStorage, APP_KAT_DEPO); };
  var bugun = function () { return new Date().toLocaleDateString('sv-SE'); };

  function al(y) { veri = y; app_bagYaz(localStorage, APP_KAT_DEPO, { ay: y.ay, kantin: y.kantin || null, katlar: y.katlar.map(function (k) { return { kat: k.kat, rol: k.rol, hal: k.hal }; }) }); }

  function sor(bitti, zorla) {
    var b = h.bag();
    if (!b || !b.portal || (!zorla && Date.now() - son < 60000)) return;
    son = Date.now();
    app_bagUca(b.portal, { islem: 'kat', alt: 'liste', ogretmen: b.kod, anahtar: b.anahtar }).then(function (y) {
      if (y && y.ok) { al(y); bitti(); return; }
      if (zorla && !veri && h.dtAcik()) h.dtGoster(baslik(oku()), '<p class="dmt">' + h.esc((y && APP_KAT_HATA[y.hata]) || 'Bu bölüm okulunda henüz açılmamış.') + '</p>');
    }, function () { son = 0; });
  }

  function listeCiz() {
    acikKat = null;
    if (!veri) return h.dtGoster(baslik(oku()), '<p class="dmt">' + (navigator.onLine === false ? 'İnternet bağlantısı gerekir.' : 'Yükleniyor…') + '</p>');
    if (!veri.katlar.length && !veri.kantin) return h.dtGoster(baslik(veri), '<p class="dmt">Sorumlu olduğun denetim yok.</p>');
    h.dtGoster(baslik(veri), '<p class="dmt">Denetim her ayın 1–15’i arasında yapılır. Gönderdiğin, okul yönetimi onaylayınca kayda geçer.</p><div class="rows">' + veri.katlar.map(function (k, i) {
      return '<div class="rw" role="button" tabindex="0" data-kat="ac:' + i + '" style="cursor:pointer"><div class="a"><b>' + h.esc(k.kat) + '</b><span class="s">'
        + (k.rol === 'yedek' ? 'Yedek sorumlusun' : 'Sorumlususun') + '</span></div><span class="ekd">' + HAL[k.hal] + '</span></div>';
    }).join('') + (veri.kantin ? '<div class="rw" role="button" tabindex="0" data-kat="kantin" style="cursor:pointer"><div class="a"><b>Kantin</b><span class="s">Denetim ekibindesin</span></div><span class="ekd">'
      + (veri.kantin.hal === 'bekliyor' ? 'Aç' : 'Yapıldı') + '</span></div>' : '') + '</div>');
  }

  function kantinCiz() {
    var bitti = veri.kantin.hal !== 'bekliyor';
    acikKat = null;
    h.dtGoster('Kantin denetimi', '<p class="dmt">Kantin denetim formunun çıktısını okul yönetiminden al, denetimi ekiple yap ve imzalı formu okul yönetimine ver. Sonra buradan işaretle; ekipten bir kişinin işaretlemesi yeter.</p>'
      + (bitti ? '<p class="dmt"><b>' + (veri.kantin.hal === 'yapildi' ? 'Bu ayın denetimi tamam.' : 'Bu ayın denetimi yapıldı olarak işaretlendi.') + '</b></p>'
        : '<button class="fin" type="button" style="margin-top:18px" data-kat="kantinyap">Denetim yapıldı</button>'));
  }

  function kantinYap() {
    var b = h.bag();
    if (mesgul || !b) return;
    mesgul = true;
    app_bagUca(b.portal, { islem: 'kat', alt: 'kantin', ogretmen: b.kod, anahtar: b.anahtar }).then(function (y) {
      mesgul = false;
      if (!y || !y.ok || !y.kantin) { h.bildir((y && APP_KAT_HATA[y.hata]) || 'Gönderilemedi, biraz sonra yeniden dene.'); return; }
      al(y); h.menuYenile();
      if (h.dtAcik()) kantinCiz();
      h.bildir('Kantin denetimi yapıldı olarak işaretlendi.');
    }, function () { mesgul = false; h.bildir('İnternet yok. Bağlanınca yeniden işaretle.'); });
  }

  function notlar() {
    var g = h.govde();
    if (g) Array.prototype.forEach.call(g.querySelectorAll('input[data-kn]'), function (t) { var i = Number(t.getAttribute('data-kn')); if (cevap[i]) cevap[i].not = t.value; });
  }
  function taslakYaz(v) { app_bagTaslakYaz(localStorage, 'kat:' + veri.ay + ':' + acikKat, v); }
  document.addEventListener('input', function (e) {
    if (acikKat && h.dtAcik() && e.target && e.target.matches && e.target.matches('input[data-kn]')) { notlar(); taslakYaz(cevap); }
  });

  function formCiz() {
    var g = h.govde(), kay = g ? g.scrollTop : 0;
    h.dtGoster('İSG kat denetimi', '<div class="dbig d" style="font-size:24px;line-height:1.2">' + h.esc(acikKat) + '</div>' + sorular.map(function (m, i) {
      var c = cevap[i] || {};
      return '<h4 class="ekq">' + (i + 1) + '. ' + h.esc(m) + '</h4><div class="ekp">' + [['uygun', 'Uygun'], ['kismen', 'Kısmen uygun'], ['uygunsuz', 'Uygun değil'], ['yok', 'Bu katta yok']].map(function (x) {
        return '<button type="button" class="eks" data-kat="sec:' + i + ',' + x[0] + '" aria-pressed="' + (c.durum === x[0]) + '">' + x[1] + '</button>';
      }).join('') + '</div>' + (c.durum === 'uygunsuz' || c.durum === 'kismen' ? '<input class="eks" type="text" maxlength="300" data-kn="' + i + '" aria-label="Eksiği yaz" placeholder="Eksiği yaz (yer, ne yapılmalı)" value="' + h.esc(c.not || '') + '">' : '');
    }).join('') + '<button class="fin" type="button" style="margin-top:18px" data-kat="gonder">İdareye gönder</button>');
    var yeni = h.govde();
    if (yeni) yeni.scrollTop = kay;
  }

  // Taslak soru metniyle eşleşir: sorular değişirse cevap başka soruya kaymaz.
  function ac(k) {
    var t = app_bagTaslakOku(localStorage, 'kat:' + veri.ay + ':' + k.kat);
    acikKat = k.kat; sorular = k.maddeler || veri.maddeler || [];
    cevap = sorular.map(function (m) { return (Array.isArray(t) && t.filter(function (c) { return c && c.madde === m; })[0]) || null; });
    formCiz();
  }

  function gonder() {
    var b = h.bag();
    if (mesgul || !b || !acikKat) return;
    notlar();
    if (!app_katTamam(sorular, cevap)) { h.bildir(APP_KAT_HATA.eksik); return; }
    mesgul = true;
    app_bagUca(b.portal, { islem: 'kat', alt: 'gonder', ogretmen: b.kod, anahtar: b.anahtar, kat: acikKat, cevaplar: sorular.map(function (m, i) {
      return { madde: m, durum: cevap[i].durum, not: cevap[i].durum === 'uygunsuz' || cevap[i].durum === 'kismen' ? cevap[i].not || '' : '' };
    }) }).then(function (y) {
      mesgul = false;
      if (!y || !y.ok) { h.bildir((y && APP_KAT_HATA[y.hata]) || 'Gönderilemedi, biraz sonra yeniden dene.'); return; }
      taslakYaz(null); al(y); h.menuYenile();
      if (h.dtAcik()) listeCiz();
      h.bildir('Kat denetimi gönderildi.');
    }, function () { mesgul = false; h.bildir('İnternet yok. Bağlanınca yeniden gönder.'); });
  }

  return {
    // Yalnız kat sorumlusunda ve kantin denetim ekibinde görünür.
    menu: function () {
      var d = oku();
      if (!h.bag() || !h.bag().portal || !d || (!d.katlar.length && !d.kantin)) return '';
      var n = app_katUyari(d, bugun()).length;
      return '<button type="button" data-kat="menu"><svg viewBox="0 0 24 24"><path d="M4 20V8l8-4 8 4v12M4 14h16M9 20v-3h6v3"/></svg>' + baslik(d)
        + (n ? '<span class="ekn" aria-label="' + n + ' denetim bekliyor">' + n + '</span>' : '') + '</button>';
    },
    sor: function () { sor(h.menuYenile); },
    bekleyenler: function (gun) { return app_katUyari(oku(), gun); },
    tikla: function (deger) {
      var k = deger.split(':')[0], p = deger.slice(k.length + 1);
      if (k === 'menu') { listeCiz(); sor(function () { h.menuYenile(); if (!acikKat && h.dtAcik()) listeCiz(); }, true); }
      if (k === 'ac' && veri && veri.katlar[Number(p)]) ac(veri.katlar[Number(p)]);
      if (k === 'kantin' && veri && veri.kantin) kantinCiz();
      if (k === 'kantinyap' && veri && veri.kantin) kantinYap();
      if (k === 'sec' && acikKat) {
        var i = Number(p.split(',')[0]); notlar();
        cevap[i] = { madde: sorular[i], durum: p.split(',')[1], not: (cevap[i] && cevap[i].not) || '' };
        taslakYaz(cevap); formCiz();
      }
      if (k === 'gonder') gonder();
    }
  };
}

if (typeof module !== 'undefined') module.exports = { app_katUyari: app_katUyari, app_katTamam: app_katTamam };
