/* 오늘의 기울이기 퀴즈: 판을 한 번 기울여 보석 4개를 모두 모은다. 문구는 페이지의 #quiz data-t(JSON)에서 읽는다. */
(function () {
  'use strict';
  var G = window.GV, box = document.getElementById('quiz');
  if (!box || !G) return;
  var T = JSON.parse(box.getAttribute('data-t'));
  var $ = function (s) { return box.querySelector(s); };
  var boardEl = $('.board'), msg = $('.q-msg'), nextBtn = $('.q-next'), shareBtn = $('.q-share'), done = $('.q-done'), tabs = box.querySelectorAll('.q-tab');
  var EPOCH = new Date(2026, 11, 3), now = new Date();
  var day = Math.max(0, Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - EPOCH) / 864e5));
  var STEP = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 80;
  var puzzles, cur = 0, cells, tiles = {}, busy = true;
  var save = { day: day, tries: [[], [], []], solved: [false, false, false] };
  try {
    var old = JSON.parse(localStorage.getItem('gravoku-quiz') || 'null');
    if (old && old.day === day) save = old;
  } catch (e) { /* 저장을 막아 둔 브라우저에서도 그대로 논다 */ }
  // 세 문제를 다 푼 날이 이어진 일수: { last: 마지막으로 다 푼 날, n: 일수 }
  var streak = { last: -9, n: 0 };
  try { streak = JSON.parse(localStorage.getItem('gravoku-streak') || 'null') || streak; } catch (e) { /* 같음 */ }
  function bumpStreak() {
    if (!save.solved.every(Boolean) || streak.last === day) return;
    streak = { last: day, n: streak.last === day - 1 ? streak.n + 1 : 1 };
    try { localStorage.setItem('gravoku-streak', JSON.stringify(streak)); } catch (e) { /* 같음 */ }
  }
  function score() {
    var n = save.tries.reduce(function (a, t) { return a + t.length; }, 0);
    return fmt(T.total, { n: n }) + (streak.last === day && streak.n > 1 ? ' · ' + fmt(T.streak, { n: streak.n }) : '');
  }
  function showDone() { done.hidden = !save.solved.every(Boolean); if (!done.hidden) $('.q-score').textContent = score(); }
  function store() { try { localStorage.setItem('gravoku-quiz', JSON.stringify(save)); } catch (e) { /* 같음 */ } }
  function fmt(s, o) { return s.replace(/\{(\w+)\}/g, function (_, k) { return o[k]; }); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function decode(s) { return s.split('').map(function (ch) { var i = 'abcdef'.indexOf(ch); return i >= 0 ? 11 + i : +ch; }); }
  function put(el, i) { el.style.transform = 'translate(' + (i % 8) * 100 + '%,' + Math.floor(i / 8) * 100 + '%)'; }

  function draw() {
    boardEl.querySelectorAll('.tile,.sweep').forEach(function (t) { t.remove(); });
    tiles = {};
    cells.forEach(function (v, i) {
      if (!v) return;
      var t = document.createElement('i');
      t.className = 'tile c' + (v % 10) + (v > 10 ? ' gem' : '');
      put(t, i);
      boardEl.appendChild(t);
      tiles[i] = t;
    });
  }

  function load(k) {
    cur = k;
    cells = decode(puzzles[k].c);
    draw();
    busy = false;
    box.classList.remove('win', 'lose');
    msg.textContent = save.solved[k] ? fmt(T.again, { n: save.tries[k].length }) : fmt(T.ask, { n: k + 1 });
    nextBtn.hidden = true;
    tabs.forEach(function (t, i) {
      t.setAttribute('aria-current', i === k ? 'true' : 'false');
      t.classList.toggle('ok', save.solved[i]);
    });
    showDone();
  }

  async function play(dir) {
    if (busy) return;
    busy = true;
    var r = G.tilt(cells, dir), chain = 0, got = 0;
    for (var s = 0; s < r.steps.length; s++) {
      var st = r.steps[s];
      // 한 틱 안에서는 벽 쪽 칸부터 움직이므로 차례로 옮긴다
      st.moves.forEach(function (m) { tiles[m[1]] = tiles[m[0]]; delete tiles[m[0]]; });
      for (var i in tiles) put(tiles[i], +i);
      await wait(STEP);
      if (!st.lines.length) continue;
      chain++;
      got += st.gems;
      msg.textContent = fmt(T.chain, { n: chain, g: got });
      st.lines.forEach(function (l) {
        var b = document.createElement('i');
        b.className = 'sweep ' + (l[0] === 'r' ? 'row' : 'col');
        b.style.setProperty('--k', l[1]);
        boardEl.appendChild(b);
      });
      st.removed.forEach(function (c) { if (tiles[c]) { tiles[c].classList.add('pop'); } });
      await wait(STEP * 4);
      st.removed.forEach(function (c) { if (tiles[c]) { tiles[c].remove(); delete tiles[c]; } });
      boardEl.querySelectorAll('.sweep').forEach(function (x) { x.remove(); });
    }
    var first = !save.solved[cur];
    if (first) save.tries[cur].push(dir);
    if (r.gems === 4) {
      if (first) save.solved[cur] = true;
      store();
      bumpStreak();
      box.classList.add('win');
      msg.textContent = fmt(T.win, { n: chain });
      tabs[cur].classList.add('ok');
      var k = save.solved.indexOf(false);
      if (k >= 0) { nextBtn.hidden = false; nextBtn.focus({ preventScroll: true }); } else showDone();
      nextBtn.onclick = function () { load(k); };
    } else {
      store();
      box.classList.add('lose');
      msg.textContent = fmt(T.lose, { g: r.gems });
      await wait(STEP ? 1100 : 400);
      var keep = msg.textContent;
      load(cur);
      msg.textContent = keep;
    }
  }

  // 조작: 화살표 단추, 키보드, 판 밀기
  box.querySelectorAll('[data-dir]').forEach(function (b) { b.addEventListener('click', function () { play(b.getAttribute('data-dir')); }); });
  box.addEventListener('keydown', function (e) {
    var d = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R' }[e.key];
    if (d) { e.preventDefault(); play(d); }
  });
  var from = null;
  boardEl.addEventListener('pointerdown', function (e) { from = [e.clientX, e.clientY]; boardEl.setPointerCapture(e.pointerId); });
  boardEl.addEventListener('pointerup', function (e) {
    if (!from) return;
    var dx = e.clientX - from[0], dy = e.clientY - from[1];
    from = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
    play(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'));
  });
  tabs.forEach(function (t, i) { t.addEventListener('click', function () { if (!busy) load(i); }); });

  shareBtn.addEventListener('click', async function () {
    var rows = save.tries.map(function (t) { return t.map(function (_, i) { return i === t.length - 1 ? '🟩' : '🟥'; }).join(''); });
    var text = fmt(T.share, { n: day + 1 }) + '\n' + rows.join('\n') + '\n' + score() + '\n' + (box.getAttribute('data-share') || location.origin + location.pathname);
    try {
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) await navigator.share({ text: text });
      else { await navigator.clipboard.writeText(text); shareBtn.textContent = T.copied; }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      window.prompt(T.copy, text);
    }
  });

  // 한 달(30일)씩 나눈 파일에서 오늘 것을 읽는다
  var total = +box.getAttribute('data-days'), idx = day % total;
  fetch(box.getAttribute('data-src') + Math.floor(idx / 30) + '.json').then(function (r) { return r.json(); }).then(function (all) {
    puzzles = all[idx % 30];
    $('.q-no').textContent = fmt(T.no, { n: day + 1 });
    var k = save.solved.indexOf(false);
    load(k < 0 ? 0 : k);
  }).catch(function () { msg.textContent = T.error; });
})();
