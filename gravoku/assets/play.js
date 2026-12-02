/* 브라우저 무한 모드: 앱의 무한 모드에서 놓기·콤보·중력만 남긴 가벼운 판. 수치는 앱의 balance.json과 같다.
   문구는 페이지의 #play data-t(JSON)에서 읽는다. 규칙(GVPlay)은 화면과 나뉘어 있어 tools/site/check.py가 그대로 시험한다. */
(function () {
  'use strict';
  var G = window.GV;
  if (!G) return;

  // ───────── 규칙

  var FAMILY = [['dot'], ['line2'], ['corner2'], ['line3'], ['sq2'], ['t'], ['s', 'z'], ['l', 'j'], ['line4'], ['line5'], ['sq3'], ['corner3']];
  var SIZES = [[0, 1, 2], [3, 4, 5, 6, 7], [8, 9, 10, 11]];            // 작은·중간·큰 블록
  var STAGES = [[5, [50, 45, 5]], [20, [35, 50, 15]], [40, [25, 50, 25]], [Infinity, [20, 45, 35]]];
  var ALL_PLACEABLE_UNTIL = 20, GAUGE_MAX = 8, GAUGE = [0, 1, 3, 5], LINE = [10, 20, 30, 40], LINE_MORE = 50, PERFECT = 300;
  var SHAPES = [], BY_FAMILY = FAMILY.map(function (names, i) {
    return G.SHAPES.filter(function (s) { return names.indexOf(s.family) >= 0; }).map(function (s) {
      s.color = i % 6 + 1;
      s.id = SHAPES.push(s) - 1;
      return s;
    });
  });

  function start(first) {
    return { c: new Array(64).fill(0), tray: [-1, -1, -1], score: 0, combo: 0, gauge: first ? 6 : 0, charge: false, round: 0, dry: 0, rescue: -9, cleared: true, lines: 0, chain: 0 };
  }
  function mask(c) {
    var on = [];
    for (var i = 0; i < 64; i++) if (c[i]) on.push(i);
    var m = G.maskOf(on);
    m.n = on.length;
    return m;
  }
  function clears(m, s) {
    return s.spots.some(function (p) {
      if ((m.lo & p.lo) || (m.hi & p.hi)) return false;
      G.place(m.lo, m.hi, p);
      return G.R.lines > 0;
    });
  }
  function pick(list, rand) { return list[Math.floor(rand() * list.length)]; }

  /** 새 블록 세 개. 20라운드까지는 셋을 모두 놓는 순서가 있고, 그 뒤에도 적어도 하나는 놓을 수 있다. */
  function deal(g, rand) {
    g.round++;
    g.dry = g.cleared ? 0 : g.dry + 1;
    g.cleared = false;
    var m = mask(g.c), fill = m.n / 64, w = STAGES.filter(function (s) { return g.round <= s[0]; })[0][1].slice();
    if (fill >= 0.65) w[0] += 15;
    if (fill <= 0.25) w[2] += 10;
    var sum = w[0] + w[1] + w[2], until = Date.now() + 120, tray = null;
    for (var n = 0; n < 60; n++) {
      var t = [0, 0, 0].map(function () {
        var r = rand() * sum, k = r < w[0] ? 0 : r < w[0] + w[1] ? 1 : 2;
        return pick(BY_FAMILY[pick(SIZES[k], rand)], rand);
      });
      var any = t.some(function (s) { return G.fits(m.lo, m.hi, s); });
      if (!any) continue;
      tray = t;
      if (g.round > ALL_PLACEABLE_UNTIL || Date.now() > until || G.solvable(m.lo, m.hi, t)) break;
    }
    if (!tray) tray = [0, 0, 0].map(function () { return pick(SHAPES.filter(function (s) { return G.fits(m.lo, m.hi, s); }), rand); });
    // 구원 블록: 놓으면 줄이 지워지는 블록을 하나 넣는다 (세 라운드 연속 못 지웠거나, 판이 65% 넘게 찼을 때 다섯 라운드에 한 번)
    var full = fill >= 0.65 && g.round - g.rescue >= 5;
    if ((full || (g.dry >= 3 && g.dry % 3 === 0)) && !tray.some(function (s) { return clears(m, s); })) {
      var help = SHAPES.filter(function (s) { return clears(m, s); });
      if (help.length) { tray[Math.floor(rand() * 3)] = pick(help, rand); if (full) g.rescue = g.round; }
    }
    g.tray = tray.map(function (s) { return s.id; });
  }

  function cellsAt(s, x, y) {
    if (x < 0 || y < 0 || x + s.w > 8 || y + s.h > 8) return null;
    return s.cells.map(function (c) { return (c[1] + y) * 8 + c[0] + x; });
  }
  function canPlace(g, id, x, y) {
    var at = cellsAt(SHAPES[id], x, y);
    return !!at && at.every(function (i) { return !g.c[i]; });
  }
  /** 꽉 찬 줄: 가로줄 아래→위, 그다음 세로줄 왼→오른쪽 */
  function fullLines(c) {
    var out = [], k, j, ok;
    for (k = 7; k >= 0; k--) { ok = true; for (j = 0; j < 8; j++) if (!c[k * 8 + j]) ok = false; if (ok) out.push(['r', k]); }
    for (k = 0; k < 8; k++) { ok = true; for (j = 0; j < 8; j++) if (!c[j * 8 + k]) ok = false; if (ok) out.push(['c', k]); }
    return out;
  }
  function lineCells(l) {
    var o = [];
    for (var j = 0; j < 8; j++) o.push(l[0] === 'r' ? l[1] * 8 + j : j * 8 + l[1]);
    return o;
  }
  function linePoints(j) { return j <= 4 ? LINE[j - 1] : LINE_MORE; }   // 함께 찬 줄 중 j번째 줄

  function place(g, slot, x, y) {
    var s = SHAPES[g.tray[slot]], at = cellsAt(s, x, y), before = g.combo;
    at.forEach(function (i) { g.c[i] = s.color; });
    g.tray[slot] = -1;
    var lines = fullLines(g.c), pts = [], gained = s.size;
    lines.forEach(function (l, j) {
      var p = Math.round(linePoints(j + 1) * Math.min(4, 1 + 0.5 * (before + j)));
      pts.push(p);
      gained += p;
    });
    lines.forEach(function (l) { lineCells(l).forEach(function (i) { g.c[i] = 0; }); });
    g.combo = lines.length ? before + lines.length : 0;
    g.lines += lines.length;
    var perfect = lines.length > 0 && !g.c.some(Boolean), charged = false;
    if (perfect) gained += PERFECT;
    if (lines.length) {
      g.cleared = true;
      if (!g.charge) {
        g.gauge += GAUGE[Math.min(3, lines.length)];
        if (g.gauge >= GAUGE_MAX) { g.gauge = 0; g.charge = charged = true; }
      }
    }
    g.score += gained;
    return { at: at, color: s.color, lines: lines, points: pts, gained: gained, perfect: perfect, charged: charged };
  }

  /** 판 기울이기. 움직일 것이 없으면 null이고 중력도 쓰지 않는다. 연쇄는 콤보를 늘리지도 끊지도 않는다. */
  function tilt(g, dir) {
    var r = G.tilt(g.c, dir), n = 0, gained = 0;
    if (!g.charge || !r.steps.length) return null;
    r.steps.forEach(function (st) {
      st.points = st.lines.map(function (_, j) { n++; return linePoints(j + 1) * n; });
      st.points.forEach(function (p) { gained += p; });
    });
    g.c = r.cells;
    g.charge = false;
    g.lines += n;
    g.chain = Math.max(g.chain, n);
    if (n) g.cleared = true;
    r.perfect = n > 0 && !g.c.some(Boolean);
    if (r.perfect) gained += PERFECT;
    g.score += gained;
    r.gained = gained;
    r.total = n;
    return r;
  }
  function stuck(g) {
    var m = mask(g.c);
    return !g.tray.some(function (id) { return id >= 0 && G.fits(m.lo, m.hi, SHAPES[id]); });
  }
  window.GVPlay = { SHAPES: SHAPES, start: start, deal: deal, place: place, tilt: tilt, stuck: stuck, canPlace: canPlace, mask: mask, fullLines: fullLines };

  // ───────── 화면

  var box = document.getElementById('play');
  if (!box) return;
  var T = JSON.parse(box.getAttribute('data-t'));
  var $ = function (s) { return box.querySelector(s); };
  var board = $('.board'), msg = $('.g-msg'), over = $('.g-over'), slots = box.querySelectorAll('.g-slot'), gaugeEl = $('.g-gauge'), goalEl = $('.g-goal'), soundBtn = $('.g-sound'), newBtn = $('.g-new'), shareBtn = $('.g-share');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches, STEP = calm ? 0 : 70;
  var g, tiles = {}, busy = false, sel = -1, cur = null, drag = null, swipe = null, sure = 0, ended = false;
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem('gravoku-endless' + k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem('gravoku-endless' + k, JSON.stringify(v)); } catch (e) { /* 저장을 막아 둔 브라우저에서도 그대로 논다 */ } }
  var best = +read('-best', 0) || 0, sound = read('-sound', true), beat = +((location.hash.match(/beat=(\d{1,7})/) || [])[1] || 0), beaten = false, recordShown = false;
  var lang = document.documentElement.lang || 'en';
  function num(n) { return n.toLocaleString(lang); }
  function fmt(s, o) { return s.replace(/\{(\w+)\}/g, function (_, k) { return o[k]; }); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function put(el, i) { el.style.transform = 'translate(' + (i % 8) * 100 + '%,' + Math.floor(i / 8) * 100 + '%)'; }
  function add(cls, parent) { var e = document.createElement('i'); e.className = cls; (parent || board).appendChild(e); return e; }

  // 소리: 파일 없이 짧은 음만 낸다
  var ac = null;
  function tone(f, at, len, vol, type) {
    if (!sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      var o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + (at || 0);
      o.type = type || 'triangle';
      o.frequency.value = f;
      v.gain.setValueAtTime(vol || 0.12, t);
      v.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(v); v.connect(ac.destination);
      o.start(t); o.stop(t + len);
    } catch (e) { /* 소리가 없는 환경 */ }
  }
  var SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
  function ding(n) { tone(SCALE[Math.min(n, SCALE.length) - 1], 0, 0.28, 0.14); tone(SCALE[Math.min(n, SCALE.length) - 1] * 1.5, 0.05, 0.25, 0.06); }
  function buzz(ms) { if (navigator.vibrate && sound) { try { navigator.vibrate(ms); } catch (e) { /* 없음 */ } } }

  function piece(s) {
    var p = document.createElement('span');
    p.className = 'pc';
    p.style.setProperty('--w', s.w);
    p.style.setProperty('--h', s.h);
    s.cells.forEach(function (c) { var i = add('gm c' + s.color, p); i.style.gridArea = (c[1] + 1) + '/' + (c[0] + 1); });
    return p;
  }
  function drawBoard() {
    board.querySelectorAll('i').forEach(function (e) { e.remove(); });
    tiles = {};
    g.c.forEach(function (v, i) { if (v) { tiles[i] = add('tile c' + v); put(tiles[i], i); } });
  }
  function drawTray() {
    var m = mask(g.c);
    slots.forEach(function (b, i) {
      var id = g.tray[i], s = SHAPES[id];
      b.textContent = '';
      b.disabled = id < 0;
      b.classList.toggle('no', id >= 0 && !G.fits(m.lo, m.hi, s));
      b.setAttribute('aria-pressed', sel === i ? 'true' : 'false');
      b.setAttribute('aria-label', id < 0 ? fmt(T.empty, { n: i + 1 }) : fmt(T.piece, { n: i + 1, c: s.size, w: s.w, h: s.h }));
      if (id >= 0) b.appendChild(piece(s));
    });
  }
  function drawTop() {
    $('.g-score').textContent = num(g.score);
    $('.g-best').textContent = num(Math.max(best, g.score));
    gaugeEl.style.setProperty('--v', g.charge ? 1 : g.gauge / GAUGE_MAX);
    gaugeEl.setAttribute('aria-valuenow', g.charge ? GAUGE_MAX : g.gauge);
    box.classList.toggle('charged', g.charge);
    goalEl.hidden = !beat || beaten;
    if (beat) goalEl.textContent = fmt(T.goal, { n: num(beat) });
  }
  function say(t) { msg.textContent = t; }
  function idle() { say(stuck(g) ? (g.charge ? T.stuck : '') : g.charge ? T.ready : g.round <= 1 && !g.score ? T.hint : ''); }
  function banner(t) {
    board.querySelectorAll('.banner').forEach(function (e) { e.remove(); });
    var b = add('banner');
    b.textContent = t;
    setTimeout(function () { b.remove(); }, 1100);
  }
  function float(l, p) {
    var b = add('pts');
    b.textContent = '+' + num(p);
    b.style.left = (l[0] === 'r' ? 50 : l[1] * 12.5 + 6.25) + '%';
    b.style.top = (l[0] === 'r' ? l[1] * 12.5 + 6.25 : 50) + '%';
    setTimeout(function () { b.remove(); }, 900);
  }
  async function burst(lines, points, word, from) {
    for (var k = 0; k < lines.length; k++) {
      var l = lines[k], e = add('sweep ' + (l[0] === 'r' ? 'row' : 'col'));
      e.style.setProperty('--k', l[1]);
      lineCells(l).forEach(function (c) { if (tiles[c]) { tiles[c].classList.add('pop'); (function (t) { setTimeout(function () { t.remove(); }, 220); })(tiles[c]); delete tiles[c]; } });
      float(l, points[k]);
      if (from + k > 1) banner(fmt(word, { n: from + k }));
      ding(from + k);
      buzz(15);
      await wait(STEP * 2.2);
    }
    setTimeout(function () { board.querySelectorAll('.sweep').forEach(function (x) { x.remove(); }); }, 300);
  }

  // ───────── 놓을 자리 보여 주기

  function hint(t) {
    board.querySelectorAll('.ghost').forEach(function (e) { e.remove(); });
    board.querySelectorAll('.hot').forEach(function (e) { e.classList.remove('hot'); });
    cur = t;
    if (!t) return;
    var s = SHAPES[g.tray[t.i]], at = cellsAt(s, t.x, t.y), ok = canPlace(g, s.id, t.x, t.y);
    t.ok = ok;
    at.forEach(function (i) { put(add('tile ghost c' + s.color + (ok ? '' : ' bad')), i); });
    if (!ok) return;
    var c = g.c.slice();
    at.forEach(function (i) { c[i] = 1; });
    fullLines(c).forEach(function (l) { lineCells(l).forEach(function (i) { if (tiles[i]) tiles[i].classList.add('hot'); }); });
  }
  /** 블록의 왼쪽 위가 판 위의 (px,py)에 있을 때 놓을 칸. 조금 빗나가면 가까운 빈자리로 붙인다. */
  function aim(i, px, py) {
    var r = board.getBoundingClientRect(), u = r.width / 8, fx = (px - r.left) / u, fy = (py - r.top) / u, s = SHAPES[g.tray[i]], bestD = 1.15, hit = null;
    if (fx < -1.2 || fy < -1.2 || fx + s.w > 9.2 || fy + s.h > 9.2) return null;
    for (var y = Math.floor(fy) - 1; y <= fy + 2; y++) for (var x = Math.floor(fx) - 1; x <= fx + 2; x++) {
      var d = Math.hypot(x - fx, y - fy);
      if (d < bestD && canPlace(g, s.id, x, y)) { bestD = d; hit = { i: i, x: x, y: y }; }
    }
    return hit;
  }
  function choose(i) {
    sel = i >= 0 && i !== sel && g.tray[i] >= 0 ? i : -1;
    hint(null);
    drawTray();
    board.classList.toggle('aim', sel >= 0);
    if (sel >= 0) say(T.aim); else idle();
  }

  // ───────── 한 수

  /** 놓은 블록의 단추는 꺼지므로 키보드 초점을 게임 상자로 옮겨 둔다. */
  function grab() { box.focus({ preventScroll: true }); }

  async function drop(t) {
    if (busy || !t || !canPlace(g, g.tray[t.i], t.x, t.y)) return;
    busy = true;
    grab();
    hint(null);
    sel = -1;
    board.classList.remove('aim');
    say('');
    var combo = g.combo, r = place(g, t.i, t.x, t.y);
    r.at.forEach(function (i) { tiles[i] = add('tile set c' + r.color); put(tiles[i], i); });
    tone(170, 0, 0.1, 0.2, 'sine');
    drawTray();
    await burst(r.lines, r.points, T.combo, combo + 1);
    if (r.perfect) banner(fmt(T.perfect, { n: PERFECT }));
    await after(r.charged);
  }
  async function pour(dir) {
    if (busy || ended) return;
    if (!g.charge) { say(T.need); return; }
    var r = tilt(g, dir), n = 0;
    if (!r) return;
    busy = true;
    grab();
    sel = -1;
    hint(null);
    say('');
    drawTop();
    for (var k = 0; k < r.steps.length; k++) {
      var st = r.steps[k];
      st.moves.forEach(function (m) { tiles[m[1]] = tiles[m[0]]; delete tiles[m[0]]; });
      for (var i in tiles) put(tiles[i], +i);
      await wait(STEP);
      if (!st.lines.length) continue;
      await burst(st.lines, st.points, T.chain, n + 1);
      n += st.lines.length;
      await wait(STEP);
    }
    if (r.perfect) banner(fmt(T.perfect, { n: PERFECT }));
    await after(false);
  }
  async function after(charged) {
    if (g.tray.every(function (id) { return id < 0; })) deal(g, Math.random);
    drawTop();
    drawTray();
    if (charged) { banner(T.gravity); tone(392, 0, 0.18, 0.12); tone(523, 0.1, 0.18, 0.12); tone(784, 0.2, 0.3, 0.12); }
    if (beat && !beaten && g.score > beat) { beaten = true; drawTop(); banner(T.beat); }
    else if (best > 0 && g.score > best && !recordShown) { recordShown = true; banner(T.record); }
    if (g.score > best) { write('-best', g.score); }
    idle();
    if (stuck(g) && !g.charge) { await wait(STEP * 8); finish(); } else write('', g);
    busy = false;
  }
  function finish() {
    ended = true;
    write('', null);
    write('-n', (+read('-n', 0) || 0) + 1);
    $('.g-final').textContent = num(g.score);
    $('.g-rec').hidden = !(g.score > best);
    $('.g-stats').textContent = fmt(T.stats, { l: num(g.lines), c: g.chain });
    shareBtn.textContent = T.share;
    best = Math.max(best, g.score);
    over.hidden = false;
    $('.g-again').focus({ preventScroll: true });
    tone(392, 0, 0.25, 0.12); tone(330, 0.18, 0.25, 0.12); tone(262, 0.36, 0.5, 0.12);
  }
  function fresh() {
    g = start(!(+read('-n', 0)));
    deal(g, Math.random);
    begin();
    write('', g);
  }
  function begin() {
    ended = false; busy = false; sel = -1; cur = null; recordShown = g.score > best; beaten = beat > 0 && g.score > beat;
    over.hidden = true;
    drawBoard(); drawTray(); drawTop(); idle();
  }

  // ───────── 조작: 끌기, 눌러서 고르고 놓기, 키보드

  slots.forEach(function (b, i) {
    b.addEventListener('pointerdown', function (e) {
      if (busy || ended || g.tray[i] < 0 || e.button > 0) return;
      e.preventDefault();
      b.focus({ preventScroll: true });
      b.setPointerCapture(e.pointerId);
      drag = { i: i, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', el: null };
    });
    b.addEventListener('pointermove', function (e) {
      if (!drag || drag.i !== i) return;
      var s = SHAPES[g.tray[i]], u = board.getBoundingClientRect().width / 8;
      if (!drag.el) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
        if (sel >= 0) choose(-1);
        drag.el = piece(s);
        drag.el.className += ' fly';
        drag.el.style.width = u * s.w + 'px';
        box.appendChild(drag.el);
        b.classList.add('out');
      }
      // 손가락에 가리지 않게 블록을 손끝 위로 띄운다
      var px = e.clientX - u * s.w / 2, py = e.clientY - u * s.h / 2 - (drag.touch ? u * (s.h / 2 + 1.1) : 0);
      drag.el.style.transform = 'translate(' + px + 'px,' + py + 'px)';
      var t = aim(i, px, py);
      if (!t !== !cur || (t && (t.x !== cur.x || t.y !== cur.y))) hint(t);
    });
    function end(e) {
      if (!drag || drag.i !== i) return;
      var d = drag, t = cur;
      drag = null;
      if (!d.el) { if (e.type === 'pointerup') choose(i); return; }
      d.el.remove();
      b.classList.remove('out');
      hint(null);
      if (e.type === 'pointerup' && t) drop(t);
    }
    b.addEventListener('pointerup', end);
    b.addEventListener('pointercancel', end);
    b.addEventListener('click', function (e) { if (e.detail === 0 && !busy && !ended) { choose(i); if (sel >= 0) keyStart(); } });
  });

  function overBoard(e) {
    var s = SHAPES[g.tray[sel]], u = board.getBoundingClientRect().width / 8;
    var t = aim(sel, e.clientX - u * s.w / 2, e.clientY - u * s.h / 2);
    if (!t !== !cur || (t && (t.x !== cur.x || t.y !== cur.y))) hint(t);
  }
  board.addEventListener('pointerdown', function (e) {
    if (busy || ended) return;
    board.setPointerCapture(e.pointerId);
    grab();
    if (sel >= 0) overBoard(e); else swipe = [e.clientX, e.clientY];
  });
  board.addEventListener('pointermove', function (e) { if (sel >= 0 && !busy) overBoard(e); });
  board.addEventListener('pointerleave', function () { if (sel >= 0) hint(null); });
  board.addEventListener('pointerup', function (e) {
    if (sel >= 0) { overBoard(e); if (cur) drop(cur); return; }
    if (!swipe) return;
    var dx = e.clientX - swipe[0], dy = e.clientY - swipe[1];
    swipe = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
    pour(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'));
  });
  box.querySelectorAll('[data-dir]').forEach(function (b) { b.addEventListener('click', function () { pour(b.getAttribute('data-dir')); }); });

  function keyStart() {
    var s = SHAPES[g.tray[sel]], list = [];
    for (var y = 0; y + s.h <= 8; y++) for (var x = 0; x + s.w <= 8; x++) if (canPlace(g, s.id, x, y)) list.push({ i: sel, x: x, y: y, d: Math.hypot(x + s.w / 2 - 4, y + s.h / 2 - 4) });
    list.sort(function (a, b) { return a.d - b.d; });
    hint(list[0] || { i: sel, x: 0, y: 0 });
  }
  var ARROW = { ArrowUp: ['U', 0, -1], ArrowDown: ['D', 0, 1], ArrowLeft: ['L', -1, 0], ArrowRight: ['R', 1, 0] };
  document.addEventListener('keydown', function (e) {
    var digit = /^[123]$/.test(e.key);
    if (busy || ended || e.ctrlKey || e.metaKey || e.altKey || !(box.contains(e.target) || (digit && e.target === document.body))) return;
    if (digit && g.tray[e.key - 1] >= 0) { e.preventDefault(); grab(); choose(e.key - 1); if (sel >= 0) keyStart(); return; }
    if (e.key === 'Escape' && sel >= 0) { choose(-1); return; }
    var a = ARROW[e.key];
    if (a && sel >= 0) {
      e.preventDefault();
      var s = SHAPES[g.tray[sel]], c = cur || { x: 0, y: 0 };
      hint({ i: sel, x: Math.max(0, Math.min(8 - s.w, c.x + a[1])), y: Math.max(0, Math.min(8 - s.h, c.y + a[2])) });
    } else if (a && g.charge) { e.preventDefault(); pour(a[0]); }
    else if ((e.key === 'Enter' || e.key === ' ') && sel >= 0 && cur && !e.target.closest('.g-tools')) { e.preventDefault(); if (cur.ok) drop(cur); }
  });

  $('.g-again').addEventListener('click', function () { fresh(); grab(); });
  newBtn.addEventListener('click', function () {
    if (busy) return;
    if (!ended && g.score > 0 && !sure) {
      newBtn.textContent = T.sure;
      sure = setTimeout(function () { sure = 0; newBtn.textContent = T.fresh; }, 3000);
      return;
    }
    clearTimeout(sure);
    sure = 0;
    newBtn.textContent = T.fresh;
    if (g.score > best) best = g.score;
    fresh();
  });
  function drawSound() { soundBtn.textContent = sound ? T.on : T.off; soundBtn.setAttribute('aria-pressed', sound ? 'true' : 'false'); }
  soundBtn.addEventListener('click', function () { sound = !sound; write('-sound', sound); drawSound(); if (sound) ding(1); });
  shareBtn.addEventListener('click', async function () {
    var text = fmt(T.text, { n: num(g.score) }) + '\n' + (box.getAttribute('data-share') || location.origin + location.pathname) + '#beat=' + g.score;
    try {
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) await navigator.share({ text: text });
      else { await navigator.clipboard.writeText(text); shareBtn.textContent = T.copied; }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      if (copyOld(text)) shareBtn.textContent = T.copied;
      else window.prompt(T.copy, text);
    }
  });
  // itch.io처럼 다른 사이트 안에 들어간 창에서는 클립보드 API와 prompt가 모두 막힌다
  function copyOld(text) {
    var ta = document.createElement('textarea'), ok = false;
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px';
    document.body.appendChild(ta);
    ta.select();
    try { ok = document.execCommand('copy'); } catch (e) { }
    ta.remove();
    shareBtn.focus();
    return ok;
  }

  drawSound();
  var old = read('', null);
  if (old && old.c && old.c.length === 64 && old.tray && old.tray.length === 3 && old.tray.every(function (id) { return id >= -1 && id < SHAPES.length; }) && old.tray.some(function (id) { return id >= 0; })) {
    g = old;
    begin();
    if (stuck(g) && !g.charge) finish();
  } else fresh();
})();
