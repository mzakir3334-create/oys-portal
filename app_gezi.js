// portal/web – app_gezi.js – Sürüm 0.1.0 – 17.12.2026 – Hazırlayan: Mehmet Zakir
// Okul Aile Birliği öğrenci seçim sayfası (gezi.html). Bağlantı: gezi.html#a=<anahtar>&u=<uç adresi>.
// Parça (#…) sunucuya gitmez; okunduktan sonra adres çubuğundan silinir, oturum boyunca sessionStorage'da durur.

var APP_GEZI_DEPO = 'oys_gezi';

function app_geziParca(hash) {
  var p = {};
  String(hash || '').replace(/^#/, '').split('&').forEach(function (x) {
    var i = x.indexOf('=');
    if (i > 0) {
      try { p[x.slice(0, i)] = decodeURIComponent(x.slice(i + 1)); } catch (e) { /* bozuk parça */ }
    }
  });
  return { anahtar: String(p.a || '').replace(/[\s"',]/g, ''), uc: /^https:\/\//.test(p.u || '') ? p.u : '' };
}

// İşaretlenen (secim: Set) ile kayıtlı liste arasındaki fark.
function app_geziFark(kayitli, secim) {
  return { ekle: Array.from(secim).filter(function (n) { return kayitli.indexOf(n) < 0; }),
    cikar: kayitli.filter(function (n) { return !secim.has(n); }) };
}

function app_geziSayfa() {
  var el = function (id) { return document.getElementById(id); };
  var durum = { giris: app_geziParca(location.hash), sifre: '', geziler: [], gezi: null, secim: new Set(), yeni: [], sinif: '' };
  try {
    if (durum.giris.anahtar && durum.giris.uc) {
      sessionStorage.setItem(APP_GEZI_DEPO, JSON.stringify(durum.giris));
      history.replaceState(null, '', location.pathname + location.search);
    } else durum.giris = JSON.parse(sessionStorage.getItem(APP_GEZI_DEPO)) || durum.giris;
  } catch (e) { /* depo yok */ }

  function mesaj(m) { el('mesaj').textContent = m || ''; }
  function kacis(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; });
  }
  function sor(govde) {
    govde.anahtar = durum.giris.anahtar;
    govde.sifre = durum.sifre;
    // text/plain: Apps Script'e CORS ön isteği gönderilmez.
    return fetch(durum.giris.uc, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(govde) }).then(function (r) { return r.json(); })
      .then(function (y) { if (!y.ok) throw new Error(y.hata || 'Beklenmeyen yanıt'); return y; });
  }
  function fark() { return app_geziFark(durum.gezi ? durum.gezi.secili : [], durum.secim); }
  function dugme() {
    var f = fark(), n = f.ekle.length + f.cikar.length + durum.yeni.length;
    el('gonder').disabled = !n;
    el('gonder').textContent = (n ? 'Gönder (' + n + ' değişiklik)' : 'Gönder') + ' · seçili ' + (durum.secim.size + durum.yeni.length);
  }
  function ciz() {
    var g = durum.gezi;
    if (!g) { el('liste').textContent = 'Kaydı açık gezi yok.'; el('cipler').innerHTML = ''; dugme(); return; }
    var siniflar = Array.from(new Set(g.ogrenciler.map(function (o) { return o.sinif; })))
      .sort(function (a, b) { return a.localeCompare(b, 'tr', { numeric: true }); });
    el('cipler').innerHTML = [''].concat(siniflar).map(function (s) {
      return '<span class="cip' + (s === durum.sinif ? ' on' : '') + '" data-s="' + kacis(s) + '">' + kacis(s || 'Tümü') + '</span>';
    }).join('');
    var q = el('ara').value.toLocaleLowerCase('tr').trim();
    var L = g.ogrenciler.filter(function (o) {
      return (!durum.sinif || o.sinif === durum.sinif) && (!q || o.no.indexOf(q) === 0 || o.ad.toLocaleLowerCase('tr').indexOf(q) >= 0);
    });
    el('liste').innerHTML = durum.yeni.map(function (y) {
      return '<div class="ogr"><b>+ ' + kacis(y.ad) + '</b><small>' + kacis(y.sinif) + ' · gönderilecek</small></div>';
    }).join('') + L.map(function (o) {
      return '<label class="ogr"><input type="checkbox" data-n="' + kacis(o.no) + '"' + (durum.secim.has(o.no) ? ' checked' : '') +
        '>' + kacis(o.ad) + '<small>' + kacis(o.sinif) + ' · ' + kacis(o.no) + '</small></label>';
    }).join('');
    dugme();
  }
  function geziSec(id) {
    durum.gezi = durum.geziler.filter(function (g) { return g.id === id; })[0] || durum.geziler[0] || null;
    durum.secim = new Set(durum.gezi ? durum.gezi.secili : []);
    durum.yeni = []; durum.sinif = '';
    if (durum.gezi) el('gezi').value = durum.gezi.id;
    ciz();
  }
  function yukle() {
    return sor({ islem: 'gezi' }).then(function (y) {
      var onceki = durum.gezi && durum.gezi.id;
      durum.geziler = y.geziler;
      el('okul').textContent = y.okul || 'Gezi Öğrenci Seçimi';
      el('gezi').innerHTML = y.geziler.map(function (g) {
        return '<option value="' + kacis(g.id) + '">' + kacis(g.ad + ' — ' + g.tarih.split('-').reverse().join('.')) + '</option>';
      }).join('');
      el('giris').hidden = true; el('icerik').hidden = false; el('alt').hidden = false;
      geziSec(onceki);
    });
  }

  if (!durum.giris.anahtar || !durum.giris.uc) {
    mesaj('Bağlantı eksik. İdareden size gönderdiği bağlantıyı isteyin.');
    el('giris').hidden = true;
    return;
  }
  el('giris').onsubmit = function (e) {
    e.preventDefault();
    durum.sifre = el('sifre').value.trim();
    mesaj('Yükleniyor…');
    yukle().then(function () { mesaj(''); }).catch(function (h) { mesaj(h.message); });
  };
  el('gezi').onchange = function () {
    var f = fark();
    if ((f.ekle.length || f.cikar.length || durum.yeni.length) && !confirm('Gönderilmemiş işaretler silinecek. Devam?')) {
      el('gezi').value = durum.gezi.id;
      return;
    }
    geziSec(el('gezi').value);
  };
  el('ara').oninput = ciz;
  el('cipler').onclick = function (e) {
    if (e.target.dataset.s !== undefined) { durum.sinif = e.target.dataset.s; ciz(); }
  };
  el('liste').onchange = function (e) {
    var n = e.target.dataset.n;
    if (n === undefined) return;
    if (e.target.checked) durum.secim.add(n); else durum.secim.delete(n);
    dugme();
  };
  el('yEkle').onclick = function () {
    var ad = el('yAd').value.trim(), sinif = el('ySinif').value.trim();
    if (!durum.gezi || !ad || !sinif) { mesaj('Ad soyad ve sınıf yazın.'); return; }
    durum.yeni.push({ ad: ad, sinif: sinif, no: el('yNo').value.trim() });
    el('yAd').value = el('ySinif').value = el('yNo').value = '';
    mesaj('Eklendi; Gönder düğmesine basın.');
    ciz();
  };
  el('gonder').onclick = function () {
    var f = fark();
    el('gonder').disabled = true;
    mesaj('Gönderiliyor…');
    sor({ islem: 'gezi_gonder', geziId: durum.gezi.id, ekle: f.ekle, cikar: f.cikar, yeni: durum.yeni })
      .then(yukle).then(function () { mesaj('Gönderildi. Teşekkürler.'); })
      .catch(function (h) { mesaj(h.message); dugme(); });
  };
}

if (typeof module !== 'undefined') {
  module.exports = { app_geziParca: app_geziParca, app_geziFark: app_geziFark };
} else {
  app_geziSayfa();
}
