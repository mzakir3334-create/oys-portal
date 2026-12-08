// portal/web – app_talep.js – Sürüm 0.1.0 – 08.12.2026 – Hazırlayan: Mehmet Zakir
// Öğretmen talep sayfası (talep.html = paneldeki dp_talepEkrani.html'in kopyası; araclar/portal_talep_kopyala.py).
// Bağlantı: talep.html#k=<kod>&a=<anahtar>&u=<uç adresi>. Parça (#…) sunucuya gitmez; okunduktan sonra adres
// çubuğundan silinir, oturum boyunca sessionStorage'da durur. Sayfanın google.script.run çağrıları burada portal
// ucuna yönlendirilir: dp_talepEkraniGetir → islem 'talep', dp_talepKaydet → islem 'talep_gonder'.

var APP_TALEP_DEPO = 'oys_talep';

function app_talepParca(hash) {
  var p = {};
  String(hash || '').replace(/^#/, '').split('&').forEach(function (x) {
    var i = x.indexOf('=');
    if (i > 0) {
      try { p[x.slice(0, i)] = decodeURIComponent(x.slice(i + 1)); } catch (e) { /* bozuk parça */ }
    }
  });
  return { kod: String(p.k || '').trim().toUpperCase(), anahtar: String(p.a || '').replace(/[\s"',]/g, ''),
    uc: /^https:\/\//.test(p.u || '') ? p.u : '' };
}

// Parçadan ya da oturum deposundan giriş bilgisi; parça varsa depoya yazılır ve adresten silinir.
function app_talepGiris(konum, gecmis, depo) {
  var g = app_talepParca(konum.hash);
  if (g.kod && g.anahtar && g.uc) {
    try { depo.setItem(APP_TALEP_DEPO, JSON.stringify(g)); } catch (e) { /* depo yok */ }
    try { gecmis.replaceState(null, '', konum.pathname + konum.search); } catch (e) { /* eski tarayıcı */ }
    return g;
  }
  try { return JSON.parse(depo.getItem(APP_TALEP_DEPO)) || g; } catch (e) { return g; }
}

// Ucun yanıtını panel ekranının beklediği biçime çevirir.
function app_talepYanit(islev, y) {
  if (!y || !y.ok) return { hata: (y && y.hata) || 'Beklenmeyen yanıt' };
  if (islev === 'dp_talepKaydet') {
    return { tamam: true, uyarilar: [], mesaj: 'Talebiniz gönderildi. İdare aldıktan ve onayladıktan sonra programa ' +
      'girer. Sayfayı yeniden açınca yeni talebiniz idare aldıktan sonra görünür; kaydedilemezse nedeni burada yazar.' };
  }
  return y;
}

function app_talepGovde(giris, islev, args) {
  if (islev === 'dp_talepEkraniGetir') return { islem: 'talep', kod: giris.kod, anahtar: giris.anahtar };
  return { islem: 'talep_gonder', kod: giris.kod, anahtar: giris.anahtar, veri: args[1] };
}

// google.script.run benzeri: withSuccessHandler(f).withFailureHandler(h).<islev>(…)
function app_talepRun(giris, gonder) {
  function zincir(basari, hata) {
    var z = {
      withSuccessHandler: function (f) { return zincir(f, hata); },
      withFailureHandler: function (f) { return zincir(basari, f); }
    };
    ['dp_talepEkraniGetir', 'dp_talepKaydet'].forEach(function (islev) {
      z[islev] = function () {
        if (!giris.kod || !giris.anahtar || !giris.uc) {
          basari({ hata: 'Bağlantı eksik. İdareden kişisel bağlantınızı isteyin.' });
          return;
        }
        gonder(giris.uc, app_talepGovde(giris, islev, Array.prototype.slice.call(arguments)))
          .then(function (y) { basari(app_talepYanit(islev, y)); })
          .catch(function () { if (hata) hata({ message: 'Uca ulaşılamadı' }); });
      };
    });
    return z;
  }
  return zincir(function () {}, null);
}

function app_talepUca(url, govde) {
  // text/plain: Apps Script'e CORS ön isteği gönderilmez.
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(govde) }).then(function (r) { return r.json(); });
}

if (typeof module !== 'undefined') {
  module.exports = { app_talepParca: app_talepParca, app_talepGiris: app_talepGiris, app_talepYanit: app_talepYanit,
    app_talepGovde: app_talepGovde, app_talepRun: app_talepRun };
} else {
  var APP_TALEP_GIRIS = app_talepGiris(window.location, window.history, window.sessionStorage);
  window.google = { script: { run: app_talepRun(APP_TALEP_GIRIS, app_talepUca) } };
}
