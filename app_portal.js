// portal/web – app_portal.js – Sürüm 0.1.1 – 03.12.2026 – Hazırlayan: Mehmet Zakir
// Öğretmen programı sayfası. Sayfada veri yoktur; veri yalnız anahtarla portal ucundan gelir.

var APP_GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];

function app_kacis(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function app_programTablosu(program, saatSayisi) {
  saatSayisi = saatSayisi || 7;
  var hucre = {};
  (program || []).forEach(function (p) { hucre[p.Gun + '|' + p.Saat] = p; });
  var h = '<table><thead><tr><th>Saat</th>' + APP_GUNLER.map(function (g) {
    return '<th>' + g + '</th>'; }).join('') + '</tr></thead><tbody>';
  for (var s = 1; s <= saatSayisi; s++) {
    h += '<tr><th>' + s + '</th>' + APP_GUNLER.map(function (g) {
      var p = hucre[g + '|' + s];
      return '<td>' + (p ? app_kacis(p.Ders) + '<br><small>' + app_kacis(p.Sube) + '</small>' : '') + '</td>';
    }).join('') + '</tr>';
  }
  return h + '</tbody></table>';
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
    app_uca($('uc').value, { islem: 'program', kod: app_kodDuzelt($('kod').value), anahtar: app_anahtarDuzelt($('anahtar').value) })
      .then(function (y) {
        $('sonuc').innerHTML = y.ok ? app_programTablosu(y.program) : '<p class="hata">' + app_kacis(y.hata) + '</p>';
      }).catch(function () { $('sonuc').innerHTML = '<p class="hata">Uca ulaşılamadı</p>'; });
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
    app_anahtarDuzelt: app_anahtarDuzelt, app_kodDuzelt: app_kodDuzelt };
} else {
  document.addEventListener('DOMContentLoaded', function () { app_sayfaBaslat(document, window.localStorage); });
}
