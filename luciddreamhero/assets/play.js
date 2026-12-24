/* 7시까지 자라 / Sleep Till 7: 자각몽 용사의 브라우저 미니게임. 그림은 게임 모델을 찍은 atlas 한 장, 글은 window.S7.t */
(() => {
'use strict';
const C = window.S7, T = C.t, A = C.atlas, $ = s => document.querySelector(s);
const root = $('#s7'), cv = $('#s7c'), g = cv.getContext('2d', { alpha: false });
const TAU = Math.PI * 2, KY = .74, R = 560, HOUR = 14;
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, pick = a => a[Math.random() * a.length | 0];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

// ---------- 밤에 찾아오는 것들 ----------
const NM = { nm_0: [1, 1, 60], nm_5: [.8, 1.15, 56], nm_13: [1.5, .75, 60], nm_39: [1.3, .85, 66], nm_53: [.8, 1.25, 58], nm_58: [2.2, .65, 66], nm_22: [1, 1.1, 62], nm_23: [1.4, .9, 64], nm_60: [1.2, 1, 64], nm_69: [1.3, 1.45, 62], nm_54: [1.8, .8, 62], nm_82: [1.2, 1, 60], nm_84: [.9, 1.05, 64], nm_28: [1.5, 1.05, 66] };
const NIGHT = [['nm_0', 'nm_5'], ['nm_0', 'nm_5', 'nm_13'], ['nm_13', 'nm_53', 'nm_39'], ['nm_58', 'nm_53', 'nm_22'], ['nm_23', 'nm_60', 'nm_22'], ['nm_69', 'nm_54', 'nm_60'], ['nm_82', 'nm_84', 'nm_69'], ['nm_28', 'nm_82', 'nm_54'], ['nm_28', 'nm_69', 'nm_84', 'nm_58']];
const BOSS = [
  { k: 'boss_1', hp: 260, spd: 44, p: ['ring', 'rain'] },
  { k: 'boss_5', hp: 640, spd: 40, p: ['stomp', 'summon', 'ring'] },
  { k: 'boss_27', hp: 1700, spd: 46, p: ['stomp', 'quake', 'stomp'] },
  { k: 'boss_33', hp: 2100, spd: 92, fly: 26, p: ['dash', 'dash', 'rain'] },
  { k: 'boss_36', hp: 4800, spd: 44, p: ['rain', 'ring', 'summon'] },
  { k: 'boss_32', hp: 7000, spd: 46, p: ['wave', 'stomp', 'wave'] },
  { k: 'boss_0', hp: 7400, spd: 48, p: ['hands', 'ring', 'quake'] },
  { k: 'boss_3', hp: 15500, spd: 58, p: ['stomp', 'dash', 'ring', 'hands', 'summon', 'wave'] }];
const WEAPON = ['moon', 'bow', 'saw', 'star', 'ham'], ICON = { pillow: 'i_pillow', moon: 'i_moon', bow: 'i_bow', saw: 'i_saw', star: 'i_star', ham: 'i_ham', boot: 'i_boot', mask: 'i_mask' };

// ---------- 소리 (모두 그 자리에서 만든다. 배경 음악은 브람스의 자장가) ----------
let ac = null, out = null, mute = store.get('s7mute') === '1', lastHit = 0, nextNote = 0, noteI = 0;
const LULL = [[4, .5], [4, .5], [7, 1.5], [4, .5], [4, 1], [7, 2], [4, .5], [7, .5], [12, 1], [11, 1.5], [9, .5], [9, 1], [7, 1], [2, .5], [4, .5], [5, 1], [2, 1], [2, .5], [4, .5], [5, 2], [2, .5], [5, .5], [11, .5], [9, .5], [7, 1], [11, 1], [12, 2], [0, .5], [0, .5], [12, 2], [9, .5], [5, .5], [7, 2], [4, .5], [0, .5], [5, 1], [7, 1], [9, 1], [7, 2], [0, .5], [0, .5], [12, 2], [9, .5], [5, .5], [7, 2], [4, .5], [0, .5], [5, 1], [4, 1], [2, 1], [0, 3]];
function audio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const K = window.AudioContext || window.webkitAudioContext; if (!K) return;
  try { ac = new K(); out = ac.createGain(); out.gain.value = mute ? 0 : .5; out.connect(ac.destination); } catch (e) { ac = null; }
}
function tone(f, d, type = 'sine', v = .2, to = f, at = 0) {
  if (!ac || mute) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), a = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0008, t + d);
  o.connect(a); a.connect(out); o.start(t); o.stop(t + d + .02);
}
const sfx = {
  hit() { const n = performance.now(); if (n - lastHit < 55) return; lastHit = n; tone(rnd(170, 230), .07, 'triangle', .16, 90); },
  pop() { tone(rnd(420, 560), .09, 'sine', .13, 980); }, hurt() { tone(240, .22, 'sawtooth', .16, 70); }, shard() { tone(rnd(1150, 1350), .06, 'sine', .05, 1700); },
  level() { [523, 659, 784, 1046].forEach((f, i) => tone(f, .16, 'triangle', .16, f, i * .07)); }, pick() { tone(660, .1, 'triangle', .2, 990); },
  alarm(n = 4) { for (let i = 0; i < n; i++) { tone(1000, .07, 'square', .09, 1000, i * .13); tone(1260, .05, 'square', .05, 1260, i * .13 + .02); } },
  boom() { tone(120, .35, 'sine', .4, 36); tone(70, .3, 'square', .08, 30); }, lucid() { tone(220, .7, 'sawtooth', .12, 1320); [523, 784, 1046, 1568].forEach((f, i) => tone(f, .5, 'triangle', .13, f, .25 + i * .05)); },
  win() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, .28, 'triangle', .2, f, i * .13)); }
};
function music() {
  if (!ac || mute || !S || mode !== 'run') return;
  if (nextNote < ac.currentTime - .5) nextNote = ac.currentTime + .05;
  while (nextNote < ac.currentTime + .15) {
    const [n, b] = LULL[noteI++ % LULL.length], beat = 60 / (84 + S.hour * 13), f = 523.25 * Math.pow(2, (n + (S.lucid > 0 ? 5 : 0)) / 12), at = nextNote - ac.currentTime;
    tone(f, .9, 'sine', .075, f, at); tone(f * 3, .3, 'sine', .014, f * 3, at); if (S.hour > 6) tone(f / 4, .18, 'square', .03, f / 4, at);
    nextNote += b * beat;
  }
}

