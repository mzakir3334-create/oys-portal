// portal/web/ogretmen – app_kilit.js – Sürüm 0.30.0 – 26.12.2026 – Hazırlayan: mindinanio
// İsteğe bağlı telefon kilidi (desen ya da 4 rakamlı PIN). Karekodun yerine geçmez, hiçbir şey sunucuya gitmez.
// Açılışta ve 5 dakika arka planda kalınca sorulur; 5 yanlışta bağlantı ve telefondaki bilgiler silinir.
// Meraklı birine karşıdır, telefonu teknik olarak kurcalayana karşı değil (özet telefonda durur).

var APP_KILIT_DEPO = 'ogr_kilit', APP_KILIT_SON = 'ogr_kilit_son', APP_KILIT_RED = 'ogr_kilit_red';
var APP_KILIT_HAK = 5, APP_KILIT_SURE = 5 * 60000, APP_KILIT_NOKTA = 5, APP_KILIT_PIN = 4;

function app_kilitOku(depo) {
  try {
    var k = JSON.parse(depo.getItem(APP_KILIT_DEPO));
    return k && (k.t === 'desen' || k.t === 'pin') && k.ozet ? k : null;
  } catch (e) { return null; }
}

function app_kilitOzet(metin) {
  var h = 2166136261, i, n;
  for (n = 0; n < 500; n++) for (i = 0; i < metin.length; i++) h = Math.imul(h ^ metin.charCodeAt(i), 16777619) >>> 0;
  return h.toString(16);
}

function app_kilitGecerli(t, deger) {
  if (t === 'pin') return new RegExp('^\\d{' + APP_KILIT_PIN + '}$').test(deger);
  return /^[0-8]+$/.test(deger) && deger.length >= APP_KILIT_NOKTA && new Set(deger).size === deger.length;
}

function app_kilitKaydet(depo, t, deger, tuz) {
  if (!app_kilitGecerli(t, deger)) return false;
  tuz = tuz || Math.random().toString(36).slice(2, 10);
  depo.setItem(APP_KILIT_DEPO, JSON.stringify({ t: t, tuz: tuz, ozet: app_kilitOzet(tuz + ':' + deger), y: 0 }));
  return true;
}

// Deneme sayacı önce yazılır: sayfayı yenilemek hak kazandırmaz. Döner: {ok, kalan}
function app_kilitDene(depo, deger) {
  var k = app_kilitOku(depo);
  if (!k) return { ok: true, kalan: APP_KILIT_HAK };
  k.y = (k.y || 0) + 1;
  depo.setItem(APP_KILIT_DEPO, JSON.stringify(k));
  if (k.y <= APP_KILIT_HAK && app_kilitOzet(k.tuz + ':' + deger) === k.ozet) {
    k.y = 0;
    depo.setItem(APP_KILIT_DEPO, JSON.stringify(k));
    return { ok: true, kalan: APP_KILIT_HAK };
  }
  return { ok: false, kalan: Math.max(0, APP_KILIT_HAK - k.y) };
}

// Bağlantı ve telefondaki bütün öğretmen bilgileri silinir. Bu telefonda işlenmiş bağlantılar "reddedilen" listesine
// yazılır: iPhone ana ekran simgesi adresinde sakladığı anahtarla kendiliğinden yeniden bağlanamaz (app_bag.js).
function app_kilitSil(depo) {
  var red = [];
  ['ogr_bag_gorulen', 'ogr_bag', 'ogr_bag_cikis', APP_KILIT_RED].forEach(function (a) {
    try {
      var v = JSON.parse(depo.getItem(a));
      if (a === 'ogr_bag' && v) v = [JSON.stringify(v)];
      [].concat(v || []).forEach(function (x) { if (red.indexOf(x) < 0) red.push(x); });
    } catch (e) { /* bozuk kayıt */ }
  });
  var sil = [], i, a;
  for (i = 0; i < depo.length; i++) { a = depo.key(i); if (/^ogr/.test(a) && a !== 'ogr_cihaz') sil.push(a); }
  sil.forEach(function (x) { depo.removeItem(x); });
  depo.setItem(APP_KILIT_RED, JSON.stringify(red.slice(-20)));
}

// Desende iki nokta arasında kalan nokta atlanmaz (0→2 çizgisi 1'den geçer).
function app_kilitEkle(yol, n) {
  if (yol.indexOf(n) >= 0) return yol;
  if (yol.length) {
    var a = +yol[yol.length - 1], b = +n, r = (Math.floor(a / 3) + Math.floor(b / 3)) / 2, s = (a % 3 + b % 3) / 2;
    if (r % 1 === 0 && s % 1 === 0 && yol.indexOf(String(r * 3 + s)) < 0) yol += r * 3 + s;
  }
  return yol + n;
}

