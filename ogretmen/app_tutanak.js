// portal/web/ogretmen – app_tutanak.js – Sürüm 0.3.0 – 26.12.2026 – Hazırlayan: mindinanio
// tutanak.html ekranı: eski telefon sayfasının betiği; sunucu çağrıları portal ucuna (işlem 'tutanak') gider.
// 0.2.0: ayrı tutanak kodu yok; öğretmen uygulamadaki kişisel anahtarıyla tanınır.
// 0.3.0: yarım kalan yazı (metin, tarih, yer, davranış) telefonda taslak kalır; gönderilince ya da 1 gün sonra silinir.
// Seçilen öğrenci, imzacı ve fotoğraf saklanmaz.
(function () {
  try { localStorage.removeItem('ogrKod'); localStorage.removeItem('ogrTutCihaz'); } catch (e) { /* eski tutanak kodu artık kullanılmaz */ }
  var YERLER = ['Sınıf','Koridor','Okul bahçesi','Kantin','Tuvalet','Spor salonu','Merdiven','Tören alanı','Servis aracı','Okul çevresi','Sosyal medya / çevrim içi','Diğer'];
  var $ = function (id) { return document.getElementById(id); };
  var ogretmenler = [], benim = '';
  var girildi = false, secilenOgrenci = null, fotolar = [], gonderimNo = '', zamanlayici = null, aramaSayac = 0, gonderiliyor = false, adSayac = 0, adZaman = null;

  // Portal ucu uygulamanın telefonda kayıtlı okul bağlantısındadır (karekod); sayfa kendi başına adres taşımaz.
  var bag = null;
  try { bag = app_bagOku(localStorage); } catch (e) { /* depo yok */ }
  function gs(fn) {
    var a = Array.prototype.slice.call(arguments, 1);
    if (!bag || !bag.portal || !bag.anahtar) return Promise.reject(new Error('Okul bağlantısı bulunamadı. Uygulamayı okulunuzun karekoduyla açın.'));
    return app_bagUca(bag.portal, { islem: 'tutanak', fn: fn, args: a, ogretmen: bag.kod, anahtar: bag.anahtar })
      .catch(function () { throw new Error('Sunucuya ulaşılamadı, internet bağlantınızı kontrol edin.'); })
      .then(function (y) { if (!y || !y.ok) throw new Error((y && y.hata) || 'Beklenmeyen yanıt'); return y.v; });
  }
  function goster(id) { ['ekGiris', 'ekForm', 'ekTamam'].forEach(function (x) { $(x).classList.toggle('gizli', x !== id); }); window.scrollTo(0, 0); }
  function sekme(id) {
    ['pYeni', 'pGecmis', 'pListe', 'pYardim'].forEach(function (x) { $(x).classList.toggle('gizli', x !== id); });
    Array.prototype.forEach.call(document.querySelectorAll('.sekme'), function (a) { a.classList.toggle('aktif', a.getAttribute('data-sekme') === id); });
    if (id === 'pGecmis') gecmisYukle();
  }
  function saatYaz() {
    var n = new Date(), p = function (x) { return (x < 10 ? '0' : '') + x; };
    var ay = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
    $('saat').textContent = p(n.getHours()) + ':' + p(n.getMinutes());
    $('tarihYaz').textContent = n.getDate() + ' ' + ay[n.getMonth()] + ' ' + n.getFullYear();
  }
  saatYaz(); setInterval(saatYaz, 20000);
  function hataYaz(yer, m) { $(yer).innerHTML = m ? '<div class="hata"></div>' : ''; if (m) $(yer).firstChild.textContent = m; }
  function yeniNo() { return 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  var ARA_NOT = $('araNot').textContent;
  function taslakYaz() {
    var m = $('acik').value;
    app_bagTaslakYaz(localStorage, 'tutanak', m.trim() || $('yer').value || $('madde').value
      ? { no: gonderimNo, tarih: $('tarih').value, yer: $('yer').value, madde: $('madde').value, acik: m } : null);
  }
  function taslakSil() { app_bagTaslakYaz(localStorage, 'tutanak', null); }
  function taslakGetir() {
    var t = app_bagTaslakOku(localStorage, 'tutanak');
    if (!t) return;
    if (t.no) gonderimNo = t.no; // yanıtı yolda kaybolan gönderim yeniden denenirse ikinci tutanak oluşmasın
    if (t.tarih && t.tarih <= $('tarih').max) $('tarih').value = t.tarih;
    $('yer').value = t.yer || ''; $('madde').value = t.madde || '';
    $('acik').value = t.acik || ''; $('say').textContent = String($('acik').value.length);
    $('araNot').textContent = 'Yarım kalan tutanağınız geri geldi. Öğrenciyi, varsa imzacıyı ve fotoğrafı yeniden seçin.';
  }

  function giris() {
    $('btnGiris').classList.add('gizli'); $('btnGeri').classList.add('gizli'); $('girisNot').textContent = 'Açılıyor…'; hataYaz('girisHata', '');
    return gs('giris').then(function (d) {
      girildi = true; ogretmenler = d.ogretmenler || []; benim = d.ad;
      $('altBaslik').textContent = d.ad + (d.okul ? ' · ' + d.okul : '');
      YERLER.forEach(function (y) { var o = document.createElement('option'); o.value = y; o.textContent = y; $('yer').appendChild(o); });
      var grup = {}, etk = { a: 'Uyarma gerektirenler', b: 'Kınama gerektirenler', c: 'Okul değiştirme gerektirenler' };
      (d.davranislar || []).forEach(function (m) {
        if (!grup[m.fikra]) { var g = document.createElement('optgroup'); g.label = etk[m.fikra] || m.fikra; grup[m.fikra] = g; $('madde').appendChild(g); }
        var o = document.createElement('option'); o.value = m.id; o.textContent = m.metin.length > 90 ? m.metin.slice(0, 90) + '…' : m.metin; grup[m.fikra].appendChild(o);
      });
      $('tarih').max = d.bugun; $('tarih').value = d.bugun;
      yeniForm(); taslakGetir(); goster('ekForm'); sekme('pYeni'); gecmisYukle();
    }).catch(function (e) { $('girisNot').textContent = ''; hataYaz('girisHata', e.message); $('btnGiris').classList.remove('gizli'); $('btnGeri').classList.remove('gizli'); });
  }

  function yeniForm() {
    secilenOgrenci = null; fotolar = []; gonderimNo = yeniNo();
    $('secili').classList.add('gizli'); $('araKutu').classList.remove('gizli'); $('ara').value = ''; $('sonuc').classList.add('gizli');
    $('acik').value = ''; $('say').textContent = '0'; $('yer').value = ''; $('madde').value = ''; $('foto').value = ''; $('fotolar').innerHTML = '';
    $('araNot').textContent = ARA_NOT;
    hataYaz('formHata', ''); $('adOnay').classList.add('gizli'); $('adOnay').innerHTML = '';
    $('imzacilar').innerHTML = ''; imzaSatiri();
  }

  function imzaSatiri() {
    var d = document.createElement('div'); d.className = 'isr'; d.style.marginBottom = '8px';
    var s = document.createElement('select'); s.className = 'isSec';
    var o0 = document.createElement('option'); o0.value = ''; o0.textContent = 'Öğretmen seçin…'; s.appendChild(o0);
    ogretmenler.forEach(function (o) { if (o.ad === benim) return; var x = document.createElement('option'); x.value = o.ad; x.textContent = o.ad + (o.brans ? ' (' + o.brans + ')' : ''); s.appendChild(x); });
    var oe = document.createElement('option'); oe.value = '__elle'; oe.textContent = '✎ Listede yok, adını yazacağım'; s.appendChild(oe);
    var t = document.createElement('input'); t.type = 'text'; t.className = 'isElle gizli'; t.placeholder = 'Adı soyadı'; t.style.marginTop = '6px';
    s.addEventListener('change', function () { t.classList.toggle('gizli', s.value !== '__elle'); if (s.value === '__elle') t.focus(); });
    d.appendChild(s); d.appendChild(t); $('imzacilar').appendChild(d);
  }
  function imzalariTopla() {
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll('.isr'), function (r) {
      var sv = r.querySelector('.isSec').value;
      var ad = sv === '__elle' ? r.querySelector('.isElle').value.trim() : sv;
      if (ad) out.push({ ad: ad, unvan: 'Nöbetçi Öğretmen' });
    });
    return out;
  }

  function aramaYap(kutuId, ulId, secFn, sayacAd) {
    var q = $(kutuId).value.trim();
    var ul = $(ulId);
    if (q.length < 2) { ul.classList.add('gizli'); return; }
    var sayac = ++aramaSayac;
    gs('ara', q).then(function (l) {
      if (sayac !== aramaSayac) return;
      ul.innerHTML = '';
      if (!l.length) { var li = document.createElement('li'); li.textContent = 'Öğrenci bulunamadı'; li.style.color = '#5c6b8a'; ul.appendChild(li); }
      l.forEach(function (s) {
        var li = document.createElement('li');
        var a = document.createElement('span'); a.textContent = s.ad;
        var b = document.createElement('small'); b.textContent = s.sinif + (s.sube ? '/' + s.sube : '') + (s.no ? ' · No ' + s.no : '');
        li.appendChild(a); li.appendChild(b);
        li.addEventListener('click', function () { secFn(s); });
        ul.appendChild(li);
      });
      ul.classList.remove('gizli');
    }).catch(function (e) { hataYaz('formHata', e.message); });
  }
  function sec(s) {
    secilenOgrenci = s;
    $('sAd').textContent = s.ad; $('sBilgi').textContent = s.sinif + (s.sube ? '/' + s.sube : '') + (s.no ? ' · No ' + s.no : '');
    $('secili').classList.remove('gizli'); $('araKutu').classList.add('gizli'); $('sonuc').classList.add('gizli');
  }
  function listedenSec(s) { sec(s); $('ara2').value = ''; $('sonuc2').classList.add('gizli'); sekme('pYeni'); }

  // Açıklamada geçen öğrenci adlarını "Ad SOYAD (7/A)" biçiminde tamamlar
  function sinifYazi(s) { return s.sinif + (s.sube ? '/' + s.sube : ''); }
  function adTaraYap() {
    var metin = $('acik').value;
    if (!girildi || metin.trim().length < 5) return Promise.resolve();
    var sayac = ++adSayac;
    return gs('adTara', metin).then(function (l) {
      if (sayac !== adSayac || $('acik').value !== metin) return;
      var kutu = $('adOnay'), belirsiz = [], yazilan = [];
      var ta = $('acik'), imlec = ta.selectionStart;
      var kesin = l.filter(function (g) { return g.adaylar.length === 1; });
      l.filter(function (g) { return g.adaylar.length > 1; }).forEach(function (g) { belirsiz.push(g); });
      var yeni = metin;
      kesin.sort(function (a, b) { return b.bas - a.bas; }).forEach(function (g) {
        var s = g.adaylar[0], rep = s.ad + ' (' + sinifYazi(s) + ')' + (g.ek || '');
        yeni = yeni.slice(0, g.bas) + rep + yeni.slice(g.bit);
        var fark = rep.length - (g.bit - g.bas);
        if (imlec >= g.bit) imlec += fark; else if (imlec > g.bas) imlec = g.bas + rep.length;
        yazilan.push(s);
      });
      if (yeni !== metin) { ta.value = yeni; try { ta.setSelectionRange(imlec, imlec); } catch (e) { /* yok say */ } $('say').textContent = String(yeni.length); }
      if (!secilenOgrenci && kesin.length) sec(kesin[kesin.length - 1].adaylar[0]);
      kutu.innerHTML = '';
      if (yazilan.length) { var p = document.createElement('div'); p.textContent = '✔ Tamamlandı: ' + yazilan.map(function (s) { return s.ad + ' (' + sinifYazi(s) + ')'; }).reverse().join(', '); kutu.appendChild(p); }
      belirsiz.forEach(function (g) {
        var q = document.createElement('div'); q.appendChild(document.createTextNode('Birden fazla öğrenci eşleşti, seçin: '));
        g.adaylar.forEach(function (s) {
          var c = document.createElement('span'); c.className = 'ch'; c.textContent = s.ad + ' (' + sinifYazi(s) + ')';
          c.addEventListener('click', function () {
            var t = $('acik').value, tt = t.slice(g.bas, g.bit);
            if (t.slice(g.bas, g.bit) === metin.slice(g.bas, g.bit) || tt) { $('acik').value = t.slice(0, g.bas) + s.ad + ' (' + sinifYazi(s) + ')' + (g.ek || '') + t.slice(g.bit); $('say').textContent = String($('acik').value.length); }
            if (!secilenOgrenci) sec(s);
            q.remove(); if (!kutu.children.length) kutu.classList.add('gizli');
          });
          q.appendChild(c);
        });
        kutu.appendChild(q);
      });
      kutu.classList.toggle('gizli', !kutu.children.length);
    }).catch(function () { /* sessiz: otomatik tamamlama zorunlu değil */ });
  }

  function kucult(dosya) {
    return new Promise(function (ok) {
      var r = new FileReader();
      r.onload = function () {
        var img = new Image();
        img.onload = function () {
          var m = 1400, s = Math.min(1, m / Math.max(img.width, img.height));
          var c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          ok(c.toDataURL('image/jpeg', 0.8));
        };
        img.onerror = function () { ok(null); };
        img.src = r.result;
      };
      r.onerror = function () { ok(null); };
      r.readAsDataURL(dosya);
    });
  }
  function fotoCiz() {
    var k = $('fotolar'); k.innerHTML = '';
    fotolar.forEach(function (f, i) {
      var d = document.createElement('div'); var im = document.createElement('img'); im.src = f; var x = document.createElement('b'); x.textContent = '×';
      x.addEventListener('click', function () { fotolar.splice(i, 1); fotoCiz(); });
      d.appendChild(im); d.appendChild(x); k.appendChild(d);
    });
  }

  function gecmisYukle() {
    gs('benimkiler').then(function (l) {
      var ul = $('gecmis'); ul.innerHTML = '';
      var bek = l.filter(function (x) { return x.durum === 'Gönderildi'; }).length; $('zilSay').textContent = String(bek); $('zil').classList.toggle('gizli', !bek);
      if (!l.length) { ul.innerHTML = '<li class="not">Henüz bildirim göndermediniz.</li>'; return; }
      l.forEach(function (x) {
        var li = document.createElement('li');
        var t = x.tarih ? x.tarih.split('-').reverse().join('.') : '';
        li.textContent = x.ogrenci + ' (' + x.sinif + ') · ' + t + ' ';
        var r = document.createElement('span'); r.className = 'rozet' + (x.durum === 'Gönderildi' ? '' : ' ok'); r.textContent = x.durum; li.appendChild(r);
        ul.appendChild(li);
      });
    }).catch(function () { $('gecmis').innerHTML = '<li class="not">Liste alınamadı.</li>'; });
  }

  $('btnGiris').addEventListener('click', giris);
  $('ara').addEventListener('input', function () { clearTimeout(zamanlayici); zamanlayici = setTimeout(function () { aramaYap('ara', 'sonuc', sec); }, 350); });
  $('ara2').addEventListener('input', function () { clearTimeout(zamanlayici); zamanlayici = setTimeout(function () { aramaYap('ara2', 'sonuc2', listedenSec); }, 350); });
  Array.prototype.forEach.call(document.querySelectorAll('.sekme'), function (a) { a.addEventListener('click', function (e) { e.preventDefault(); sekme(a.getAttribute('data-sekme')); }); });
  $('gecmisYenile').addEventListener('click', gecmisYukle);
  $('btnTemizle').addEventListener('click', function () { taslakSil(); yeniForm(); });
  ['acik', 'tarih', 'yer', 'madde'].forEach(function (a) { ['input', 'change'].forEach(function (o) { $(a).addEventListener(o, taslakYaz); }); });
  ['btnUygulama', 'btnGeri'].forEach(function (b) { $(b).addEventListener('click', function () { location.href = './'; }); });
  $('sDegis').addEventListener('click', function () { secilenOgrenci = null; $('secili').classList.add('gizli'); $('araKutu').classList.remove('gizli'); $('ara').value = ''; $('ara').focus(); });
  $('acik').addEventListener('input', function () { $('say').textContent = String($('acik').value.length); clearTimeout(adZaman); adZaman = setTimeout(adTaraYap, 1000); });
  $('acik').addEventListener('blur', function () { clearTimeout(adZaman); adTaraYap(); });
  $('foto').addEventListener('change', function () {
    var liste = Array.prototype.slice.call($('foto').files || []);
    var kalan = 3 - fotolar.length;
    liste.slice(0, Math.max(kalan, 0)).reduce(function (p, f) { return p.then(function () { return kucult(f).then(function (d) { if (d) fotolar.push(d); else hataYaz('formHata', 'Bir fotoğraf okunamadı.'); }); }); }, Promise.resolve())
      .then(function () { fotoCiz(); $('foto').value = ''; });
  });
  $('imzaEkle').addEventListener('click', function () { if (document.querySelectorAll('.isr').length < 3) imzaSatiri(); });
  $('btnYeni').addEventListener('click', function () { yeniForm(); goster('ekForm'); sekme('pYeni'); gecmisYukle(); });
  $('btnGonder').addEventListener('click', function () {
    if (gonderiliyor) return;
    hataYaz('formHata', '');
    if (!secilenOgrenci) return hataYaz('formHata', 'Önce öğrenciyi seçin.');
    if (!$('tarih').value) return hataYaz('formHata', 'Olay tarihini seçin.');
    if ($('acik').value.trim().length < 10) return hataYaz('formHata', 'Olay açıklamasını biraz daha ayrıntılı yazın.');
    gonderiliyor = true; $('btnGonder').disabled = true; $('gonEtk').textContent = 'Gönderiliyor…';
    adTaraYap().then(function () { return gs('gonder', {
      no: gonderimNo, ogrenciId: secilenOgrenci.id, tarih: $('tarih').value, yer: $('yer').value, maddeId: $('madde').value || null,
      aciklama: $('acik').value, ekImzalar: imzalariTopla(), fotograflar: fotolar.map(function (f) { return { base64: f.split(',')[1], mime: 'image/jpeg' }; })
    }); }).then(function () { taslakSil(); goster('ekTamam'); })
      .catch(function (e) { hataYaz('formHata', e.message); window.scrollTo(0, document.body.scrollHeight); })
      .then(function () { gonderiliyor = false; $('btnGonder').disabled = false; $('gonEtk').textContent = 'Gönder'; });
  });

  giris();
})();