// ---------- 그림 ----------
const img = new Image(), pre = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); fn(x, w, h); return c; };
let white = null, isle = null, ready = false;
img.onload = () => {
  white = pre(img.width, img.height, (x, w, h) => { x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(255,255,255,.82)'; x.fillRect(0, 0, w, h); });
  isle = drawIsle(); ready = true; root.classList.add('ready'); icons();
};
img.src = C.atlasUrl;
const blob = (x, r, oy) => { x.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU, k = r * (1 + .018 * Math.sin(5 * a + 1) + .014 * Math.sin(9 * a)); x.lineTo(Math.cos(a) * k, Math.sin(a) * k * KY + oy); } x.closePath(); };
const IS = 1.4, IR = R + 34;
function drawIsle() {
  const w = (IR * 2 + 120) * IS, h = (IR * 2 * KY + 260) * IS;
  return pre(w, h, x => {
    let seed = 7; const rr = (a, b) => { seed = (seed * 16807) % 2147483647; return a + seed / 2147483647 * (b - a); };
    x.scale(IS, IS); x.translate(w / IS / 2, IR * KY + 60);
    for (let i = 5; i > 0; i--) { x.fillStyle = ['#2b1b57', '#35226a', '#432c80', '#523894', '#6447a8'][5 - i]; blob(x, IR - i * 13, i * 22); x.fill(); }
    x.shadowColor = '#9fe9ff'; x.shadowBlur = 46; x.fillStyle = '#6cc95f'; blob(x, IR, 0); x.fill(); x.shadowBlur = 0;
    const gr = x.createRadialGradient(0, -60, 40, 0, 0, IR); gr.addColorStop(0, '#9be07a'); gr.addColorStop(.55, '#74cf68'); gr.addColorStop(1, '#4fae62'); x.fillStyle = gr; blob(x, IR, 0); x.fill();
    x.save(); blob(x, IR, 0); x.clip();
    x.globalAlpha = .5; x.strokeStyle = '#f2dda0'; x.lineCap = 'round'; x.lineWidth = 86; x.beginPath(); x.moveTo(-IR, 120); x.bezierCurveTo(-260, 40, -170, 240, 20, 90); x.bezierCurveTo(190, -40, 250, -190, IR, -230); x.stroke();
    x.globalAlpha = 1;
    for (let i = 0; i < 34; i++) { const a = rr(0, TAU), d = Math.sqrt(rr(0, 1)) * IR; x.fillStyle = i % 2 ? 'rgba(46,140,86,.28)' : 'rgba(190,245,150,.3)'; x.beginPath(); x.ellipse(Math.cos(a) * d, Math.sin(a) * d * KY, rr(30, 90), rr(14, 40), 0, 0, TAU); x.fill(); }
    x.lineWidth = 2.6; for (let i = 0; i < 150; i++) { const a = rr(0, TAU), d = Math.sqrt(rr(0, 1)) * IR, px = Math.cos(a) * d, py = Math.sin(a) * d * KY; x.strokeStyle = i % 3 ? '#3f9b57' : '#b6f08b'; x.beginPath(); x.moveTo(px - 5, py); x.lineTo(px - 7, py - 9); x.moveTo(px, py); x.lineTo(px, py - 12); x.moveTo(px + 5, py); x.lineTo(px + 8, py - 9); x.stroke(); }
    for (let i = 0; i < 46; i++) { const a = rr(0, TAU), d = Math.sqrt(rr(.04, 1)) * IR * .97, px = Math.cos(a) * d, py = Math.sin(a) * d * KY; x.fillStyle = ['#ffd6f0', '#fff3b0', '#cfe6ff', '#e6ccff'][i % 4]; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(px + Math.cos(k * TAU / 5) * 4.4, py + Math.sin(k * TAU / 5) * 3.6, 3.1, 0, TAU); x.fill(); } x.fillStyle = '#ffb52e'; x.beginPath(); x.arc(px, py, 2.4, 0, TAU); x.fill(); }
    x.restore();
    x.strokeStyle = 'rgba(214,255,240,.95)'; x.lineWidth = 6; blob(x, IR - 2, 0); x.stroke();
  });
}
const FX = {
  moon: pre(150, 150, x => { x.translate(75, 75); const gr = x.createLinearGradient(-50, 0, 60, 0); gr.addColorStop(0, '#38b6ff'); gr.addColorStop(.6, '#aef0ff'); gr.addColorStop(1, '#fff'); x.shadowColor = '#5fd4ff'; x.shadowBlur = 14; x.fillStyle = gr; x.beginPath(); x.arc(-18, 0, 62, -1.18, 1.18); x.arc(-46, 0, 66, .98, -.98, true); x.closePath(); x.fill(); }),
  saw: pre(96, 96, x => { x.translate(48, 48); x.fillStyle = '#eafcff'; x.strokeStyle = '#173a6b'; x.lineWidth = 4; x.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r = i % 2 ? 30 : 42; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#49c0ff'; x.beginPath(); x.arc(0, 0, 20, 0, TAU); x.fill(); x.stroke(); x.fillStyle = '#173a6b'; x.beginPath(); x.arc(0, 0, 8, 0, TAU); x.fill(); }),
  star: pre(120, 120, x => { x.translate(60, 60); x.shadowColor = '#ffb52e'; x.shadowBlur = 16; x.fillStyle = '#ffd84a'; x.strokeStyle = '#7a3b00'; x.lineJoin = 'round'; x.lineWidth = 5; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 19 : 42; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); x.shadowBlur = 0; x.stroke(); }),
  arrow: pre(110, 44, x => { x.translate(55, 22); x.lineJoin = 'round'; x.strokeStyle = '#5b2f00'; x.lineWidth = 4; x.fillStyle = '#fff1b8'; x.fillRect(-46, -4, 60, 8); x.strokeRect(-46, -4, 60, 8); x.fillStyle = '#ffcf3b'; x.beginPath(); x.moveTo(50, 0); x.lineTo(14, -16); x.lineTo(20, 0); x.lineTo(14, 16); x.closePath(); x.fill(); x.stroke(); }),
  orb: pre(64, 64, x => { x.translate(32, 32); const gr = x.createRadialGradient(0, 0, 2, 0, 0, 28); gr.addColorStop(0, '#fff'); gr.addColorStop(.35, '#ff9db4'); gr.addColorStop(.75, '#ff2d62'); gr.addColorStop(1, 'rgba(255,20,80,0)'); x.fillStyle = gr; x.beginPath(); x.arc(0, 0, 30, 0, TAU); x.fill(); }),
  halo: pre(300, 300, x => { x.translate(150, 150); const gr = x.createRadialGradient(0, 0, 10, 0, 0, 150); gr.addColorStop(0, 'rgba(255,240,170,.75)'); gr.addColorStop(.5, 'rgba(255,200,90,.28)'); gr.addColorStop(1, 'rgba(255,190,80,0)'); x.fillStyle = gr; x.fillRect(-150, -150, 300, 300); })
};
const stars = Array.from({ length: 90 }, () => [Math.random(), Math.random(), rnd(.6, 2.1), rnd(0, 6)]), clouds = Array.from({ length: 7 }, () => [Math.random(), Math.random(), rnd(.7, 1.6)]);
const SKY = [[0, '#170f45', '#4a2a96'], [4, '#0c0930', '#2c1c70'], [5.6, '#24155c', '#8b46b4'], [6.8, '#5b3aa0', '#ff8f86'], [8, '#ff9f6e', '#ffe39a']].map(([h, a, b]) => [h, hex(a), hex(b)]);
function hex(s) { const n = parseInt(s.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
const mix = (a, b, t) => 'rgb(' + a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',') + ')';

// ---------- 화면 크기 ----------
let W = 480, H = 800, SC = 1;
function size() {
  const r = root.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d));
  SC = r.width < r.height ? cv.width / 470 : cv.height / 600; W = cv.width / SC; H = cv.height / SC;
}
new ResizeObserver(size).observe(root); size();

// ---------- 상태 ----------
let S = null, mode = 'title', shake = 0, stop = 0, input = { x: 0, z: 0 }, joy = null, keys = {}, bot = false; const dn = {}, up1 = {}, OPP = { KeyA: 'KeyD', KeyD: 'KeyA', KeyW: 'KeyS', KeyS: 'KeyW', ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft', ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp' }, PC = matchMedia('(hover:hover) and (pointer:fine)').matches;
function fresh() {
  return { t: 0, hour: 0, x: 0, z: 90, hp: 100, max: 100, lv: 1, xp: 0, need: 5, face: 1, inv: 0, walk: 0, w: { pillow: 1 }, cd: {}, saw: 0, gauge: 0, lucid: 0, lucidT: 0, kills: 0, foes: [], shots: [], haz: [], parts: [], nums: [], shards: [], fx: [], spawn: .4, boss: 0, by: null, cx: 0, cz: 0, slow: 0, owed: 0, flash: 0, hurtT: 0, won: false, moved: 0 };
}
const clock = () => { const m = Math.min(480, Math.floor(S.t / HOUR * 60)), h = (23 + Math.floor(m / 60)) % 24; return [h, m % 60]; };
const pad = n => (n < 10 ? '0' : '') + n;
function said(h, m) {   // 언어마다 자연스러운 시각
  const h12 = h % 12 || 12, l = C.lang;
  if (l === 'ko') return (h >= 23 || h === 0 ? '밤 ' : h < 6 ? '새벽 ' : '아침 ') + h12 + '시' + (m ? ' ' + m + '분' : '');
  if (l === 'ja') return (h >= 12 ? '午後' + (h - 12) : '午前' + h) + '時' + (m ? m + '分' : '');
  if (l === 'zh-TW') return (h >= 23 ? '晚上' : h === 0 ? '半夜' : h < 6 ? '凌晨' : '早上') + h12 + ':' + pad(m);
  if (l === 'es') return (h12 === 1 ? 'la ' : 'las ') + h12 + ':' + pad(m) + (h >= 12 ? ' p. m.' : ' a. m.');
  if (l === 'pt-BR') return (h < 2 ? 'à ' : 'às ') + h + 'h' + pad(m);
  if (l === 'de') return h + ':' + pad(m) + ' Uhr';
  if (l === 'fr') return h + ' h ' + pad(m);
  if (l === 'id') return pad(h) + '.' + pad(m);
  return h12 + ':' + pad(m) + (h >= 12 ? ' PM' : ' AM');
}
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);

