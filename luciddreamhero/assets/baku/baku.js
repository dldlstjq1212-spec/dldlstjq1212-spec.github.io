/* 獏의 첫 꿈 지키기 (2026-12-26). 방향 + 단추 두 개. window.BK = {t, img, best, url, share} 뒤에 부른다. */
(() => {
const P = window.BK, T = P.t, cv = document.getElementById('bk'), x = cv.getContext('2d'), TAU = Math.PI * 2;
const FONT = P.font, NIGHT = 118, BOSS_AT = 92, FULL = 5, LUCK = ['fuji', 'taka', 'nasu'], LUCK_AT = [16, 44, 72];
let W = 960, H = 640, S = 1, dpr = 1, st = 'menu', t = 0, best = 0, mute = false, tune = 0, G = null, endAt = 0;
try { best = +localStorage.getItem('ld-baku') || 0; mute = localStorage.getItem('ld-baku-mute') === '1'; } catch (e) {}
const img = {}; let left = 2;
for (const k of ['atlas', 'ship']) { img[k] = new Image(); img[k].onload = () => left--; img[k].src = P.img + k + '.webp'; }
const R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function size() {
  const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
  const a = clamp(r.width / Math.max(1, r.height), .45, 2.3), nw = Math.sqrt(614400 * a), nh = nw / a, kx = nw / W, ky = nh / H;
  if (G) for (const o of [G.p, ...G.foes, ...G.luck, ...G.stars]) { o.x *= kx; o.y *= ky; }
  W = nw; H = nh; S = cv.width / W;
}
addEventListener('resize', size);

/* 소리 */
let ac = null, out = null;
function sound() { if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const K = window.AudioContext || window.webkitAudioContext; if (!K) return; try { ac = new K(); out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination); } catch (e) { ac = null; } }
function tone(f, d, type = 'sine', v = .2, to = f, at = 0) {
  if (!ac || mute) return; const s = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, s); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + d);
  g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0008, s + d); o.connect(g); g.connect(out); o.start(s); o.stop(s + d + .02);
}
const SCALE = [293.7, 311.1, 392, 440, 466.2, 587.3, 622.3, 784], SONG = [0, -1, 3, 4, 3, -1, 2, -1, 1, 0, -1, 2, 3, -1, 5, 4, 3, -1, 6, 5, 4, 3, -1, 2, 0, -1, 1, 2, 1, -1, 0, -1];
const snd = { bite: () => { tone(260, .09, 'square', .1, 120); tone(700, .06, 'triangle', .16, 300, .05); }, miss: () => tone(200, .07, 'triangle', .1, 140), spit: () => tone(420, .22, 'sawtooth', .08, 1300), pop: n => tone(520 * Math.pow(1.12, Math.min(n, 9)), .16, 'triangle', .22, 900 * Math.pow(1.12, Math.min(n, 9))), hurt: () => { tone(160, .35, 'sawtooth', .14, 60); }, full: () => tone(110, .2, 'square', .1, 90), luck: () => [587, 784, 988, 1175].forEach((f, i) => tone(f, .3, 'triangle', .2, f, i * .09)), bad: () => { tone(330, .3, 'triangle', .2, 200); tone(220, .4, 'triangle', .2, 120, .15); }, boss: () => { tone(98, .7, 'sawtooth', .16, 60); tone(104, .7, 'sawtooth', .12, 62); }, win: () => [392, 440, 587, 784, 880, 1175].forEach((f, i) => tone(f, .5, 'triangle', .2, f, i * .12)) };

