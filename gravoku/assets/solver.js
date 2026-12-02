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
  $('.shot-read').addEventListener('click', function () {
    board = readCells(img, rect);
    shot.hidden = true;
    paintBoard(); clearOut();
    boardEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  $('.shot-close').addEventListener('click', function () { shot.hidden = true; });
  app._test = { findBoard: findBoard, readCells: readCells };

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