// ---------- 싸움 ----------
function num(x, z, y, v, crit) { if (S.nums.length > 34) S.nums.shift(); S.nums.push({ x: x + rnd(-12, 12), z, y, v, crit, t: 0 }); }
function puff(x, z, y, n, c, s = 1) { if (S.parts.length > 170) return; for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(40, 170) * s; S.parts.push({ x, z, y, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(40, 220) * s, t: 0, life: rnd(.35, .75), c: Array.isArray(c) ? pick(c) : c, s: rnd(3, 7) * s }); } }
function hurt(f, d, kx = 0, kz = 0) {
  if (f.dead) return;
  const crit = Math.random() < .12; d *= (S.lucid > 0 ? 2.1 : 1) * (crit ? 1.8 : 1) * rnd(.9, 1.1);
  f.hp -= d; if (!f.boss) f.hit = .1; else if (!(f.blink > S.t)) { f.hit = .07; f.blink = S.t + .32; } const m = f.boss ? 12 : 1; f.kx += kx / m; f.kz += kz / m; num(f.x, f.z, f.h * .8, Math.max(1, Math.round(d)), crit); sfx.hit();
  if (f.hp <= 0) die(f);
}
function die(f) {
  f.dead = true; S.kills++; S.fx.push({ k: 'pop', f, t: 0, life: .22 });
  if (f.boss) {
    (S.log = S.log || []).push([f.boss, +f.t.toFixed(1)]);
    S.haz = S.haz.filter(h => h.f !== f); S.shots = S.shots.filter(s => !s.foe); stop = .1; shake = 16; S.slow = .55; sfx.boom(); S.gauge = Math.min(1, S.gauge + .15); S.hp = Math.min(S.max, S.hp + 16);
    puff(f.x, f.z, 70, 46, ['#ffe27a', '#ffb52e', '#fff', '#ff8fd0', '#9fe9ff'], 2); for (let i = 0; i < 9; i++) S.shards.push({ x: f.x + rnd(-60, 60), z: f.z + rnd(-60, 60), v: 1, t: 0 }); S.owed++;
    if (f.boss === 8) return win();
  } else { sfx.pop(); puff(f.x, f.z, 26, 7, ['#fff', '#d9c8ff', '#b79cff']); S.gauge = Math.min(1, S.gauge + 1 / 64); if (S.shards.length < 130) S.shards.push({ x: f.x, z: f.z, v: 1, t: 0 }); else pick(S.shards).v++; }
}
function wound(d, by) {
  if (S.inv > 0 || mode !== 'run') return;
  S.hp -= d * (S.lucid > 0 ? .4 : 1); S.inv = .6; S.hurtT = .35; shake = Math.max(shake, 9); sfx.hurt(); puff(S.x, S.z, 40, 8, '#ff6b8a');
  if (navigator.vibrate && !calm) try { navigator.vibrate(30); } catch (e) {}
  if (S.hp <= 0) { S.hp = 0; S.by = by; lose(); }
}
const near = (x, z, max = 1e9) => { let b = null, bd = max * max; for (const f of S.foes) { const d = (f.x - x) ** 2 + (f.z - z) ** 2; if (d < bd && !f.dead) { bd = d; b = f; } } return b; };
const area = (x, z, r, d, k = 0) => { for (const f of S.foes) { const dx = f.x - x, dz = f.z - z, l = Math.hypot(dx, dz) || 1; if (l < r + f.r) hurt(f, d, dx / l * k, dz / l * k); } };
function crowd() { const c = S.foes.filter(f => Math.hypot(f.x - S.x, f.z - S.z) < 330); if (!c.length) return null; let b = null, bn = -1; for (let i = 0; i < 5; i++) { const p = pick(c); let n = p.boss ? 4 : 0; for (const q of c) if (Math.hypot(p.x - q.x, p.z - q.z) < 80) n++; if (n > bn) { bn = n; b = p; } } return b; }
function weapons(dt) {
  const w = S.w, cd = S.cd, up = 1 + (S.lv - 1) * .045, fast = S.lucid > 0 ? 1.5 : 1; for (const k in cd) cd[k] -= dt * fast;
  if (!(cd.pillow > 0)) { const f = near(S.x, S.z, 105); if (f) { const a = Math.atan2(f.z - S.z, f.x - S.x); cd.pillow = .58; S.face = Math.cos(a) < 0 ? -1 : 1; S.fx.push({ k: 'arc', a, t: 0, life: .2 }); for (const q of S.foes) { const dx = q.x - S.x, dz = q.z - S.z, l = Math.hypot(dx, dz) || 1; if (l < 96 + q.r && Math.cos(Math.atan2(dz, dx) - a) > .1) hurt(q, 13 * up, dx / l * 190, dz / l * 190); } } }
  if (w.moon && !(cd.moon > 0)) { const f = near(S.x, S.z, 420); if (f) { const a = Math.atan2(f.z - S.z, f.x - S.x), n = [1, 1, 2, 3][w.moon - 1]; cd.moon = 1.3 - w.moon * .1; for (let i = 0; i < n; i++) { const b = n === 2 ? a + i * Math.PI : a + (i - (n - 1) / 2) * .5; S.shots.push({ k: 'moon', x: S.x, z: S.z, vx: Math.cos(b) * 430, vz: Math.sin(b) * 430, a: b, r: 34 + w.moon * 6, d: (15 + w.moon * 7) * up, t: 0, life: .85, seen: new Set() }); } } }
  if (w.bow && !(cd.bow > 0) && near(S.x, S.z, 430)) { cd.bow = .92 - w.bow * .07; for (let i = 0; i <= w.bow; i++) { const a = rnd(0, TAU); S.shots.push({ k: 'arrow', x: S.x, z: S.z, vx: Math.cos(a) * 300, vz: Math.sin(a) * 300, a, r: 12, d: (9 + w.bow * 4) * up, t: 0, life: 1.6, one: true, seek: null }); } }
  if (w.saw) { S.saw += dt * 3.3 * fast; const n = w.saw + 1, rad = 84 + w.saw * 7; for (let i = 0; i < n; i++) { const a = S.saw + i / n * TAU, x = S.x + Math.cos(a) * rad, z = S.z + Math.sin(a) * rad; for (const f of S.foes) if (!(f.sawT > S.t) && Math.hypot(f.x - x, f.z - z) < f.r + 20) { f.sawT = S.t + .34; hurt(f, (8 + w.saw * 4) * up, (f.x - S.x) * 1.1, (f.z - S.z) * 1.1); } } }
  if (w.star && !(cd.star > 0)) { let any = false; for (let i = 0; i <= w.star; i++) { const f = crowd(); if (!f) break; any = true; S.fx.push({ k: 'fall', x: f.x + rnd(-24, 24), z: f.z + rnd(-24, 24), t: -i * .12, life: .5, r: 58 + w.star * 7, d: (20 + w.star * 11) * up }); } cd.star = any ? 2.15 - w.star * .15 : .3; }
  if (w.ham && !(cd.ham > 0) && near(S.x, S.z, 150)) { cd.ham = 2.7 - w.ham * .2; const r = 108 + w.ham * 15; S.fx.push({ k: 'ring', x: S.x, z: S.z, t: 0, life: .4, r, c: '#ffd84a' }); shake = Math.max(shake, 5); area(S.x, S.z, r, (17 + w.ham * 9) * up, 330); tone(110, .2, 'sine', .28, 45); }
}
function spawnFoe(k, far) {
  const a = rnd(0, TAU), d = far || Math.min(Math.hypot(W, H / KY) / 2 + 50, 520); let x = S.x + Math.cos(a) * d, z = S.z + Math.sin(a) * d; const l = Math.hypot(x, z), m = R + 60; if (l > m) { x *= m / l; z *= m / l; }
  if (Math.hypot(x - S.x, z - S.z) < 200) return;
  const h = S.hour, [hp, sp, sz] = NM[k]; S.foes.push({ k, x, z, r: 17, h: sz, hp: (9 + h * 7 + h * h * 1.6) * hp, spd: (64 + h * 4.8) * sp * rnd(.9, 1.1), dmg: 7 + h * 1.3, t: rnd(0, 9), hit: 0, kx: 0, kz: 0, born: 0 });
}
function spawnBoss(i) {
  const b = BOSS[i], a = rnd(0, TAU); let x = S.x + Math.cos(a) * 330, z = S.z + Math.sin(a) * 330; const l = Math.hypot(x, z); if (l > R - 40) { x *= (R - 40) / l; z *= (R - 40) / l; }
  S.foes.push({ k: b.k, boss: i + 1, x, z, r: 48, h: 170, fly: b.fly || 0, hp: b.hp, max: b.hp, spd: b.spd, dmg: 17 + i * 1.6, t: 0, hit: 0, kx: 0, kz: 0, born: 0, act: 1.5, pi: 0, p: b.p, dash: null });
  const [h] = clock(); banner(C.lang === 'en' ? (h % 12 || 12) + ' AM' : pad(h) + ':00', C.names[b.k], true); sfx.alarm(i === 7 ? 9 : 4); shake = 10; S.haz.push({ k: 'c', x, z, r: 70, t: 0, delay: .6, dmg: 0, f: null });
}
const circle = (f, x, z, r, delay, dmg) => S.haz.push({ k: 'c', x, z, r, t: 0, delay, dmg, f }), line = (f, x, z, a, len, w, delay, dmg) => S.haz.push({ k: 'l', x, z, a, len, w, t: 0, delay, dmg, f });
const PAT = {
  ring(f) { const n = 11 + f.boss, o = rnd(0, TAU), rage = f.hp < f.max * .5; for (let q = 0; q < (rage ? 2 : 1); q++) for (let i = 0; i < n; i++) { const a = o + (i + q * .5) / n * TAU; S.shots.push({ k: 'orb', foe: true, by: f.k, x: f.x, z: f.z, vx: Math.cos(a) * 135, vz: Math.sin(a) * 135, r: 11, d: 12 + f.boss * 1.3, t: -.45 - q * .5, life: 4 }); } return 2.6; },
  rain(f) { const n = 6 + f.boss; for (let i = 0; i < n; i++) circle(f, S.x + rnd(-190, 190), S.z + rnd(-190, 190), 44, .85 + i * .1, 14 + f.boss * 1.4); circle(f, S.x, S.z, 48, .9, 14 + f.boss * 1.4); return 2.7; },
  stomp(f) { for (let i = 0; i < 3; i++) S.haz.push({ k: 'c', x: S.x, z: S.z, r: 72, t: -i * .62, delay: .78, dmg: 18 + f.boss * 1.4, f, aim: true }); return 3; },
  quake(f) { S.haz.push({ k: 'c', x: f.x, z: f.z, r: 165, t: 0, delay: 1.15, dmg: 21 + f.boss * 1.4, f, on: f }); return 2.6; },
  summon(f) { for (let i = 0; i < 5; i++) spawnFoe(pick(NIGHT[Math.min(8, S.hour)]), 260); S.fx.push({ k: 'ring', x: f.x, z: f.z, t: 0, life: .5, r: 120, c: '#c79bff' }); return 2; },
  dash(f) { const a = Math.atan2(S.z - f.z, S.x - f.x), len = 430; line(f, f.x, f.z, a, len, 72, .72, 0); f.dash = { a, t: -.72, len }; return 1.55; },
  wave(f) { const a = Math.atan2(S.z - f.z, S.x - f.x) + Math.PI / 2; for (let i = -2; i <= 2; i++) { const o = i * 118; line(f, S.x + Math.cos(a + Math.PI / 2) * o - Math.cos(a) * 520, S.z + Math.sin(a + Math.PI / 2) * o - Math.sin(a) * 520, a, 1040, 62, .95 + (i + 2) * .17, 18 + f.boss * 1.4); } return 2.9; },
  hands(f) { const s = Math.random() < .5 ? -1 : 1, a = Math.atan2(S.z - f.z, S.x - f.x) + .9 * s; S.haz.push({ k: 'h', f, a, va: .62 * s, len: 330, w: 30, t: 0, delay: .9, dur: 3.4, dmg: 16 + f.boss * 1.4 }); S.haz.push({ k: 'h', f, a: a + Math.PI * .75, va: .3 * s, len: 210, w: 34, t: 0, delay: .9, dur: 3.4, dmg: 16 + f.boss * 1.4 }); f.hold = 4.3; return 4.9; }
};
function foes(dt) {
  const L = S.foes, sl = S.slow > 0 ? .3 : 1; dt *= sl;
  for (let i = 0; i < L.length; i++) {
    const f = L[i]; if (f.dead) continue; f.t += dt; f.born += dt; f.hit -= dt; f.x += f.kx * dt; f.z += f.kz * dt; const fr = Math.pow(.002, dt); f.kx *= fr; f.kz *= fr;
    let dx = S.x - f.x, dz = S.z - f.z, l = Math.hypot(dx, dz) || 1, v = f.spd;
    if (f.boss) {
      f.act -= dt; if (f.act <= 0 && f.born > 1) { f.act = PAT[f.p[f.pi++ % f.p.length]](f) * (f.hp < f.max * .4 ? .78 : 1); }
      if (f.dash) { f.dash.t += dt; v = 0; if (f.dash.t > 0) { const s = 1050 * dt; f.x += Math.cos(f.dash.a) * s; f.z += Math.sin(f.dash.a) * s; f.dash.len -= s; if (l < f.r + 24) wound(18 + f.boss, f.k); if (f.dash.len <= 0) f.dash = null; } }
      if (f.hold > 0) { f.hold -= dt; v = 0; } if (f.born < .7) v = 0; if (l < 40) v = 0; f.look = dx < 0 ? -1 : 1;
      const d = Math.hypot(f.x, f.z); if (d > R) { f.x *= R / d; f.z *= R / d; }
    } else f.look = dx < 0 ? -1 : 1;
    f.x += dx / l * v * dt; f.z += dz / l * v * dt;
    for (let j = i + 1; j < L.length; j++) { const q = L[j]; if (q.dead) continue; const ex = q.x - f.x, ez = q.z - f.z, m = (f.r + q.r) * .92, d2 = ex * ex + ez * ez; if (d2 < m * m && d2 > .01) { const d = Math.sqrt(d2), p = (m - d) / d * .5, a = f.boss ? .1 : q.boss ? 1.9 : 1; f.x -= ex * p * a; f.z -= ez * p * a; q.x += ex * p * (2 - a); q.z += ez * p * (2 - a); } }
    if (l < f.r + 13 && f.born > .3) wound(f.dmg, f.k);
  }
  S.foes = L.filter(f => !f.dead);
}
function hazards(dt) {
  for (const h of S.haz) {
    h.t += dt; if (h.aim && h.t < 0) { h.x = S.x; h.z = S.z; } if (h.on && h.t < h.delay) { h.x = h.on.x; h.z = h.on.z; }
    if (h.k === 'h') { if (h.t > h.delay) { h.a += h.va * dt; const dx = S.x - h.f.x, dz = S.z - h.f.z, u = dx * Math.cos(h.a) + dz * Math.sin(h.a), w = Math.abs(-dx * Math.sin(h.a) + dz * Math.cos(h.a)); if (u > 0 && u < h.len && w < h.w / 2 + 9) wound(h.dmg, h.f.k); } if (h.t > h.delay + h.dur) h.end = true; continue; }
    if (h.t >= h.delay && !h.done) {
      h.done = true; if (h.dmg) { shake = Math.max(shake, 6); tone(95, .16, 'sine', .22, 40);
        if (h.k === 'c') { puff(h.x, h.z, 4, 7, ['#ffb3c1', '#ff5c7f', '#fff']); if (Math.hypot(S.x - h.x, S.z - h.z) < h.r + 7) wound(h.dmg, h.f.k); }
        else { const dx = S.x - h.x, dz = S.z - h.z, u = dx * Math.cos(h.a) + dz * Math.sin(h.a), w = Math.abs(-dx * Math.sin(h.a) + dz * Math.cos(h.a)); if (u > -8 && u < h.len + 8 && w < h.w / 2 + 7) wound(h.dmg, h.f.k); } }
    }
    if (h.t > h.delay + .22) h.end = true;
  }
  S.haz = S.haz.filter(h => !h.end);
}
function shots(dt) {
  for (const s of S.shots) {
    s.t += dt; if (s.t < 0) continue;
    if (s.k === 'arrow' && s.t > .12) { if (!s.seek || s.seek.dead) s.seek = near(s.x, s.z, 460); if (s.seek) { const a = Math.atan2(s.seek.z - s.z, s.seek.x - s.x); let d = a - s.a; d = Math.atan2(Math.sin(d), Math.cos(d)); s.a += clamp(d, -11 * dt, 11 * dt); s.vx = Math.cos(s.a) * 480; s.vz = Math.sin(s.a) * 480; } }
    const k = s.foe && S.slow > 0 ? .3 : 1; s.x += s.vx * dt * k; s.z += s.vz * dt * k;
    if (s.foe) { if (Math.hypot(s.x - S.x, s.z - S.z) < s.r + 12) { wound(s.d, s.by); s.t = 99; } }
    else for (const f of S.foes) { if (f.dead || (s.seen && s.seen.has(f))) continue; if (Math.hypot(f.x - s.x, f.z - s.z) < f.r + s.r) { hurt(f, s.d, s.vx * .28, s.vz * .28); if (s.one) { s.t = 99; break; } s.seen.add(f); } }
  }
  S.shots = S.shots.filter(s => s.t < s.life);
}
function lucidOn() {
  if (!S || mode !== 'run' || S.gauge < 1 || S.lucid > 0) return;
  S.gauge = 0; S.lucid = 7; S.lucidT = 0; S.flash = 1; S.hp = Math.min(S.max, S.hp + 15); S.inv = 1; S.slow = .5; shake = 14; S.haz = S.haz.filter(h => h.k === 'h'); S.shots = S.shots.filter(s => !s.foe); sfx.lucid(); banner('', T.lucidB, false);
  for (const f of S.foes) { const dx = f.x - S.x, dz = f.z - S.z, l = Math.hypot(dx, dz) || 1; if (l < 260) { f.kx += dx / l * 620 / (f.boss ? 6 : 1); f.kz += dz / l * 620 / (f.boss ? 6 : 1); } }
}
function step(dt) {
  S.t += dt; S.slow -= dt; S.inv -= dt; S.hurtT -= dt; S.flash = Math.max(0, S.flash - dt * 1.6);
  const h = Math.min(8, Math.floor(S.t / HOUR)); if (h !== S.hour) S.hour = h; while (S.boss < h) spawnBoss(S.boss++);
  if (bot && (S.lag = (S.lag || 0) - dt) <= 0) { S.lag = bot.lag || 0; think(); }
  let ix = input.x, iz = input.z; const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), kz = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0); if (kx || kz) { const l = Math.hypot(kx, kz); ix = kx / l; iz = kz / l; }
  const v = 178 * (1 + (S.w.boot || 0) * .13) * (S.lucid > 0 ? 1.22 : 1); S.x += ix * v * dt; S.z += iz * v * dt; const d = Math.hypot(S.x, S.z); if (d > R - 8) { S.x *= (R - 8) / d; S.z *= (R - 8) / d; }
  const mv = Math.hypot(ix, iz); S.moved += mv * dt; if (mv > .1) { S.walk += dt * 11 * mv; if (Math.abs(ix) > .15) S.face = ix < 0 ? -1 : 1; } else S.walk = 0;
  if (S.lucid > 0) { S.lucid -= dt; S.lucidT -= dt; if (S.lucidT <= 0) { S.lucidT = .42; const f = crowd(); if (f) S.fx.push({ k: 'fall', x: f.x, z: f.z, t: 0, life: .34, r: 100, d: 34 + S.hour * 7, big: true }); } }
  S.spawn -= dt; const cap = 22 + S.hour * 7; if (S.spawn <= 0) { S.spawn = Math.max(.24, .92 - S.hour * .085) * (S.foes.some(f => f.boss) ? 1.5 : 1); if (S.foes.length < cap) { spawnFoe(pick(NIGHT[S.hour])); if (S.hour > 2) spawnFoe(pick(NIGHT[S.hour])); } }
  foes(dt); if (mode !== 'run') return; hazards(dt); if (mode !== 'run') return; shots(dt); if (mode !== 'run') return; weapons(dt);
  for (const e of S.fx) { e.t += dt; if (e.k === 'fall' && !e.done && e.t >= e.life) { e.done = true; area(e.x, e.z, e.r, e.d, 170); S.fx.push({ k: 'ring', x: e.x, z: e.z, t: 0, life: .3, r: e.r, c: e.big ? '#fff3b0' : '#ffb52e' }); puff(e.x, e.z, 8, e.big ? 12 : 6, ['#ffd84a', '#ff9b2e', '#fff']); shake = Math.max(shake, e.big ? 7 : 3); tone(rnd(90, 130), .18, 'sine', .2, 40); } }
  S.fx = S.fx.filter(e => e.t < e.life);
  for (const s of S.shards) { s.t += dt; const dx = S.x - s.x, dz = S.z - s.z, l = Math.hypot(dx, dz) || 1; if (s.go || (l < 150 && s.t > .25) || s.t > 5) { s.go = (s.go || 160) + 900 * dt; s.x += dx / l * s.go * dt; s.z += dz / l * s.go * dt; if (l < 20) { s.got = true; S.xp += s.v; sfx.shard(); } } }
  S.shards = S.shards.filter(s => !s.got);
  if (S.xp >= S.need) { S.xp -= S.need; S.need = Math.round(S.need * 1.22 + 3); S.lv++; S.owed++; }
  tail(dt); if (S.owed > 0 && mode === 'run' && S.slow <= 0) { S.owed--; offer(); }
}
function tail(dt) {
  for (const p of S.parts) { p.t += dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.vy -= 520 * dt; if (p.y < 0) { p.y = 0; p.vy *= -.4; } } S.parts = S.parts.filter(p => p.t < p.life);
  for (const n of S.nums) n.t += dt; S.nums = S.nums.filter(n => n.t < .6);
}

