// portal/web/ogretmen – app_anket.js – Sürüm 0.2.0 – 26.12.2026 – Hazırlayan: mindinanio
// Anketler (menüde Tutanak'ın altında): açık anketleri listeler, doldurur, gönderir. Sonuç uygulamada görünmez.
// Telefonda anket başlığı, son günü ve doldurulup doldurulmadığı saklanır (menüdeki sayı, ana ekran). 0.2.0: gönderilmemiş
// cevap taslak olarak yalnız telefonda durur; gönderilince ya da 1 gün sonra silinir.

var APP_ANK_DEPO = 'ogr_anket';
var APP_ANK_HATA = {
  giris: 'Bağlantın geçersiz. Okul yönetiminden yeni karekod iste.', kapali: 'Bu anket kapanmış.',
  eksik: 'Bütün soruları yanıtla.', dolduruldu: 'Bu anketi zaten doldurdun.'
};

// bugun (yyyy-MM-dd) verilirse son günü geçen anket sayılmaz.
function app_ankBekleyenler(veri, bugun) { return (veri || []).filter(function (a) { return !a.dolduruldu && !(bugun && a.sonGun && a.sonGun < bugun); }); }
function app_ankBekleyen(veri, bugun) { return app_ankBekleyenler(veri, bugun).length; }

// Yazı dışındaki her soru yanıtlanmış mı?
function app_ankTamam(sorular, cevap) {
  return sorular.every(function (s, i) {
    var v = cevap[i];
    return s.tur === 'metin' || (s.tur === 'cok' ? !!(v && v.length) : typeof v === 'number');
  });
}

