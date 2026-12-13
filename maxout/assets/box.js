// MAXOUT 장비 상자 시뮬레이터. 규칙은 게임 Game.OpenBoxes와 같다 (100번째마다 전설, 10개 묶음에 희귀 이상이 없으면 마지막을 희귀로).
(function () {
  var M = window.MX, L = M.L, $ = function (id) { return document.getElementById(id); };
  var LEG = 4, RARE = 2, MAX = M.rates.length - 1;
  var st = { opened: 0, gems: 0, counts: M.rates.map(function () { return 0; }), maxAt: 0 };
  var sum = M.rates.reduce(function (a, b) { return a + b; }, 0);
  function fill(s, o) { return s.replace(/\{(\w+)\}/g, function (_, k) { return o[k]; }); }
  function pick() {
    var r = Math.random() * sum;
    for (var g = 0; g < M.rates.length; g++) { r -= M.rates[g]; if (r < 0) return g; }
    return M.rates.length - 1;
  }
  function open(n) {
    var gs = [], rare = false;
    for (var i = 0; i < n; i++) {
      st.opened++;
      var g = st.opened % M.pity === 0 ? LEG : pick();
      gs.push(g); if (g >= RARE) rare = true;
    }
    if (n >= 10 && !rare) gs[n - 1] = RARE;
    gs.forEach(function (g) { st.counts[g]++; if (g === MAX && !st.maxAt) st.maxAt = st.opened; });
    st.gems += n >= 10 ? M.ten * (n / 10) : M.price * n;
    return gs;
  }
  function show(gs) {
    var box = $('items'); box.innerHTML = '';
    gs.forEach(function (g, i) {
      var k = Math.floor(Math.random() * M.kinds.length), d = document.createElement('div');
      d.className = 'item' + (g >= LEG ? ' hi' : ''); d.style.setProperty('--c', M.colors[g]); d.style.animationDelay = (i * 0.05) + 's';
      d.innerHTML = '<img src="' + M.img + k + '-' + g + '.webp" alt="" width="64" height="64"><span></span>';
      d.querySelector('span').textContent = M.grades[g] + ' ' + M.kinds[k];
      box.appendChild(d);
    });
    var c = $('chest'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
  }
  function draw() {
    $('bO').textContent = st.opened.toLocaleString();
    $('bG').textContent = st.gems.toLocaleString();
    $('bN').textContent = (M.pity - st.opened % M.pity) + L.boxes;
    st.counts.forEach(function (n, g) { var e = $('c' + g); if (e) e.textContent = n.toLocaleString(); });
    if (st.maxAt) { $('bmsg').textContent = fill(L.got_max, { n: st.maxAt.toLocaleString(), gems: st.gems.toLocaleString() }); $('bshare').hidden = false; }
  }
  $('b1').onclick = function () { show(open(1)); draw(); };
  $('b10').onclick = function () { show(open(10)); draw(); };
  $('bmax').onclick = function () {
    $('breset').onclick();
    var guard = 0, last = [], best = [];
    while (!st.maxAt && guard++ < 300000) {
      last = open(10);
      if (last.indexOf(MAX) >= 0) best = last;
    }
    show(best.length ? best : last); draw();
  };
  $('breset').onclick = function () {
    st.opened = st.gems = st.maxAt = 0; st.counts = st.counts.map(function () { return 0; });
    $('items').innerHTML = ''; $('bmsg').innerHTML = '&nbsp;'; $('bshare').hidden = true; draw();
  };
  $('bshare').onclick = function () {
    var t = fill(L.share_txt, { n: st.maxAt.toLocaleString() });
    if (navigator.share) { navigator.share({ text: t, url: M.url }).catch(function () {}); return; }
    var ta = document.createElement('textarea'); ta.value = t + ' ' + M.url; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta); $('bshare').textContent = L.copied;
  };
  draw();
})();