// ---------- 시험용 자동 조종 (화면에는 없다) ----------
function think() {
  let x = -S.x * .0016, z = -S.z * .0016; const blind = Math.random() < (bot.miss || 0); const away = (px, pz, r, k) => { const dx = S.x - px, dz = S.z - pz, l = Math.hypot(dx, dz) || 1; if (l < r) { x += dx / l * k * (1 - l / r); z += dz / l * k * (1 - l / r); } };
  for (const f of S.foes) away(f.x, f.z, f.boss ? 170 : 80, f.boss ? 2.4 : 1.1);
  if (!blind) for (const s of S.shots) if (s.foe) away(s.x + s.vx * .25, s.z + s.vz * .25, 62, 2.2);
  if (!blind) for (const h of S.haz) { if (h.k === 'c') away(h.x, h.z, h.r + 34, 4); else { const o = h.k === 'h' ? h.f : h, dx = S.x - o.x, dz = S.z - o.z, a = h.a + (h.k === 'h' ? h.va * .35 : 0), u = dx * Math.cos(a) + dz * Math.sin(a), w = -dx * Math.sin(a) + dz * Math.cos(a); if (u > -20 && u < h.len + 20 && Math.abs(w) < h.w / 2 + 40) { const s = w < 0 ? -1 : 1; x += -Math.sin(a) * s * 3.4; z += Math.cos(a) * s * 3.4; } } }
  const t = near(S.x, S.z); if (t) { const dx = t.x - S.x, dz = t.z - S.z, l = Math.hypot(dx, dz) || 1; if (l > 95) { x += dx / l * .35; z += dz / l * .35; } x += -dz / l * .25; z += dx / l * .25; }
  const l = Math.hypot(x, z); input.x = l > .15 ? x / l : 0; input.z = l > .15 ? z / l : 0; if (S.gauge >= 1 && (S.foes.some(f => f.boss) || S.hp < 45)) lucidOn();
}