/* 조작: 방향 + 단추 두 개 */
const key = {}, stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, pad = { a: null, b: null }; let touch = false, qa = 0, qb = 0;
const DIR = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' }, A = ['KeyJ', 'KeyZ', 'Space'], B = ['KeyK', 'KeyX'];
addEventListener('keydown', e => {
  if (e.target.matches && e.target.matches('select,input,textarea')) return;
  const k = DIR[e.code]; if (k) key[k] = 1; else if (A.includes(e.code)) { if (!e.repeat) press('a'); } else if (B.includes(e.code)) { if (!e.repeat) press('b'); } else if (e.code === 'KeyM') { toggle(); return; } else return;
  if (st === 'play' || P.solo && k) e.preventDefault(); touch = false;
});
addEventListener('keyup', e => { const k = DIR[e.code]; if (k) key[k] = 0; });
addEventListener('blur', () => { for (const k in key) key[k] = 0; stick.id = null; stick.dx = stick.dy = 0; });
function toggle() { mute = !mute; try { localStorage.setItem('ld-baku-mute', mute ? '1' : '0'); } catch (e) {} }
function press(b) { sound(); if (st === 'play') { if (b === 'a') qa = .16; else qb = .16; } else if (b === 'a' && !left && (st === 'menu' || performance.now() - endAt > 900)) start(); }
const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
const btn = () => { const r = clamp(Math.min(W, H) * .085, 46, 66); return { r, a: { x: W - r * 1.45, y: H - r * 1.5 }, b: { x: W - r * 3.7, y: H - r * 1.25 } }; };
cv.addEventListener('pointerdown', e => {
  sound(); const p = at(e); if (p.x > W - 66 && p.y < 60) return toggle();
  if (st !== 'play') { if (!left && (st === 'menu' || performance.now() - endAt > 900)) start(); return; }
  touch = e.pointerType !== 'mouse' || touch; const b = btn();
  if (dist(p, b.a) < b.r * 1.25) { qa = .16; pad.a = e.pointerId; } else if (dist(p, b.b) < b.r * 1.25) { qb = .16; pad.b = e.pointerId; } else if (stick.id === null) { stick.id = e.pointerId; stick.x = p.x; stick.y = p.y; stick.dx = stick.dy = 0; touch = true; try { cv.setPointerCapture(e.pointerId); } catch (_) {} }
  e.preventDefault();
});
addEventListener('pointermove', e => { if (e.pointerId !== stick.id) return; const p = at(e), dx = p.x - stick.x, dy = p.y - stick.y, d = Math.hypot(dx, dy), m = 58; stick.dx = d < 8 ? 0 : dx / Math.max(d, m); stick.dy = d < 8 ? 0 : dy / Math.max(d, m); if (d > m) { stick.x = p.x - dx / d * m; stick.y = p.y - dy / d * m; } });
const up = e => { if (e.pointerId === stick.id) { stick.id = null; stick.dx = stick.dy = 0; } if (e.pointerId === pad.a) pad.a = null; if (e.pointerId === pad.b) pad.b = null; };
addEventListener('pointerup', up); addEventListener('pointercancel', up);

/* 판 */
const KIND = { drop: { s: 'nm_5', v: 62, r: 30, h: 1 }, shroom: { s: 'nm_0', v: 54, r: 32, h: 1 }, clown: { s: 'nm_28', v: 78, r: 32, h: 1 }, can: { s: 'nm_54', v: 112, r: 32, h: 1 }, mos: { s: 'boss_33', v: 104, r: 30, h: 1, z: 1 }, wash: { s: 'nm_60', v: 44, r: 38, h: 2 } };
function start() { size(); st = 'play'; t = 0; qa = qb = 0; G = { p: { x: W / 2 + 150, y: H / 2 + 60, vx: 0, vy: 0, f: 1, a: 0, bite: 0, spit: 0, full: 0, n: 0, stun: 0 }, foes: [], luck: [], stars: [], fx: [], txt: [], hp: 5, score: 0, next: 1, li: 0, got: {}, boss: null, bossOut: false, shake: 0, hit: 0, eaten: 0, chain: 0, tip: 0 }; if (P.onstart) P.onstart(); }
const ship = () => ({ x: W / 2, y: H / 2 });
function edge(m = 50) { const q = R(0, 2 * (W + H)); return q < W ? { x: q, y: -m } : q < 2 * W ? { x: q - W, y: H + m } : q < 2 * W + H ? { x: -m, y: q - 2 * W } : { x: W + m, y: q - 2 * W - H }; }
function foe(k, p = edge()) { const d = KIND[k]; G.foes.push({ k, ...p, r: d.r, h: d.h, v: d.v * R(.92, 1.08) * (1 + t / 400), w: R(0, 9), stun: 0, hitBy: null }); }
function say(s, p, c = '#fff', z = 30) { G.txt.push({ s, x: clamp(p.x, 90, W - 90), y: clamp(p.y, 70, H - 40), c, z, l: 1.1 }); }
function puff(p, c, n = 10, v = 190) { for (let i = 0; i < n; i++) { const a = R(0, TAU), q = R(.3, 1) * v; G.fx.push({ x: p.x, y: p.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, r: R(4, 10), l: R(.3, .6), c }); } }
function hurt(n) { G.hp -= n; G.hit = .5; G.shake = .35; snd.hurt(); say(T.ouch, { x: W / 2, y: H / 2 - 130 }, '#ff8f8f', 32); if (G.hp <= 0) end(false); }
function end(win) { st = win ? 'win' : 'lose'; endAt = performance.now(); G.win = win; const n = LUCK.filter(k => G.got[k]).length; if (win) G.score += 100 * G.hp; G.lucky = n; G.newBest = G.score > best; if (G.newBest) { best = G.score; try { localStorage.setItem('ld-baku', best); } catch (e) {} } (win ? snd.win : snd.bad)(); if (P.onend) P.onend({ win, score: G.score, n, best, got: G.got }); }
function kill(o, by) { o.dead = true; if (by) { by.n++; const pt = 20 * by.n; G.score += pt; say((by.n > 1 ? 'x' + by.n + '  ' : '') + '+' + pt, o, by.n > 1 ? '#ffd24a' : '#fff', 26 + Math.min(by.n, 6) * 3); snd.pop(by.n); puff(o, '#ffd24a', 12); } }

