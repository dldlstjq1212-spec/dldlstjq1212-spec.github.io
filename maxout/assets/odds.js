// 뽑기 확률 계산기: 한 번 이상(또는 k개 이상) 나올 확률, 필요한 횟수, 천장
(function () {
  var L = window.OD, $ = function (i) { return document.getElementById(i); };
  function num(id, lo, hi, d) { var v = parseFloat($(id).value); if (!isFinite(v)) v = d; return Math.min(hi, Math.max(lo, v)); }
  function pct(v) { v *= 100; if (v >= 99.95 && v < 100) return '>99.9%'; if (v > 0 && v < 0.05) return '<0.1%'; return v.toFixed(1) + '%'; }
  // P(X >= k), X ~ B(n, p): 1 - sum_{i<k} C(n,i) p^i (1-p)^(n-i), 로그로 계산
  function atLeast(n, p, k) {
    if (k <= 0) return 1; if (n < k) return 0; if (p >= 1) return 1;
    var lq = Math.log(1 - p), lp = Math.log(p), lc = 0, s = 0;
    for (var i = 0; i < k; i++) {
      if (i > 0) lc += Math.log((n - i + 1) / i);
      s += Math.exp(lc + i * lp + (n - i) * lq);
    }
    return Math.max(0, Math.min(1, 1 - s));
  }
  function withPity(n, p, k, c) { return (c > 0 && k === 1 && n >= c) ? 1 : atLeast(n, p, k); }
  function need(q, p, k, c) {
    if (k === 1) { var m = Math.ceil(Math.log(1 - q) / Math.log(1 - p)); return (c > 0 && c < m) ? c : m; }
    var lo = k, hi = k; while (atLeast(hi, p, k) < q && hi < 1e7) hi *= 2;
    while (lo < hi) { var mid = Math.floor((lo + hi) / 2); if (atLeast(mid, p, k) >= q) hi = mid; else lo = mid + 1; }
    return lo;
  }
  function fmt(s, o) { return s.replace(/\{(\w+)\}/g, function (_, k) { return o[k]; }); }
  function draw(p, k, c, n, maxN) {
    var W = 600, H = 220, l = 36, b = 24, pts = [], steps = 120;
    for (var i = 0; i <= steps; i++) {
      var x = Math.round(maxN * i / steps), y = withPity(x, p, k, c);
      pts.push((l + (W - l - 8) * i / steps).toFixed(1) + ',' + (8 + (H - b - 8) * (1 - y)).toFixed(1));
    }
    var mx = l + (W - l - 8) * Math.min(1, n / maxN), my = 8 + (H - b - 8) * (1 - withPity(n, p, k, c));
    var g = '';
    [0, .5, 1].forEach(function (v) { var y = 8 + (H - b - 8) * (1 - v); g += '<line x1="' + l + '" x2="' + (W - 8) + '" y1="' + y + '" y2="' + y + '" stroke="#3a3348" stroke-dasharray="3 4"/><text x="4" y="' + (y + 4) + '" fill="#9a93ad" font-size="11">' + (v * 100) + '%</text>'; });
    g += '<text x="' + l + '" y="' + (H - 6) + '" fill="#9a93ad" font-size="11">0</text><text x="' + (W - 8) + '" y="' + (H - 6) + '" fill="#9a93ad" font-size="11" text-anchor="end">' + maxN.toLocaleString() + L.times + '</text>';
    g += '<polyline fill="none" stroke="#ffc94d" stroke-width="2.5" points="' + pts.join(' ') + '"/>';
    g += '<circle cx="' + mx + '" cy="' + my + '" r="5" fill="#ff8e63"/>';
    $('ocurve').innerHTML = g;
  }
  function run() {
    var p = num('op', 0.0001, 100, 1) / 100, n = Math.round(num('on', 1, 100000, 100)), k = Math.round(num('ok', 1, 1000, 1)), c = Math.round(num('oc', 0, 100000, 0));
    $('oP').textContent = pct(withPity(n, p, k, c));
    $('oE').textContent = (Math.round(n * p * 100) / 100).toLocaleString();
    var n50 = need(.5, p, k, c), n90 = need(.9, p, k, c), n99 = need(.99, p, k, c);
    $('o50').textContent = n50.toLocaleString() + L.times; $('o90').textContent = n90.toLocaleString() + L.times; $('o99').textContent = n99.toLocaleString() + L.times;
    $('onote').textContent = c > 0 ? (k === 1 ? fmt(L.pity_on, { c: c, n: c }) : L.pity_k) : '';
    draw(p, k, c, n, Math.max(n, Math.min(n99, 1e6), 10));
  }
  ['op', 'on', 'ok', 'oc'].forEach(function (id) { $(id).addEventListener('input', run); });
  run();
})();
