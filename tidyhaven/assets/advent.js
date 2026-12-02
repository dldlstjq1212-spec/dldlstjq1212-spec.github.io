/* Nonogram advent calendar: 24 windows, one puzzle each. December opens one a day, November none, the rest of the year all of them. */
(() => {
  'use strict';
  const { Nono, el, f, T, N, cfg, thumb, solved, calm } = window.TH, A = cfg.adv, ids = cfg.list, lang = document.documentElement.lang;
  const $ = id => document.getElementById(id), stage = $('stage'), say = $('say'), wins = [...document.querySelectorAll('.win')];
  const today = () => { const d = new Date(), m = d.getMonth(); return m === 11 ? Math.min(24, d.getDate()) : m === 10 ? 0 : 24; };
  const dateOf = n => new Date(new Date().getFullYear(), 11, n).toLocaleDateString(lang, { month: 'long', day: 'numeric' });
  const count = () => { const s = solved(); return ids.filter(i => s.has(i)).length; };
  fetch(cfg.data).then(r => r.json()).then(data => {
    let open = today();
    const draw = () => {
      const s = solved(), dec = new Date().getMonth() === 11;
      wins.forEach((b, k) => {
        const n = k + 1, on = n <= open, lit = on && s.has(ids[k]);
        b.className = 'win ' + (lit ? 'lit' : on ? 'open' : 'shut') + (dec && n === open && !lit ? ' now' : '');
        b.setAttribute('aria-disabled', !on);
        b.firstChild.replaceChildren(...(lit ? [thumb(data[ids[k]])] : on ? [el('span', '', '?')] : []));
        b.setAttribute('aria-label', f(A.win, n) + (lit ? ': ' + N[ids[k]] : ''));
      });
      const c = count(); $('lit').textContent = c === 24 ? A.done : f(A.lit, c); $('house').classList.toggle('all', c === 24);
    };
    const next = id => { const s = solved(), k = ids.indexOf(id); return [...ids.slice(k + 1, open), ...ids.slice(0, k)].find(i => !s.has(i)); };
    const share = async e => {
      const b = e.currentTarget || e, s = solved(), c = count();
      const rows = [0, 1, 2, 3].map(r => ids.slice(r * 6, r * 6 + 6).map(i => s.has(i) ? '🟨' : '⬛').join('')).join('\n');
      const text = `${A.name}\n${rows}\n${c === 24 ? A.done : f(A.lit, c)}\n${location.origin + location.pathname}`;
      if (navigator.share && matchMedia('(pointer:coarse)').matches) { navigator.share({ text }).catch(() => { }); return; }
      const was = b.textContent; try { await navigator.clipboard.writeText(text); b.textContent = A.copied; setTimeout(() => { b.textContent = was; }, 1800); } catch { prompt('', text); }
    };
    $('share').addEventListener('click', share);
    const game = new Nono(stage, data, { next, go: id => go(ids.indexOf(id) + 1), onSolved: draw, result: () => { const c = count(); return [el('p', 'res', c === 24 ? A.done : f(A.lit, c))]; } });
    function go(n, quiet) {
      say.textContent = ''; stage.hidden = false;
      wins.forEach((b, k) => b.setAttribute('aria-current', k + 1 === n));
      game.open(ids[n - 1], f(A.win, n));
      if (!quiet) history.replaceState(null, '', '#' + n);
    }
    const locked = n => { say.textContent = f(A.locked, n, dateOf(n)); const b = wins[n - 1]; if (!calm && b.animate) b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], 260); };
    wins.forEach((b, k) => b.addEventListener('click', () => {
      if (k + 1 > open) return locked(k + 1);
      go(k + 1); if (matchMedia('(max-width:899px)').matches) stage.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
    }));
    draw();
    if (!open) { stage.hidden = true; say.textContent = f(A.locked, 1, dateOf(1)); }
    else {
      const want = +location.hash.slice(1), s = solved(), dec = new Date().getMonth() === 11;
      const first = want >= 1 && want <= open ? want : dec && !s.has(ids[open - 1]) ? open : ids.slice(0, open).findIndex(i => !s.has(i)) + 1 || open;
      go(first, true);
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== open) { open = today(); draw(); if (open && stage.hidden) go(1, true); } });
  });
})();
