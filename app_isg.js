// portal/web – app_isg.js – Sürüm 0.1.0 – 19.12.2026 – Hazırlayan: Mehmet Zakir
// İSG kat denetim formu (isg.html). Bağlantı: isg.html#a=<anahtar>&u=<uç adresi>.
// Parça (#…) sunucuya gitmez; okunduktan sonra adres çubuğundan silinir, oturum boyunca sessionStorage'da durur.

var APP_ISG_DEPO = 'oys_isg';

function app_isgParca(hash) {
  var p = {};
  String(hash || '').replace(/^#/, '').split('&').forEach(function (x) {
    var i = x.indexOf('=');
    if (i > 0) {
      try { p[x.slice(0, i)] = decodeURIComponent(x.slice(i + 1)); } catch (e) { /* bozuk parça */ }
    }
  });
  return { anahtar: String(p.a || '').replace(/[\s"',]/g, ''), uc: /^https:\/\//.test(p.u || '') ? p.u : '' };
}

// Gönderim gövdesi; işaretlenmemiş madde varsa null.
function app_isgGovde(anahtar, kat, denetleyen, cevaplar) {
  if (!kat || !String(denetleyen).trim() || cevaplar.some(function (c) { return !c.durum; })) return null;
  return { islem: 'isg_gonder', anahtar: anahtar, kat: kat, denetleyen: String(denetleyen).trim(), cevaplar: cevaplar };
}

function app_isgSayfa() {
  var el = function (id) { return document.getElementById(id); };
  var giris = app_isgParca(location.hash);
  try {
    if (giris.anahtar && giris.uc) {
      sessionStorage.setItem(APP_ISG_DEPO, JSON.stringify(giris));
      history.replaceState(null, '', location.pathname + location.search);
    } else giris = JSON.parse(sessionStorage.getItem(APP_ISG_DEPO)) || giris;
  } catch (e) { /* depo yok */ }

  function mesaj(m) { el('mesaj').textContent = m || ''; window.scrollTo(0, 0); }
  function sor(govde) {
    // text/plain: Apps Script'e CORS ön isteği gönderilmez.
    return fetch(giris.uc, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(govde) }).then(function (r) { return r.json(); })
      .then(function (y) { if (!y.ok) throw new Error(y.hata || 'Beklenmeyen yanıt'); return y; });
  }
  function yeni(etiket, sinif, metin) {
    var o = document.createElement(etiket);
    if (sinif) o.className = sinif;
    if (metin) o.textContent = metin;
    return o;
  }
  function ciz(v) {
    el('okul').textContent = v.okul || 'İSG Kat Denetimi';
    v.katlar.forEach(function (k) { el('kat').appendChild(yeni('option', '', k)); });
    v.maddeler.forEach(function (m) {
      var kart = yeni('div', 'kart madde');
      kart.dataset.m = m;
      kart.appendChild(yeni('div', '', m));
      var s = yeni('select');
      [['', 'Seçin'], ['uygun', 'Uygun'], ['uygunsuz', 'Uygun değil'], ['yok', 'Bu katta yok']].forEach(function (x) {
        var o = yeni('option', '', x[1]); o.value = x[0]; s.appendChild(o);
      });
      s.addEventListener('change', function () { kart.classList.toggle('kotu', s.value === 'uygunsuz'); });
      var not = yeni('input'); not.placeholder = 'Açıklama (isteğe bağlı)'; not.maxLength = 300;
      kart.appendChild(s); kart.appendChild(not);
      el('maddeler').appendChild(kart);
    });
    el('icerik').hidden = false;
    mesaj('');
  }

  el('gonder').addEventListener('click', function () {
    var cevaplar = Array.prototype.map.call(document.querySelectorAll('.madde'), function (k) {
      return { madde: k.dataset.m, durum: k.querySelector('select').value, not: k.querySelector('input').value };
    });
    var govde = app_isgGovde(giris.anahtar, el('kat').value, el('ad').value, cevaplar);
    if (!govde) { mesaj('Katı, adınızı ve bütün maddeleri işaretleyin.'); return; }
    el('gonder').disabled = true;
    sor(govde).then(function () {
      document.querySelectorAll('.madde select, .madde input').forEach(function (i) { i.value = ''; });
      document.querySelectorAll('.madde').forEach(function (k) { k.classList.remove('kotu'); });
      el('gonder').disabled = false;
      mesaj(govde.kat + ' formu gönderildi. İdare onaylayınca kayda girer.');
    }).catch(function (e) { el('gonder').disabled = false; mesaj('Gönderilemedi: ' + e.message); });
  });

  if (!giris.anahtar || !giris.uc) { mesaj('Bağlantı eksik. İdareden denetim bağlantısını isteyin.'); return; }
  mesaj('Yükleniyor…');
  sor({ islem: 'isg', anahtar: giris.anahtar }).then(ciz).catch(function (e) { mesaj(e.message); });
}

if (typeof module !== 'undefined') {
  module.exports = { app_isgParca: app_isgParca, app_isgGovde: app_isgGovde };
} else {
  app_isgSayfa();
}
