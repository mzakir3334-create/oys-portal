// portal/web – app_portal.js – Sürüm 0.3.1 – 24.12.2026 – Hazırlayan: mindinanio
// Öğretmen programı sayfası. Sayfada veri yoktur; veri yalnız anahtarla portal ucundan gelir.

var APP_GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];

function app_kacis(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function app_programTablosu(program, saatSayisi) {
  // En az 7 satır; 8 ve daha çok saatli okulda programdaki son saate kadar.
  saatSayisi = (program || []).reduce(function (n, p) { return Math.max(n, Number(p.Saat) || 0); }, saatSayisi || 7);
  var hucre = {};  // birleşen şubelerde aynı saatte birden çok satır olur
  (program || []).forEach(function (p) {
    var k = p.Gun + '|' + p.Saat;
    (hucre[k] = hucre[k] || []).push(app_kacis(p.Ders) + '<br><small>' + app_kacis(p.Sube) + '</small>');
  });
  var h = '<table><thead><tr><th>Saat</th>' + APP_GUNLER.map(function (g) {
    return '<th>' + g + '</th>'; }).join('') + '</tr></thead><tbody>';
  for (var s = 1; s <= saatSayisi; s++) {
    h += '<tr><th>' + s + '</th>' + APP_GUNLER.map(function (g) {
      return '<td>' + (hucre[g + '|' + s] || []).join('<br>') + '</td>';
    }).join('') + '</tr>';
  }
  return h + '</tbody></table>';
}

function app_tarih(iso) {
  var p = String(iso || '').split('-');
  return p.length === 3 ? p[2] + '.' + p[1] + '.' + p[0] : '';
}

function app_gunListesi(gorevler) {
  if (!gorevler || !gorevler.length) return '';
  return '<h3>Belirli gün ve haftalar</h3><ul>' + gorevler.map(function (g) {
    var t = !g.bas ? 'Tarih belirlenecek' : app_tarih(g.bas) + (g.bit !== g.bas ? ' – ' + app_tarih(g.bit) : '');
    var o = g.ortaklar && g.ortaklar.length ? ' (birlikte: ' + g.ortaklar.join(', ') + ')' : '';
    return '<li>' + app_kacis(t) + ': <b>' + app_kacis(g.ad) + '</b>' + app_kacis(o) + '</li>';
  }).join('') + '</ul>';
}

function app_liste(baslik, satirlar) {
  if (!satirlar.length) return '';
  return '<h3>' + baslik + '</h3><ul>' + satirlar.map(function (s) {
    return '<li>' + app_kacis(s) + '</li>'; }).join('') + '</ul>';
}

// y: uç 'gorev' yanıtı. Rol başlıkta; yalnız dolu bölümler görünür.
function app_gorevGorunumu(y) {
  var surekli = [];
  if (y.nobetGunu) surekli.push('Nöbet günü: ' + y.nobetGunu);
  if (y.sinifOgretmenligi && y.sinifOgretmenligi.length) surekli.push('Sınıf öğretmenliği: ' + y.sinifOgretmenligi.join(', '));
  if (y.rehberlik && y.rehberlik.length) surekli.push('Rehberlik: ' + y.rehberlik.join(', '));
  var h = app_liste('Sürekli görevlerim', surekli) +
    app_liste('Nöbetlerim', (y.nobetler || []).map(function (n) { return app_tarih(n.tarih) + ': ' + n.yer; })) +
    app_liste('Ders doldurma', (y.doldurma || []).map(function (d) {
      return app_tarih(d.tarih) + ' – ' + d.saat + '. ders: ' + d.sinif; })) +
    app_gunListesi(y.gorevler);
  if (!y.rol && !h) return '';
  return '<h2>Görevlerim' + (y.rol ? ' – ' + app_kacis(y.rol) : '') + '</h2>' + (h || '<p>Kayıtlı görev yok.</p>');
}

// Kopyala-yapıştır artıkları: boşluk ve tırnak anahtarda yer almaz.
function app_anahtarDuzelt(s) {
  return String(s || '').replace(/[\s"',]/g, '');
}

function app_kodDuzelt(s) {
  return String(s || '').trim().toUpperCase();
}

function app_uca(url, govde) {
  // text/plain: Apps Script'e CORS ön isteği gönderilmez.
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(govde) }).then(function (r) { return r.json(); });
}

function app_sayfaBaslat(belge, depo) {
  var $ = function (id) { return belge.getElementById(id); };
  try { $('uc').value = depo.getItem('oys_uc') || ''; } catch (x) { /* depo yok */ }
  $('goster').addEventListener('change', function () {
    $('anahtar').type = $('goster').checked ? 'text' : 'password';
  });
  $('programFormu').addEventListener('submit', function (ev) {
    ev.preventDefault();
    try { depo.setItem('oys_uc', $('uc').value); } catch (x) { /* depo yok */ }
    $('sonuc').textContent = 'Yükleniyor…';
    var kim = { kod: app_kodDuzelt($('kod').value), anahtar: app_anahtarDuzelt($('anahtar').value) };
    $('gorevler').innerHTML = '';
    // İki sorgu bağımsız; dersi olmayan (ör. idare) için program hatası yerine görevler gösterilir.
    var sor = function (islem) {
      return app_uca($('uc').value, { islem: islem, kod: kim.kod, anahtar: kim.anahtar })
        .catch(function () { return { ok: false, hata: 'Uca ulaşılamadı' }; });
    };
    Promise.all([sor('program'), sor('gorev')]).then(function (y) {
      var p = y[0], g = y[1];
      $('sonuc').innerHTML = p.ok ? app_programTablosu(p.program)
        : g.ok ? '<p>Yayınlanmış ders programınız yok.</p>' : '<p class="hata">' + app_kacis(p.hata) + '</p>';
      $('gorevler').innerHTML = g.ok ? app_gorevGorunumu(g) : '';
    });
  });
  $('denemeFormu').addEventListener('submit', function (ev) {
    ev.preventDefault();
    app_uca($('uc').value, { islem: 'form', formKodu: $('formKodu').value.trim(),
      alanlar: { Konu: $('konu').value, Mesaj: $('mesaj').value } })
      .then(function (y) { $('formSonuc').textContent = y.ok ? 'Gönderildi.' : y.hata; })
      .catch(function () { $('formSonuc').textContent = 'Uca ulaşılamadı'; });
  });
}

if (typeof module !== 'undefined') {
  module.exports = { app_programTablosu: app_programTablosu, app_kacis: app_kacis,
    app_anahtarDuzelt: app_anahtarDuzelt, app_kodDuzelt: app_kodDuzelt, app_gorevGorunumu: app_gorevGorunumu };
} else {
  document.addEventListener('DOMContentLoaded', function () { app_sayfaBaslat(document, window.localStorage); });
}
