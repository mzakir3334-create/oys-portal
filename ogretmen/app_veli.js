// portal/web/ogretmen – app_veli.js – Sürüm 0.2.0 – 25.12.2026 – Hazırlayan: mindinanio
// Veli bilgileri (yalnız sınıf rehber öğretmeninde görünür): doldurmayanlar, veli telefonları, sınıfın form bağlantısı.
// Telefonlar ve adlar telefonda saklanmaz; yalnız menü satırının gösterileceği (şube sayısı) tutulur.
// 0.2.0: "Bu numaraya ulaşılamıyor" bildirimi ve ad içermeyen hatırlatma metni.

var APP_VELI_DEPO = 'ogr_veli';

// 05xxxxxxxxx → WhatsApp adresi.
function app_veliWa(tel) { return 'https://wa.me/90' + String(tel).slice(1); }

function app_veliYazi(tel) { return String(tel).replace(/^(\d{4})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4'); }

// h: {bag(), dtGoster(baslik, html), dtAcik(), govde(), esc, bildir(metin), menuYenile()}
function app_veliKur(h) {
  var subeler = null, hatirlatma = '', secili = 0, sekme = 'eksik', acik = false, son = 0, BASLIK = 'Veli bilgileri';

  function sor(bitti, zorla) {
    var b = h.bag();
    if (!b || !b.portal || (!zorla && Date.now() - son < 60000)) return;
    son = Date.now();
    app_bagUca(b.portal, { islem: 'veli', ogretmen: b.kod, anahtar: b.anahtar }).then(function (y) {
      if (!y || !y.ok) return;
      subeler = y.subeler || [];
      hatirlatma = y.hatirlatma || '';
      app_bagYaz(localStorage, APP_VELI_DEPO, subeler.length);
      bitti();
    }, function () { son = 0; });
  }

  function ciz() {
    if (!subeler) {
      return h.dtGoster(BASLIK, '<p class="dmt">' + (navigator.onLine === false ? 'Veli bilgileri için internet bağlantısı gerekir.' : 'Yükleniyor…') + '</p>');
    }
    if (!subeler.length) return h.dtGoster(BASLIK, '<p class="dmt">Sınıf rehber öğretmeni olduğun bir şube görünmüyor.</p>');
    var s = subeler[secili] || subeler[0];
    var eksik = s.ogrenciler.filter(function (o) { return !o.doldurdu; }), tamam = s.ogrenciler.filter(function (o) { return o.doldurdu; });
    var dugme = function (deger, metin, basili) {
      return '<button type="button" class="eks" data-veli="' + deger + '" aria-pressed="' + !!basili + '">' + h.esc(metin) + '</button>';
    };
    var html = subeler.length > 1 ? '<div class="ekp">' + subeler.map(function (x, i) { return dugme('sube:' + i, x.sube, x === s); }).join('') + '</div>' : '';
    html += '<p class="dmt">' + h.esc(s.sube) + ' · ' + tamam.length + ' / ' + s.ogrenciler.length + ' öğrenci tamam</p>';
    if (s.baglanti) html += '<button type="button" class="fin" data-veli="kopya">Form bağlantısını kopyala</button>';
    if (s.baglanti && hatirlatma && eksik.length) html += '<button type="button" class="eks" data-veli="hatirlat">Eksikler için hatırlatma metni</button>';
    html += '<div class="ekp">' + dugme('sek:eksik', 'Doldurmayanlar (' + eksik.length + ')', sekme === 'eksik')
      + dugme('sek:tel', 'Telefonlar (' + tamam.length + ')', sekme === 'tel') + '</div>';
    if (sekme === 'eksik') {
      html += eksik.length ? '<div class="rows">' + eksik.map(function (o) {
        return '<div class="rw"><div class="a"><b>' + h.esc(o.ad) + '</b><span class="s">'
          + (o.bekliyor ? 'Dolduruldu, idare onayı bekliyor' : 'Henüz doldurulmadı') + '</span></div></div>';
      }).join('') + '</div>' : '<p class="dmt">Bütün veliler doldurdu.</p>';
    } else {
      html += tamam.map(function (o, oi) {
        return '<h4 class="ekq">' + h.esc(o.ad) + '</h4><div class="rows">' + o.yakinlar.map(function (y, yi) {
          var tel = /^05\d{9}$/.test(y.telefon) ? y.telefon : '';
          return '<div class="rw"><div class="a"><b>' + h.esc(tel ? y.ad || y.yakinlik : y.yakinlik) + '</b><span class="s">'
            + h.esc(tel ? y.yakinlik + ' · ' + app_veliYazi(tel) : 'numara yok') + '</span></div>'
            + (tel ? '<a class="ekd" href="tel:' + tel + '">Ara</a><a class="ekd" href="' + app_veliWa(tel) + '" target="_blank" rel="noopener">WhatsApp</a>' : '')
            + '</div>' + (!tel ? '' : y.ulasilamiyor ? '<p class="dmt">İdareye bildirildi: ulaşılamıyor.</p>'
              : '<button type="button" class="eks" data-veli="ulas:' + oi + ':' + yi + '">Bu numaraya ulaşılamıyor</button>');
        }).join('') + '</div>';
      }).join('') || '<p class="dmt">Henüz onaylanmış form yok.</p>';
    }
    h.dtGoster(BASLIK, html);
  }

  function kopyala(metinli) {
    var s = subeler && (subeler[secili] || subeler[0]);
    if (!s || !s.baglanti) return;
    var metin = metinli ? hatirlatma + '\n' + s.baglanti : s.baglanti;
    var olmadi = function () { window.prompt('Kopyala:', metin); };
    if (!navigator.clipboard) { olmadi(); return; }
    navigator.clipboard.writeText(metin).then(function () { h.bildir(s.sube + (metinli ? ' hatırlatma metni' : ' form bağlantısı') + ' kopyalandı.'); }, olmadi);
  }

  function ulas(oi, yi) {
    var b = h.bag(), s = subeler && (subeler[secili] || subeler[0]);
    var o = s && s.ogrenciler.filter(function (x) { return x.doldurdu; })[oi], y = o && o.yakinlar[yi];
    if (!b || !y || !window.confirm(o.ad + ' – ' + y.yakinlik + ' numarasına ulaşılamadığı idareye bildirilsin mi?')) return;
    var olmadi = function () { h.bildir('Gönderilemedi. İnternet bağlantısını kontrol edip yeniden dene.'); };
    app_bagUca(b.portal, { islem: 'veli', alt: 'ulasilamiyor', ogretmen: b.kod, anahtar: b.anahtar, no: o.no, yakinlik: y.yakinlik }).then(function (c) {
      if (!c || !c.ok) return olmadi();
      y.ulasilamiyor = true;
      h.bildir('İdarenin Ulaşılamayan listesine düştü.');
      if (acik && h.dtAcik()) ciz();
    }, olmadi);
  }

  return {
    menu: function () {
      if (!h.bag() || !h.bag().portal || !app_bagOku(localStorage, APP_VELI_DEPO)) return '';
      return '<button type="button" data-veli="menu"><svg viewBox="0 0 24 24"><path d="M6 3h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 4 5a2 2 0 0 1 2-2z"/></svg>Veli bilgileri</button>';
    },
    sor: function () { sor(h.menuYenile); },
    tikla: function (deger) {
      var k = deger.split(':')[0], p = deger.slice(k.length + 1);
      if (k === 'menu') {
        acik = true; ciz();
        sor(function () { if (acik && h.dtAcik()) ciz(); }, true);
      }
      if (k === 'sube') { secili = Number(p); ciz(); }
      if (k === 'sek') { sekme = p; ciz(); }
      if (k === 'kopya') kopyala();
      if (k === 'hatirlat') kopyala(true);
      if (k === 'ulas') ulas(Number(p.split(':')[0]), Number(p.split(':')[1]));
    }
  };
}

if (typeof module !== 'undefined') module.exports = { app_veliWa: app_veliWa, app_veliYazi: app_veliYazi };
