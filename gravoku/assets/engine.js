/* 8x8 블록 퍼즐 엔진. 사이트(솔버·기울이기 퀴즈)와 시뮬레이션(tools/site/simulate.py)이 같은 파일을 쓴다.
   판은 32비트 정수 두 개(lo: 0~3번 줄, hi: 4~7번 줄). 0번 줄이 맨 위, 칸 번호 = y*8+x. */
(function (root) {
  'use strict';

  // ───────── 비트 판

  function bit(i) { return i < 32 ? [(1 << i), 0] : [0, (1 << (i - 32))]; }
  function pop(v) {
    v = v - ((v >>> 1) & 0x55555555);
    v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
    return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
  }
  function maskOf(cells) {
    var lo = 0, hi = 0;
    for (var k = 0; k < cells.length; k++) {
      var i = cells[k];
      if (i < 32) lo |= 1 << i; else hi |= 1 << (i - 32);
    }
    return { lo: lo, hi: hi };
  }
  var LINES = [];   // 가로 8줄, 세로 8줄
  (function () {
    var y, x, c;
    for (y = 0; y < 8; y++) { c = []; for (x = 0; x < 8; x++) c.push(y * 8 + x); LINES.push(maskOf(c)); }
    for (x = 0; x < 8; x++) { c = []; for (y = 0; y < 8; y++) c.push(y * 8 + x); LINES.push(maskOf(c)); }
  })();

  // ───────── 블록 모양 (흔히 쓰이는 37가지 방향, 대각선은 고를 수만 있다)

  var BASE = [
    ['dot', ['#']], ['line2', ['##']], ['line3', ['###']], ['line4', ['####']], ['line5', ['#####']],
    ['sq2', ['##', '##']], ['rect', ['###', '###']], ['sq3', ['###', '###', '###']],
    ['corner2', ['#.', '##']], ['corner3', ['#..', '#..', '###']],
    ['l', ['#..', '###']], ['j', ['..#', '###']], ['t', ['.#.', '###']], ['s', ['.##', '##.']], ['z', ['##.', '.##']],
    ['diag2', ['#.', '.#']], ['diag3', ['#..', '.#.', '..#']]
  ];
  function parse(rows) {
    var cells = [];
    for (var y = 0; y < rows.length; y++) for (var x = 0; x < rows[y].length; x++) if (rows[y][x] === '#') cells.push([x, y]);
    return cells;
  }
  function normalize(cells) {
    var mx = 9, my = 9;
    cells.forEach(function (c) { mx = Math.min(mx, c[0]); my = Math.min(my, c[1]); });
    return cells.map(function (c) { return [c[0] - mx, c[1] - my]; }).sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; });
  }
  function keyOf(cells) { return cells.map(function (c) { return c[0] + ',' + c[1]; }).join(' '); }

  /** 모양 하나: 칸 목록과 8x8 안에 놓을 수 있는 모든 자리의 비트. */
  function makeShape(cells, family) {
    cells = normalize(cells);
    var w = 0, h = 0, spots = [];
    cells.forEach(function (c) { w = Math.max(w, c[0] + 1); h = Math.max(h, c[1] + 1); });
    for (var oy = 0; oy + h <= 8; oy++) for (var ox = 0; ox + w <= 8; ox++) {
      var m = maskOf(cells.map(function (c) { return (c[1] + oy) * 8 + c[0] + ox; }));
      m.x = ox; m.y = oy;
      spots.push(m);
    }
    return { family: family || 'custom', cells: cells, w: w, h: h, size: cells.length, spots: spots, key: keyOf(cells) };
  }
  var SHAPES = [];
  BASE.forEach(function (b) {
    var cells = parse(b[1]), seen = {};
    for (var r = 0; r < 4; r++) {
      var n = normalize(cells), k = keyOf(n);
      if (!seen[k]) { seen[k] = 1; SHAPES.push(makeShape(n, b[0])); }
      cells = cells.map(function (c) { return [-c[1], c[0]]; });
    }
  });
  var DEAL = SHAPES.filter(function (s) { return s.family.indexOf('diag') !== 0; });   // 시뮬레이션에서 나눠 주는 모양
  var SQ3 = SHAPES.filter(function (s) { return s.family === 'sq3'; })[0];
  var L5 = SHAPES.filter(function (s) { return s.family === 'line5'; });

  // ───────── 놓기와 지우기

  var R = { lo: 0, hi: 0, lines: 0 };
  /** (lo,hi)에 m을 놓고 꽉 찬 줄을 동시에 지운 결과를 R에 담는다. */
  function place(lo, hi, m) {
    lo |= m.lo; hi |= m.hi;
    var cl = 0, ch = 0, n = 0;
    for (var i = 0; i < 16; i++) {
      var L = LINES[i];
      if ((lo & L.lo) === L.lo && (hi & L.hi) === L.hi) { cl |= L.lo; ch |= L.hi; n++; }
    }
    R.lo = lo & ~cl; R.hi = hi & ~ch; R.lines = n;
  }
  function fits(lo, hi, shape) {
    var s = shape.spots;
    for (var i = 0; i < s.length; i++) if (!(lo & s[i].lo) && !(hi & s[i].hi)) return true;
    return false;
  }
  function countFits(lo, hi, shape) {
    var s = shape.spots, n = 0;
    for (var i = 0; i < s.length; i++) if (!(lo & s[i].lo) && !(hi & s[i].hi)) n++;
    return n;
  }

  // ───────── 판 평가 (클수록 좋다)

  var COL0 = 0x01010101, COL7 = 0x80808080 | 0;
  /** 빈칸과 찬 칸이 맞닿은 면의 수 (적을수록 판이 덩어리져 있다). 벽은 찬 칸으로 본다. */
  function edges(lo, hi) {
    var n = 0;
    // 가로로 이웃
    n += pop((lo ^ (lo >>> 1)) & ~COL7) + pop((hi ^ (hi >>> 1)) & ~COL7);
    // 세로로 이웃
    n += pop((lo ^ (lo >>> 8)) & 0x00ffffff) + pop((hi ^ (hi >>> 8)) & 0x00ffffff) + pop(((lo >>> 24) ^ hi) & 0xff);
    // 벽과 맞닿은 빈칸
    n += pop(~lo & COL0) + pop(~hi & COL0) + pop(~lo & COL7) + pop(~hi & COL7) + pop(~lo & 0xff) + pop((~hi >>> 24) & 0xff);
    return n;
  }
  /** 네 방향이 모두 막힌 빈칸. */
  function holes(lo, hi) {
    var up_lo = (lo << 8) | 0xff, up_hi = (hi << 8) | (lo >>> 24);
    var dn_lo = (lo >>> 8) | (hi << 24), dn_hi = (hi >>> 8) | (0xff << 24);
    var lf_lo = ((lo & ~COL7) << 1) | COL0, lf_hi = ((hi & ~COL7) << 1) | COL0;
    var rt_lo = ((lo >>> 1) & ~COL7) | COL7, rt_hi = ((hi >>> 1) & ~COL7) | COL7;
    return pop(~lo & up_lo & dn_lo & lf_lo & rt_lo) + pop(~hi & up_hi & dn_hi & lf_hi & rt_hi);
  }
  function evaluate(lo, hi) {
    var filled = pop(lo) + pop(hi);
    var v = -filled * 1.2 - edges(lo, hi) * 1.0 - holes(lo, hi) * 4;
    var q = countFits(lo, hi, SQ3);
    v += q === 0 ? -30 : Math.min(q, 6) * 2;
    if (!fits(lo, hi, L5[0])) v -= 10;
    if (!fits(lo, hi, L5[1])) v -= 10;
    return v;
  }

  // ───────── 세 블록 풀기

  var ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  function ordersFor(n) { return n === 3 ? ORDERS : n === 2 ? [[0, 1], [1, 0]] : [[0]]; }

  /** 이 세 블록을 모두 놓을 수 있는지 (순서는 자유). only를 주면 그 순서로만. */
  function solvable(lo, hi, shapes, only) {
    var list = only ? [only] : ordersFor(shapes.length);
    function go(lo, hi, order, d) {
      if (d === order.length) return true;
      var s = shapes[order[d]].spots;
      for (var i = 0; i < s.length; i++) {
        var m = s[i];
        if ((lo & m.lo) || (hi & m.hi)) continue;
        place(lo, hi, m);
        if (go(R.lo, R.hi, order, d + 1)) return true;
      }
      return false;
    }
    for (var o = 0; o < list.length; o++) if (go(lo, hi, list[o], 0)) return true;
    return false;
  }

  /**
   * 가장 좋은 배치. 모든 순서와 자리를 다 본다.
   * 돌려주는 값: { steps: [{piece, x, y, lo, hi, afterLo, afterHi, lines}], lines, ways } 또는 null (다 놓을 길이 없음)
   */
  function solve(lo0, hi0, shapes, opt) {
    opt = opt || {};
    var lineW = opt.lineWeight == null ? 9 : opt.lineWeight;
    var val = opt.evaluate || evaluate;
    var best = null, bestV = -Infinity, ways = 0, seen = {};
    var orders = opt.order ? [opt.order] : ordersFor(shapes.length);
    var path = [];
    function go(lo, hi, order, d, lines, cleared) {
      if (d === order.length) {
        // 줄이 한 번도 안 터진 배치는 순서만 다르고 결과가 같다
        if (!cleared) {
          var k = lo + ':' + hi;
          if (seen[k]) return;
          seen[k] = 1;
        }
        ways++;
        var v = val(lo, hi) + lines * lineW;
        if (v > bestV) {
          bestV = v;
          best = { lines: lines, steps: path.slice(0, d) };
        }
        return;
      }
      var p = order[d], s = shapes[p].spots;
      for (var i = 0; i < s.length; i++) {
        var m = s[i];
        if ((lo & m.lo) || (hi & m.hi)) continue;
        place(lo, hi, m);
        var a = R.lo, b = R.hi, n = R.lines;
        path[d] = { piece: p, x: m.x, y: m.y, lo: lo, hi: hi, afterLo: a, afterHi: b, lines: n };
        go(a, b, order, d + 1, lines + n, cleared || n > 0);
      }
    }
    for (var o = 0; o < orders.length; o++) go(lo0, hi0, orders[o], 0, 0, false);
    if (best) best.ways = ways;
    return best;
  }

  /** 다 놓을 길이 없을 때: 가장 많이 놓을 수 있는 순서를 찾는다 (하나 또는 둘). */
  function solvePartial(lo, hi, shapes) {
    var best = null;
    for (var n = shapes.length - 1; n >= 1 && !best; n--) {
      for (var i = 0; i < shapes.length; i++) {
        var idx = n === 2 ? [0, 1, 2].filter(function (k) { return k !== i; }) : [i];
        if (idx[idx.length - 1] >= shapes.length) continue;
        var r = solve(lo, hi, idx.map(function (k) { return shapes[k]; }));
        if (!r) continue;
        r.steps = r.steps.map(function (s) { var c = {}; for (var k in s) c[k] = s[k]; c.piece = idx[s.piece]; return c; });
        if (!best || r.lines > best.lines) best = r;
      }
    }
    return best;
  }

  // ───────── 기울이기 (Gravoku의 중력과 같은 규칙: 모두 한 칸씩 움직이고, 찬 줄은 그때그때 동시에 사라진다)

  var DIRS = ['U', 'D', 'L', 'R'];
  function at(dir, line, i) {
    return dir === 'D' ? (7 - i) * 8 + line : dir === 'U' ? i * 8 + line : dir === 'L' ? line * 8 + i : line * 8 + 7 - i;
  }
  /** cells: 길이 64 배열. 0 빈칸, 1~6 색, 보석은 +10. 단계마다 {moves:[[from,to]], cells(움직인 뒤), lines, removed, after} */
  function tilt(cells, dir) {
    var b = cells.slice(), steps = [], gems = 0, chain = 0, total = 0;
    for (var guard = 0; guard < 256; guard++) {
      var moves = [], line, i;
      for (line = 0; line < 8; line++) for (i = 1; i < 8; i++) {
        var f = at(dir, line, i), t = at(dir, line, i - 1);
        if (b[f] && !b[t]) { b[t] = b[f]; b[f] = 0; moves.push([f, t]); }
      }
      var rm = {}, lines = [], k, j;
      for (k = 0; k < 8; k++) {
        var row = true, col = true;
        for (j = 0; j < 8; j++) { if (!b[k * 8 + j]) row = false; if (!b[j * 8 + k]) col = false; }
        if (row) { lines.push(['r', k]); for (j = 0; j < 8; j++) rm[k * 8 + j] = 1; }
        if (col) { lines.push(['c', k]); for (j = 0; j < 8; j++) rm[j * 8 + k] = 1; }
      }
      if (!moves.length && !lines.length) break;
      var mid = b.slice(), removed = Object.keys(rm).map(Number), g = 0;
      removed.forEach(function (c) { if (b[c] > 10) g++; b[c] = 0; });
      if (lines.length) { chain++; total += lines.length; }
      gems += g;
      steps.push({ moves: moves, cells: mid, lines: lines, removed: removed, gems: g, after: b.slice() });
    }
    return { steps: steps, gems: gems, chain: chain, lines: total, cells: b };
  }

  function rng(seed) {   // mulberry32
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  root.GV = {
    SHAPES: SHAPES, DEAL: DEAL, LINES: LINES, DIRS: DIRS, makeShape: makeShape, maskOf: maskOf, place: place, R: R, pop: pop,
    fits: fits, countFits: countFits, evaluate: evaluate, edges: edges, holes: holes, solvable: solvable, solve: solve,
    solvePartial: solvePartial, tilt: tilt, rng: rng, ORDERS: ORDERS, SQ3: SQ3
  };
})(typeof self !== 'undefined' ? self : this);
