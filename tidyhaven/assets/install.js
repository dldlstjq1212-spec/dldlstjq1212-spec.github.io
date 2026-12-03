/* Chrome on Android can install the game right here: a tap on any Google Play button opens Chrome's own install window (manifest.webmanifest, prefer_related_applications).
   Nothing opens by itself. Every other browser, and a second tap after "cancel", goes to the store page as before. */
(() => {
  'use strict';
  let ask = null;
  addEventListener('beforeinstallprompt', e => { if (!e.platforms || e.platforms.includes('play')) ask = e; });
  addEventListener('appinstalled', () => { ask = null; });
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="https://play.google.com/store/apps/details?id=com.isleestudio.tidyhaven"]');
    /* th= carries a friend's puzzle into the app, and only the store link can do that */
    if (!ask || !a || a.href.includes('th%3D') || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const p = ask; ask = null; e.preventDefault();
    const go = () => { location.href = a.href; };
    try { Promise.resolve(p.prompt()).catch(go); } catch { go(); }
  });
})();
