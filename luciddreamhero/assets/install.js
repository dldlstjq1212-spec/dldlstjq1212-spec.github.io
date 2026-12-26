// 안드로이드 크롬: Google Play 단추를 누르면 이 쪽 위에 앱 설치 창을 바로 띄운다. 안 되면 링크대로 스토어로 간다.
// 소개 쪽에서는 크롬이 저절로 띄우는 작은 설치 안내를 그대로 두고, 미니게임 쪽에서는 놀이를 가리지 않게 막는다.
(function () {
  var ready = null;
  addEventListener('beforeinstallprompt', function (e) {
    if (!e.platforms || Array.prototype.indexOf.call(e.platforms, 'play') < 0) return;
    if (document.querySelector('#s7,.rq')) e.preventDefault();
    ready = e;
  });
  addEventListener('appinstalled', function () { ready = null; });
  document.addEventListener('click', function (e) {
    var a = ready && e.target.closest && e.target.closest('a[href*="play.google.com/store/apps/details?id=com.isleestudio.luciddreamhero"]');
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var p = ready, go = function () { location.href = a.href; };
    ready = null;   // 창은 한 번만 뜬다. 닫고 다시 누르면 스토어로 간다
    e.preventDefault();
    try { Promise.resolve(p.prompt()).catch(go); } catch (x) { go(); }
  });

  // PC로 온 사람에게는 휴대폰으로 넘어갈 QR을 게임 소개 칸 옆에 보인다. 그림은 tools/site/finish.py가 만든다.
  var T = {en: 'Scan to get it on your phone', ko: '휴대폰으로 찍어서 받기', ja: 'スマホで読み取って入手', 'zh-TW': '用手機掃描下載', es: 'Escanéalo con el móvil', 'pt-BR': 'Escaneie com o celular', fr: 'Scannez avec votre téléphone', de: 'Mit dem Handy scannen', pl: 'Zeskanuj telefonem', ru: 'Наведите камеру телефона', tr: 'Telefonunla tara', id: 'Pindai dengan ponselmu'};
  function qr() {
    // 테스트 쪽은 문서 언어를 기기 언어로 바꾸므로 주소에서 읽는다
    var seg = location.pathname.toLowerCase().split('/'), l = seg.indexOf('r') > 0 ? document.documentElement.lang : Object.keys(T).filter(function (k) { return seg.indexOf(k.toLowerCase()) > 0; })[0] || 'en';
    var src = document.querySelector('script[src*="assets/install.js"]');
    if (!T[l] || !src || !matchMedia('(min-width:900px) and (hover:hover) and (pointer:fine)').matches) return;
    document.querySelectorAll('.cta').forEach(function (c) {
      if (c.querySelector('.qr')) return;
      var f = document.createElement('figure'), i = new Image(), t = document.createElement('figcaption');
      f.className = 'qr';
      f.style.cssText = 'margin:0 0 0 auto;flex:none;width:153px;text-align:center;font-size:14px;line-height:1.35;color:#efe6ff';
      i.src = src.src.replace(/install\.js.*$/, 'qr/' + l + '.svg');
      i.alt = ''; i.width = i.height = 153; i.style.cssText = 'display:block;width:153px;height:153px;border-radius:12px;margin:0 0 8px';
      t.textContent = T[l];
      f.append(i, t); c.append(f);
    });
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', qr); else qr();
})();
