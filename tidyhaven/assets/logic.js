/* Nonogram line logic shared by the maker and the solver. Cells: -1 unknown, 0 empty, 1 filled. A clue is a list of run lengths ([] = blank line). */
(() => {
  'use strict';
  /* what every placement of the clue agrees on; null when nothing fits */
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

  /* number of placements, and the first few of them (leftmost first) */
  function ways(a, clue) {
    const n = a.length, k = clue.length, memo = new Map();
    const go = (i, j) => {
      if (i >= n) return j === k ? 1 : 0;
      const key = i * (k + 1) + j; if (memo.has(key)) return memo.get(key);
      let c = a[i] !== 1 ? go(i + 1, j) : 0;
      if (j < k && fits(a, i, clue[j])) { const e = i + clue[j]; c += e === n ? (j === k - 1 ? 1 : 0) : go(e + 1, j + 1); }
      memo.set(key, c); return c;
    };
    return go(0, 0);
  }
  const fits = (a, i, b) => { if (i + b > a.length || (i + b < a.length && a[i + b] === 1)) return false; for (let q = i; q < i + b; q++) if (a[q] === 0) return false; return true; };
  function list(a, clue, max) {
    const n = a.length, k = clue.length, out = [], cur = new Int8Array(n), dead = new Set();
    const go = (i, j) => {
      if (out.length >= max) return true;
      if (i >= n) { if (j === k) { out.push(cur.slice()); return true; } return false; }
      const key = i * (k + 1) + j; if (dead.has(key)) return false; let any = false;
      if (j < k && fits(a, i, clue[j])) { const e = i + clue[j]; cur.fill(1, i, e); if (e === n) { if (j === k - 1) { out.push(cur.slice()); any = true; } } else any = go(e + 1, j + 1); cur.fill(0, i, e); }
      if (a[i] !== 1 && go(i + 1, j)) any = true;
      if (!any) dead.add(key); return any;
    };
    go(0, 0); return out;
  }
  const last = (a, clue) => { const r = list(a.slice().reverse(), clue.slice().reverse(), 1)[0]; return r && r.reverse(); };

  const row = (g, w, y) => g.slice(y * w, y * w + w), col = (g, w, h, x) => { const a = new Int8Array(h); for (let y = 0; y < h; y++) a[y] = g[y * w + x]; return a; };
  /* fills in everything line logic can reach; returns the line that breaks (or -1) and how many lines it looked at */
  function settle(g, w, h, rc, cc, todo) {
    const q = todo || [...rc.map((_, i) => i), ...cc.map((_, i) => h + i)], inQ = new Set(q); let n = 0;
    while (q.length) {
      const l = q.shift(); inQ.delete(l); n++; const isRow = l < h, i = isRow ? l : l - h, a = isRow ? row(g, w, i) : col(g, w, h, i), o = line(a, isRow ? rc[i] : cc[i]);
      if (!o) return { bad: l, n };
      for (let p = 0; p < a.length; p++) if (a[p] < 0 && o[p] >= 0) { g[isRow ? i * w + p : p * w + i] = o[p]; const x = isRow ? h + p : p; if (!inQ.has(x)) { inQ.add(x); q.push(x); } }
    }
    return { bad: -1, n };
  }
  /* up to two complete answers from a starting grid */
  function solve(w, h, rc, cc, until, from) {
    const found = []; let steps = 0, gave = false;
    const go = (g, todo) => {
      if (found.length > 1 || gave) return;
      if (++steps > 3000 || performance.now() > until) { gave = true; return; }
      if (settle(g, w, h, rc, cc, todo).bad >= 0) return;
      const k = g.indexOf(-1); if (k < 0) { found.push(g); return; }
      for (const v of [1, 0]) { const n = g.slice(); n[k] = v; go(n, [(k / w) | 0, h + k % w]); }
    };
    go(from ? Int8Array.from(from) : new Int8Array(w * h).fill(-1));
    return { found, gave };
  }

  /* The easiest next deduction.
     {t:'done'} · {t:'bad', l} a line that cannot fit · {t:'line', l, why, n, cells} · {t:'probe', k, v, l} assuming the opposite breaks line l ·
     {t:'deep', k, v} only a longer search settles it · {t:'multi'} · {t:'none'} · {t:'hard'} */
  function step(g, w, h, rc, cc) {
    let best = null;
    for (let l = 0; l < h + w; l++) {
      const isRow = l < h, i = isRow ? l : l - h, clue = isRow ? rc[i] : cc[i], a = isRow ? row(g, w, i) : col(g, w, h, i), o = line(a, clue);
      if (!o) return { t: 'bad', l };
      const cells = []; for (let p = 0; p < a.length; p++) if (a[p] < 0 && o[p] >= 0) cells.push([p, o[p]]); if (!cells.length) continue;
      const sum = clue.reduce((x, y) => x + y, 0), on = a.filter(v => v === 1).length, off = a.filter(v => v === 0).length;
      const n = ways(a, clue), why = on === sum ? 'rest0' : a.length - off === sum ? 'rest1' : n === 1 ? 'one' : 'all';
      const cost = { rest0: 0, rest1: 1, one: 2, all: 3 }[why] * 1e3 + Math.min(990, Math.log2(n) * 40) - Math.min(9, cells.length);
      if (!best || cost < best.cost) best = { t: 'line', l, why, n, cells: cells.map(([p, v]) => [isRow ? i * w + p : p * w + i, v]), cost };
    }
    if (best) return best;
    if (!g.includes(-1)) return { t: 'done' };
    const until = performance.now() + 900; let pr = null;
    for (let k = 0; k < g.length && performance.now() < until; k++) if (g[k] < 0) for (const v of [1, 0]) {
      const t = Int8Array.from(g); t[k] = v; const r = settle(t, w, h, rc, cc, [(k / w) | 0, h + k % w]);
      if (r.bad >= 0 && (!pr || r.n < pr.n)) pr = { t: 'probe', k, v: 1 - v, l: r.bad, n: r.n };
    }
    if (pr) return pr;
    const s = solve(w, h, rc, cc, performance.now() + 2500, g);
    if (s.gave) return { t: 'hard' }; if (!s.found.length) return { t: 'none' };
    if (s.found.length > 1) return { t: 'multi' };
    const k = g.indexOf(-1); return { t: 'deep', k, v: s.found[0][k] };
  }
  window.TH.logic = { line, ways, list, last, settle, solve, step, row, col };
})();
