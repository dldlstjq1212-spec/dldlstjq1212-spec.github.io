/* Tidy Haven nonogram maker. Everything runs in the browser; the share link holds the whole puzzle.
   Puzzle codes ("TH1.…") are the same format the app uses (Core/Content/PuzzleCode.cs), so a link made here also opens in the app. */
(() => {
  'use strict';
  const root = document.getElementById('maker'); if (!root) return;
  const { Nono, el, f, store, runs, T, N, cfg } = window.TH, M = cfg.mk;
  /* PuzzleCode.Palette: the order is part of the code format, never change it */
  const PAL = ['#5A4033', '#8A5A3C', '#C9876A', '#F9D3A6', '#F2A65A', '#F5C842', '#FFF1B8', '#D64545', '#F4A6B4', '#E87FA8', '#B07CC6', '#7B8CDE',
    '#4F8FD6', '#9CC9E8', '#3EA6A0', '#8CCB6E', '#3E8E5A', '#2C6B43', '#FFF6EA', '#EEF4FA', '#9DB8CF', '#B8B0A8', '#6B6B7B', '#3A3A4A'];
  const INKS = [0, 1, 7, 4, 5, 16, 12, 18]; /* the colors every player starts with */
  const MIN = 4, MAXW = 15, MAXH = 20;

  /* ---------- code format ---------- */
  const clean = (s, n) => { let t = [...(s || '')].filter(c => !/[\u0000-\u001f\u007f-\u009f<>*{}]/.test(c)).join('').trim(); if (t.length > n) { let c = n; if (/[\ud800-\udbff]/.test(t[c - 1])) c--; t = t.slice(0, c).trim(); } return t; };
  const sum16 = b => { let a = 0, c = 0; for (const x of b) { a = (a + x) % 255; c = (c + a) % 255; } return [c, a]; };
  function encode(p) {
    const used = []; for (const v of p.g) if (v >= 0 && !used.includes(v)) used.push(v);
    const b = [1, p.w, p.h, used.length, ...used]; let prev = -1, run = 0;
    for (const c of p.g) { const v = c < 0 ? 0 : used.indexOf(c) + 1; if (v === prev && run < 16) { run++; continue; } if (run) b.push(prev << 4 | run - 1); prev = v; run = 1; }
    b.push(prev << 4 | run - 1);
    for (const [t, n] of [[p.name, 20], [p.by || '', 12]]) { const u = new TextEncoder().encode(clean(t, n)); b.push(u.length, ...u); }
    b.push(...sum16(b));
    return 'TH1.' + btoa(String.fromCharCode(...b)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  }
  function decode(text) {
    const m = /TH1\.([A-Za-z0-9_-]+)/.exec(text || ''); if (!m) return null;
    let b; try { b = [...atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))].map(c => c.charCodeAt(0)); } catch { return null; }
    if (b.length < 8) return null;
    const s = sum16(b.slice(0, -2)), end = b.length - 2; if (s[0] !== b[end] || s[1] !== b[end + 1] || b[0] !== 1) return null;
    const w = b[1], h = b[2], n = b[3]; let i = 4;
    if (w < MIN || w > MAXW || h < MIN || h > MAXH || n < 1 || n > 9) return null;
    const cols = b.slice(i, i += n); if (cols.some((c, k) => c >= PAL.length || cols.indexOf(c) !== k)) return null;
    const g = []; while (g.length < w * h) { if (i >= end) return null; const v = b[i] >> 4, len = (b[i] & 15) + 1; i++; if (v > n || g.length + len > w * h) return null; for (let k = 0; k < len; k++) g.push(v ? cols[v - 1] : -1); }
    const text2 = max => { const l = b[i++]; const t = new TextDecoder().decode(new Uint8Array(b.slice(i, i + l))); i += l; return clean(t, max); };
    const name = text2(20), by = text2(12); if (i !== end) return null;
    return { w, h, g, name, by };
  }

  /* ---------- solver: line logic first, then branching; stops at two answers ---------- */
  function line(a, clue) {
    const n = a.length, k = clue.length, W = k + 1, pre = new Uint8Array((n + 1) * W), suf = new Uint8Array((n + 2) * W), z = new Int16Array(n + 1);
    for (let i = 0; i < n; i++) z[i + 1] = z[i] + (a[i] === 0 ? 1 : 0);
    pre[0] = 1;
    for (let i = 1; i <= n; i++) for (let j = 0; j <= k; j++) {
      let ok = a[i - 1] !== 1 && pre[(i - 1) * W + j];
      if (!ok && j) { const s = i - clue[j - 1]; ok = s >= 0 && z[i] === z[s] && (s === 0 ? j === 1 : a[s - 1] !== 1 && pre[(s - 1) * W + j - 1]); }
      pre[i * W + j] = ok ? 1 : 0;
    }
    if (!pre[n * W + k]) return null;
    suf[n * W + k] = 1;
    for (let i = n - 1; i >= 0; i--) for (let j = k; j >= 0; j--) {
      let ok = a[i] !== 1 && suf[(i + 1) * W + j];
      if (!ok && j < k) { const e = i + clue[j]; ok = e <= n && z[e] === z[i] && (e === n ? j === k - 1 : a[e] !== 1 && suf[(e + 1) * W + j + 1]); }
      suf[i * W + j] = ok ? 1 : 0;
    }
    const one = new Int16Array(n + 1), zero = new Uint8Array(n);
    for (let i = 0; i < n; i++) if (a[i] !== 1) for (let j = 0; j <= k; j++) if (pre[i * W + j] && suf[(i + 1) * W + j]) { zero[i] = 1; break; }
    for (let j = 0; j < k; j++) for (let s = 0; s + clue[j] <= n; s++) {
      const e = s + clue[j];
      if (z[e] !== z[s] || !(s === 0 ? j === 0 : a[s - 1] !== 1 && pre[(s - 1) * W + j]) || !(e === n ? j === k - 1 : a[e] !== 1 && suf[(e + 1) * W + j + 1])) continue;
      one[s]++; one[e]--;
    }
    const out = new Int8Array(n); let c = 0;
    for (let i = 0; i < n; i++) { c += one[i]; out[i] = c > 0 ? (zero[i] ? -1 : 1) : 0; }
    return out;
  }
  function solve(w, h, rc, cc, until) {
    const found = []; let steps = 0, gave = false;
    const go = g => {
      if (found.length > 1 || gave) return;
      if (++steps > 3000 || performance.now() > until) { gave = true; return; }
      for (let again = true; again;) {
        again = false;
        for (let y = 0; y < h; y++) { const a = g.subarray(y * w, y * w + w), o = line(a, rc[y]); if (!o) return; for (let x = 0; x < w; x++) if (a[x] < 0 && o[x] >= 0) { a[x] = o[x]; again = true; } }
        for (let x = 0; x < w; x++) { const a = new Int8Array(h); for (let y = 0; y < h; y++) a[y] = g[y * w + x]; const o = line(a, cc[x]); if (!o) return; for (let y = 0; y < h; y++) if (a[y] < 0 && o[y] >= 0) { g[y * w + x] = o[y]; again = true; } }
      }
      const k = g.indexOf(-1); if (k < 0) { found.push(g); return; }
      for (const v of [1, 0]) { const n = g.slice(); n[k] = v; go(n); }
    };
    go(new Int8Array(w * h).fill(-1));
    return { found, gave };
  }
  const clues = r => { const v = runs(r); return v[0] === 0 ? [] : v; };
  function check(w, h, g, ms = 900) {
    const on = g.map(v => v >= 0), n = on.filter(Boolean).length; if (n < 6) return { s: 'empty', diff: [] };
    const rc = [], cc = []; for (let y = 0; y < h; y++) rc.push(clues(on.slice(y * w, y * w + w))); for (let x = 0; x < w; x++) cc.push(clues(Array.from({ length: h }, (_, y) => on[y * w + x])));
    const r = solve(w, h, rc, cc, performance.now() + ms); if (r.gave) return { s: 'hard', diff: [] };
    if (r.found.length === 1) return { s: 'ok', diff: [] };
    const [a, b] = r.found, diff = []; for (let k = 0; k < w * h; k++) if (a[k] !== b[k]) diff.push(k); return { s: 'multi', diff };
  }
  const near = (w, h, g, k) => { const x = k % w, c = {}; for (const q of [x ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w]) if (q >= 0 && q < w * h && g[q] >= 0) c[g[q]] = (c[g[q]] || 0) + 1; const t = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return t ? +t[0] : g.find(v => v >= 0) ?? 0; };
  function autofix(w, h, g) {
    const until = performance.now() + 2500; g = g.slice();
    for (let round = 0; round < 12 && performance.now() < until; round++) {
      const c = check(w, h, g, 300); if (c.s === 'ok') return g; if (c.s !== 'multi') return null;
      const d = c.diff.sort((a, b) => (g[a] < 0 ? 0 : 1) - (g[b] < 0 ? 0 : 1));
      for (const k of d) { if (performance.now() > until) return null; const t = g.slice(); t[k] = t[k] < 0 ? near(w, h, g, k) : -1; if (check(w, h, t, 120).s === 'ok') return t; }
      g[d[0]] = g[d[0]] < 0 ? near(w, h, g, d[0]) : -1;
    }
    return null;
  }

  /* ---------- editor ---------- */
  const S = { w: 10, h: 10, g: Array(100).fill(-1), ink: 7, name: '', undo: [], photo: null, keep: 50 };
  try { const d = JSON.parse(store.get('mk') || 'null'); if (d && d.g.length === d.w * d.h && d.w <= MAXW && d.h <= MAXH) Object.assign(S, { w: d.w, h: d.h, g: d.g, name: d.name || '' }); } catch { /* ignore */ }
  const save = () => store.set('mk', JSON.stringify({ w: S.w, h: S.h, g: S.g, name: S.name }));
  const btn = (t, fn, c) => { const b = el('button', c, t); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const box = el('div', 'nono'), area = el('div', 'nono-area'), grid = el('div', 'cells mk'), status = el('p', 'mk-status'); status.setAttribute('aria-live', 'polite');
  const sizes = el('div', 'mk-sizes'), inks = el('div', 'mk-inks'), tools = el('div', 'tools'), photo = el('div', 'mk-photo'), out = el('div', 'mk-out'); photo.hidden = out.hidden = true;
  const num = {};
  for (const [k, max] of [['w', MAXW], ['h', MAXH]]) {
    const b = el('span', 'mk-step'), v = num[k] = el('b'), minus = btn('−', () => resize(k, -1)), plus = btn('+', () => resize(k, 1));
    minus.setAttribute('aria-label', M[k] + ' −'); plus.setAttribute('aria-label', M[k] + ' +'); num[k + 'm'] = minus; num[k + 'p'] = plus; num[k + 'x'] = max;
    b.append(el('span', '', M[k]), minus, v, plus); sizes.append(b);
  }
  function resize(k, d) {
    const w = S.w + (k === 'w' ? d : 0), h = S.h + (k === 'h' ? d : 0); if (w < MIN || h < MIN || w > MAXW || h > MAXH) return; push();
    const g = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g.push(x < S.w && y < S.h ? S.g[y * S.w + x] : -1);
    Object.assign(S, { w, h, g }); if (S.photo) fromPhoto(); draw();
  }
  const push = () => { S.undo.push({ w: S.w, h: S.h, g: S.g.slice() }); if (S.undo.length > 100) S.undo.shift(); };
  const inkB = INKS.map(i => { const b = btn('', () => { S.ink = i; marks(); }, 'ink'); b.style.background = PAL[i]; b.setAttribute('aria-label', PAL[i]); inks.append(b); return b; });
  const eraser = btn(M.erase, () => { S.ink = -1; marks(); }, 'er'); inks.append(eraser);
  const marks = () => { inkB.forEach((b, k) => b.setAttribute('aria-pressed', S.ink === INKS[k])); eraser.setAttribute('aria-pressed', S.ink === -1); };
  const file = el('input'); file.type = 'file'; file.accept = 'image/*'; file.hidden = true;
  file.addEventListener('change', () => { const x = file.files[0]; if (!x) return; const im = new Image(); im.onload = () => { push(); S.photo = im; photo.hidden = false; fromPhoto(); draw(); URL.revokeObjectURL(im.src); file.value = ''; }; im.src = URL.createObjectURL(x); });
  const keep = el('input'); keep.type = 'range'; keep.min = 5; keep.max = 95; keep.value = S.keep; keep.id = 'mk-keep';
  keep.addEventListener('input', () => { S.keep = +keep.value; fromPhoto(); draw(); }); const kl = el('label', '', M.keep); kl.htmlFor = 'mk-keep'; photo.append(kl, keep);
  tools.append(btn(M.photo, () => file.click()), btn(M.undo, () => { const u = S.undo.pop(); if (u) { Object.assign(S, u); draw(); } }, 'sub'), btn(M.clear, () => { push(); S.g.fill(-1); S.photo = null; photo.hidden = true; draw(); }, 'sub'));
  area.append(grid); box.append(sizes, area, inks, tools, file, photo, status, out); root.append(box);

  /* photo → squares: the border colour is the background; the rest is filled, most different first */
  const lab = (r, g, b) => { const q = [r, g, b].map(v => { v /= 255; return v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92; }); const t = [(q[0] * .4124 + q[1] * .3576 + q[2] * .1805) / .95047, q[0] * .2126 + q[1] * .7152 + q[2] * .0722, (q[0] * .0193 + q[1] * .1192 + q[2] * .9505) / 1.08883].map(v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116); return [116 * t[1] - 16, 500 * (t[0] - t[1]), 200 * (t[1] - t[2])]; };
  const hex = s => [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16)), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), INKLAB = INKS.map(i => lab(...hex(PAL[i])));
  function fromPhoto() {
    const im = S.photo, k = 12, c = el('canvas'); c.width = S.w * k; c.height = S.h * k; const x = c.getContext('2d', { willReadFrequently: true });
    const s = Math.min(c.width / im.width, c.height / im.height); x.drawImage(im, (c.width - im.width * s) / 2, (c.height - im.height * s) / 2, im.width * s, im.height * s);
    const d = x.getImageData(0, 0, c.width, c.height).data, cell = [];
    for (let cy = 0; cy < S.h; cy++) for (let cx = 0; cx < S.w; cx++) { let r = 0, g = 0, b = 0, a = 0; for (let y = 0; y < k; y++) for (let q = 0; q < k; q++) { const i = ((cy * k + y) * c.width + cx * k + q) * 4, al = d[i + 3] / 255; r += d[i] * al; g += d[i + 1] * al; b += d[i + 2] * al; a += al; } cell.push(a < k * k * .5 ? null : lab(r / a, g / a, b / a)); }
    const edge = cell.filter((v, i) => v && (i % S.w === 0 || i % S.w === S.w - 1 || i < S.w || i >= S.w * (S.h - 1))), holes = cell.some(v => !v);
    const med = i => { const v = edge.map(e => e[i]).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : 0; }, bg = holes ? null : [med(0), med(1), med(2)];
    const score = cell.map(v => !v ? -1 : bg ? dist(v, bg) : 100), max = Math.max(...score), cut = bg ? max * (1 - S.keep / 100) * .9 : 0;
    S.g = cell.map((v, i) => { if (!v || score[i] < Math.max(cut, 6)) return -1; let b = 0; INKLAB.forEach((q, n) => { if (dist(v, q) < dist(v, INKLAB[b])) b = n; }); return INKS[b]; });
  }

  let cellsEl = [], timer = 0, last = { s: 'empty', diff: [] };
  function draw() {
    num.w.textContent = S.w; num.h.textContent = S.h; for (const k of ['w', 'h']) { num[k + 'm'].disabled = S[k] <= MIN; num[k + 'p'].disabled = S[k] >= num[k + 'x']; }
    grid.style.gridTemplateColumns = `repeat(${S.w},var(--c))`; grid.setAttribute('aria-label', f(M.board, S.w, S.h));
    grid.replaceChildren(); cellsEl = S.g.map((v, k) => { const e = el('i'), x = k % S.w, y = (k / S.w) | 0; if (x % 5 === 4 && x < S.w - 1) e.classList.add('r5'); if (y % 5 === 4 && y < S.h - 1) e.classList.add('b5'); if (v >= 0) e.style.background = PAL[v]; grid.append(e); return e; });
    fit(); later();
  }
  const fit = () => { const cs = getComputedStyle(box), a = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 8; grid.style.setProperty('--c', Math.max(14, Math.min(38, Math.floor(a / S.w), Math.floor(Math.max(380, innerHeight * .6) / S.h))) + 'px'); };
  new ResizeObserver(fit).observe(box);
  const later = () => { clearTimeout(timer); cellsEl.forEach(e => e.classList.remove('amb')); status.textContent = '…'; status.className = 'mk-status'; out.hidden = true; save(); timer = setTimeout(judge, 220); };
  function judge() {
    last = check(S.w, S.h, S.g); status.textContent = M[last.s]; status.className = 'mk-status ' + last.s; last.diff.forEach(k => cellsEl[k].classList.add('amb'));
    out.hidden = false; out.replaceChildren();
    if (last.s === 'multi') { out.append(btn(M.fix, () => { const g = autofix(S.w, S.h, S.g); if (!g) { status.textContent = M.nofix; return; } push(); const ch = g.map((v, k) => v !== S.g[k] ? k : -1).filter(k => k >= 0); S.g = g; S.photo = null; photo.hidden = true; draw(); ch.forEach(k => cellsEl[k].animate && cellsEl[k].animate([{ boxShadow: 'inset 0 0 0 6px #5FA032' }, { boxShadow: 'inset 0 0 0 0 #5FA032' }], 1600)); }, 'btn')); return; }
    if (last.s !== 'ok') return;
    const l = el('label', '', M.name), i = el('input'); i.id = 'mk-name'; i.maxLength = 20; i.value = S.name; i.placeholder = M.unnamed; l.htmlFor = 'mk-name'; i.addEventListener('input', () => { S.name = i.value; save(); });
    const row = el('div', 'btns'), copy = btn(M.copy, async () => { try { await navigator.clipboard.writeText(link()); copy.textContent = M.copied; } catch { prompt('', link()); } setTimeout(() => { copy.textContent = M.copy; }, 1800); }, 'btn');
    row.append(copy); if (navigator.share) row.append(btn(M.share, () => navigator.share({ text: M.msg, url: link() }).catch(() => { }), 'btn alt'));
    const row2 = el('div', 'tools'); row2.append(btn(M.play, () => play(puzzle(), true)), btn(M.print, printIt)); const a = el('a', 'mk-app', M.app); a.href = '#'; a.addEventListener('click', () => { a.href = appLink(code()); });
    out.append(l, i, row, row2, a, el('p', 'note', M.appnote));
  }
  const puzzle = () => ({ w: S.w, h: S.h, g: S.g.slice(), name: S.name.trim() || M.unnamed, by: '' }), code = () => encode(puzzle()), link = () => location.origin + location.pathname + '#' + code();
  const appLink = c => cfg.app + '&referrer=utm_source%3Dwebsite%26utm_campaign%3Dmaker%26th%3D' + c;

  let drag = null;
  const at = e => { const r = grid.getBoundingClientRect(), z = cellsEl[0].getBoundingClientRect().width, x = Math.floor((e.clientX - r.left - 3) / z), y = Math.floor((e.clientY - r.top - 3) / z); return x < 0 || y < 0 || x >= S.w || y >= S.h ? -1 : y * S.w + x; };
  const put = k => { if (S.g[k] === drag.v) return; S.g[k] = drag.v; cellsEl[k].style.background = drag.v < 0 ? '' : PAL[drag.v]; drag.ch = true; };
  grid.addEventListener('contextmenu', e => e.preventDefault());
  grid.addEventListener('pointerdown', e => { const k = at(e); if (k < 0) return; e.preventDefault(); push(); S.photo = null; photo.hidden = true; drag = { v: e.button === 2 || S.g[k] === S.ink ? -1 : S.ink, last: k, ch: false }; grid.setPointerCapture(e.pointerId); put(k); });
  grid.addEventListener('pointermove', e => { if (!drag) return; const k = at(e); if (k < 0 || k === drag.last) return; let x = drag.last % S.w, y = (drag.last / S.w) | 0; const x1 = k % S.w, y1 = (k / S.w) | 0; drag.last = k; while (x !== x1 || y !== y1) { if (Math.abs(x1 - x) >= Math.abs(y1 - y)) x += Math.sign(x1 - x); else y += Math.sign(y1 - y); put(y * S.w + x); } });
  const up = () => { if (!drag) return; if (drag.ch) later(); else S.undo.pop(); drag = null; }; grid.addEventListener('pointerup', up); grid.addEventListener('pointercancel', up);

  /* ---------- play a shared puzzle ---------- */
  const stage = el('div', 'nono'), head = el('div', 'mk-friend'); stage.hidden = head.hidden = true; root.prepend(head, stage);
  const toPuzzle = p => { const used = []; p.g.forEach(v => { if (v >= 0 && !used.includes(v)) used.push(v); }); const ch = v => v < 0 ? '.' : String.fromCharCode(97 + used.indexOf(v)), rows = []; for (let y = 0; y < p.h; y++) rows.push(p.g.slice(y * p.w, y * p.w + p.w).map(ch).join('')); return { p: rows, r: null, c: Object.fromEntries(used.map((v, i) => [String.fromCharCode(97 + i), PAL[v]])) }; };
  function play(p, mine) {
    const c = encode(p), id = 'u' + c.slice(-14); N[id] = p.name || M.unnamed; box.hidden = true; stage.hidden = head.hidden = false; head.replaceChildren();
    head.append(el('h2', '', mine ? p.name || M.unnamed : M.friend)); if (!mine) head.append(el('p', '', M.friendp));
    if (mine) store.set('g.' + id, null);
    const g = new Nono(stage, { [id]: toPuzzle(p) }, { store: appLink(c), extra: [[mine ? M.edit : M.own, edit]] }); g.open(id, ""); head.scrollIntoView({ block: 'start' });
    if (mine) head.append(btn(M.edit, edit, 'linkish'));
  }
  function edit() { stage.hidden = head.hidden = true; box.hidden = false; if (location.hash) history.replaceState(null, '', location.pathname); draw(); root.scrollIntoView({ block: 'start' }); }
  function printIt() {
    const p = puzzle(), on = p.g.map(v => v >= 0), rc = [], cc = []; for (let y = 0; y < p.h; y++) rc.push(runs(on.slice(y * p.w, y * p.w + p.w))); for (let x = 0; x < p.w; x++) cc.push(runs(Array.from({ length: p.h }, (_, y) => on[y * p.w + x])));
    const L = Math.max(...rc.map(r => r.length)), U = Math.max(...cc.map(r => r.length)), k = 20, ox = L * 15 + 8, oy = U * 16 + 8, W = ox + p.w * k + 2, H = oy + p.h * k + 2; let s = `<svg viewBox="0 0 ${W} ${H}" font-family="Arial" font-weight="700" font-size="12.5">`;
    rc.forEach((r, y) => r.slice().reverse().forEach((v, n) => { s += `<text x="${ox - 9 - n * 15}" y="${oy + y * k + 14.5}" text-anchor="middle">${v}</text>`; })); cc.forEach((r, x) => r.slice().reverse().forEach((v, n) => { s += `<text x="${ox + x * k + 10}" y="${oy - 6 - n * 16}" text-anchor="middle">${v}</text>`; }));
    for (let x = 0; x <= p.w; x++) s += `<path d="M${ox + x * k} ${oy}v${p.h * k}" stroke="#333" stroke-width="${x % 5 === 0 || x === p.w ? 1.8 : .6}"/>`; for (let y = 0; y <= p.h; y++) s += `<path d="M${ox} ${oy + y * k}h${p.w * k}" stroke="#333" stroke-width="${y % 5 === 0 || y === p.h ? 1.8 : .6}"/>`;
    let pr = document.getElementById('printsheet'); if (!pr) { pr = el('div'); pr.id = 'printsheet'; document.body.append(pr); } pr.innerHTML = s + '</svg>'; pr.append(el('p', '', location.host + location.pathname)); window.print();
  }
  window.TH.codec = { encode, decode, check, autofix };
  const open = () => { if (!location.hash.startsWith('#TH1.')) return false; const p = decode(location.hash); if (p) play(p, false); else { status.textContent = M.bad; status.className = 'mk-status multi'; } return !!p; };
  marks(); draw(); if (location.hash.startsWith('#TH1.')) { clearTimeout(timer); open(); } addEventListener('hashchange', open);
})();