function update(d) {
  t += d; const p = G.p, s = ship(); qa -= d; qb -= d;
  let ix = (key.r ? 1 : 0) - (key.l ? 1 : 0), iy = (key.d ? 1 : 0) - (key.u ? 1 : 0), m = Math.hypot(ix, iy); if (m) { ix /= m; iy /= m; } else { ix = stick.dx; iy = stick.dy; }
  if (P.bot) [ix, iy] = P.bot(G, { W, H, s });
  const sp = 330 - p.n * 22; p.vx += (ix * sp - p.vx) * Math.min(1, d * 12); p.vy += (iy * sp - p.vy) * Math.min(1, d * 12);
  if (Math.hypot(ix, iy) > .2) { p.a = Math.atan2(iy, ix); if (Math.abs(ix) > .15) p.f = ix > 0 ? 1 : -1; }
  p.x = clamp(p.x + p.vx * d, 40, W - 40); p.y = clamp(p.y + p.vy * d, 112, H - 44);
  const sx = p.x - s.x, sy = p.y - s.y, q = Math.hypot(sx / 112, sy / 84); if (q < 1) { const k = 1 / Math.max(q, .05); p.x = s.x + (sx || 1) * k; p.y = s.y + sy * k; }
  p.bite -= d; p.spit -= d; p.full -= d; p.w = (p.w || 0) + Math.hypot(p.vx, p.vy) * d * .045;
  if (qa > 0 && p.bite < -.12) bite();
  if (qb > 0 && p.spit < -.08) spit();
  /* 나오는 때 */
  G.next -= d;
  if (G.next <= 0 && t < NIGHT - 2) { const h = t / NIGHT, u = Math.random(); foe(t < 8 ? (u < .6 ? 'drop' : 'shroom') : t < 30 ? (u < .35 ? 'drop' : u < .65 ? 'shroom' : 'clown') : u < .2 ? 'drop' : u < .36 ? 'shroom' : u < .56 ? 'clown' : u < .72 ? 'can' : u < .88 ? 'mos' : 'wash'); if (h > .3 && Math.random() < h * .3) foe('drop'); G.next = (G.boss ? 1.7 : 1.75 - .95 * h) * R(.8, 1.2); }
  if (G.li < 3 && t > LUCK_AT[G.li]) { const k = LUCK[G.li++], e = edge(60); G.luck.push({ k, ...e, h: 3, w: 0, hurt: 0 }); say(T.come[k], { x: W / 2, y: H / 2 - 150 }, '#ffd24a', 30); snd.luck(); }
  if (!G.bossOut && t > BOSS_AT) { G.bossOut = true; const L = p.x > s.x; G.boss = { x: L ? -120 : W + 120, y: s.y - 20, h: 7, m: 7, w: 0, k: 0, hitT: 0, throwT: 3 }; say(T.boss, { x: W / 2, y: H / 2 - 150 }, '#ff8f8f', 36); snd.boss(); G.shake = .4; }
  /* 악몽 */
  for (const o of G.foes) {
    o.w += d; o.stun -= d; if (o.stun > 0) continue;
    let g = s; for (const l of G.luck) if (!l.dead && dist(l, o) < 170) g = l;
    let a = Math.atan2(g.y - o.y, g.x - o.x); if (KIND[o.k].z) a += Math.sin(o.w * 5) * .95;
    o.x += Math.cos(a) * o.v * d; o.y += Math.sin(a) * o.v * d; o.f = Math.cos(a) > 0 ? 1 : -1;
    if (g !== s && dist(g, o) < 52) { o.dead = true; g.h--; g.hurt = .4; puff(o, '#8a7bff', 8); snd.full(); if (g.h <= 0) { g.dead = true; say(T.lost, g, '#ff8f8f', 28); snd.bad(); } }
    else if (Math.hypot((o.x - s.x) / 82, (o.y - s.y) / 62) < 1) { o.dead = true; puff(o, '#8a7bff', 10); hurt(1); if (st !== 'play') return; }
  }
  for (const l of G.luck) { l.w += d; l.hurt -= d; const a = Math.atan2(s.y - l.y, s.x - l.x); l.x += Math.cos(a) * 46 * d; l.y += Math.sin(a) * 46 * d; if (!l.dead && Math.hypot((l.x - s.x) / 92, (l.y - s.y) / 72) < 1) { l.dead = true; G.got[l.k] = 1; G.score += 300; if (G.hp < 5) G.hp++; say(T.got[l.k] + '  +300', { x: W / 2, y: H / 2 - 150 }, '#ffd24a', 34); snd.luck(); puff(l, '#ffd24a', 22, 260); } }
  /* 월요일 아침 */
  const b = G.boss;
  if (b) { b.w += d; b.hitT -= d; b.throwT -= d; const a = Math.atan2(s.y - b.y, s.x - b.x); if (b.k > 0) { b.k -= d; b.x -= Math.cos(a) * 250 * d; b.y -= Math.sin(a) * 250 * d; } else { b.x += Math.cos(a) * 40 * d; b.y += Math.sin(a) * 40 * d; }
    b.x = clamp(b.x, -130, W + 130); if (b.throwT < 0 && b.x > 0 && b.x < W) { b.throwT = 3.2; foe('can', { x: b.x + Math.cos(a) * 60, y: b.y + 20 }); G.foes[G.foes.length - 1].stun = .5; }
    if (Math.hypot((b.x - s.x) / 140, (b.y - s.y) / 110) < 1) { b.k = .9; hurt(2); if (st !== 'play') return; } }
  /* 뱉은 별 */
  for (const q of G.stars) { q.x += q.vx * d; q.y += q.vy * d; q.w += d * 14; q.l -= d; if (Math.random() < .5) G.fx.push({ x: q.x, y: q.y, vx: R(-30, 30), vy: R(-30, 30), r: R(3, 7), l: .35, c: '#ffd24a' });
    for (const o of G.foes) if (!o.dead && o.hitBy !== q && dist(o, q) < o.r + 26) { o.hitBy = q; kill(o, q); }
    if (b && !q.done && Math.hypot(b.x - q.x, b.y - q.y) < 84) { q.done = 1; q.l = 0; b.h--; b.k = .32; b.hitT = .25; G.score += 60; say('+60', b, '#ffd24a'); snd.pop(7 - b.h); puff(q, '#ffd24a', 14); G.shake = .15; if (b.h <= 0) { puff(b, '#ffd24a', 40, 420); puff(b, '#8a7bff', 30, 320); G.score += 500; G.boss = null; G.shake = .5; say(T.beat, { x: W / 2, y: H / 2 - 150 }, '#ffd24a', 38); snd.luck(); t = Math.max(t, NIGHT - 7); for (const o of G.foes) o.v *= .75; } } }
  G.foes = G.foes.filter(o => !o.dead); G.luck = G.luck.filter(o => !o.dead); G.stars = G.stars.filter(o => o.l > 0 && o.x > -60 && o.x < W + 60 && o.y > -60 && o.y < H + 60);
  soft(d); G.hit -= d;
  if (t >= NIGHT && !G.boss) end(true);
}
function soft(d) { if (!G) return; for (const f of G.fx) { f.l -= d; f.x += f.vx * d; f.y += f.vy * d; f.vx *= .94; f.vy *= .94; } for (const f of G.txt) { f.l -= d; f.y -= 34 * d; } G.fx = G.fx.filter(f => f.l > 0); G.txt = G.txt.filter(f => f.l > 0); G.shake -= d; }
function bite() {
  const p = G.p; qa = 0; p.bite = .24; const c = { x: p.x + Math.cos(p.a) * 44, y: p.y + Math.sin(p.a) * 44 }; p.vx += Math.cos(p.a) * 260; p.vy += Math.sin(p.a) * 260;
  for (const l of G.luck) if (!l.dead && dist(l, c) < 60) { l.dead = true; snd.bad(); say(T.ate, l, '#ff8f8f', 28); G.shake = .2; return; }
  const near = G.foes.filter(o => !o.dead && dist(o, c) < 66 + o.r * .5).sort((a, b) => dist(a, c) - dist(b, c));
  if (!near.length) return snd.miss();
  if (p.n >= FULL) { p.full = .5; snd.full(); return say(T.full, { x: p.x, y: p.y - 60 }, '#ffd24a', 26); }
  let got = 0; for (const o of near.slice(0, 2)) { if (p.n >= FULL) break; if (o.h > 1) { o.h--; o.stun = .8; puff(o, '#fff', 6); got = 1; continue; } o.dead = true; p.n++; G.eaten++; G.score += 10; puff(o, '#b9a4ff', 8); got = 1; }
  if (got) snd.bite();
  if (p.n >= FULL && !G.tip) { G.tip = 1; say(T.full, { x: p.x, y: p.y - 60 }, '#ffd24a', 26); }
}
function spit() {
  const p = G.p; qb = 0; if (!p.n) { p.full = .25; return snd.miss(); } p.n--; p.spit = .2; let a = p.a, bd = .5; const all = G.boss ? [...G.foes, G.boss] : G.foes;
  for (const o of all) { const g = Math.atan2(o.y - p.y, o.x - p.x), e = Math.abs(Math.atan2(Math.sin(g - p.a), Math.cos(g - p.a))); if (e < bd && dist(o, p) < 620) { bd = e; a = g; } }
  G.stars.push({ x: p.x + Math.cos(a) * 40, y: p.y + Math.sin(a) * 40, vx: Math.cos(a) * 680, vy: Math.sin(a) * 680, l: 1.3, w: 0, n: 0 }); p.vx -= Math.cos(a) * 170; p.vy -= Math.sin(a) * 170; snd.spit();
}

