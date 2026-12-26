// portal/web/ogretmen – config.js – Sürüm 0.30.0 – 26.12.2026 – Hazırlayan: mindinanio
// Okul bilgisi içermez: uç, idarenin verdiği bağlantıdan gelir (app_bag.js).
(function () {
  var ios = window.OGR_KLV ? OGR_KLV.ios() : /iPhone|iPad|iPod/.test(navigator.userAgent), depo;
  try { depo = window.localStorage; } catch (e) { depo = { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} }; }
  var b = app_bagBaslat(location, history, depo, function () { return confirm('Bu telefon başka bir okul bağlantısına kayıtlı. Yeni bağlantıya geçilsin mi?'); }, ios);
  // iPhone'da ana ekran uygulamasının deposu Safari'den ayrıdır: tanım dosyası kaldırılır ki simge, bağlantılı adresi saklasın.
  if (ios) { var m = document.querySelector('link[rel=manifest]'); if (m) m.parentNode.removeChild(m); }
  // Bağlantı açık sayfanın adres çubuğuna yapıştırılırsa tarayıcı sayfayı yeniden yüklemez.
  if (window.addEventListener) window.addEventListener('hashchange', function () { if (app_bagParca(location.hash)) location.reload(); });
  window.OGR_AYAR = {
    UC: b ? b.uc : '',
    BAG: b,
    YER: b && b.yer,
    SURUM: '0.30.0',
    ESKI_GUN: 7,           // bu kadar günden eskiyse gizlenir
    ESKI_SAAT: 12,        // önbellekteki bilgi bu süreden eskiyse uyarıyla gösterilir
    YENILE_DK: 5          // uygulama açık ve görünürken kaç dakikada bir yeniler
  };
})();
