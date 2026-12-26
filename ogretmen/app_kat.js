// portal/web/ogretmen – app_kat.js – Sürüm 0.1.0 – 26.12.2026 – Hazırlayan: mindinanio
// İSG kat denetimi (menüde İSG eğitimlerim'in altında): yalnız kat sorumlusu öğretmen görür, formu doldurup idareye gönderir.
// Denetim her ayın 7–15'i arasında yapılır; o günlerde ve gecikince ana ekranda "Bekleyen işlerin" altında görünür.
// Telefonda kat adı ve durumu saklanır; gönderilmemiş cevap taslak olarak yalnız telefonda durur.

var APP_KAT_DEPO = 'ogr_kat', APP_KAT_ILK = 7, APP_KAT_SON = 15;
var APP_KAT_HATA = {
  giris: 'Bağlantın geçersiz. Okul yönetiminden yeni karekod iste.', kat: 'Bu katın sorumlusu artık sen değilsin.',
  eksik: 'Her maddeyi işaretle.', cok: 'Bu kat için bu ay çok form gönderdin. Okul yönetimine haber ver.'
};

// Bugün (yyyy-MM-dd) uyarı verilecek katlar: [{kat, gecikti}]. Yedek yalnız gecikince uyarılır; temmuz ve ağustosta uyarı yok.
function app_katUyari(veri, bugun) {
  var ay = bugun.slice(0, 7), gun = Number(bugun.slice(8, 10)), m = Number(bugun.slice(5, 7)), gecikti = gun > APP_KAT_SON;
  if (!veri || gun < APP_KAT_ILK || m === 7 || m === 8) return [];
  return veri.katlar.filter(function (k) { return (veri.ay !== ay || k.hal === 'bekliyor') && (k.rol !== 'yedek' || gecikti); })
    .map(function (k) { return { kat: k.kat, gecikti: gecikti }; });
}

function app_katTamam(maddeler, cevap) { return maddeler.every(function (m, i) { return !!(cevap[i] && cevap[i].durum); }); }

