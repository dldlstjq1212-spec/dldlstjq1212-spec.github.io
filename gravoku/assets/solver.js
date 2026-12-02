/* 8x8 블록 퍼즐 솔버 화면: 판 칠하기, 블록 고르기, 스크린샷 읽기, 풀이 보여 주기.
   그림은 브라우저 안에서만 읽고 어디에도 보내지 않는다. 문구는 #solver data-t(JSON)에서 읽는다. */
(function () {
  'use strict';
  var G = window.GV, app = document.getElementById('solver');
  if (!app || !G) return;
  var T = JSON.parse(app.getAttribute('data-t'));
  var $ = function (s) { return app.querySelector(s); };
  function fmt(s, o) { return s.replace(/\{(\w+)\}/g, function (_, k) { return o[k]; }); }
  var board = new Array(64).fill(0), hand = [null, null, null], slot = 0, job = 0, worker = null;
  var boardEl = $('.s-board'), slots = app.querySelectorAll('.slot'), pal = $('.palette'), out = $('.s-out'), count = $('.s-count');

  // ───────── 판
  var cellEls = [];
  for (var i = 0; i < 64; i++) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'cell';
    b.tabIndex = i ? -1 : 0;
    b.setAttribute('aria-label', fmt(T.cell, { r: Math.floor(i / 8) + 1, c: i % 8 + 1 }));
    boardEl.appendChild(b);
    cellEls.push(b);
  }
  function paintBoard() {
    var n = 0;
    board.forEach(function (v, i) {
      n += v;
      cellEls[i].classList.toggle('on', !!v);
      cellEls[i].setAttribute('aria-pressed', v ? 'true' : 'false');
    });
    count.textContent = fmt(T.filled, { n: n });
  }
  function clearOut() { out.innerHTML = ''; out.hidden = true; job++; }
  var brush = null;
  function under(e) { var el = document.elementFromPoint(e.clientX, e.clientY); return cellEls.indexOf(el); }
  boardEl.addEventListener('pointerdown', function (e) {
    var k = under(e);
    if (k < 0) return;
    e.preventDefault();
    cellEls[k].focus({ preventScroll: true });
    brush = board[k] ? 0 : 1;
    board[k] = brush;
    paintBoard(); clearOut();
  });
  window.addEventListener('pointermove', function (e) {
    if (brush === null) return;
    var k = under(e);
    if (k >= 0 && board[k] !== brush) { board[k] = brush; paintBoard(); }
  });
  window.addEventListener('pointerup', function () { brush = null; });
  window.addEventListener('pointercancel', function () { brush = null; });
  boardEl.addEventListener('keydown', function (e) {
    var k = cellEls.indexOf(document.activeElement);
    if (k < 0) return;
    var d = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); board[k] = board[k] ? 0 : 1; paintBoard(); clearOut(); return; }
    if (!d || (d === -1 && k % 8 === 0) || (d === 1 && k % 8 === 7) || k + d < 0 || k + d > 63) return;
    e.preventDefault();
    cellEls[k].tabIndex = -1; cellEls[k + d].tabIndex = 0; cellEls[k + d].focus();
  });
  $('.s-clear').addEventListener('click', function () { board.fill(0); paintBoard(); clearOut(); });

  // ───────── 블록
  function mini(cells) {
    var w = 0, h = 0;
    cells.forEach(function (c) { w = Math.max(w, c[0] + 1); h = Math.max(h, c[1] + 1); });
    var s = '<span class="mini" style="--w:' + w + ';--h:' + h + '">';
    cells.forEach(function (c) { s += '<i style="grid-area:' + (c[1] + 1) + '/' + (c[0] + 1) + '"></i>'; });
    return s + '</span>';
  }
  function paintSlots() {
    slots.forEach(function (el, i) {
      el.innerHTML = hand[i] ? mini(hand[i].cells) : '<span class="plus">' + (i + 1) + '</span>';
      el.setAttribute('aria-pressed', i === slot ? 'true' : 'false');
      el.classList.toggle('has', !!hand[i]);
    });
  }
  function give(shape) {
    hand[slot] = shape;
    var k = hand.indexOf(null);
    if (k >= 0) slot = k;
    paintSlots(); clearOut();
  }
  slots.forEach(function (el, i) {
    el.addEventListener('click', function () {
      if (slot === i && hand[i]) { hand[i] = null; clearOut(); }   // 고른 칸을 다시 누르면 비운다
      slot = i;
      paintSlots();
    });
  });
  G.SHAPES.slice().sort(function (a, b) { return a.size - b.size; }).forEach(function (s) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'shape';
    b.innerHTML = mini(s.cells);
    b.setAttribute('aria-label', fmt(T.shape, { n: s.size, w: s.w, h: s.h }));
    b.addEventListener('click', function () { give(s); });
    pal.appendChild(b);
  });
  // 직접 그리기 (5x5)
  var drawEl = $('.draw-grid'), drawn = new Array(25).fill(0);
  for (i = 0; i < 25; i++) (function (i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'cell';
    b.setAttribute('aria-label', fmt(T.cell, { r: Math.floor(i / 5) + 1, c: i % 5 + 1 }));
    b.addEventListener('click', function () { drawn[i] ^= 1; b.classList.toggle('on', !!drawn[i]); });
    drawEl.appendChild(b);
  })(i);
  $('.draw-use').addEventListener('click', function () {
    var cells = [];
    drawn.forEach(function (v, i) { if (v) cells.push([i % 5, Math.floor(i / 5)]); });
    if (!cells.length) return;
    give(G.makeShape(cells));
    drawn.fill(0);
    drawEl.querySelectorAll('.cell').forEach(function (b) { b.classList.remove('on'); });
  });

  // ───────── 풀기
  function bits() {
    var cells = [];
    board.forEach(function (v, i) { if (v) cells.push(i); });
    return G.maskOf(cells);
  }
  function has(lo, hi, i) { return i < 32 ? (lo >>> i) & 1 : (hi >>> (i - 32)) & 1; }
  function stepBoard(st, shape, n) {
    var put = {};
    shape.cells.forEach(function (c) { put[(st.y + c[1]) * 8 + st.x + c[0]] = 1; });
    var h = '<figure class="step"><figcaption><b>' + n + '</b> ' + fmt(T.piece, { n: st.piece + 1 }) + '</figcaption><div class="grid8">';
    for (var i = 0; i < 64; i++) {
      var was = has(st.lo, st.hi, i) || put[i], gone = was && !has(st.afterLo, st.afterHi, i);
      h += '<i class="' + (put[i] ? 'new' : was ? 'on' : '') + (gone ? ' gone' : '') + '"></i>';
    }
    h += '</div><p>' + fmt(T.where, { r: st.y + 1, c: st.x + 1 }) + (st.lines ? '<br><strong>' + fmt(T.lines, { n: st.lines }) + '</strong>' : '') + '</p></figure>';
    return h;
  }
  function show(res, picked) {
    var best = res.best || res.partial, h = '';
    out.hidden = false;
    if (res.best) h += '<h2>' + T.found + '</h2><p>' + fmt(res.best.lines ? T.foundLines : T.foundNone, { n: res.best.lines, ways: res.best.ways.toLocaleString() }) + '</p>';
    else h += '<h2>' + T.none + '</h2><p>' + (best ? fmt(T.nonePartial, { n: best.steps.length }) : T.noneAll) + '</p>';
    if (best) {
      h += '<div class="steps">';
      best.steps.forEach(function (s, i) { h += stepBoard(s, picked[s.piece], i + 1); });
      h += '</div><button type="button" class="btn s-apply">' + T.apply + '</button> <button type="button" class="btn quiet s-share">' + T.share + '</button>';
    }
    h += '<p class="s-app">' + T.app + ' <a href="' + T.appUrl.replace(/&/g, '&amp;') + '">' + T.appName + '</a></p>';
    out.innerHTML = h;
    var sh = out.querySelector('.s-share');
    if (sh) sh.addEventListener('click', function () { share(sh); });
    var a = out.querySelector('.s-apply');
    if (a) a.addEventListener('click', function () {
      var l = best.steps[best.steps.length - 1];
      for (var i = 0; i < 64; i++) board[i] = has(l.afterLo, l.afterHi, i) ? 1 : 0;
      best.steps.forEach(function (s) { hand[hand.indexOf(picked[s.piece])] = null; });
      slot = Math.max(0, hand.indexOf(null));
      paintBoard(); paintSlots(); clearOut();
      boardEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    out.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  $('.s-solve').addEventListener('click', function () {
    // 같은 모양을 두 번 골라도 칸마다 따로 다루도록 복사해 둔다
    hand = hand.map(function (s) { return s && G.makeShape(s.cells, s.family); });
    var picked = hand.filter(Boolean);
    if (!picked.length) { out.hidden = false; out.innerHTML = '<p>' + T.pick + '</p>'; return; }
    var m = bits(), id = ++job;
    out.hidden = false;
    out.innerHTML = '<p>' + T.busy + '</p>';
    if (worker) worker.terminate();
    worker = new Worker(app.getAttribute('data-worker'));
    worker.onmessage = function (e) { if (e.data.id === job) show(e.data, picked); };
    worker.onerror = function () { out.innerHTML = '<p>' + T.error + '</p>'; };
    worker.postMessage({ id: id, lo: m.lo, hi: m.hi, shapes: picked.map(function (s) { return s.cells; }) });
  });

  // ───────── 주소로 판 나누기: #b=판 16자리(줄마다 16진수 둘)&p=블록들(칸 번호 5x5, 점으로 구분)
  function encode() {
    var b = '', y, x, v;
    for (y = 0; y < 8; y++) { v = 0; for (x = 0; x < 8; x++) if (board[y * 8 + x]) v |= 1 << x; b += (v < 16 ? '0' : '') + v.toString(16); }
    return '#b=' + b + '&p=' + hand.filter(Boolean).map(function (s) { return s.cells.map(function (c) { return (c[1] * 5 + c[0]).toString(36); }).join(''); }).join('.');
  }
  function decode(h) {
    var m = /^#b=([0-9a-f]{16})&p=([0-9a-o.]*)$/.exec(h);
    if (!m) return false;
    for (var i = 0; i < 64; i++) board[i] = (parseInt(m[1].substr(Math.floor(i / 8) * 2, 2), 16) >> (i % 8)) & 1;
    hand = [null, null, null];
    m[2].split('.').slice(0, 3).forEach(function (p, i) {
      if (p) hand[i] = G.makeShape(p.split('').map(function (c) { var k = parseInt(c, 36); return [k % 5, Math.floor(k / 5)]; }));
    });
    slot = Math.max(0, hand.indexOf(null));
    return true;
  }
  async function share(btn) {
    var u = location.origin + location.pathname + encode();
    try {
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) await navigator.share({ url: u });
      else { await navigator.clipboard.writeText(u); btn.textContent = T.copied; }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      window.prompt(T.copy, u);
    }
  }

  // ───────── 스크린샷 읽기
  var shot = $('.shot'), cv = $('.shot canvas'), frame = $('.shot .frame'), img = null, rect = null, file = $('.s-file');
  function openImage(f) {
    if (!f || f.type.indexOf('image/') !== 0) return;
    var u = URL.createObjectURL(f), im = new Image();
    im.onload = function () {
      URL.revokeObjectURL(u);
      var k = Math.min(1, 1080 / im.naturalWidth);
      cv.width = Math.round(im.naturalWidth * k);
      cv.height = Math.round(im.naturalHeight * k);
      cv.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0, cv.width, cv.height);
      img = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height);
      rect = findBoard(img);
      shot.hidden = false;
      placeFrame();
      shot.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    im.onerror = function () { out.hidden = false; out.innerHTML = '<p>' + T.badImage + '</p>'; };
    im.src = u;
  }
  file.addEventListener('change', function () { openImage(file.files[0]); file.value = ''; });
  window.addEventListener('paste', function (e) {
    var it = Array.prototype.filter.call((e.clipboardData || {}).items || [], function (x) { return x.type.indexOf('image/') === 0; })[0];
    if (it) openImage(it.getAsFile());
  });
  app.addEventListener('dragover', function (e) { e.preventDefault(); });
  app.addEventListener('drop', function (e) { e.preventDefault(); openImage(e.dataTransfer.files[0]); });

  /** 판의 격자선과 가장 잘 맞는 정사각형을 찾는다 (세로선·가로선 9개씩의 밝기 변화 합). */
  function findBoard(im) {
    var W = im.width, H = im.height, q = Math.max(1, Math.floor(W / 270)), w = Math.floor(W / q), h = Math.floor(H / q), g = new Float32Array(w * h), x, y;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var o = (y * q * W + x * q) * 4;
      g[y * w + x] = im.data[o] * 0.3 + im.data[o + 1] * 0.5 + im.data[o + 2] * 0.2;
    }
    // sv[x][y]: 세로 방향으로 쌓은 가로 변화량, sh[y][x]: 가로 방향으로 쌓은 세로 변화량
    var sv = new Float32Array((w + 1) * (h + 1)), sh = new Float32Array((w + 1) * (h + 1));
    for (x = 1; x < w - 1; x++) for (y = 0; y < h; y++) sv[x * (h + 1) + y + 1] = sv[x * (h + 1) + y] + Math.min(40, Math.abs(g[y * w + x + 1] - g[y * w + x - 1]));
    for (y = 1; y < h - 1; y++) for (x = 0; x < w; x++) sh[y * (w + 1) + x + 1] = sh[y * (w + 1) + x] + Math.min(40, Math.abs(g[(y + 1) * w + x] - g[(y - 1) * w + x]));
    var best = null, bv = -1, lo = Math.floor(Math.min(w, h) * 0.6), hi = Math.min(w, h) - 2;
    for (var s = hi; s >= lo; s -= 2) for (var ox = Math.max(1, Math.floor((w - s) / 2) - 8); ox <= Math.min(w - s - 1, Math.floor((w - s) / 2) + 8); ox += 2) {
      for (var oy = 1; oy + s < h - 1; oy += 2) {
        var v = 0;
        for (var k = 0; k <= 8; k++) {
          var lx = Math.round(ox + s * k / 8), ly = Math.round(oy + s * k / 8);
          v += sv[lx * (h + 1) + oy + s] - sv[lx * (h + 1) + oy] + sh[ly * (w + 1) + ox + s] - sh[ly * (w + 1) + ox];
        }
        v /= s;
        if (v > bv) { bv = v; best = { x: ox * q, y: oy * q, s: s * q }; }
      }
    }
    return best || { x: W * 0.05, y: H * 0.25, s: W * 0.9 };
  }
  function placeFrame() {
    var k = 100 / cv.width, m = 100 / cv.height;
    frame.style.left = rect.x * k + '%'; frame.style.top = rect.y * m + '%'; frame.style.width = rect.s * k + '%'; frame.style.height = rect.s * m + '%';
  }
  var grab = null;
  frame.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    frame.setPointerCapture(e.pointerId);
    grab = { x: e.clientX, y: e.clientY, r: { x: rect.x, y: rect.y, s: rect.s }, size: e.target.className === 'knob' };
  });
  frame.addEventListener('pointermove', function (e) {
    if (!grab) return;
    var k = cv.width / cv.getBoundingClientRect().width, dx = (e.clientX - grab.x) * k, dy = (e.clientY - grab.y) * k, r = grab.r;
    if (grab.size) rect.s = Math.max(80, Math.min(r.s + (dx + dy) / 2, cv.width - r.x, cv.height - r.y));
    else { rect.x = Math.max(0, Math.min(cv.width - r.s, r.x + dx)); rect.y = Math.max(0, Math.min(cv.height - r.s, r.y + dy)); }
    placeFrame();
  });
  ['pointerup', 'pointercancel'].forEach(function (n) { frame.addEventListener(n, function () { grab = null; }); });

  /** 칸마다 가운데와 테두리 쪽 색을 재서 비슷한 칸끼리 묶고, 가장 색이 옅은 큰 무리를 빈칸으로 본다 (속이 빈 블록은 테두리 색으로 구분된다). */
  function readCells(im, r) {
    var col = [], k, j, u = r.s / 8;
    function avg(cx, cy, d) {
      var a = [0, 0, 0], n = 0;
      for (var y = Math.round(cy - d); y <= cy + d; y += 2) for (var x = Math.round(cx - d); x <= cx + d; x += 2) {
        var o = (Math.max(0, Math.min(im.height - 1, y)) * im.width + Math.max(0, Math.min(im.width - 1, x))) * 4;
        a[0] += im.data[o]; a[1] += im.data[o + 1]; a[2] += im.data[o + 2]; n++;
      }
      return a.map(function (v) { return v / n; });
    }
    for (k = 0; k < 64; k++) {
      var cx = r.x + (k % 8 + 0.5) * u, cy = r.y + (Math.floor(k / 8) + 0.5) * u, e = [0, 0, 0];
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { avg(cx + d[0] * u * 0.33, cy + d[1] * u * 0.33, u * 0.1).forEach(function (v, i) { e[i] += v / 4; }); });
      col.push(avg(cx, cy, u * 0.2).concat(e));
    }
    function far(a, b) { return Math.max(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(a[3] - b[3], a[4] - b[4], a[5] - b[5])); }
    var groups = [];
    for (k = 0; k < 64; k++) {
      var hit = null;
      for (j = 0; j < groups.length; j++) if (far(groups[j].mean, col[k]) < 28) { hit = groups[j]; break; }
      if (!hit) groups.push(hit = { mean: col[k].slice(), ids: [] });
      hit.ids.push(k);
      hit.mean = hit.mean.map(function (v, i) { return v + (col[k][i] - v) / hit.ids.length; });
    }
    var big = groups.filter(function (x) { return x.ids.length >= 3; });
    if (!big.length) big = groups;
    function chroma(m) {
      return Math.max(m[0], m[1], m[2]) - Math.min(m[0], m[1], m[2]) + Math.max(m[3], m[4], m[5]) - Math.min(m[3], m[4], m[5]);
    }
    big.sort(function (a, b) { return chroma(a.mean) - chroma(b.mean); });
    var empty = big[0].mean;
    return col.map(function (c) { return far(empty, c) < 36 ? 0 : 1; });
  }
  /** 판 아래에 놓인 블록 세 개를 읽는다. 줄마다 가운데 색을 배경으로 보고 배경과 다른 덩어리를 찾은 다음,
      덩어리들에 함께 맞는 한 칸 크기를 고른다. 목록에 있는 모양과 또렷하게 맞지 않으면 비워 둔다 (잘못 넣는 것보다 낫다). */
  function readPieces(im, r) {
    var N = 36, q = r.s / 8 / N, w = Math.round(8.8 * N), x0 = r.x - 0.4 * N * q, y0 = r.y + r.s + 0.35 * N * q;
    var h = Math.min(Math.round(6 * N), Math.floor((im.height - 1 - y0) / q)), x, y, i, k;
    if (h < N) return [null, null, null];
    var P = new Float32Array(w * h * 3), mask = new Uint8Array(w * h), gray = new Float32Array(w * h);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) for (k = 0; k < 3; k++) {
      var v = 0;
      for (i = 0; i < 4; i++) {
        var sx = Math.max(0, Math.min(im.width - 1, Math.round(x0 + (x + (i & 1) / 2) * q))), sy = Math.min(im.height - 1, Math.round(y0 + (y + (i >> 1) / 2) * q));
        v += im.data[(sy * im.width + sx) * 4 + k] / 4;
      }
      P[(y * w + x) * 3 + k] = v;
      gray[y * w + x] += v / 3;
    }
    // 배경색: 줄마다 전체의 가운데 값, 또는 블록 세 자리 사이사이의 가운데 값. 둘 다 해 보고 더 잘 맞는 쪽을 쓴다
    var all = [], gaps = [];
    for (x = 0; x < w; x++) {
      all.push(x);
      var t = (x / N - 0.4) / 8 * 3;
      if (t > 0.02 && t < 2.98 && Math.abs(t - Math.round(t)) < 0.07) gaps.push(x);
    }
    var best = [look(all), look(gaps), look(null)].filter(Boolean).sort(function (a, b) { return b.sc - a.sc; })[0];
    /** 배경이 부드럽게 변하는 화면: 2차 곡면을 맞추고, 크게 벗어난 점(블록)을 빼며 되풀이한다 */
    function surface() {
      var use = new Uint8Array(w * h).fill(1), out3 = new Float32Array(w * h * 3), a, b, n, it;
      function base(x, y) { x = x / w * 2 - 1; y = y / h * 2 - 1; return [1, x, y, x * x, x * y, y * y]; }
      for (it = 0; it < 6; it++) {
        var A = [];
        for (a = 0; a < 6; a++) A.push(new Float64Array(9));
        for (y = 0; y < h; y += 2) for (x = 0; x < w; x += 2) if (use[y * w + x]) {
          var f = base(x, y), o = (y * w + x) * 3;
          for (a = 0; a < 6; a++) { for (b = 0; b < 6; b++) A[a][b] += f[a] * f[b]; for (b = 0; b < 3; b++) A[a][6 + b] += f[a] * P[o + b]; }
        }
        for (a = 0; a < 6; a++) {
          var d = A[a][a] || 1e-9;
          for (b = a; b < 9; b++) A[a][b] /= d;
          for (n = 0; n < 6; n++) if (n !== a) { var m = A[n][a]; for (b = a; b < 9; b++) A[n][b] -= m * A[a][b]; }
        }
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
          var g = base(x, y), e = 0, q3 = (y * w + x) * 3;
          for (b = 0; b < 3; b++) {
            var v2 = 0;
            for (a = 0; a < 6; a++) v2 += A[a][6 + b] * g[a];
            out3[q3 + b] = v2; e += (v2 - P[q3 + b]) * (v2 - P[q3 + b]);
          }
          use[y * w + x] = Math.sqrt(e) < [90, 70, 50, 40, 30, 30][it] ? 1 : 0;
        }
      }
      return out3;
    }
    function look(xs) {
      var row = new Float32Array(xs ? xs.length : 1), S = xs ? null : surface();
      for (y = 0; y < h; y++) {
        var bg = [0, 0, 0];
        if (xs) for (k = 0; k < 3; k++) {
          for (x = 0; x < xs.length; x++) row[x] = P[(y * w + xs[x]) * 3 + k];
          row.sort();
          bg[k] = row[xs.length >> 1];
        }
        for (x = 0; x < w; x++) {
          var o = (y * w + x) * 3;
          if (S) bg = [S[o], S[o + 1], S[o + 2]];
          mask[y * w + x] = Math.hypot(P[o] - bg[0], P[o + 1] - bg[1], P[o + 2] - bg[2]) > 42 ? 1 : 0;
        }
      }
      // 칸 사이 틈을 메워(넓혔다가 좁힘) 덩어리로 묶는다
      function grow(a, on) {
        var b = new Uint8Array(w * h);
        for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
          var hit = 0;
          for (var dy = -1; dy <= 1 && !hit; dy++) for (var dx = -1; dx <= 1; dx++) {
            var xx = x + dx, yy = y + dy;
            if (xx >= 0 && yy >= 0 && xx < w && yy < h && a[yy * w + xx] === on) { hit = 1; break; }
          }
          b[y * w + x] = hit ? on : 1 - on;
        }
        return b;
      }
      var wide = grow(grow(mask, 1), 1), full = grow(grow(wide, 0), 0);
      function flood(a, want, from, id, lab) {
        var st = [from], c = { x0: w, y0: h, x1: 0, y1: 0, n: 0 };
        lab[from] = id;
        while (st.length) {
          var p = st.pop(), px = p % w, py = (p - px) / w;
          c.n++; c.x0 = Math.min(c.x0, px); c.x1 = Math.max(c.x1, px); c.y0 = Math.min(c.y0, py); c.y1 = Math.max(c.y1, py);
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
            var nx = px + d[0], ny = py + d[1], t = ny * w + nx;
            if (nx >= 0 && ny >= 0 && nx < w && ny < h && !lab[t] && a[t] === want) { lab[t] = id; st.push(t); }
          });
        }
        return c;
      }
      // 속이 빈 블록: 바깥과 이어지지 않은 구멍을 채운다
      var lab = new Int32Array(w * h);
      for (i = 0; i < w * h; i++) if (!full[i] && !lab[i]) {
        var hole = flood(full, 0, i, i + 1, lab);
        if (hole.x0 > 0 && hole.y0 > 0 && hole.x1 < w - 1 && hole.y1 < h - 1 && hole.n < N * N) for (k = 0; k < w * h; k++) if (lab[k] === i + 1) full[k] = wide[k] = 1;
      }
      lab = new Int32Array(w * h);
      var blobs = [];
      for (i = 0; i < w * h; i++) if (wide[i] && !lab[i]) {
        var c = flood(wide, 1, i, i + 1, lab), a = { x0: w, y0: h, x1: 0, y1: 0, id: i + 1 };
        for (y = c.y0; y <= c.y1; y++) for (x = c.x0; x <= c.x1; x++) if (lab[y * w + x] === a.id && full[y * w + x]) {
          a.x0 = Math.min(a.x0, x); a.x1 = Math.max(a.x1, x); a.y0 = Math.min(a.y0, y); a.y1 = Math.max(a.y1, y);
        }
        a.w = a.x1 - a.x0 + 1; a.h = a.y1 - a.y0 + 1;
        if (a.w >= 0.25 * N && a.h >= 0.25 * N && a.w < 4.6 * N && a.h < 4.6 * N && a.x0 > 0 && a.x1 < w - 1 && a.y1 < h - 1 && (a.y0 + a.y1) / 2 < 3.6 * N) blobs.push(a);
      }
      function edge(b, vertical, at) {   // 덩어리 안을 가르는 선의 세기 (선에서 1점 안의 가장 큰 밝기 변화)
        var t = 0, n = 0, len = vertical ? b.h : b.w;
        for (var j = 2; j < len - 2; j++) {
          var m = 0;
          for (var d = -1; d <= 1; d++) {
            var p = vertical ? (b.y0 + j) * w + Math.round(at) + d : (Math.round(at) + d) * w + b.x0 + j, s1 = vertical ? 1 : w;
            m = Math.max(m, Math.abs(gray[p + s1] - gray[p - s1]));
          }
          t += Math.min(60, m); n++;
        }
        return n ? t / n : 0;
      }
      /** 덩어리를 한 칸 크기 p로 나눠 본다: 맞는 모양과 점수, 안 맞으면 null */
      function fit(b, p) {
        var cols = Math.round(b.w / p), rows = Math.round(b.h / p);
        if (!cols || !rows || cols > 5 || rows > 5) return null;
        var off = Math.max(Math.abs(b.w / p - cols), Math.abs(b.h / p - rows));
        if (off > 0.2) return null;
        var cells = [], cw = b.w / cols, ch = b.h / rows, clear = 1;
        for (var r2 = 0; r2 < rows; r2++) for (var c2 = 0; c2 < cols; c2++) {
          var n = 0, t = 0;
          for (var y = Math.ceil(b.y0 + r2 * ch + ch * 0.08); y < b.y0 + (r2 + 0.92) * ch; y++) for (var x = Math.ceil(b.x0 + c2 * cw + cw * 0.08); x < b.x0 + (c2 + 0.92) * cw; x++) { t++; n += full[y * w + x] && lab[y * w + x] === b.id ? 1 : 0; }
          n /= t || 1;
          if (n > 0.5) cells.push([c2, r2]);
          clear = Math.min(clear, n > 0.5 ? n : 1 - n);
        }
        if (clear < 0.82) return null;
        var key = cells.join('|'), hit = G.SHAPES.filter(function (s) { return s.cells.length === cells.length && s.cells.map(function (c) { return c.join(); }).sort().join('|') === key.split('|').sort().join('|'); })[0];
        if (!hit) return null;
        // 칸 경계에는 선이 있고 칸 가운데에는 없어야 한다
        var on = 0, mid2 = 0, nOn = 0, nMid = 0;
        for (var j = 1; j < cols; j++) { on += edge(b, true, b.x0 + j * cw); nOn++; }
        for (j = 1; j < rows; j++) { on += edge(b, false, b.y0 + j * ch); nOn++; }
        for (j = 0; j < cols; j++) { mid2 += edge(b, true, b.x0 + (j + 0.5) * cw); nMid++; }
        for (j = 0; j < rows; j++) { mid2 += edge(b, false, b.y0 + (j + 0.5) * ch); nMid++; }
        return { shape: hit, off: off, line: (nOn ? on / nOn : 0) - mid2 / nMid, x: b.x0 + b.w / 2, y: b.y0 + b.h / 2, n: cells.length };
      }
      var best = null;
      for (var p = 0.3 * N; p <= 1.02 * N; p += 0.01 * N) {
        var got = blobs.map(function (b) { return fit(b, p); }).filter(Boolean);
        if (!got.length) continue;
        // 세 블록은 한 줄에 놓인다: 가장 큰 무리만 쓴다
        var line = got.map(function (a) { return got.filter(function (b) { return Math.abs(a.y - b.y) < 1.3 * N; }); }).sort(function (a, b) { return b.length - a.length; })[0];
        line.sort(function (a, b) { return a.x - b.x; });
        line = line.slice(0, 3);
        var sc = 0;
        line.forEach(function (g) { sc += 1 - g.off * 2 + Math.max(-0.6, Math.min(0.6, g.line / 25)) + (g.n > 1 ? 0.15 : 0); });
        sc -= Math.abs(Math.log(p / (0.52 * N))) * 0.5;
        if (!best || sc > best.sc) best = { sc: sc, line: line, p: p };
      }
      // 셋을 다 찾지 못했는데 같은 줄에 알 수 없는 덩어리가 있으면 믿지 않는다
      if (best && best.line.length < 3 && blobs.filter(function (b) { return Math.max(b.w, b.h) > 0.5 * N && Math.abs((b.y0 + b.y1) / 2 - best.line[0].y) < 1.6 * N; }).length > best.line.length) return null;
    return best;
    }
    var o2 = [null, null, null];
    if (best) best.line.forEach(function (g, i) {
      // 하나둘만 찾았으면 놓인 자리(왼쪽·가운데·오른쪽)에 맞춰 넣는다
      var k = best.line.length === 3 ? i : Math.max(0, Math.min(2, Math.floor(g.x / w * 3)));
      while (k < 2 && o2[k]) k++;
      if (!o2[k]) o2[k] = g.shape;
    });
    return o2;
  }
  $('.shot-read').addEventListener('click', function () {
    board = readCells(img, rect);
    hand = readPieces(img, rect);
    slot = Math.max(0, hand.indexOf(null));
    paintSlots();
    shot.hidden = true;
    paintBoard(); clearOut();
    boardEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  $('.shot-close').addEventListener('click', function () { shot.hidden = true; });
  app._test = { findBoard: findBoard, readCells: readCells, readPieces: readPieces };

  // 처음 보는 사람을 위한 예시
  $('.s-sample').addEventListener('click', function () {
    var s = ['........', '##.###..', '##.#####', '...##.##', '###.....', '###.##.#', '.##.####', '###.####'];
    board = s.join('').split('').map(function (c) { return c === '#' ? 1 : 0; });
    var by = function (f, w) { return G.SHAPES.filter(function (x) { return x.family === f && (!w || x.w === w); })[0]; };
    hand = [by('line4', 1), by('sq2'), by('line3', 3)];
    slot = 0;
    paintBoard(); paintSlots(); clearOut();
  });
  var shared = decode(location.hash);
  paintBoard(); paintSlots();
  if (shared && hand.some(Boolean)) $('.s-solve').click();
})();
