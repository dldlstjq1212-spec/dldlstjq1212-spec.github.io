/* Tidy Haven web nonograms. No tracking, no dependencies; progress lives in localStorage. */
(() => {
  'use strict';
  const cfg = JSON.parse(document.getElementById('th').textContent);
  const T = cfg.t, N = cfg.names;
  const f = (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[i]);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {
    get(k) { try { return localStorage.getItem('th.' + k); } catch { return null; } },
    set(k, v) { try { v == null ? localStorage.removeItem('th.' + k) : localStorage.setItem('th.' + k, v); } catch { /* private mode */ } }
  };
  const copy = async text => { /* inside another site's iframe the clipboard API is blocked, so fall back to a hidden field */
    try { await navigator.clipboard.writeText(text); return true; } catch { /* blocked */ }
    const t = el('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* blocked */ } t.remove(); return ok;
  };
  const solvedIds = () => new Set((store.get('solved') || '').split(',').filter(Boolean));
  const runs = line => { const r = []; let n = 0; for (const v of line) { if (v) n++; else if (n) { r.push(n); n = 0; } } if (n) r.push(n); return r.length ? r : [0]; };

  function thumb(p) {
    const pic = p.r || p.p, h = pic.length, w = pic[0].length, n = Math.max(w, h), k = Math.max(1, Math.floor(144 / n));
    const c = el('canvas'); c.width = c.height = n * k;
    const g = c.getContext('2d'), ox = Math.floor((n - w) / 2) * k, oy = Math.floor((n - h) / 2) * k;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const ch = pic[y][x]; if (ch !== '.') { g.fillStyle = p.c[ch]; g.fillRect(ox + x * k, oy + y * k, k, k); } }
    return c;
  }

  class Nono {
    constructor(root, data, opt) {
      this.root = root; this.data = data; this.opt = opt; this.mode = 'f';
      root.innerHTML = '';
      this.head = el('div', 'nono-head'); this.title = el('span'); this.mis = el('span', 'mis');
      this.head.append(this.title, this.mis); this.mis.setAttribute('aria-live', 'polite');
      this.area = el('div', 'nono-area');
      this.tools = el('div', 'tools');
      this.bf = this.button(T.fill, () => this.setMode('f')); this.bx = this.button(T.cross, () => this.setMode('x'));
      this.tools.append(this.bf, this.bx, this.button(T.hint, () => this.hint(), 'sub'), this.button(T.restart, () => this.restart(), 'sub'));
      this.won = el('div', 'won'); this.won.hidden = true; this.won.setAttribute('aria-live', 'polite');
      root.append(this.head, this.area, this.tools, this.won);
      this.setMode('f');
      new ResizeObserver(() => this.fit()).observe(root);
    }
    button(txt, fn, cls) { const b = el('button', cls, txt); b.type = 'button'; b.addEventListener('click', fn); return b; }
    setMode(m) { this.mode = m; this.bf.setAttribute('aria-pressed', m === 'f'); this.bx.setAttribute('aria-pressed', m === 'x'); }

    open(id, label) {
      const p = this.p = this.data[id]; this.id = id; this.label = label;
      this.w = p.p[0].length; this.h = p.p.length;
      this.sol = p.p.map(r => [...r].map(c => c !== '.'));
      const saved = store.get('g.' + id), n = this.w * this.h;
      this.s = saved && saved.length === n ? [...saved] : Array(n).fill('.');
      this.miss = +(store.get('m.' + id) || 0);
      this.finished = false; this.won.hidden = true; this.tools.hidden = false;
      this.rowRuns = this.sol.map(runs); this.colRuns = this.sol[0].map((_, x) => runs(this.sol.map(r => r[x])));
      const b = this.nb = el('div', 'nb');
      const top = el('div', 'ct'); top.style.gridColumn = 2; top.style.gridTemplateColumns = `repeat(${this.w},var(--c))`; top.style.padding = '0 3px';
      this.top = this.colRuns.map(r => { const d = el('div'); r.forEach(v => d.append(el('span', '', v))); top.append(d); return d; });
      const left = el('div', 'cl'); left.style.gridColumn = 1; left.style.gridRow = 2; left.style.padding = '3px 0';
      this.left = this.rowRuns.map(r => { const d = el('div'); r.forEach(v => d.append(el('span', '', v))); left.append(d); return d; });
      const c = this.cells = el('div', 'cells'); c.style.gridColumn = 2; c.style.gridRow = 2; c.style.gridTemplateColumns = `repeat(${this.w},var(--c))`;
      c.tabIndex = 0; c.setAttribute('role', 'application'); c.setAttribute('aria-label', f(T.board, this.w, this.h));
      this.i = this.s.map((_, k) => { const e = el('i'), x = k % this.w, y = (k / this.w) | 0; if (x % 5 === 4 && x < this.w - 1) e.classList.add('r5'); if (y % 5 === 4 && y < this.h - 1) e.classList.add('b5'); c.append(e); return e; });
      b.append(top, left, c); this.area.replaceChildren(b);
      this.cur = -1; this.bind(); this.fit();
      for (let k = 0; k < this.s.length; k++) this.paint(k);
      for (let y = 0; y < this.h; y++) this.line(0, y, true);
      for (let x = 0; x < this.w; x++) this.line(1, x, true);
      this.status();
      if (this.full()) this.finish(true);
    }
    status() {
      this.title.textContent = this.finished ? f(T.solved, N[this.id]) : this.label || '';
      this.mis.textContent = this.finished ? (this.miss ? f(T.mistakes, this.miss) : T.perfect) : `${this.w}×${this.h}` + (this.miss ? ' · ' + f(T.mistakes, this.miss) : '');
    }
    fit() {
      if (!this.nb) return;
      const cs = getComputedStyle(this.root), avail = this.root.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 8;
      const ink = r => r.reduce((a, v) => a + (v > 9 ? 1.15 : .58), 0) * .52 + (r.length - 1) * .22 + .46;
      const side = Math.max(...this.rowRuns.map(ink));
      this.nb.style.setProperty('--c', Math.max(14, Math.min(46, Math.floor(avail / (this.w + side)))) + 'px');
    }
    bind() {
      const c = this.cells; let drag = null;
      const at = e => { const r = c.getBoundingClientRect(), z = this.i[0].getBoundingClientRect().width, x = Math.floor((e.clientX - r.left - 3) / z), y = Math.floor((e.clientY - r.top - 3) / z); return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : y * this.w + x; };
      c.addEventListener('contextmenu', e => e.preventDefault());
      c.addEventListener('pointerdown', e => {
        if (this.finished || (e.button !== 0 && e.button !== 2)) return;
        const k = at(e); if (k < 0) return; e.preventDefault(); c.focus({ preventScroll: true });
        const m = e.button === 2 ? 'x' : this.mode;
        drag = { m, erase: m === 'x' && this.s[k] === 'x', last: k }; c.setPointerCapture(e.pointerId);
        this.move(-1); if (!this.act(k, drag.m, drag.erase)) drag = null;
      });
      c.addEventListener('pointermove', e => {
        if (!drag || this.finished) return;
        const k = at(e); if (k < 0 || k === drag.last) return;
        let x0 = drag.last % this.w, y0 = (drag.last / this.w) | 0; const x1 = k % this.w, y1 = (k / this.w) | 0; drag.last = k;
        while (drag && (x0 !== x1 || y0 !== y1)) { if (Math.abs(x1 - x0) >= Math.abs(y1 - y0)) x0 += Math.sign(x1 - x0); else y0 += Math.sign(y1 - y0); if (!this.act(y0 * this.w + x0, drag.m, drag.erase, true)) drag = null; }
      });
      const end = () => { drag = null; }; c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
      c.addEventListener('keydown', e => {
        if (this.finished) return;
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (d) { e.preventDefault(); if (this.cur < 0) return this.move(0); const x = Math.min(this.w - 1, Math.max(0, this.cur % this.w + d[0])), y = Math.min(this.h - 1, Math.max(0, ((this.cur / this.w) | 0) + d[1])); return this.move(y * this.w + x); }
        if (this.cur < 0) return;
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.act(this.cur, 'f'); }
        else if (e.key === 'x' || e.key === 'X') this.act(this.cur, 'x', this.s[this.cur] === 'x');
      });
      c.addEventListener('blur', () => this.move(-1));
    }
    move(k) { if (this.cur >= 0) this.i[this.cur].classList.remove('cur'); this.cur = k; if (k >= 0) this.i[k].classList.add('cur'); }
    paint(k) { const v = this.s[k], c = this.i[k].classList; c.toggle('f', v === 'f'); c.toggle('x', v === 'x'); c.toggle('w', v === 'w'); }
    /* false stops a drag (wrong fill) */
    act(k, m, erase, dragging) {
      const v = this.s[k], yes = this.sol[(k / this.w) | 0][k % this.w];
      if (v === 'f' || v === 'w') return true;
      if (m === 'x') { const to = erase ? '.' : 'x'; if (erase ? v === 'x' : v === '.') { this.s[k] = to; this.paint(k); this.save(); } return true; }
      if (v === 'x' && dragging) return true;
      if (!yes) { this.s[k] = 'w'; this.miss++; this.paint(k); this.root.classList.remove('oops'); void this.root.offsetWidth; this.root.classList.add('oops'); this.after(k); this.status(); return false; }
      this.s[k] = 'f'; this.paint(k); this.after(k); return true;
    }
    after(k) { this.line(0, (k / this.w) | 0); this.line(1, k % this.w); this.save(); if (this.full()) this.finish(); }
    line(dir, n, quiet) {
      const ks = dir ? [...Array(this.h).keys()].map(y => y * this.w + n) : [...Array(this.w).keys()].map(x => n * this.w + x);
      const ok = ks.every(k => !this.sol[(k / this.w) | 0][k % this.w] || this.s[k] === 'f');
      (dir ? this.top : this.left)[n].classList.toggle('ok', ok);
      if (ok) ks.forEach(k => { if (this.s[k] === '.') { this.s[k] = 'x'; this.paint(k); } });
    }
    full() { return this.s.every((v, k) => !this.sol[(k / this.w) | 0][k % this.w] || v === 'f'); }
    save() { store.set('g.' + this.id, this.s.join('')); store.set('m.' + this.id, this.miss || null); }
    hint() {
      const open = this.s.map((v, k) => k).filter(k => this.s[k] !== 'f' && this.sol[(k / this.w) | 0][k % this.w]);
      if (!open.length || this.finished) return;
      const k = open[(Math.random() * open.length) | 0]; this.s[k] = '.'; store.set('h.' + this.id, +(store.get('h.' + this.id) || 0) + 1); this.act(k, 'f');
      if (!calm && this.i[k].animate) this.i[k].animate([{ transform: 'scale(1.5)', background: '#F4B73C' }, { transform: 'none' }], 500);
    }
    restart() { this.miss = 0; store.set('g.' + this.id, null); store.set('m.' + this.id, null); this.open(this.id, this.label); }
    finish(quiet) {
      this.finished = true; this.move(-1); const c = this.cells; c.classList.add('done'); c.removeAttribute('tabindex');
      const pic = this.p.r && this.p.r.length === this.h && this.p.r[0].length === this.w ? this.p.r : this.p.p;
      this.i.forEach((e, k) => { const x = k % this.w, y = (k / this.w) | 0, ch = pic[y][x]; e.style.setProperty('--d', quiet || calm ? '0s' : (x + y) * .028 + 's'); e.style.backgroundColor = ch === '.' ? '#fff' : this.p.c[ch]; });
      const set = solvedIds(); set.add(this.id); store.set('solved', [...set].join(','));
      this.tools.hidden = true; this.status();
      const wait = quiet || calm ? 0 : (this.w + this.h) * 28 + 320;
      setTimeout(() => {
        if (!this.finished) return;
        if (!quiet && !calm) { c.classList.add('jelly'); this.confetti(); }
        this.won.replaceChildren(); const row = el('div', 'btns');
        if (this.opt.next) { const n = this.opt.next(this.id); if (n) row.append(this.button(T.next, () => this.opt.go(n), 'btn')); }
        if (this.opt.more) { const a = el('a', 'btn', T.all); a.href = this.opt.more; row.append(a); }
        (this.opt.extra || []).forEach(([t, fn]) => row.append(this.button(t, fn, 'btn')));
        const g = el('a', 'btn alt', cfg.cta); g.href = this.opt.store || cfg.store; row.append(g);
        if (this.opt.result) this.won.append(...this.opt.result(this));
        this.won.append(el('p', 'note', T.more), row); this.won.hidden = false;
        if (this.opt.onSolved) this.opt.onSolved(this.id);
      }, wait);
    }
    confetti() {
      const cols = Object.values(this.p.c), W = this.cells.clientWidth, H = this.cells.clientHeight;
      for (let k = 0; k < 34; k++) { const e = el('b', 'conf'); e.style.cssText = `left:${Math.random() * W}px;top:${H * .55}px;background:${cols[k % cols.length]};--x:${(Math.random() - .5) * 240}px;--y:${-80 - Math.random() * 220}px;animation-delay:${Math.random() * .25}s`; this.cells.append(e); setTimeout(() => e.remove(), 1600); }
    }
  }

  /* one puzzle a day: the same list of puzzles in the same order for everyone, by local date */
  const lang = document.documentElement.lang, dayNo = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const dateOf = n => new Date(n * 864e5).toLocaleDateString(lang, { month: 'long', day: 'numeric', timeZone: 'UTC' }), clock = s => `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`;
  const log = () => { try { return JSON.parse(store.get('days')) || {}; } catch { return {}; } }; /* day → [seconds, mistakes, solved on its own day, hints] */
  const streak = n => { const L = log(); let c = 0; while (L[n] && L[n][2]) { c++; n--; } return c; };
  function daily(root, data, list) {
    const today = dayNo(new Date()), D = T.daily, btn = {}; let secs = 0, live = false;
    const id = n => { const s = cfg.daily[n % cfg.daily.length]; data['D' + n] = data[s]; N['D' + n] = N[s]; return 'D' + n; };
    const result = g => {
      const n = +g.id.slice(1), L = log(); live = false;
      if (!L[n]) { L[n] = [secs, g.miss, n === dayNo(new Date()) ? 1 : 0, +(store.get('h.' + g.id) || 0)]; store.set('days', JSON.stringify(L)); card(n); }
      const [s, m, on, h] = L[n], run = on ? streak(n) : 0, bits = [s ? '⏱ ' + clock(s) : '', m ? f(T.mistakes, m) : D.clean, h ? '💡 ' + h : '', run > 1 ? '🔥 ' + f(D.streak, run) : ''].filter(Boolean);
      const b = el('button', 'btn', D.share); b.type = 'button';
      b.addEventListener('click', async () => {
        const text = `${D.name}, ${dateOf(n)}\n${bits.join(' · ')}\n${location.origin + cfg.dailyurl}`;
        if (navigator.share && matchMedia('(pointer:coarse)').matches) { navigator.share({ text }).catch(() => { }); return; }
        if (await copy(text)) b.textContent = D.copied; setTimeout(() => { b.textContent = D.share; }, 1800);
      });
      const row = el('div', 'btns'); row.append(b); return [el('p', 'res', bits.join(' · ')), row, ...(n === today ? [el('p', '', T.tomorrow)] : [])];
    };
    const game = new Nono(root, data, { more: cfg.play, result });
    const open = n => { secs = 0; live = false; game.open(id(n), dateOf(n)); secs = +(store.get('t.D' + n) || 0); Object.entries(btn).forEach(([k, b]) => b.setAttribute('aria-current', +k === n)); };
    const card = n => { const b = btn[n]; if (!b) return; const r = log()[n]; b.replaceChildren(r ? thumb(data[id(n)]) : el('span', 'q', '?'), el('span', '', dateOf(n)), el('small', '', r && r[0] ? clock(r[0]) : '12×12')); };
    if (list) for (let n = today; n >= today - 14; n--) { const li = el('li'), b = btn[n] = el('button'); b.type = 'button'; b.addEventListener('click', () => { open(n); root.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); }); li.append(b); list.append(li); card(n); }
    for (const e of ['pointerdown', 'keydown']) game.area.addEventListener(e, () => { live = !game.finished; });
    setInterval(() => { if (live && !document.hidden && !game.finished) { secs++; store.set('t.' + game.id, secs); } }, 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && dayNo(new Date()) !== today && !live) location.reload(); });
    open(today);
  }

  document.querySelectorAll('[data-copy]').forEach(b => { const t = b.textContent; b.addEventListener('click', async () => { if (await copy(document.getElementById(b.dataset.copy).value)) { b.textContent = b.dataset.done; setTimeout(() => { b.textContent = t; }, 1800); } }); });
  const here = document.querySelector('.nav [aria-current]'); if (here) here.parentNode.scrollLeft = here.offsetLeft - 60; /* phones: one scrolling row */
  window.TH = { Nono, el, f, store, runs, T, N, cfg, thumb, calm, solved: solvedIds }; /* maker.js, advent.js */
  if (document.querySelector('[data-one],[data-stage],[data-daily]')) fetch(cfg.data).then(r => r.json()).then(data => {
    document.querySelectorAll('[data-one]').forEach(root => {
      if (root.dataset.one === 'daily') daily(root, data); else new Nono(root, data, { more: cfg.play }).open(root.dataset.one, '');
    });
    const dr = document.querySelector('[data-daily]'); if (dr) daily(dr, data, document.querySelector('[data-days]'));
    const stage = document.querySelector('[data-stage]'); if (!stage) return;
    const ids = cfg.list, btn = {}, no = id => (cfg.num || {})[id] || ids.indexOf(id) + 1;
    const card = id => { const b = btn[id], ok = solvedIds().has(id), k = no(id); b.replaceChildren(ok ? thumb(data[id]) : el('span', 'q', '?'), el('span', '', ok ? N[id] : f(T.pz, k)), el('small', '', `${data[id].p[0].length}×${data[id].p.length}`)); };
    document.querySelectorAll('[data-id]').forEach(b => { btn[b.dataset.id] = b; card(b.dataset.id); b.addEventListener('click', () => { go(b.dataset.id); stage.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); }); });
    const next = id => { const s = solvedIds(), k = ids.indexOf(id); return [...ids.slice(k + 1), ...ids.slice(0, k)].find(i => !s.has(i)); };
    const game = new Nono(stage, data, { next, go: id => go(id), onSolved: card });
    function go(id) { Object.values(btn).forEach(b => b.setAttribute('aria-current', b.dataset.id === id)); game.open(id, f(T.pz, no(id))); history.replaceState(null, '', '#' + id); }
    const want = location.hash.slice(1), s = solvedIds();
    const first = ids.includes(want) ? want : ids.find(i => !s.has(i)) || ids[0];
    Object.values(btn).forEach(b => b.setAttribute('aria-current', b.dataset.id === first));
    game.open(first, f(T.pz, no(first)));
  });
})();