// Son görülmeden bu yana süre dolduysa (ya da yeni açılışsa) kilit sorulur.
function app_kilitGerek(depo, oturum, simdi) {
  if (!app_kilitOku(depo)) return false;
  var son = +(oturum.getItem(APP_KILIT_SON) || 0);
  return !son || simdi - son > APP_KILIT_SURE;
}

// ---------------- ekran ----------------
// secim: {kip: 'ac' | 'dogrula' | 'kur', bitti(), vazgec()}
function app_kilitEkran(secim) {
  var doc = document, depo = window.localStorage, oturum = window.sessionStorage, kip = secim.kip;
  var k = app_kilitOku(depo), tur = k ? k.t : 'desen', ilk = '', deger = '', mesaj = '', cizim = false;
  var L = doc.getElementById('kilit');
  if (L) L.parentNode.removeChild(L);
  L = doc.createElement('div'); L.id = 'kilit'; L.className = 'lock on';
  L.setAttribute('role', 'dialog'); L.setAttribute('aria-modal', 'true'); L.setAttribute('aria-label', 'Telefon kilidi');
  doc.body.appendChild(L);
  var arka = doc.getElementById('ph'); if (arka) arka.inert = true;

  function el(tag, cls, metin) { var x = doc.createElement(tag); if (cls) x.className = cls; if (metin != null) x.textContent = metin; return x; }
  function dugme(cls, metin, is) { var b = el('button', cls, metin); b.type = 'button'; b.onclick = is; return b; }
  function kapat() {
    doc.removeEventListener('keydown', tus, true);
    if (L.parentNode) L.parentNode.removeChild(L);
    if (arka) arka.inert = false;
  }

  function tamam() {
    var v = deger; deger = '';
    if (kip === 'kur') {
      if (!app_kilitGecerli(tur, v)) mesaj = 'En az ' + APP_KILIT_NOKTA + ' nokta birleştir.';
      else if (!ilk) { ilk = v; mesaj = ''; }
      else if (v !== ilk) { ilk = ''; mesaj = 'İkisi aynı olmadı. Baştan çiz.'; if (tur === 'pin') mesaj = 'İki PIN aynı olmadı. Baştan gir.'; }
      else { app_kilitKaydet(depo, tur, v); oturum.setItem(APP_KILIT_SON, String(Date.now())); kapat(); return secim.bitti(); }
      return ciz();
    }
    var r = app_kilitDene(depo, v);
    if (r.ok) { oturum.setItem(APP_KILIT_SON, String(Date.now())); kapat(); return secim.bitti(); }
    if (!r.kalan) { app_kilitSil(depo); oturum.clear(); location.reload(); return; }
    mesaj = 'Yanlış. ' + r.kalan + ' hakkın kaldı; biterse telefondaki bilgiler silinir.';
    ciz();
  }

  function rakam(t) {
    if (t === 'Sil') deger = deger.slice(0, -1); else if (deger.length < APP_KILIT_PIN) deger += t;
    mesaj = '';
    if (deger.length === APP_KILIT_PIN) return tamam();
    ciz();
  }
  function tus(e) {
    if (tur !== 'pin') return;
    if (/^\d$/.test(e.key)) rakam(e.key); else if (e.key === 'Backspace') rakam('Sil'); else return;
    e.preventDefault(); e.stopPropagation();
  }

  function desen() {
    var NS = 'http://www.w3.org/2000/svg', s = doc.createElementNS(NS, 'svg'), noktalar = [];
    s.setAttribute('viewBox', '0 0 300 300'); s.setAttribute('class', 'dsn');
    s.setAttribute('aria-label', 'Desen alanı. Ekran okuyucu kullanıyorsan PIN seçeneğini kullan.');
    var cizgi = doc.createElementNS(NS, 'polyline'); s.appendChild(cizgi);
    for (var i = 0; i < 9; i++) {
      var c = doc.createElementNS(NS, 'circle'), m = [50 + (i % 3) * 100, 50 + Math.floor(i / 3) * 100];
      c.setAttribute('cx', m[0]); c.setAttribute('cy', m[1]); c.setAttribute('r', 13); s.appendChild(c); noktalar.push(c);
    }
    function izle(e) {
      var k = s.getBoundingClientRect(), x = (e.clientX - k.left) * 300 / k.width, y = (e.clientY - k.top) * 300 / k.height;
      var sutun = Math.round((x - 50) / 100), satir = Math.round((y - 50) / 100);
      if (sutun >= 0 && sutun < 3 && satir >= 0 && satir < 3 && Math.hypot(x - 50 - sutun * 100, y - 50 - satir * 100) < 36) deger = app_kilitEkle(deger, String(satir * 3 + sutun));
      var p = deger.split('').map(function (n) { noktalar[+n].setAttribute('class', 'sec'); return (50 + (n % 3) * 100) + ',' + (50 + Math.floor(n / 3) * 100); });
      if (p.length) cizgi.setAttribute('points', p.join(' ') + ' ' + x + ',' + y);
    }
    s.addEventListener('pointerdown', function (e) {
      e.preventDefault(); cizim = true; deger = ''; cizgi.setAttribute('points', '');
      noktalar.forEach(function (c) { c.removeAttribute('class'); });
      try { s.setPointerCapture(e.pointerId); } catch (h) { /* eski tarayıcı */ }
      izle(e);
    });
    s.addEventListener('pointermove', function (e) { if (cizim) izle(e); });
    s.addEventListener('pointerup', function () { if (!cizim) return; cizim = false; if (deger) tamam(); });
    s.addEventListener('pointercancel', function () { cizim = false; deger = ''; ciz(); });
    return s;
  }

  function ciz() {
    L.textContent = '';
    var ad = tur === 'pin' ? 'PIN' : 'desen';
    L.appendChild(el('h1', '', kip === 'kur' ? (ilk ? 'Bir kez daha' : tur === 'pin' ? 'PIN belirle' : 'Desen çiz') : tur === 'pin' ? 'PIN gir' : 'Desenini çiz'));
    L.appendChild(el('p', 'sub', kip === 'kur' ? (ilk ? 'Aynı ' + (tur === 'pin' ? 'PIN\'i yeniden gir.' : 'deseni yeniden çiz.') : (tur === 'pin' ? '4 rakam gir.' : 'En az ' + APP_KILIT_NOKTA + ' noktayı parmağını kaldırmadan birleştir.') + ' Unutursan karekodu yeniden okutman gerekir; notların da silinir.') : 'Öğretmen uygulaması kilitli.'));
    var er = el('div', 'er', mesaj); er.setAttribute('role', 'alert'); L.appendChild(er);
    if (tur === 'pin') {
      var kutu = el('div', 'cod'); kutu.setAttribute('aria-label', deger.length + ' rakam girildi');
      for (var i = 0; i < APP_KILIT_PIN; i++) kutu.appendChild(el('i', i === deger.length ? 'f' : '', i < deger.length ? '•' : ''));
      L.appendChild(kutu);
      var kp = el('div', 'kp');
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'Sil'].forEach(function (t) {
        if (t === '') return kp.appendChild(el('span'));
        var b = dugme(t === 'Sil' ? 'gh' : '', t === 'Sil' ? '⌫' : t, function () { rakam(t); });
        if (t === 'Sil') b.setAttribute('aria-label', 'Sil');
        kp.appendChild(b);
      });
      L.appendChild(kp);
    } else L.appendChild(desen());
    if (kip === 'kur' && !ilk) L.appendChild(dugme('geri', tur === 'pin' ? 'Desen kullan' : 'PIN kullan', function () { tur = tur === 'pin' ? 'desen' : 'pin'; deger = mesaj = ''; ciz(); }));
    if (kip === 'ac') L.appendChild(dugme('geri', 'Unuttum (' + ad + ')', function () {
      if (confirm('Bağlantı, notların ve telefondaki bütün bilgiler silinecek. Karekodu yeniden okutman gerekecek. Silinsin mi?')) { app_kilitSil(depo); oturum.clear(); location.reload(); }
    }));
    else L.appendChild(dugme('geri', 'Vazgeç', function () { kapat(); if (secim.vazgec) secim.vazgec(); }));
  }

  doc.addEventListener('keydown', tus, true);
  ciz();
}