// ---------- 그리기 ----------
function spr(k, x, y, h, flip, rot, sx, sy, hit) {
  const a = A[k], w = h * a[2] / a[3]; g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale((flip < 0 ? -1 : 1) * sx, sy); g.drawImage(hit === true && white ? white : img, a[0], a[1], a[2], a[3], -w / 2, -h, w, h); if (hit > 0 && hit !== true && white) { g.globalAlpha *= hit; g.drawImage(white, a[0], a[1], a[2], a[3], -w / 2, -h, w, h); } g.restore();
}
function shadow(x, y, r) { g.fillStyle = 'rgba(24,10,60,.32)'; g.beginPath(); g.ellipse(x, y, r, r * .42, 0, 0, TAU); g.fill(); }
function draw(now) {
  const s = S || demo, hr = clamp(s.t / HOUR, 0, 8), t = now / 1000; let i = 1; while (i < SKY.length - 1 && SKY[i][0] < hr) i++;
  const [h0, a0, b0] = SKY[i - 1], [h1, a1, b1] = SKY[i], f = clamp((hr - h0) / (h1 - h0), 0, 1), sky = g.createLinearGradient(0, 0, 0, H);
  g.setTransform(SC, 0, 0, SC, 0, 0);
  if (s.lucid > 0) { sky.addColorStop(0, '#fff6cf'); sky.addColorStop(.5, '#ffcf6b'); sky.addColorStop(1, '#ff8fb8'); } else { sky.addColorStop(0, mix(a0, a1, f)); sky.addColorStop(1, mix(b0, b1, f)); }
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const sh = calm ? 0 : shake, ox = W / 2 - s.cx + rnd(-sh, sh) * .5, oy = H / 2 + 26 - s.cz * KY + rnd(-sh, sh) * .5, P = (x, z) => [x + ox, z * KY + oy];
  g.fillStyle = '#fff'; for (const q of stars) { const x = ((q[0] * W * 1.4 - s.cx * .12) % (W * 1.4) + W * 1.4) % (W * 1.4) - W * .2, y = ((q[1] * H * 1.4 - s.cz * .1) % (H * 1.4) + H * 1.4) % (H * 1.4) - H * .2; g.globalAlpha = clamp(.3 + .6 * Math.abs(Math.sin(t * .8 + q[3])) - hr * .05, 0, 1); g.fillRect(x, y, q[2], q[2]); }
  g.globalAlpha = .5; for (const c of clouds) { const w = 150 * c[2], a = A.cloud, x = ((c[0] * (W + 400) + t * 9 * c[2] - s.cx * .3) % (W + 400) + W + 400) % (W + 400) - 200, y = ((c[1] * (H + 260) - s.cz * .24) % (H + 260) + H + 260) % (H + 260) - 130; g.drawImage(img, a[0], a[1], a[2], a[3], x, y, w, w * a[3] / a[2]); } g.globalAlpha = 1;
  if (!ready) return;
  g.drawImage(isle, ox - isle.width / IS / 2, oy - IR * KY - 60, isle.width / IS, isle.height / IS);
  if (s.lucid <= 0) { g.fillStyle = 'rgba(30,14,92,' + (.3 - .3 * clamp((hr - 4.5) / 3, 0, 1)) + ')'; g.fillRect(0, 0, W, H); }
  // 바닥 표시
  for (const h of s.haz) {
    if (h.t < 0) continue; const p = clamp(h.t / h.delay, 0, 1), live = h.t >= h.delay; g.save();
    if (h.k === 'c') { const [x, y] = P(h.x, h.z); g.translate(x, y); g.scale(1, KY); const c = h.dmg ? '255,24,84' : '200,160,255'; g.fillStyle = 'rgba(' + c + ',' + (live ? .85 : .5) + ')'; g.beginPath(); g.arc(0, 0, h.r, 0, TAU); g.fill(); g.fillStyle = 'rgba(' + c + ',.42)'; g.beginPath(); g.arc(0, 0, h.r * p, 0, TAU); g.fill(); g.strokeStyle = '#ffe3ea'; g.lineWidth = 3.5; g.beginPath(); g.arc(0, 0, h.r, 0, TAU); g.stroke(); }
    else { const o = h.k === 'h' ? h.f : h, [x, y] = P(o.x, o.z); g.translate(x, y); g.scale(1, KY); g.rotate(h.a); g.fillStyle = live ? (h.k === 'h' ? 'rgba(255,50,95,.92)' : 'rgba(255,40,90,.82)') : 'rgba(255,24,84,.5)'; g.fillRect(0, -h.w / 2, h.len, h.w); if (!live) { g.fillStyle = 'rgba(255,24,84,.42)'; g.fillRect(0, -h.w / 2, h.len * p, h.w); } else if (h.k === 'h') { g.fillStyle = '#fff'; g.fillRect(0, -4, h.len - 6, 8); } g.strokeStyle = '#ffe3ea'; g.lineWidth = 3.5; g.strokeRect(0, -h.w / 2, h.len, h.w); }
    g.restore();
  }
  for (const e of s.fx) if (e.k === 'fall' && e.t > 0) { const [x, y] = P(e.x, e.z); g.strokeStyle = 'rgba(255,220,120,.7)'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, e.r * .9, e.r * .9 * KY, 0, 0, TAU); g.stroke(); }
    else if (e.k === 'ring') { const p = e.t / e.life, [x, y] = P(e.x, e.z), r = e.r * (.35 + .65 * Math.sqrt(p)); g.globalAlpha = 1 - p; g.strokeStyle = e.c; g.lineWidth = 16 * (1 - p) + 3; g.beginPath(); g.ellipse(x, y, r, r * KY, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
  for (const q of s.shards) { const [x, y] = P(q.x, q.z), a = A.shard; g.drawImage(img, a[0], a[1], a[2], a[3], x - 8, y - 22 - Math.abs(Math.sin(t * 4 + q.x)) * 4, 16, 16 * a[3] / a[2]); }
  // 서 있는 것들: 멀리 있는 것부터
  const list = s.foes.map(f => [f.z, f]); list.push([-4, 'bed']); if (mode !== 'title') list.push([s.z, 'hero']); for (const e of s.fx) if (e.k === 'pop') list.push([e.f.z, e]); list.sort((a, b) => a[0] - b[0]);
  for (const [, q] of list) {
    if (q === 'bed') { const [x, y] = P(0, 0), a = A.bed, w = 176; g.drawImage(img, a[0], a[1], a[2], a[3], x - w / 2, y - w * .62, w, w * a[3] / a[2]); }
    else if (q === 'hero') hero(s, P, t);
    else if (q.k === 'pop') { const [x, y] = P(q.f.x, q.f.z), p = q.t / q.life; g.globalAlpha = 1 - p; spr(q.f.k, x, y - (q.f.fly || 0), q.f.h, -(q.f.look || 1), 0, 1 + p * .5, 1 + p * .25, true); g.globalAlpha = 1; }
    else { const [x, y] = P(q.x, q.z); if (x < -160 || x > W + 160 || y < -40 || y > H + 220) continue; const b = clamp(q.born * 3, 0, 1), w = Math.sin(q.t * (q.boss ? 5 : 9)), up = (q.fly || 0) + (q.k === 'nm_84' ? 10 + w * 4 : Math.abs(w) * (q.boss ? 6 : 5)); shadow(x, y, q.boss ? q.h * .36 : 19); spr(q.k, x, y - up + (q.boss ? (1 - b) * -260 : 0), q.h * (q.boss ? 1 : .4 + .6 * b), -(q.look || 1), w * (q.boss ? .03 : .07), 1 + (q.dash ? .12 : 0), 1 + w * .03, q.hit > 0 && (q.boss ? .38 : true)); }
  }
  // 날아다니는 것들
  for (const e of s.shots) { if (e.t < 0) continue; const [x, y] = P(e.x, e.z); g.save(); g.translate(x, y - (e.foe ? 14 : 30)); if (e.k === 'orb') { const z = 32 + Math.sin(t * 14) * 3; g.drawImage(FX.orb, -z / 2, -z / 2, z, z); } else { g.rotate(Math.atan2(e.vz * KY, e.vx)); if (e.k === 'moon') { const z = e.r * 2.5; g.globalAlpha = clamp((e.life - e.t) * 5, 0, 1); g.drawImage(FX.moon, -z / 2, -z / 2, z, z); } else g.drawImage(FX.arrow, -22, -9, 44, 18); } g.restore(); }
  if (s.w.saw && mode !== 'title') { const n = s.w.saw + 1, r = 84 + s.w.saw * 7; for (let k = 0; k < n; k++) { const a = s.saw + k / n * TAU, [x, y] = P(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r); g.save(); g.translate(x, y - 26); g.rotate(t * 16); g.drawImage(FX.saw, -21, -21, 42, 42); g.restore(); } }
  for (const e of s.fx) if (e.k === 'fall' && e.t > 0) { const p = e.t / e.life, [x, y] = P(e.x, e.z), k = (1 - p) * 420, z = e.big ? 104 : 58; g.globalAlpha = .45; g.strokeStyle = e.big ? '#fff3b0' : '#ffb52e'; g.lineWidth = z * .3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + k * .5, y - k); g.lineTo(x + k * .5 + 60, y - k - 120); g.stroke(); g.globalAlpha = 1; g.save(); g.translate(x + k * .5, y - k - 8); g.rotate(p * 7); if (e.big) { const a = A.moon; g.drawImage(img, a[0], a[1], a[2], a[3], -z / 2, -z / 2, z, z); } else g.drawImage(FX.star, -z / 2, -z / 2, z, z); g.restore(); }
  for (const p of s.parts) { const [x, y] = P(p.x, p.z), k = 1 - p.t / p.life; g.globalAlpha = k; g.fillStyle = p.c; g.beginPath(); g.arc(x, y - p.y, p.s * (.4 + .6 * k), 0, TAU); g.fill(); } g.globalAlpha = 1;
  g.textAlign = 'center'; g.lineJoin = 'round'; for (const n of s.nums) { const [x, y] = P(n.x, n.z), p = n.t / .6; g.globalAlpha = clamp(2 - p * 2, 0, 1); g.font = '900 ' + (n.crit ? 25 : 17) + 'px ' + C.font; g.lineWidth = 4; g.strokeStyle = '#2a1257'; g.strokeText(n.v, x, y - n.y - p * 34); g.fillStyle = n.crit ? '#ffd84a' : '#fff'; g.fillText(n.v, x, y - n.y - p * 34); } g.globalAlpha = 1;
  if (mode === 'run') for (const q of s.foes) if (q.boss) { const [x, y] = P(q.x, q.z); if (x < 0 || x > W || y < 60 || y > H + 60) { const a = Math.atan2(y - H / 2, x - W / 2), px = clamp(W / 2 + Math.cos(a) * W, 26, W - 26), py = clamp(H / 2 + Math.sin(a) * H, 110, H - 26); g.save(); g.translate(px, py); g.rotate(a); g.fillStyle = '#ff2e58'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(16, 0); g.lineTo(-10, -12); g.lineTo(-10, 12); g.closePath(); g.fill(); g.stroke(); g.restore(); } }
  if (s.flash > 0) { g.fillStyle = 'rgba(255,250,220,' + s.flash * .9 + ')'; g.fillRect(0, 0, W, H); }
  if (s.hurtT > 0 || (mode === 'run' && s.hp < 30)) { const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .32, W / 2, H / 2, Math.max(W, H) * .62); v.addColorStop(0, 'rgba(255,0,60,0)'); v.addColorStop(1, 'rgba(255,0,60,' + Math.max(s.hurtT, s.hp < 30 ? .16 + .1 * Math.sin(t * 7) : 0) * 1.3 + ')'); g.fillStyle = v; g.fillRect(0, 0, W, H); }
  if (joy && mode === 'run') { const k = W / root.clientWidth; g.globalAlpha = .5; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(joy.x * k, joy.y * k, 46, 0, TAU); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(joy.x * k + input.x * 40, joy.y * k + input.z * 40, 19, 0, TAU); g.fill(); g.globalAlpha = 1; }
}
function hero(s, P, t) {
  const [x, y] = P(s.x, s.z), w = Math.sin(s.walk), up = Math.abs(w) * 6; shadow(x, y, 19); g.strokeStyle = s.lucid > 0 ? 'rgba(255,240,170,.95)' : 'rgba(190,240,255,.8)'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, 27, 27 * .5, 0, 0, TAU); g.stroke(); if (s.lucid > 0) g.drawImage(FX.halo, x - 105, y - 145, 210, 210);
  for (const e of s.fx) if (e.k === 'arc') { const p = e.t / e.life; g.save(); g.translate(x, y - 24); g.scale(1, KY); g.rotate(e.a - 1.2 + p * 2.1); g.globalAlpha = 1 - p * p; const gr = g.createRadialGradient(0, 0, 44, 0, 0, 104); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.7, s.lucid > 0 ? 'rgba(255,225,120,.9)' : 'rgba(215,240,255,.9)'); gr.addColorStop(1, '#fff'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 104, -.95, .55); g.arc(0, 0, 58, .4, -.6, true); g.closePath(); g.fill(); g.restore(); }
  g.globalAlpha = s.inv > 0 && s.lucid <= 0 && Math.sin(t * 40) > .2 ? .45 : 1; spr(s.lucid > 0 ? 'heroL' : 'hero', x, y - up, s.lucid > 0 ? 122 : 104, -s.face, w * .07, 1, 1 + Math.sin(t * 3) * .015, s.hurtT > .25); g.globalAlpha = 1;
}
const demo = fresh();
const SCENE = [[['boss_3', 128, -118, 132], ['boss_33', -128, -150, 104, 24], ['boss_0', -150, 74, 118], ['boss_5', 152, 92, 118]],
  [['boss_33', -285, -92, 100, 24], ['boss_3', 272, -72, 128], ['boss_0', -152, 66, 118], ['boss_5', 154, 82, 118], ['boss_27', -408, 62, 126], ['boss_36', 402, 52, 120], ['boss_1', -292, 168, 112], ['boss_32', 288, 172, 126]]].map(l => l.map(([k, x, z, h, fly], i) => ({ k, x, z, look: x < 0 ? 1 : -1, h, fly, boss: 1, born: 9, t: i * 1.3, hit: 0 })));

