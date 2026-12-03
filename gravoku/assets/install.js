// 안드로이드 크롬: Google Play 단추를 누르면 이 페이지 위에 앱 설치 창을 띄운다. 안 되면 링크대로 스토어로 간다.
(function () {
  var ready = null;
  addEventListener('beforeinstallprompt', function (e) {
    if (!e.platforms || Array.prototype.indexOf.call(e.platforms, 'play') < 0) return;
    e.preventDefault();
    ready = e;
  });
  addEventListener('appinstalled', function () { ready = null; });
  document.addEventListener('click', function (e) {
    var a = ready && e.target.closest && e.target.closest('a[href*="play.google.com/store/apps/details?id=com.islee.gravoku"]');
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var p = ready, go = function () { location.href = a.href; };
    ready = null;   // 창은 한 번만 뜬다. 닫고 다시 누르면 스토어로 간다
    e.preventDefault();
    try { Promise.resolve(p.prompt()).catch(go); } catch (x) { go(); }
  });
})();