// Açılışta ve 5 dakika arka planda kalınca kilidi gösterir.
function app_kilitBekci() {
  var depo, oturum;
  try { depo = window.localStorage; oturum = window.sessionStorage; } catch (e) { return; }
  var acik = true;
  function gordu() { if (acik) oturum.setItem(APP_KILIT_SON, String(Date.now())); }
  function sor() {
    if (!app_kilitGerek(depo, oturum, Date.now())) return gordu();
    acik = false; oturum.removeItem(APP_KILIT_SON);
    // Kilit ekranı yalnız ana uygulamadadır; tutanak sayfası doğrudan açılırsa oraya döner.
    if (!document.getElementById('ph')) { document.body.hidden = true; location.replace('./'); return; }
    app_kilitEkran({ kip: 'ac', bitti: function () { acik = true; } });
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) gordu(); else if (acik) sor(); });
  window.addEventListener('pagehide', gordu);
  sor();
}

if (typeof module !== 'undefined') {
  module.exports = { app_kilitOku: app_kilitOku, app_kilitKaydet: app_kilitKaydet, app_kilitDene: app_kilitDene, app_kilitSil: app_kilitSil, app_kilitEkle: app_kilitEkle, app_kilitGerek: app_kilitGerek };
} else if (document.body) app_kilitBekci();