/* 그리기 */
function spr(k, X, Y, h, o = {}) { const r = P.atlas[k]; if (!r || left) return; const w = h * r[2] / r[3]; x.save(); x.translate(X, Y); if (o.rot) x.rotate(o.rot); x.scale((o.f || 1) * (o.sx || 1), o.sy || 1); if (o.a !== undefined) x.globalAlpha = o.a; if (o.white) x.filter = 'brightness(1.9)'; x.drawImage(img.atlas, r[0], r[1], r[2], r[3], -w / 2, -h / 2, w, h); x.restore(); }
function text(s, X, Y, z, c = '#fff', al = 'center', max = 0) { x.font = z + 'px ' + FONT; if (max) while (z > 11 && x.measureText(s).width > max) x.font = (--z) + 'px ' + FONT; x.textAlign = al; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = Math.max(4, z * .22); x.strokeStyle = '#120a35'; x.strokeText(s, X, Y); x.fillStyle = c; x.fillText(s, X, Y); }
function shade(X, Y, w) { x.fillStyle = 'rgba(10,6,40,.32)'; x.beginPath(); x.ellipse(X, Y, w, w * .32, 0, 0, TAU); x.fill(); }
function star(X, Y, r, rot, c = '#ffd24a') { x.save(); x.translate(X, Y); x.rotate(rot); x.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * .48 : r, a = i * Math.PI / 5 - Math.PI / 2; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); x.lineJoin = 'round'; x.lineWidth = 6; x.strokeStyle = '#120a35'; x.stroke(); x.fillStyle = c; x.fill(); x.restore(); }
function sea(now, dawn) {
  const g = x.createLinearGradient(0, 0, 0, H), mix = (a, b) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * dawn)).join() + ')';
  g.addColorStop(0, mix([38, 26, 110], [214, 120, 120])); g.addColorStop(1, mix([24, 60, 140], [60, 120, 200])); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(190,205,255,.2)'; x.lineWidth = 5; x.lineCap = 'round';
  for (let i = 0; i < 46; i++) { const X = ((i * 197.3 + now * 9 * (1 + i % 3 * .4)) % (W + 120)) - 60, Y = (i * 91.7 + 30) % H, w = 20 + i % 4 * 7; x.beginPath(); x.arc(X, Y, w, Math.PI * 1.2, Math.PI * 1.8); x.stroke(); }
  const m = x.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 330); m.addColorStop(0, 'rgba(255,226,150,.36)'); m.addColorStop(1, 'rgba(255,226,150,0)'); x.fillStyle = m; x.fillRect(0, 0, W, H);
}
function boat(now) { if (left) return; const s = ship(), i = img.ship, h = 250, w = h * i.width / i.height; x.save(); x.translate(s.x, s.y - 34 + Math.sin(now * 1.6) * 4); x.rotate(Math.sin(now * 1.1) * .025); if (G && G.hit > 0) x.filter = 'brightness(1.6) saturate(.6)'; x.drawImage(i, -w / 2, -h / 2, w, h); x.restore(); }
function draw(now) {
  x.setTransform(S, 0, 0, S, 0, 0); const play = st === 'play', dawn = G ? clamp((t - NIGHT + 14) / 14, 0, 1) : 0;
  if (G && G.shake > 0) x.translate(R(-7, 7) * G.shake * 2.4, R(-7, 7) * G.shake * 2.4);
  sea(now, dawn); boat(now);
  if (G) {
    const L = [...G.foes.map(o => [o.y, () => { const d = KIND[o.k], u = o.stun > 0 ? Math.sin(now * 50) * 3 : 0, h = o.k === 'mos' ? 66 : o.k === 'wash' ? 94 : 80; shade(o.x, o.y + h * .42, h * .34); spr(d.s, o.x + u, o.y - Math.abs(Math.sin(o.w * 7)) * 6, h, { f: o.f || 1, rot: Math.sin(o.w * 7) * .07 }); }]),
      ...G.luck.map(o => [o.y, () => { const h = 104; x.save(); const g = x.createRadialGradient(o.x, o.y, 10, o.x, o.y, 86); g.addColorStop(0, 'rgba(255,216,90,.75)'); g.addColorStop(1, 'rgba(255,216,90,0)'); x.fillStyle = g; x.fillRect(o.x - 90, o.y - 90, 180, 180); x.restore(); spr(o.k, o.x + (o.hurt > 0 ? Math.sin(now * 60) * 4 : 0), o.y + Math.sin(o.w * 3) * 5, h); for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(o.x - 18 + i * 18, o.y + 66, 6, 0, TAU); x.lineWidth = 4; x.strokeStyle = '#120a35'; x.stroke(); x.fillStyle = i < o.h ? '#ffd24a' : '#4a3a80'; x.fill(); } }]),
      [G.p.y, () => { const p = G.p, eat = p.bite > 0, blow = p.spit > .02, k = eat ? 'baku_eat' : p.n >= 4 || blow ? 'baku_full' : 'baku', h = 92 + p.n * 5, mv = Math.hypot(p.vx, p.vy) > 40; shade(p.x, p.y + 42, 38 + p.n * 3); spr(k, p.x, p.y - (mv ? Math.abs(Math.sin(p.w)) * 8 : Math.sin(now * 3) * 2), h, { f: p.f, rot: (eat ? .12 * p.f : 0) + (p.full > 0 ? Math.sin(now * 50) * .08 : 0), sx: eat ? 1.12 : 1, sy: blow ? .92 : 1 }); for (let i = 0; i < FULL; i++) { x.beginPath(); x.arc(p.x - 28 + i * 14, p.y - 62 - p.n * 2, 5, 0, TAU); x.lineWidth = 4; x.strokeStyle = '#120a35'; x.stroke(); x.fillStyle = i < p.n ? (p.n >= FULL ? '#ff7f6e' : '#ffd24a') : 'rgba(255,255,255,.28)'; x.fill(); } }]];
    if (G.boss) { const b = G.boss; L.push([b.y + 40, () => { shade(b.x, b.y + 84, 76); spr('boss_3', b.x, b.y - Math.abs(Math.sin(b.w * 4)) * 8, 178, { f: b.x < W / 2 ? 1 : -1, white: b.hitT > 0, rot: Math.sin(b.w * 4) * .04 }); const w = 130; x.fillStyle = '#120a35'; x.fillRect(b.x - w / 2 - 4, b.y - 122, w + 8, 18); x.fillStyle = '#e8463a'; x.fillRect(b.x - w / 2, b.y - 118, w * b.h / b.m, 10); }]); }
    L.sort((a, b) => a[0] - b[0]).forEach(q => q[1]());
    for (const q of G.stars) star(q.x, q.y, 25, q.w);
    for (const f of G.fx) { x.globalAlpha = clamp(f.l * 3, 0, 1); x.fillStyle = f.c; x.beginPath(); x.arc(f.x, f.y, f.r, 0, TAU); x.fill(); } x.globalAlpha = 1;
    for (const f of G.txt) { x.globalAlpha = clamp(f.l * 2.5, 0, 1); text(f.s, f.x, f.y, f.z, f.c, 'center', W - 30); } x.globalAlpha = 1;
  }
  x.setTransform(S, 0, 0, S, 0, 0);
  if (play) hud(now); else panel(now);
  x.save(); x.translate(W - 34, 34); x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); x.moveTo(-14, -5); x.lineTo(-7, -5); x.lineTo(1, -12); x.lineTo(1, 12); x.lineTo(-7, 5); x.lineTo(-14, 5); x.closePath(); x.fill(); x.beginPath(); if (mute) { x.moveTo(8, -6); x.lineTo(18, 6); x.moveTo(18, -6); x.lineTo(8, 6); } else { x.arc(3, 0, 9, -.9, .9); x.moveTo(12.6, 10); x.arc(3, 0, 14.5, .8, -.8, true); } x.stroke(); x.restore();
}
function hud(now) {
  for (let i = 0; i < 5; i++) { x.save(); x.translate(34 + i * 36, 34); x.beginPath(); x.arc(0, 0, 13, .5, TAU - 1.3); x.quadraticCurveTo(-7, -1, 11.4, 6.2); x.closePath(); x.lineJoin = 'round'; x.lineWidth = 6; x.strokeStyle = '#120a35'; x.stroke(); x.fillStyle = i < G.hp ? '#ffd24a' : '#4a3a80'; x.fill(); x.restore(); }
  const mn = Math.min(359, Math.floor(t / NIGHT * 360)), h = Math.floor(mn / 60) || 12; text(h + ':' + String(Math.floor(mn % 60 / 10) * 10).padStart(2, '0') + ' AM', W / 2, 34, 32); LUCK.forEach((k, i) => spr(k, W / 2 - 46 + i * 46, 78, 40, { a: G.got[k] ? 1 : .3 }));
  text(String(G.score), W - 70, 35, 30, '#fff', 'right');
  if (t < 9) { const k = touch ? T.how1t : T.how1; const y = touch ? H * .5 + 190 : H - 96, z = touch ? 28 : 24; text(k, W / 2, Math.min(y, H - 96), z, '#fff', 'center', W - 40); text(touch ? T.how2t : T.how2, W / 2, Math.min(y, H - 96) + 38, z, '#fff', 'center', W - 40); }
  if (touch) { const b = btn(); for (const [q, s, c] of [[b.a, T.a, '#ff9f2e'], [b.b, T.b, '#7a55ea']]) { x.globalAlpha = .86; x.beginPath(); x.arc(q.x, q.y, b.r, 0, TAU); x.fillStyle = c; x.fill(); x.lineWidth = 6; x.strokeStyle = '#120a35'; x.stroke(); x.globalAlpha = 1; text(s, q.x, q.y, 27, '#fff', 'center', b.r * 1.7); } if (stick.id !== null) { x.globalAlpha = .4; x.beginPath(); x.arc(stick.x, stick.y, 58, 0, TAU); x.lineWidth = 6; x.strokeStyle = '#fff'; x.stroke(); x.beginPath(); x.arc(stick.x + stick.dx * 58, stick.y + stick.dy * 58, 26, 0, TAU); x.fillStyle = '#fff'; x.fill(); x.globalAlpha = 1; } }
}
function panel(now) {
  const m = st === 'menu', c = W / 2, u = clamp(W < H ? W / 520 : Math.min(W / 760, H / 600), .55, 1.12), wide = W - 44;
  x.fillStyle = m ? 'rgba(16,8,56,.5)' : 'rgba(16,8,56,.74)'; x.fillRect(0, 0, W, H);
  if (m) {
    text(T.title, c, H * .15, 66 * u, '#fff', 'center', wide); text(T.sub, c, H * .15 + 58 * u, 25 * u, '#ffd24a', 'center', wide);
    spr('baku', c - Math.min(196 * u, W / 2 - 92 * u), H * .47 + Math.sin(now * 3) * 5, 150 * u); spr('nm_5', c + Math.min(190 * u, W / 2 - 62 * u), H * .47 + Math.sin(now * 3 + 2) * 5, 104 * u, { f: -1 });
    const y = W < H ? H * .66 : H * .655; text(T.r1, c, y, 23 * u, '#fff', 'center', wide); text(T.r2, c, y + 33 * u, 23 * u, '#fff', 'center', wide); text(T.r3, c, y + 66 * u, 23 * u, '#ffd24a', 'center', wide);
    const go = left ? '...' : T.go; pill(go, c, H - 84 * u, 30 * u, now); if (best) text(T.best + ' ' + best, W - 70, 36, 20 * u, '#cbbcff', 'right');
  } else {
    const n = G.lucky; text(G.win ? T.win : T.lose, c, H * .13, 52 * u, G.win ? '#ffd24a' : '#fff', 'center', wide);
    LUCK.forEach((k, i) => { spr(k, c + (i - 1) * 150 * u, H * .35, 116 * u, { a: G.got[k] ? 1 : .22 }); text(G.got[k] ? T.name[k] : '?', c + (i - 1) * 150 * u, H * .35 + 78 * u, 21 * u, G.got[k] ? '#ffd24a' : '#cbbcff', 'center', 146 * u); });
    text(T.luck[G.win ? n : 0], c, H * .59, 36 * u, '#fff', 'center', wide); text(T.say[G.win ? n : 4], c, H * .59 + 42 * u, 22 * u, '#e6dcff', 'center', wide);
    text(T.score + ' ' + G.score + (G.newBest ? '  ' + T.nb : '   ' + T.best + ' ' + best), c, W < H ? H * .72 : H * .75, 25 * u, '#ffd24a', 'center', wide); pill(T.again, c, H - 84 * u, 30 * u, now);
  }
}
function pill(s, X, Y, z, now) { x.font = z + 'px ' + FONT; const w = Math.min(W - 40, x.measureText(s).width + 64), h = z * 1.95, k = 1 + Math.sin(now * 4) * .02; x.save(); x.translate(X, Y); x.scale(k, k); x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, h / 2.6); const g = x.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, '#ffe07a'); g.addColorStop(1, '#ff9426'); x.fillStyle = g; x.fill(); x.lineWidth = 6; x.strokeStyle = '#120a35'; x.stroke(); x.fillStyle = '#2a1257'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 0, 2, w - 30); x.restore(); }

let last = performance.now(), beat = 0;
function loop(n) { const d = Math.min(.034, (n - last) / 1000); last = n; if (!P.manual) { if (st === 'play') update(d); else soft(d); if (st === 'play') { tune += d; if (tune > .27) { tune = 0; const q = SONG[beat++ % SONG.length]; if (q >= 0) { tone(SCALE[q], .5, 'triangle', .055); if (beat % 8 === 1) tone(SCALE[q] / 2, .8, 'sine', .07); } } } draw(n / 1000); } requestAnimationFrame(loop); }
document.addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden && ac) ac.suspend(); else if (ac) ac.resume(); });
size(); document.fonts && document.fonts.ready.then(() => {}); requestAnimationFrame(loop);
P.dev = { start, bite: () => { qa = .16; }, spit: () => { qb = .16; }, step: (n, d = 1 / 60) => { for (let i = 0; i < n && st === 'play'; i++) update(d); }, draw: () => draw(performance.now() / 1000), get G() { return G; }, get st() { return st; }, get t() { return t; }, set t(v) { t = v; }, get ready() { return !left; }, size, get touch() { return touch; }, set touch(v) { touch = v; } };
})();
