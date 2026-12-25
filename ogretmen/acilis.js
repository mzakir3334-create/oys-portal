// portal/web/ogretmen – acilis.js – Sürüm 0.21.0 – 24.12.2026 – Hazırlayan: mindinanio
// Açılış ekranı.
// Açılış ekranı: önbellekteki kişi adını (varsa) anında gösterir; yoksa yalnız 'Hoş geldin'.
(function(){var s=document.getElementById('spl');try{var o=JSON.parse(localStorage.getItem('ogr_onbellek')||'null'),a=o&&o.y&&o.y.kisi&&o.y.kisi.ad;if(a)document.getElementById('splh').textContent='Hoş geldin, '+String(a).trim();}catch(e){}window.__splT=Date.now();setTimeout(function(){s.classList.add('bit')},15000);})();