// ---------- 화면 위 글과 단추 ----------
const ui = { hp: $('#s7hp'), hpT: $('#s7hpt'), clk: $('#s7clk'), xp: $('#s7xp'), wp: $('#s7wp'), bb: $('#s7bb'), bbN: $('#s7bbn'), bbI: $('#s7bbi'), luc: $('#s7luc'), ban: $('#s7ban'), title: $('#s7title'), cards: $('#s7cards'), row: $('#s7row'), end: $('#s7end'), pause: $('#s7pause'), hint: $('#s7hint'), snd: $('#s7snd') };
let shown = {}, banT = 0; const set = (k, v, fn) => { if (shown[k] !== v) { shown[k] = v; fn(v); } };
function stamp(el, k, size) { const a = A[k], d = 2, c = el.tagName === 'CANVAS' ? el : el.appendChild(document.createElement('canvas')); c.width = c.height = size * d; c.style.width = c.style.height = size + 'px'; const x = c.getContext('2d'), z = Math.min(size * d / a[2], size * d / a[3]); x.clearRect(0, 0, c.width, c.height); x.drawImage(img, a[0], a[1], a[2], a[3], (size * d - a[2] * z) / 2, (size * d - a[3] * z) / 2, a[2] * z, a[3] * z); return c; }
function icons() { document.querySelectorAll('[data-spr]').forEach(e => stamp(e, e.dataset.spr, +e.dataset.size || 96)); }
function banner(a, b, red) { ui.ban.innerHTML = ''; if (a) ui.ban.appendChild(Object.assign(document.createElement('b'), { textContent: a })); ui.ban.appendChild(Object.assign(document.createElement('span'), { textContent: b })); ui.ban.className = 's7ban on' + (red ? ' red' : ''); banT = 1.9; }
function hud(dt) {
  const [h, m] = clock(); set('clk', C.lang === 'en' ? (h % 12 || 12) + ':' + pad(m) + (h >= 12 ? ' PM' : ' AM') : pad(h) + ':' + pad(m), v => ui.clk.textContent = v);
  set('hp', Math.ceil(S.hp) + '/' + S.max, v => { ui.hp.style.width = S.hp / S.max * 100 + '%'; ui.hpT.textContent = Math.ceil(S.hp); }); set('xp', Math.round(S.xp / S.need * 100), v => ui.xp.style.width = Math.min(100, v) + '%');
  const b = S.foes.filter(f => f.boss).pop(); set('bb', b ? b.k : '', v => { ui.bb.hidden = !v; if (v) ui.bbN.textContent = C.names[v]; }); if (b) set('bbI', Math.round(b.hp / b.max * 200), v => ui.bbI.style.width = Math.max(0, v / 2) + '%');
  set('luc', S.lucid > 0 ? 'on' : S.gauge >= 1 ? 'go' : Math.round(S.gauge * 50), v => { ui.luc.classList.toggle('go', v === 'go'); ui.luc.classList.toggle('on', v === 'on'); ui.luc.disabled = v !== 'go'; ui.luc.style.setProperty('--p', (v === 'on' || v === 'go' ? 100 : v * 2) + '%'); });
  if (banT > 0 && (banT -= dt) <= 0) ui.ban.className = 's7ban'; set('hint', S.moved < 1.2 && S.t < (PC ? 14 : 9), v => { ui.hint.hidden = !v; if (v && PC) ui.hint.textContent = T.hold; });
}
function weaponsRow() { ui.wp.innerHTML = ''; for (const k of ['moon', 'bow', 'saw', 'star', 'ham', 'boot']) if (S.w[k]) { const d = document.createElement('div'); stamp(d, ICON[k], 30); d.appendChild(Object.assign(document.createElement('i'), { textContent: S.w[k] })); ui.wp.appendChild(d); } }
function offer() {
  const own = WEAPON.filter(k => S.w[k]), pool = WEAPON.filter(k => S.w[k] ? S.w[k] < 4 : own.length < 4); if ((S.w.boot || 0) < 3) pool.push('boot'); if (S.hp < S.max * .8 || pool.length < 3) pool.push('mask');
  const three = []; if (!own.length) while (three.length < 3) { const k = pick(WEAPON); if (!three.includes(k)) three.push(k); } while (three.length < 3 && pool.length) { const k = pool.splice(Math.random() * pool.length | 0, 1)[0]; if (!three.includes(k)) three.push(k); } if (!three.length) three.push('mask');
  mode = 'cards'; joy = null; input.x = input.z = 0; sfx.level(); ui.row.innerHTML = '';
  three.forEach((k, i) => { const [n, d] = T.w[k], b = document.createElement('button'); b.type = 'button'; b.className = 's7card'; stamp(b, ICON[k], 64); const x = document.createElement('div'); x.appendChild(Object.assign(document.createElement('b'), { textContent: n })); x.appendChild(Object.assign(document.createElement('span'), { textContent: d })); b.appendChild(x); const lv = k === 'mask' ? 0 : (S.w[k] || 0) + 1; if (lv) b.appendChild(Object.assign(document.createElement('i'), { textContent: lv === 1 ? T.fresh : 'Lv ' + lv })); b.onclick = () => choose(k); b.style.animationDelay = i * .06 + 's'; ui.row.appendChild(b); });
  ui.cards.hidden = false; cardAt = performance.now(); if (bot) choose(three[0]);
}
let cardAt = 0;
function choose(k) { if (mode !== 'cards' || (!bot && performance.now() - cardAt < 220)) return; if (k === 'mask') { S.max += 20; S.hp = Math.min(S.max, S.hp + 45); } else S.w[k] = (S.w[k] || 0) + 1; sfx.pick(); ui.cards.hidden = true; mode = 'run'; S.inv = Math.max(S.inv, .5); weaponsRow(); }
function begin() { audio(); S = fresh(); shown = {}; mode = 'run'; noteI = 0; nextNote = 0; banT = 0; ui.ban.className = 's7ban'; ui.title.hidden = ui.end.hidden = ui.cards.hidden = ui.pause.hidden = true; root.classList.add('run', 'big'); weaponsRow(); cv.focus({ preventScroll: true }); if (matchMedia('(max-width:820px)').matches && !C.embed) root.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); }
function win() { S.won = true; S.by = null; sfx.win(); finish(1500); }
function lose() { sfx.alarm(10); puff(S.x, S.z, 40, 26, ['#fff', '#d9c8ff', '#8fe3ff'], 1.6); finish(900); }
function finish(wait) {
  mode = 'over'; root.classList.remove('run'); joy = null; const [h, m] = clock(), score = S.won ? 10000 - Math.round(S.t) : Math.floor(Math.min(S.t, HOUR * 8) / HOUR * 60), old = +(store.get('s7best') || -1); S.score = score; if (score > old) { store.set('s7best', score); store.set('s7bestT', S.won ? '★ 7:00' : said(h, m)); } S.time = said(h, m);
  $('#s7eh').textContent = S.won ? T.win : say(T.woke, { t: S.time }); $('#s7ep').textContent = S.won ? T.winSub : say(T.by, { b: C.names[S.by] || '' }); $('#s7ek').textContent = S.kills; $('#s7eb').textContent = store.get('s7bestT') || S.time; stamp($('#s7ei'), S.won ? 'bed' : S.by, 132); ui.end.classList.toggle('won', S.won);
  if (window.S7done) window.S7done(S); setTimeout(() => { if (mode === 'over') ui.end.hidden = false; }, bot ? 0 : wait);
}
const text = () => (S.won ? T.shareWin : say(T.shareTxt, { t: S.time, b: C.names[S.by] || '' }));
function card() {   // 공유할 그림
  const c = document.createElement('canvas'); c.width = c.height = 1080; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 1080); gr.addColorStop(0, S.won ? '#ff9f6e' : '#170f45'); gr.addColorStop(1, S.won ? '#ffe39a' : '#7a3fd0'); x.fillStyle = gr; x.fillRect(0, 0, 1080, 1080); x.fillStyle = '#fff'; for (const q of stars) { x.globalAlpha = .7; x.fillRect(q[0] * 1080, q[1] * 1080, q[2] * 2, q[2] * 2); } x.globalAlpha = 1;
  const put = (k, cx, by, h) => { const a = A[k], w = h * a[2] / a[3]; x.drawImage(img, a[0], a[1], a[2], a[3], cx - w / 2, by - h, w, h); }; if (S.won) put('bed', 540, 800, 520); else { put(S.by, 540, 760, S.by.startsWith('boss') ? 430 : 380); put('bed', 850, 930, 280); }
  const line = (s, y, z, col) => { x.textAlign = 'center'; x.lineJoin = 'round'; let f = z; do x.font = '900 ' + f + 'px ' + C.font; while (x.measureText(s).width > 1000 && (f -= 3) > 20); x.lineWidth = f * .22; x.strokeStyle = '#2a1257'; x.strokeText(s, 540, y); x.fillStyle = col; x.fillText(s, 540, y); };
  line(T.title, 120, 84, '#ffd84a'); line(S.won ? T.win : say(T.woke, { t: S.time }), 240, 76, '#fff'); if (!S.won) line(say(T.by, { b: C.names[S.by] }), 870, 50, '#ffb9c9'); line(C.short, 1010, 40, '#e9dcff'); return c;
}
async function share() {
  const txt = text(), url = C.url; try { const blob = await new Promise(r => card().toBlob(r, 'image/png')), file = blob && new File([blob], 'sleep-till-7.png', { type: 'image/png' }); if (navigator.canShare && file && navigator.canShare({ files: [file] })) return await navigator.share({ files: [file], text: txt + ' ' + url }); if (navigator.share) return await navigator.share({ text: txt, url }); } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(txt + ' ' + url); } catch (e) { const a = document.createElement('textarea'); a.value = txt + ' ' + url; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (e2) {} a.remove(); } const b = $('#s7share'), o = b.textContent; b.textContent = T.copied; setTimeout(() => b.textContent = o, 1500);
}
function pause(on) { if (on && mode === 'run') { mode = 'pause'; ui.pause.hidden = false; joy = null; input.x = input.z = 0; } else if (!on && mode === 'pause') { mode = 'run'; ui.pause.hidden = true; audio(); } }
const sndIcon = () => { ui.snd.setAttribute('aria-pressed', String(!mute)); ui.snd.classList.toggle('off', mute); };