// h: {bag(), dtGoster(baslik, html), dtAcik(), govde(), esc, bildir(metin), menuYenile()}
function app_katKur(h) {
  var veri = null, acikKat = null, cevap = [], son = 0, mesgul = false, BASLIK = 'İSG kat denetimi';
  var HAL = { yapildi: 'Yapıldı', gonderildi: 'Gönderildi', bekliyor: 'Doldur' };
  var oku = function () { return app_bagOku(localStorage, APP_KAT_DEPO); };
  var bugun = function () { return new Date().toLocaleDateString('sv-SE'); };

  function al(y) { veri = y; app_bagYaz(localStorage, APP_KAT_DEPO, { ay: y.ay, katlar: y.katlar }); }

  function sor(bitti, zorla) {
    var b = h.bag();
    if (!b || !b.portal || (!zorla && Date.now() - son < 60000)) return;
    son = Date.now();
    app_bagUca(b.portal, { islem: 'kat', alt: 'liste', ogretmen: b.kod, anahtar: b.anahtar }).then(function (y) {
      if (y && y.ok) { al(y); bitti(); return; }
      if (zorla && !veri && h.dtAcik()) h.dtGoster(BASLIK, '<p class="dmt">' + h.esc((y && APP_KAT_HATA[y.hata]) || 'Bu bölüm okulunda henüz açılmamış.') + '</p>');
    }, function () { son = 0; });
  }

  function listeCiz() {
    acikKat = null;
    if (!veri) return h.dtGoster(BASLIK, '<p class="dmt">' + (navigator.onLine === false ? 'İnternet bağlantısı gerekir.' : 'Yükleniyor…') + '</p>');
    if (!veri.katlar.length) return h.dtGoster(BASLIK, '<p class="dmt">Sorumlu olduğun kat yok.</p>');
    h.dtGoster(BASLIK, '<p class="dmt">Denetim her ayın 7–15’i arasında yapılır. Form okul yönetimi onaylayınca kayda geçer.</p><div class="rows">' + veri.katlar.map(function (k, i) {
      return '<div class="rw" role="button" tabindex="0" data-kat="ac:' + i + '" style="cursor:pointer"><div class="a"><b>' + h.esc(k.kat) + '</b><span class="s">'
        + (k.rol === 'yedek' ? 'Yedek sorumlusun' : 'Sorumlususun') + '</span></div><span class="ekd">' + HAL[k.hal] + '</span></div>';
    }).join('') + '</div>');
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
    h.dtGoster(BASLIK, '<div class="dbig d" style="font-size:24px;line-height:1.2">' + h.esc(acikKat) + '</div>' + veri.maddeler.map(function (m, i) {
      var c = cevap[i] || {};
      return '<h4 class="ekq">' + (i + 1) + '. ' + h.esc(m) + '</h4><div class="ekp">' + [['uygun', 'Uygun'], ['uygunsuz', 'Uygun değil'], ['yok', 'Bu katta yok']].map(function (x) {
        return '<button type="button" class="eks" data-kat="sec:' + i + ',' + x[0] + '" aria-pressed="' + (c.durum === x[0]) + '">' + x[1] + '</button>';
      }).join('') + '</div>' + (c.durum === 'uygunsuz' ? '<input class="eks" type="text" maxlength="300" data-kn="' + i + '" aria-label="Eksiği yaz" placeholder="Eksiği yaz (yer, ne yapılmalı)" value="' + h.esc(c.not || '') + '">' : '');
    }).join('') + '<button class="fin" type="button" style="margin-top:18px" data-kat="gonder">İdareye gönder</button>');
    var yeni = h.govde();
    if (yeni) yeni.scrollTop = kay;
  }

  function ac(kat) {
    var t = app_bagTaslakOku(localStorage, 'kat:' + veri.ay + ':' + kat);
    acikKat = kat; cevap = Array.isArray(t) && t.length <= veri.maddeler.length ? t : [];
    formCiz();
  }

  function gonder() {
    var b = h.bag();
    if (mesgul || !b || !acikKat) return;
    notlar();
    if (!app_katTamam(veri.maddeler, cevap)) { h.bildir(APP_KAT_HATA.eksik); return; }
    mesgul = true;
    app_bagUca(b.portal, { islem: 'kat', alt: 'gonder', ogretmen: b.kod, anahtar: b.anahtar, kat: acikKat, cevaplar: veri.maddeler.map(function (m, i) {
      return { madde: m, durum: cevap[i].durum, not: cevap[i].durum === 'uygunsuz' ? cevap[i].not || '' : '' };
    }) }).then(function (y) {
      mesgul = false;
      if (!y || !y.ok) { h.bildir((y && APP_KAT_HATA[y.hata]) || 'Gönderilemedi, biraz sonra yeniden dene.'); return; }
      taslakYaz(null); al(y); h.menuYenile();
      if (h.dtAcik()) listeCiz();
      h.bildir('Kat denetimi gönderildi.');
    }, function () { mesgul = false; h.bildir('İnternet yok. Bağlanınca yeniden gönder.'); });
  }

  return {
    // Yalnız kat sorumlusunda görünür.
    menu: function () {
      var d = oku();
      if (!h.bag() || !h.bag().portal || !d || !d.katlar.length) return '';
      var n = app_katUyari(d, bugun()).length;
      return '<button type="button" data-kat="menu"><svg viewBox="0 0 24 24"><path d="M4 20V8l8-4 8 4v12M4 14h16M9 20v-3h6v3"/></svg>İSG kat denetimi'
        + (n ? '<span class="ekn" aria-label="' + n + ' kat bekliyor">' + n + '</span>' : '') + '</button>';
    },
    sor: function () { sor(h.menuYenile); },
    bekleyenler: function (gun) { return app_katUyari(oku(), gun); },
    tikla: function (deger) {
      var k = deger.split(':')[0], p = deger.slice(k.length + 1);
      if (k === 'menu') { listeCiz(); sor(function () { h.menuYenile(); if (!acikKat && h.dtAcik()) listeCiz(); }, true); }
      if (k === 'ac' && veri && veri.katlar[Number(p)]) ac(veri.katlar[Number(p)].kat);
      if (k === 'sec' && acikKat) {
        var i = Number(p.split(',')[0]); notlar();
        cevap[i] = { durum: p.split(',')[1], not: (cevap[i] && cevap[i].not) || '' };
        taslakYaz(cevap); formCiz();
      }
      if (k === 'gonder') gonder();
    }
  };
}

if (typeof module !== 'undefined') module.exports = { app_katUyari: app_katUyari, app_katTamam: app_katTamam };