// h: {bag(), dtGoster(baslik, html), dtAcik(), govde(), esc, tarih(yyyy-MM-dd) → metin, bildir(metin), menuYenile()}
function app_anketKur(h) {
  var anketler = null, acikId = null, cevap = [], son = 0, mesgul = false, BASLIK = 'Anketler';
  var oku = function () { return app_bagOku(localStorage, APP_ANK_DEPO); };
  var sakla = function () {
    app_bagYaz(localStorage, APP_ANK_DEPO, anketler.map(function (a) { return { id: a.id, baslik: a.baslik, sonGun: a.sonGun, dolduruldu: a.dolduruldu }; }));
  };

  function sor(bitti, zorla) {
    var b = h.bag();
    if (!b || !b.portal || (!zorla && Date.now() - son < 60000)) return;
    son = Date.now();
    app_bagUca(b.portal, { islem: 'anket', alt: 'liste', ogretmen: b.kod, anahtar: b.anahtar }).then(function (y) {
      if (!y || !y.ok) return;
      anketler = y.anketler || [];
      sakla();
      bitti();
    }, function () { son = 0; });
  }

  function bul(id) { return (anketler || []).filter(function (a) { return a.id === id; })[0]; }

  function listeCiz() {
    acikId = null;
    if (!anketler) {
      return h.dtGoster(BASLIK, '<p class="dmt">' + (navigator.onLine === false ? 'Anketler için internet bağlantısı gerekir.' : 'Yükleniyor…') + '</p>');
    }
    if (!anketler.length) return h.dtGoster(BASLIK, '<p class="dmt">Şu an açık anket yok.</p>');
    h.dtGoster(BASLIK, '<div class="rows">' + anketler.map(function (a) {
      var degisir = !a.dolduruldu || !a.adsiz;
      return '<div class="rw"' + (degisir ? ' role="button" tabindex="0" data-anket="ac:' + h.esc(a.id) + '" style="cursor:pointer"' : '')
        + '><div class="a"><b>' + h.esc(a.baslik) + '</b><span class="s">' + h.esc('Son gün ' + h.tarih(a.sonGun) + (a.adsiz ? ' · adsız' : ''))
        + '</span></div><span class="ekd">' + (a.dolduruldu ? 'Dolduruldu' : 'Doldur') + '</span></div>';
    }).join('') + '</div>');
  }

  // Yazı alanları yeniden çizimde silinmesin diye önce okunur.
  function yazilar() {
    var g = h.govde();
    if (g) Array.prototype.forEach.call(g.querySelectorAll('textarea[data-soru]'), function (t) { cevap[Number(t.getAttribute('data-soru'))] = t.value; });
  }

  function taslakYaz() { if (acikId) app_bagTaslakYaz(localStorage, 'anket:' + acikId, cevap); }
  document.addEventListener('input', function (e) {
    if (acikId && h.dtAcik() && e.target && e.target.matches && e.target.matches('textarea[data-soru]')) { yazilar(); taslakYaz(); }
  });

  function formCiz() {
    var a = bul(acikId);
    if (!a) return listeCiz();
    var dugme = function (i, deger, metin, secili) {
      return '<button type="button" class="eks" data-anket="sec:' + i + ',' + deger + '" aria-pressed="' + !!secili + '">' + h.esc(metin) + '</button>';
    };
    var g = h.govde(), kay = g ? g.scrollTop : 0;
    h.dtGoster(BASLIK, '<div class="dbig d" style="font-size:24px;line-height:1.2">' + h.esc(a.baslik) + '</div>'
      + (a.aciklama ? '<p class="dmt">' + h.esc(a.aciklama) + '</p>' : '')
      + '<p class="dmt">' + (a.adsiz ? 'Adsız anket: cevabın adınla eşleşmez. Gönderdikten sonra değiştiremezsin.'
        : 'Cevabın adınla okul yönetimine gider; son güne kadar değiştirebilirsin.') + '</p>'
      + a.sorular.map(function (s, i) {
        var v = cevap[i], m = '<h4 class="ekq">' + (i + 1) + '. ' + h.esc(s.metin) + '</h4>';
        if (s.tur === 'metin') return m + '<textarea class="eks" rows="3" maxlength="500" data-soru="' + i + '" aria-label="' + h.esc(s.metin) + '">' + h.esc(v || '') + '</textarea>';
        if (s.tur === 'puan') {
          return m + '<div class="ekp">' + [1, 2, 3, 4, 5].map(function (n) { return dugme(i, n, String(n), v === n); }).join('') + '</div>';
        }
        if (s.tur === 'cok') m += '<p class="dmt">Birden çok seçebilirsin.</p>';
        return m + s.secenekler.map(function (x, j) { return dugme(i, j, x, s.tur === 'tek' ? v === j : !!v && v.indexOf(j) >= 0); }).join('');
      }).join('')
      + '<button class="fin" type="button" style="margin-top:18px" data-anket="gonder">Gönder</button>');
    var yeni = h.govde();
    if (yeni) yeni.scrollTop = kay;
  }

  function sec(i, deger) {
    var a = bul(acikId); if (!a) return;
    yazilar();
    if (a.sorular[i].tur === 'cok') {
      var l = (cevap[i] || []).slice(), k = l.indexOf(deger);
      if (k < 0) l.push(deger); else l.splice(k, 1);
      cevap[i] = l;
    } else cevap[i] = deger;
    taslakYaz();
    formCiz();
  }

  function gonder() {
    var a = bul(acikId), b = h.bag();
    if (mesgul || !a) return;
    yazilar();
    if (!app_ankTamam(a.sorular, cevap)) { h.bildir(APP_ANK_HATA.eksik); return; }
    var giden = a.sorular.map(function (s, i) { return cevap[i] === undefined ? null : cevap[i]; });
    mesgul = true;
    app_bagUca(b.portal, { islem: 'anket', alt: 'gonder', ogretmen: b.kod, anahtar: b.anahtar, id: a.id, cevap: giden }).then(function (y) {
      mesgul = false;
      if (!y || !y.ok) { h.bildir((y && APP_ANK_HATA[y.hata]) || 'Gönderilemedi, biraz sonra yeniden dene.'); return; }
      a.dolduruldu = true;
      app_bagTaslakYaz(localStorage, 'anket:' + a.id, null);
      if (!a.adsiz) a.cevap = giden;
      sakla();
      h.menuYenile();
      if (h.dtAcik()) listeCiz();
      h.bildir('Cevabın gönderildi.');
    }, function () {
      mesgul = false;
      h.bildir('İnternet yok. Bağlanınca yeniden gönder.');
    });
  }

  var donus = {
    menu: function () {
      if (!h.bag() || !h.bag().portal) return '';
      var n = app_ankBekleyen(oku());
      return '<button type="button" data-anket="menu"><svg viewBox="0 0 24 24"><path d="M5 4h14v16H5zM9 9h6M9 13h6M9 17h3"/></svg>Anketler'
        + (n ? '<span class="ekn" aria-label="' + n + ' anket bekliyor">' + n + '</span>' : '') + '</button>';
    },
    sor: function () { sor(h.menuYenile); },
    bekleyenler: function (gun) { return app_ankBekleyenler(oku(), gun); },
    tikla: function (deger) {
      var k = deger.split(':')[0], p = deger.slice(k.length + 1);
      if (k === 'menu') {
        listeCiz();
        sor(function () { if (!acikId && h.dtAcik()) listeCiz(); }, true);
      }
      if (k === 'git') { // ana ekrandan: sorular bellekte yoksa önce listeyi alır
        if (bul(p)) k = 'ac';
        else { listeCiz(); sor(function () { h.menuYenile(); if (!acikId && h.dtAcik()) { listeCiz(); donus.tikla('ac:' + p); } }, true); }
      }
      if (k === 'ac') {
        var a = bul(p); if (!a) return;
        var t = app_bagTaslakOku(localStorage, 'anket:' + p);
        acikId = p; cevap = t && t.length <= a.sorular.length ? t : a.cevap ? JSON.parse(JSON.stringify(a.cevap)) : [];
        formCiz();
      }
      if (k === 'sec') sec(Number(p.split(',')[0]), Number(p.split(',')[1]));
      if (k === 'gonder') gonder();
    }
  };
  return donus;
}

if (typeof module !== 'undefined') module.exports = { app_ankBekleyen: app_ankBekleyen, app_ankBekleyenler: app_ankBekleyenler, app_ankTamam: app_ankTamam };
