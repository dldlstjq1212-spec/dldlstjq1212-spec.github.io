// MAXOUT 강화 시뮬레이터. 규칙은 게임 Game.Enhance와 같다 (실패 보정은 같은 단계에서만, 보호권은 하락할 수 있는 단계에서만 쓴다).
(function () {
  var M = window.MX, L = M.L, $ = function (id) { return document.getElementById(id); };
  var st = { g: 8, k: 0, ps: -1, pb: 0, tries: 0, stones: 0, prots: 0, best: 0 }, timer = null, goal = 0;
  var KEY = 'maxout.enh.best15';
  function succ(k) { return k < M.succ.length ? M.succ[k] : M.tailS; }
  function drop(k) { return k < M.drop.length ? M.drop[k] : M.tailD; }
  function bonus() { return st.ps === st.k ? st.pb : 0; }
  function fill(s, o) { return s.replace(/\{(\w+)\}/g, function (_, k) { return o[k]; }); }
  function grade() {
    var c = M.colors[st.g];
    $('enh').style.setProperty('--gc', c);
    $('wimg').src = M.img + st.g + '.webp';
    $('wimg').alt = M.grades[st.g] + ' ' + L.weapon;
    $('wname').textContent = M.grades[st.g] + ' ' + L.weapon;
    [].forEach.call(document.querySelectorAll('.gchip'), function (b) { b.setAttribute('aria-pressed', +b.dataset.g === st.g); });
  }
  function draw() {
    $('lvl').textContent = '+' + st.k;
    $('rS').textContent = Math.min(100, succ(st.k) + bonus()) + '%';
    $('rD').textContent = ($('prot').checked && drop(st.k) > 0 ? 0 : drop(st.k)) + '%';
    $('rP').textContent = '+' + bonus() + '%';
    $('sT').textContent = st.tries.toLocaleString();
    $('sS').textContent = st.stones.toLocaleString();
    $('sP').textContent = st.prots.toLocaleString();
    $('sB').textContent = '+' + st.best;
    var b = localStorage.getItem(KEY);
    if (b) $('rec').textContent = fill(L.record, { n: (+b).toLocaleString() });
  }
  function flash(cls) {
    var s = document.querySelector('.stage');
    s.classList.remove('hit', 'ok', 'down'); void s.offsetWidth;
    s.classList.add('hit'); if (cls === 'ok' || cls === 'down') s.classList.add(cls);
  }
  function once(quiet) {
    var k = st.k, use = $('prot').checked && drop(k) > 0, r;
    st.tries++; st.stones += M.stoneBase + k; if (use) st.prots++;
    if (Math.random() * 100 < Math.min(100, succ(k) + bonus())) {
      st.k = k + 1; st.ps = st.k; st.pb = 0; r = 'ok';
    } else {
      if (st.ps !== k) { st.ps = k; st.pb = 0; }
      st.pb = Math.min(M.pityMax, st.pb + M.pityStep);
      if (!use && Math.random() * 100 < drop(k)) { st.k = k - 1; r = 'down'; }
      else r = use && drop(k) > 0 ? 'saved' : 'fail';
    }
    st.best = Math.max(st.best, st.k);
    if (st.k >= 15 && k < 15) {
      var b = +localStorage.getItem(KEY) || 0;
      if (!b || st.tries < b) localStorage.setItem(KEY, st.tries);
    }
    var m = $('msg'); m.className = 'msg ' + r; m.textContent = L[r];
    if (!quiet) flash(r);
    var li = document.createElement('li'); li.className = r;
    li.textContent = '#' + st.tries + '  +' + k + ' → +' + st.k + '  ' + L[r];
    var log = $('log'); log.insertBefore(li, log.firstChild); if (log.children.length > 60) log.removeChild(log.lastChild);
    $('share').hidden = st.best < 5;
    draw();
    return r;
  }
  function stopAuto() { clearInterval(timer); timer = null; $('auto').textContent = L.auto; $('go').disabled = false; }
  $('go').onclick = function () { once(false); };
  $('auto').onclick = function () {
    if (timer) return stopAuto();
    goal = +$('target').value; if (st.k >= goal) return;
    $('auto').textContent = L.stop; $('go').disabled = true;
    timer = setInterval(function () {
      once(true); flash('');
      if (st.k >= goal) {
        stopAuto(); flash('ok');
        var m = $('msg'); m.className = 'msg ok'; m.textContent = fill(L.goal, { n: st.tries.toLocaleString(), t: '+' + goal });
      }
    }, 70);
  };
  $('reset').onclick = function () {
    stopAuto(); st.k = 0; st.ps = -1; st.pb = 0; st.tries = st.stones = st.prots = st.best = 0;
    $('log').innerHTML = ''; $('msg').innerHTML = '&nbsp;'; $('share').hidden = true; draw();
  };
  $('prot').onchange = draw;
  [].forEach.call(document.querySelectorAll('.gchip'), function (b) { b.onclick = function () { st.g = +b.dataset.g; grade(); }; });
  $('share').onclick = function () {
    var t = fill(L.share_txt, { g: M.grades[st.g], k: st.best, n: st.tries.toLocaleString() });
    if (navigator.share) { navigator.share({ text: t, url: M.url }).catch(function () {}); return; }
    var ta = document.createElement('textarea'); ta.value = t + ' ' + M.url; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta); $('share').textContent = L.copied;
  };
  document.addEventListener('keydown', function (e) { if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); if (!timer) once(false); } });
  grade(); draw();
})();
