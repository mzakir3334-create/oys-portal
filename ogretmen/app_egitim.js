// portal/web/ogretmen – app_egitim.js – Sürüm 0.1.0 – 25.12.2026 – Hazırlayan: mindinanio
// İSG eğitimlerim (menüde Anketler'in altında): öğretmen kendi eğitim kaydını görür, yeni aldığı eğitimi idareye bildirir.
// Bildirim idare onaylayınca kayda geçer. Telefonda hiçbir şey saklanmaz.

var APP_EGT_HATA = {
  giris: 'Bağlantın geçersiz. Okul yönetiminden yeni karekod iste.', tarih: 'Eğitim tarihini kontrol et; ileri bir gün olamaz.',
  bitis: 'Geçerlilik bitişi bugünden önce olamaz.', ayni: 'Bu eğitimi zaten bildirdin, onay bekliyor.',
  cok: 'Onay bekleyen çok bildirimin var. Önce okul yönetimi onları işlesin.', istek: 'Bilgileri kontrol edip yeniden dene.'
};

// 'yyyy-MM-dd' → 'gg.aa.yyyy'
function app_egtGun(t) { return /^\d{4}-\d{2}-\d{2}$/.test(t || '') ? t.split('-').reverse().join('.') : ''; }

function app_egtDurum(e, bugun) { return e.bitis && e.bitis < bugun ? 'Süresi geçti' : 'Kayıtlı'; }

// h: {bag(), dtGoster(baslik, html), dtAcik(), govde(), esc, bildir(metin)}
function app_egitimKur(h) {
  var veri = null, acik = false, form = {}, mesgul = false, BASLIK = 'İSG eğitimlerim';

  function sor() {
    var b = h.bag();
    if (!b || !b.portal) return;
    app_bagUca(b.portal, { islem: 'egitim', alt: 'liste', ogretmen: b.kod, anahtar: b.anahtar }).then(function (y) {
      if (!y || !y.ok) { if (acik && h.dtAcik()) h.dtGoster(BASLIK, '<p class="dmt">' + h.esc(y && y.hata === 'giris' ? APP_EGT_HATA.giris : 'Bu bölüm okulunda henüz açılmamış.') + '</p>'); return; }
      formOku(); veri = y;
      if (acik && h.dtAcik()) ciz();
    }, function () { if (acik && h.dtAcik() && !veri) h.dtGoster(BASLIK, '<p class="dmt">İnternet bağlantısı gerekir.</p>'); });
  }

  function formOku() {
    var g = h.govde();
    if (g) Array.prototype.forEach.call(g.querySelectorAll('[data-egt]'), function (i) { form[i.getAttribute('data-egt')] = i.value; });
  }

  function satir(e, durum) {
    var alt = [app_egtGun(e.tarih), e.bitis ? 'geçerlilik ' + app_egtGun(e.bitis) : '', e.veren || ''].filter(Boolean).join(' · ');
    return '<div class="rw"><div class="a"><b>' + h.esc(e.ad) + '</b><span class="s">' + h.esc(alt) + '</span></div><span class="ekd">' + durum + '</span></div>';
  }

  function ciz() {
    if (!veri) return h.dtGoster(BASLIK, '<p class="dmt">Yükleniyor…</p>');
    var bugun = new Date().toLocaleDateString('sv-SE'), esc = h.esc;
    var alan = function (ad, etiket, tur) {
      return '<h4 class="ekq">' + etiket + '</h4><input class="eks" type="' + tur + '" data-egt="' + ad + '" aria-label="' + etiket + '" maxlength="120" value="' + esc(form[ad] || '') + '">';
    };
    var liste = veri.egitimler.map(function (e) { return satir(e, app_egtDurum(e, bugun)); }).join('')
      + veri.bekleyen.map(function (e) { return satir(e, 'Onay bekliyor'); }).join('');
    h.dtGoster(BASLIK, '<p class="dmt">Okuldaki ilk yardım, söndürme ve kurtarma görevleri bu eğitimlere göre dağıtılır.</p>'
      + (liste ? '<div class="rows">' + liste + '</div>' : '<p class="dmt">Kayıtlı eğitimin yok.</p>')
      + '<h4 class="ekq">Aldığın eğitimi bildir</h4><select class="eks" data-egt="egitim" aria-label="Eğitim">' + veri.turler.map(function (t) {
        return '<option value="' + esc(t.kod) + '"' + (t.kod === form.egitim ? ' selected' : '') + '>' + esc(t.ad) + '</option>';
      }).join('') + '</select>' + alan('tarih', 'Eğitim tarihi', 'date') + alan('bitis', 'Geçerlilik bitişi (varsa)', 'date')
      + alan('veren', 'Veren kurum', 'text') + '<p class="dmt">Belgenin aslını okul yönetimine göster; onaylanınca kaydına geçer.</p>'
      + '<button class="fin" type="button" style="margin-top:18px" data-egitim="gonder">İdareye bildir</button>');
  }

  function gonder() {
    var b = h.bag();
    if (mesgul || !b) return;
    formOku();
    if (!form.tarih) { h.bildir(APP_EGT_HATA.tarih); return; }
    mesgul = true;
    app_bagUca(b.portal, { islem: 'egitim', alt: 'gonder', ogretmen: b.kod, anahtar: b.anahtar, egitim: form.egitim, tarih: form.tarih,
      bitis: form.bitis || '', veren: form.veren || '' }).then(function (y) {
      mesgul = false;
      if (!y || !y.ok) { h.bildir((y && APP_EGT_HATA[y.hata]) || 'Gönderilemedi, biraz sonra yeniden dene.'); return; }
      veri = y; form = {};
      if (acik && h.dtAcik()) ciz();
      h.bildir('Bildirildi. Okul yönetimi onaylayınca kaydına geçer.');
    }, function () { mesgul = false; h.bildir('İnternet yok. Bağlanınca yeniden gönder.'); });
  }

  return {
    menu: function () {
      if (!h.bag() || !h.bag().portal) return '';
      return '<button type="button" data-egitim="menu"><svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM12 8.500v7M8.500 12h7"/></svg>İSG eğitimlerim</button>';
    },
    tikla: function (deger) {
      if (deger === 'menu') { acik = true; form = {}; ciz(); sor(); }
      if (deger === 'gonder') gonder();
    }
  };
}

if (typeof module !== 'undefined') module.exports = { app_egtGun: app_egtGun, app_egtDurum: app_egtDurum };
