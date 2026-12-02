/* Tidy Haven nonogram solver: the next step and the reason for it. Runs in the browser, nothing is uploaded. */
(() => {
  'use strict';
  const root = document.getElementById('solver'); if (!root) return;
  const { el, f, store, cfg } = window.TH, M = cfg.sv, Q = window.TH.logic, lang = document.documentElement.lang, MIN = 4, MAX = 25;
  const S = { w: 10, h: 10, r: [], c: [], g: [], undo: [] };
  const blank = n => Array(n).fill('');
  const reset = (w, h) => { Object.assign(S, { w, h, r: S.r.concat(blank(h)).slice(0, h), c: S.c.concat(blank(w)).slice(0, w), g: Array(w * h).fill(-1), undo: [] }); };
  const parse = s => (s.match(/\d+/g) || []).map(Number).filter(v => v > 0), given = s => /\d/.test(s);
  const btn = (t, fn, c) => { const b = el('button', c, t); b.type = 'button'; b.addEventListener('click', fn); return b; };

  /* link and draft: #s=rows;cols with runs joined by dots */
  const pack = () => [S.r, S.c].map(l => l.map(s => given(s) ? parse(s).join('.') || '0' : '').join(',')).join(';');
  function unpack(t) {
    const [r, c] = (t || '').split(';').map(x => x.split(',')); if (!r || !c || r.length < MIN || c.length < MIN || r.length > MAX || c.length > MAX || !/^[\d.,;]*$/.test(t)) return false;
    Object.assign(S, { r: r.map(x => x.replace(/\./g, ' ')), c: c.map(x => x.replace(/\./g, ' ')) }); reset(c.length, r.length); return true;
  }
  const save = () => { store.set('sv', pack()); store.set('sv.g', S.g.map(v => '?x#'[v + 1]).join('')); };

  /* ---------- layout ---------- */
  const box = el('div', 'nono sv'), sizes = el('div', 'mk-sizes'), panel = el('div', 'sv-in'), area = el('div', 'nono-area'), tools = el('div', 'tools'), say = el('div', 'sv-say'), num = {};
  say.setAttribute('aria-live', 'polite');
  for (const k of ['w', 'h']) {
    const b = el('span', 'mk-step'), v = num[k] = el('b'), go = d => { const n = S[k] + d; if (n < MIN || n > MAX) return; reset(k === 'w' ? n : S.w, k === 'h' ? n : S.h); all(); };
    const a = btn('−', () => go(-1)), p = btn('+', () => go(1)); a.setAttribute('aria-label', M[k] + ' −'); p.setAttribute('aria-label', M[k] + ' +'); b.append(el('span', '', M[k]), a, v, p); sizes.append(b);
  }
  const act = { next: btn(M.next, () => run(false), 'btn'), where: btn(M.where, () => run(true)), solve: btn(M.answer, solveAll), check: btn(M.check, checkMine), undo: btn(M.undo, () => { const u = S.undo.pop(); if (u) { S.g = u; paint(); note(''); save(); } }, 'sub'), clear: btn(M.clear, () => { push(); S.g.fill(-1); paint(); note(''); save(); }, 'sub') };
  const link = btn(M.link, async () => { const u = location.origin + location.pathname + '#s=' + pack(); try { await navigator.clipboard.writeText(u); link.textContent = M.copied; } catch { prompt('', u); } setTimeout(() => { link.textContent = M.link; }, 1800); }, 'sub');
  const main = el('div', 'btns'); main.append(act.next); tools.append(act.where, act.solve, act.check, act.undo, act.clear, link);
  const top = el('div', 'tools'); top.append(btn(M.sample, () => { unpack(cfg.sample); all(); box.scrollIntoView({ block: 'start' }); }), btn(M.wipe, () => { S.r = []; S.c = []; reset(S.w, S.h); all(); }, 'sub'));
  box.append(sizes, top, panel, area, main, say, tools); root.append(box);
  const push = () => { S.undo.push(S.g.slice()); if (S.undo.length > 300) S.undo.shift(); };
  const name = l => l < S.h ? f(M.row, l + 1) : f(M.col, l - S.h + 1), clueOf = l => parse(l < S.h ? S.r[l] : S.c[l - S.h]), text = c => c.length ? c.join(' ') : '0';

  let inputs = [], cells = [], rowEl = [], colEl = [], grid, nb;
  function all() {
    num.w.textContent = S.w; num.h.textContent = S.h; panel.replaceChildren(); inputs = [];
    for (const [key, n, title] of [['r', S.h, M.rows], ['c', S.w, M.cols]]) {
      const d = el('div'), ol = el('ol'); d.append(el('h2', '', title), ol); panel.append(d);
      for (let i = 0; i < n; i++) {
        const li = el('li'), p = el('input'), id = `sv-${key}${i}`, lb = el('label', '', i + 1); p.id = id; lb.htmlFor = id; p.value = S[key][i]; p.inputMode = 'decimal'; p.autocomplete = 'off'; p.placeholder = i ? '' : '3 1 2'; p.setAttribute('aria-label', f(key === 'r' ? M.row : M.col, i + 1));
        p.addEventListener('input', () => { S[key][i] = p.value; judge(p, key); board(); note(''); save(); });
        p.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const q = inputs[inputs.indexOf(p) + 1]; if (q) q.focus(); } });
        p.addEventListener('paste', e => { const t = e.clipboardData.getData('text').trim().split(/\r?\n/); if (t.length < 2) return; e.preventDefault(); const at = inputs.indexOf(p); t.forEach((s, k) => { const q = inputs[at + k]; if (q) { q.value = s.replace(/[^\d]+/g, ' ').trim(); q.dispatchEvent(new Event('input')); } }); });
        li.append(lb, p); ol.append(li); inputs.push(p); judge(p, key);
      }
    }
    board(); note(''); save();
  }
  const judge = (p, key) => { const c = parse(p.value), n = key === 'r' ? S.w : S.h; p.classList.toggle('bad', c.reduce((a, b) => a + b, 0) + c.length - 1 > n); };

  function board() {
    nb = el('div', 'nb'); const ct = el('div', 'ct'), cl = el('div', 'cl'); ct.style.cssText = `grid-column:2;grid-template-columns:repeat(${S.w},var(--c));padding:0 3px`; cl.style.cssText = 'grid-column:1;grid-row:2;padding:3px 0';
    const fill = (d, s) => (given(s) ? (parse(s).length ? parse(s) : [0]) : []).forEach(v => d.append(el('span', '', v)));
    colEl = S.c.map(s => { const d = el('div'); fill(d, s); ct.append(d); return d; }); rowEl = S.r.map(s => { const d = el('div'); fill(d, s); cl.append(d); return d; });
    grid = el('div', 'cells'); grid.style.cssText = `grid-column:2;grid-row:2;grid-template-columns:repeat(${S.w},var(--c))`; grid.setAttribute('role', 'img'); grid.setAttribute('aria-label', `${S.w}×${S.h}`);
    cells = S.g.map((_, k) => { const e = el('i'), x = k % S.w, y = (k / S.w) | 0; if (x % 5 === 4 && x < S.w - 1) e.classList.add('r5'); if (y % 5 === 4 && y < S.h - 1) e.classList.add('b5'); grid.append(e); return e; });
    nb.append(ct, cl, grid); area.replaceChildren(nb); paint(); fit(); draw();
  }
  function fit() {
    if (!nb) return; const cs = getComputedStyle(box), w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 8;
    const side = Math.max(1, ...S.r.map(s => parse(s).reduce((a, v) => a + (v > 9 ? .6 : .3), 0) + parse(s).length * .22 + .4)); nb.style.setProperty('--c', Math.max(15, Math.min(36, Math.floor(w / (S.w + side)))) + 'px');
  }
  new ResizeObserver(fit).observe(box);
  function paint(news = [], lit = -1, wrong = []) {
    cells.forEach((e, k) => { e.classList.toggle('f', S.g[k] === 1); e.classList.toggle('x', S.g[k] === 0); e.classList.toggle('new', news.includes(k)); e.classList.toggle('lit', lit >= 0 && (lit < S.h ? ((k / S.w) | 0) === lit : k % S.w === lit - S.h)); e.classList.toggle('amb', wrong.includes(k)); });
    rowEl.forEach((d, i) => d.classList.toggle('lit', lit === i)); colEl.forEach((d, i) => d.classList.toggle('lit', lit === S.h + i));
  }

  /* copying the player's own squares: tap = filled, again = ✕, again = clear; drag paints */
  let drag = null;
  function draw() {
    const at = e => { const r = grid.getBoundingClientRect(), z = cells[0].getBoundingClientRect().width, x = Math.floor((e.clientX - r.left - 3) / z), y = Math.floor((e.clientY - r.top - 3) / z); return x < 0 || y < 0 || x >= S.w || y >= S.h ? -1 : y * S.w + x; };
    grid.addEventListener('contextmenu', e => e.preventDefault());
    grid.addEventListener('pointerdown', e => { const k = at(e); if (k < 0) return; e.preventDefault(); push(); drag = { v: e.button === 2 ? (S.g[k] === 0 ? -1 : 0) : S.g[k] === 1 ? 0 : S.g[k] === 0 ? -1 : 1, last: k }; grid.setPointerCapture(e.pointerId); S.g[k] = drag.v; paint(); note(''); });
    grid.addEventListener('pointermove', e => { if (!drag) return; const k = at(e); if (k < 0 || k === drag.last) return; drag.last = k; S.g[k] = drag.v; paint(); });
    const up = () => { if (drag) { drag = null; save(); } }; grid.addEventListener('pointerup', up); grid.addEventListener('pointercancel', up);
  }

  /* ---------- talking ---------- */
  const note = (t, cls) => { say.className = 'sv-say ' + (cls || ''); say.replaceChildren(); if (t) say.append(el('p', '', t)); };
  function ready() {
    const left = inputs.filter(p => !given(p.value)).length; if (left) { note(f(M.missing, left), 'bad'); const p = inputs.find(q => !given(q.value)); p.focus({ preventScroll: true }); return null; }
    const rc = S.r.map(parse), cc = S.c.map(parse);
    for (let l = 0; l < S.h + S.w; l++) { const c = clueOf(l), n = l < S.h ? S.w : S.h; if (c.reduce((a, b) => a + b, 0) + c.length - 1 > n) { note(f(M.long, name(l), text(c), n), 'bad'); return null; } }
    const sum = x => x.flat().reduce((a, b) => a + b, 0), a = sum(rc), b = sum(cc); if (a !== b) { note(f(M.sum, a, b), 'bad'); return null; }
    return { rc, cc };
  }
  const mini = (arr, news, lab) => { const d = el('div', 'mini'), s = el('span'); s.style.setProperty('--n', arr.length); if (lab) d.append(el('em', '', lab)); arr.forEach((v, i) => { const e = el('i', (v ? 'f' : '') + (news.has(i) ? ' n' : '')); if (i % 5 === 4 && i < arr.length - 1) e.classList.add('g'); s.append(e); }); d.append(s); return d; };
  /* the answer itself, worked out once per set of numbers, so a wrong mark is caught before anything is built on it */
  let known = {};
  const truth = c => { const key = pack(); if (known.key !== key) known = { key, ...Q.solve(S.w, S.h, c.rc, c.cc, performance.now() + 4000) }; return known; };
  const off = t => t.found.length === 1 ? S.g.map((v, k) => v >= 0 && v !== t.found[0][k] ? k : -1).filter(k => k >= 0) : [];
  function run(only) {
    const c = ready(); if (!c) return; const t = truth(c), bad = off(t);
    if (!t.gave && !t.found.length) return note(M.none, 'bad'); if (bad.length) { paint([], -1, bad); return note(f(M.wrong, bad.length), 'bad'); }
    const s = Q.step(Int8Array.from(S.g), S.w, S.h, c.rc, c.cc);
    const spot = k => f(M.spot, ((k / S.w) | 0) + 1, k % S.w + 1);
    if (s.t === 'done') { paint(); return note(M.done, 'ok'); }
    if (s.t === 'bad') { paint([], s.l); return note(f(M.conflict, name(s.l), text(clueOf(s.l))), 'bad'); }
    if (s.t === 'multi' || s.t === 'none' || s.t === 'hard') { paint(); return note(s.t === 'none' && S.g.some(v => v >= 0) ? M.marks : M[s.t], s.t === 'multi' ? '' : 'bad'); }
    if (only) { paint([], s.t === 'line' ? s.l : -1, []); return note(s.t === 'line' ? f(M.look, name(s.l), text(clueOf(s.l))) : M.lookhard); }
    push();
    if (s.t === 'line') {
      const isRow = s.l < S.h, i = isRow ? s.l : s.l - S.h, a = isRow ? Q.row(Int8Array.from(S.g), S.w, i) : Q.col(S.g, S.w, S.h, i), clue = clueOf(s.l), pos = new Set(s.cells.map(([k]) => isRow ? k % S.w : (k / S.w) | 0));
      s.cells.forEach(([k, v]) => { S.g[k] = v; }); paint(s.cells.map(x => x[0]), s.l);
      note(f(M[clue.length ? s.why : 'zero'], name(s.l), text(clue), s.why === 'rest1' ? clue.reduce((x, y) => x + y, 0) : s.n.toLocaleString(lang)));
      if (s.why === 'all' || s.why === 'one') {
        const p = el('div', 'sv-proof'); if (s.n <= 6) Q.list(a, clue, 6).forEach(x => p.append(mini(x, pos))); else { p.append(mini(Q.list(a, clue, 1)[0], pos, M.first), mini(Q.last(a, clue), pos, M.last)); }
        say.append(p);
      }
    } else {
      S.g[s.k] = s.v; paint([s.k], s.t === 'probe' ? s.l : -1);
      note(s.t === 'probe' ? f(s.v ? M.probe1 : M.probe0, spot(s.k), name(s.l), text(clueOf(s.l))) : f(s.v ? M.deep1 : M.deep0, spot(s.k)));
    }
    save(); if (!S.g.includes(-1)) say.append(el('p', 'fin', M.done));
  }
  function solveAll() {
    const c = ready(); if (!c) return; const r = truth(c);
    if (r.gave) return note(M.hard, 'bad'); if (!r.found.length) return note(M.none, 'bad');
    push(); S.g = [...r.found[0]]; paint(); save(); note(r.found.length > 1 ? M.multi1 : M.done, r.found.length > 1 ? '' : 'ok');
  }
  function checkMine() {
    const c = ready(); if (!c) return; const r = truth(c); if (r.gave) return note(M.hard, 'bad'); if (!r.found.length) return note(M.none, 'bad');
    if (r.found.length > 1) { const fits = Q.solve(S.w, S.h, c.rc, c.cc, performance.now() + 4000, S.g).found.length; paint(); return note(fits ? M.right : M.marks, fits ? 'ok' : 'bad'); }
    const bad = off(r); paint([], -1, bad); note(bad.length ? f(M.wrong, bad.length) : M.right, bad.length ? 'bad' : 'ok');
  }
  window.TH.solver = S;
  const hash = () => { const ok = location.hash.startsWith('#s=') && unpack(location.hash.slice(3)); if (ok) history.replaceState(null, '', location.pathname); return ok; };
  if (!hash()) { if (unpack(store.get('sv'))) { const g = store.get('sv.g') || ''; if (g.length === S.w * S.h) S.g = [...g].map(c => '?x#'.indexOf(c) - 1); } else reset(10, 10); }
  all(); addEventListener('hashchange', () => { if (hash()) all(); });
})();