// ---------- 조작 ----------
const at = e => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.addEventListener('pointerdown', e => { if (mode !== 'run') return; audio(); const [x, y] = at(e); joy = { id: e.pointerId, x, y }; try { cv.setPointerCapture(e.pointerId); } catch (e2) {} e.preventDefault(); });
cv.addEventListener('pointermove', e => { if (!joy || joy.id !== e.pointerId) return; const [x, y] = at(e), dx = x - joy.x, dy = y - joy.y, l = Math.hypot(dx, dy), m = 44; if (l > m) { joy.x += dx / l * (l - m) * .6; joy.y += dy / l * (l - m) * .6; } const k = clamp(l / 26, 0, 1); input.x = l > 4 ? dx / l * k : 0; input.z = l > 4 ? dy / l * k : 0; });
const up = e => { if (joy && joy.id === e.pointerId) { joy = null; input.x = input.z = 0; } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const move = /^(Arrow|Key[WASD]$)/.test(e.code);
  if (mode === 'run' && (move || e.code === 'Space')) e.preventDefault(); if (move) { keys[e.code] = true; up1[e.code] = false; if (!e.repeat) { dn[e.code] = performance.now(); const o = OPP[e.code]; if (up1[o]) keys[o] = up1[o] = false; } } if (e.repeat) return;
  if (e.code === 'Space' && mode === 'run') lucidOn(); if (mode === 'cards' && /^(Digit|Numpad)[123]$/.test(e.code)) { const b = ui.row.children[+e.code.slice(-1) - 1]; if (b) b.click(); } if (e.code === 'Escape' || e.code === 'KeyP') pause(mode === 'run');
});
// 톡 눌렀다 떼도 한 걸음(0.17초)은 간다. 그사이 반대쪽을 누르면 바로 멈춘다
addEventListener('keyup', e => { const c = e.code, t = dn[c], left = 170 - (performance.now() - t); if (left > 0) { up1[c] = true; setTimeout(() => { if (dn[c] === t && up1[c]) keys[c] = up1[c] = false; }, left); } else keys[c] = false; }); addEventListener('blur', () => { keys = {}; }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
$('#s7go').onclick = $('#s7again').onclick = begin; $('#s7share').onclick = share; $('#s7res').onclick = () => pause(false); $('#s7pse').onclick = () => pause(mode === 'run'); ui.luc.onclick = lucidOn; ui.snd.onclick = () => { mute = !mute; store.set('s7mute', mute ? '1' : '0'); audio(); if (out) out.gain.value = mute ? 0 : .5; sndIcon(); }; sndIcon();

// ---------- 되풀이 ----------
let last = performance.now();
function loop(now) {
  const real = Math.min(.05, (now - last) / 1000); last = now; requestAnimationFrame(loop);
  if (S && mode === 'run') { if (stop > 0) stop -= real; else step(Math.min(.034, real)); music(); } else if (S && mode === 'over') tail(real);
  if (S && mode !== 'title') hud(real); shake = Math.max(0, shake - real * 38); const s = S || demo, k = 1 - Math.pow(.002, real); s.cx += (s.x - s.cx) * k; s.cz += (s.z - s.cz) * k; if (!S) { demo.cx = Math.sin(now / 4000) * 14; demo.cz = W > H ? -34 : -18; demo.foes = SCENE[W > H ? 1 : 0]; for (const f of demo.foes) f.t += real * .6; }
  draw(now);
}
requestAnimationFrame(loop);
// 시험에서만 쓴다
window.S7dev = { run(sec, how) { bot = how || {}; if (mode === 'title' || mode === 'over') begin(); for (let i = 0; i < sec * 60 && mode !== 'over'; i++) step(1 / 60); return { t: S.t, mode, hp: S.hp, kills: S.kills, lv: S.lv, w: S.w, won: S.won, by: S.by, boss: S.boss, alive: S.foes.filter(f => f.boss).length, log: S.log || [] }; }, bot(v) { bot = v ? {} : false; }, get S() { return S; }, set gauge(v) { S.gauge = v; }, begin };
})();
