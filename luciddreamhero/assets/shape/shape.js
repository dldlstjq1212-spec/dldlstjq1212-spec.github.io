/* 이 악몽의 이름은? / Name That Nightmare: 도형이 쌓이는 것을 보고 다 만들어지기 전에 누구인지 맞힌다.
   보스 표와 글은 nt-text.js(NTALL), 쪽 설정은 NT = {base, lang, share}. 점수는 이 기기에만 남긴다. */
(() => {
'use strict';
const C = window.NT, A = window.NTALL, D = A.text, B = A.boss, KEYS = Object.keys(B), N = A.n, COLS = 5, ROUNDS = 7, STEP = 240;
const root = document.getElementById('nt'), IMG = C.base;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wait = ms => new Promise(r => setTimeout(r, ms));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = { get(k) { try { return localStorage.getItem('nt-' + k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('nt-' + k, v); } catch (e) { } } };
const pick = () => {
  const q = new URLSearchParams(location.search).get('lang') || store.get('lang'), k = Object.keys(D);
  for (const x of q ? [q] : (navigator.languages || [navigator.language || 'en'])) {
    const s = String(x).toLowerCase();
    const m = k.find(l => l.toLowerCase() === s) || (s.startsWith('zh') ? (/tw|hk|hant|mo/.test(s) ? 'zh-TW' : null) : k.find(l => l.split('-')[0] === s.split('-')[0]));
    if (m) return m;
  }
  return 'en';
};
let L = C.lang || pick(), T = D[L];
const fill = (s, o) => s.replace(/\{(\w)\}/g, (m, k) => o[k]);
const num = n => n.toLocaleString(L);
const setLang = l => { L = l; T = D[l]; root.lang = l; document.documentElement.lang = l; if (C.embed) document.title = T.title; };

// ---------- 날마다 같은 일곱 마리 ----------
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const mix = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const today = () => { const d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 23)) / 864e5); };      // 첫날(#1)은 2026-12-24
const quiz = (ks, r) => ks.map(k => ({ k, opts: mix([k, ...mix(B[k].near, r).slice(0, 3)], r) }));
const CYCLE = Math.max(1, Math.floor(KEYS.length / ROUNDS));      // 한 바퀴(4일) 안에서는 같은 악몽이 다시 나오지 않는다
const daily = n => { const at = (n % CYCLE + CYCLE) % CYCLE, ks = mix(KEYS, rng(7001 + Math.floor(n / CYCLE) * 13)).slice(at * ROUNDS, (at + 1) * ROUNDS); return quiz(ks, rng(501 + n * 7)); };
const streak = () => { try { const d = JSON.parse(store.get('streak')); return d && d.n >= today() - 1 ? d : { n: 0, s: 0 }; } catch (e) { return { n: 0, s: 0 }; } };
const streakText = () => { const s = streak().s; return s > 1 ? fill(T.streak, { n: num(s) }) : ''; };
let lastFree = [];
const free = () => { const r = Math.random, skip = new Set([...lastFree, ...(done() ? [] : daily(today()).map(q => q.k))]); let ks = mix(KEYS.filter(k => !skip.has(k)), r); if (ks.length < ROUNDS) ks = ks.concat(mix(KEYS.filter(k => !ks.includes(k)), r)); lastFree = ks = ks.slice(0, ROUNDS); return quiz(ks, r); };
const done = () => { try { const d = JSON.parse(store.get('day')); return d && d.n === today() && d.got.every(g => B[g.k]) ? d : null; } catch (e) { return null; } };

// ---------- 소리 (모두 그 자리에서 만든다) ----------
let ac = null, out = null, mute = store.get('mute') === '1';
function audio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const K = window.AudioContext || window.webkitAudioContext; if (!K) return;
  try { ac = new K(); out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination); } catch (e) { ac = null; }
}
function tone(f, d, type, v, to = f, at = 0) {
  if (!ac || mute) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), a = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(a); a.connect(out); o.start(t); o.stop(t + d + .02);
}
const SCALE = [0, 2, 4, 7, 9];
const sfx = {
  tock(s) { const f = 262 * Math.pow(2, (SCALE[s % 5] + 12 * Math.floor(s / 14)) / 12); tone(f, .07, 'triangle', .2, f * .82); },
  zip(s) { tone(420 + s * 22, .04, 'triangle', .1, 560 + s * 24); },
  good() { [523, 659, 784, 1046].forEach((f, i) => tone(f, .24, 'triangle', .2, f, i * .06)); },
  bad() { tone(230, .2, 'sawtooth', .13, 80); tone(170, .24, 'square', .05, 60, .03); },
  late() { for (let i = 0; i < 6; i++) { tone(1000, .07, 'square', .08, 1000, i * .12); tone(1260, .05, 'square', .05, 1260, i * .12 + .02); } },
  end() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, .28, 'triangle', .18, f, i * .12)); }
};

// ---------- 그림 ----------
const pics = {}, get = src => pics[src] || (pics[src] = new Promise(ok => { const im = new Image(); im.onload = () => (im.decode ? im.decode().then(() => ok(im), () => ok(im)) : ok(im)); im.onerror = () => { delete pics[src]; ok(null); }; im.src = IMG + src; }));
const sheet = k => get(k + '.webp'), final = k => get(k + '-f.webp');
let cv = null, g = null, W = 0, H = 0;
function size() {
  if (!cv) return;
  const r = cv.getBoundingClientRect(), z = Math.min(window.devicePixelRatio || 1, 2.5);
  W = Math.round(r.width * z); H = Math.round(r.height * z); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
}
const box = (b, zoom = 1) => { const z = Math.min(W * .9 / b.w, H * (scene === 'start' ? .9 : .76) / b.h) * zoom, w = b.w * z, h = b.h * z; return [(W - w) / 2, H * (scene === 'start' ? .5 : .47) - h / 2, w, h]; };
const cell = (im, b, s, r) => g.drawImage(im, s % COLS * b.w, (s / COLS | 0) * b.h, b.w, b.h, ...r);
let shown = null;      // 지금 그릴 것 {im, b, s, t(이 단계가 놓인 때), fin(완성 그림), ft(완성된 때)}
function paint(now) {
  requestAnimationFrame(paint);
  if (!cv || !shown || !W) return;
  const { im, b, s, t, fin, ft } = shown, a = Math.min(1, (now - t) / 60);
  g.clearRect(0, 0, W, H);
  if (fin) {
    const u = Math.min(1, (now - ft) / 420), pop = calm ? 1 : 1 + .16 * Math.sin(u * Math.PI) * (1 - u * .4), breathe = calm ? 1 : 1 + .008 * Math.sin((now - ft) / 420);
    g.drawImage(fin, ...box(b, pop * breathe));
    return;
  }
  const r = box(b, calm ? 1 : 1 + .02 * (1 - a));
  if (s > 0 && a < 1) cell(im, b, s - 1, r);
  g.globalAlpha = s > 0 ? a : 1; cell(im, b, s, r); g.globalAlpha = 1;
}
requestAnimationFrame(paint);
addEventListener('resize', size);

// ---------- 화면 ----------
let scene = 'start', G = null, turn = 0;
const ICON = { on: '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M4 9v6h4l5 5V4L8 9z"/><path d="M16 8.2a5 5 0 010 7.6M18.6 5.6a9 9 0 010 12.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>', off: '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M4 9v6h4l5 5V4L8 9z"/><path d="M16.5 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>', play: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 2.5v19l17-9.5z"/></svg>' };
const muteBtn = () => `<button type="button" class="ntmute" aria-label="${esc(T.sound)}" aria-pressed="${!mute}">${mute ? ICON.off : ICON.on}</button>`;
function wireMute() { const m = root.querySelector('.ntmute'); if (m) m.onclick = e => { e.stopPropagation(); mute = !mute; store.set('mute', mute ? '1' : '0'); m.innerHTML = mute ? ICON.off : ICON.on; m.setAttribute('aria-pressed', !mute); audio(); if (!mute) sfx.tock(9); }; }
const canvas = () => { cv = root.querySelector('canvas'); g = cv.getContext('2d'); size(); };
const small = b => `<img src="${IMG}${b}-f.webp" alt="" width="${B[b].fw}" height="${B[b].fh}">`;

async function start() {
  const my = ++turn; scene = 'start'; shown = null; G = null;
  const d = done();
  root.className = 'nt start';
  root.innerHTML = `<div class="ntpaper"><canvas aria-hidden="true"></canvas></div><div class="ntintro"><h1>${esc(T.title)}</h1><p class="ntlead">${esc(d ? T.done : T.lead)}</p>
<div class="ntbtns"><button type="button" class="btn ntday">${d ? `<span class="ntrow">${row(d.got)}</span>` : `${esc(T.day)} <small>#${today()}</small>`}</button><button type="button" class="btn alt ntfree">${esc(d ? T.again : T.free)}</button></div>
<p class="ntsub">${[store.get('best') ? `${esc(T.best)} <b>${num(+store.get('best'))}</b>` : '', esc(streakText())].filter(Boolean).join(' · ')}</p><div class="nttools"><select class="ntlang" aria-label="Language">${Object.keys(D).map(l => `<option value="${l}"${l === L ? ' selected' : ''}>${A.names[l]}</option>`).join('')}</select>${muteBtn()}</div></div>`;
  canvas(); wireMute();
  root.querySelector('.ntday').onclick = () => { audio(); if (d) { G = { mode: 'day', n: d.n, got: d.got, sum: d.sum }; end(true); } else begin('day'); };
  root.querySelector('.ntfree').onclick = () => { audio(); begin('free'); };
  root.querySelector('.ntlang').onchange = e => { setLang(e.target.value); store.set('lang', L); start(); };
  // 첫 화면에서는 오늘 나오지 않는 악몽 하나가 쌓였다가 다시 시작한다
  const quizSet = daily(today()).map(q => q.k), demo = KEYS.filter(k => !quizSet.includes(k));
  sheet(quizSet[0]);
  for (let i = Math.random() * demo.length | 0; my === turn; i++) {
    const k = demo[i % demo.length], im = await sheet(k), fin = await final(k); if (my !== turn) return; if (!im) return;
    for (let s = 0; s < N; s++) { shown = { im, b: B[k], s, t: performance.now() }; await wait(calm ? 260 : 120); if (my !== turn) return; }
    if (fin) shown = { im, b: B[k], s: N - 1, t: 0, fin, ft: performance.now() };
    await wait(2200); if (my !== turn) return; delete pics[k + '.webp'];
  }
}

const toTop = () => { if (C.embed) return; const y = root.getBoundingClientRect().top + scrollY - (innerWidth > 760 ? 66 : 0); if (Math.abs(scrollY - y) > 8) scrollTo(0, Math.max(0, y)); };
function begin(mode) {
  G = { mode, n: today(), list: mode === 'day' ? daily(today()) : free(), i: 0, got: [], sum: 0 };
  scene = 'play'; shown = null; root.className = 'nt play';
  root.innerHTML = `<div class="ntbar"><div class="ntdots" aria-hidden="true">${'<i></i>'.repeat(ROUNDS)}</div><b class="ntsum">0</b>${muteBtn()}</div>
<div class="ntpaper"><div class="ntgauge" aria-hidden="true"><i></i></div><canvas aria-hidden="true"></canvas><b class="ntpts" aria-hidden="true"></b><p class="ntcount"><b>0</b> <span></span></p><p class="ntkind" aria-hidden="true"></p><div class="ntsay" role="status" aria-live="polite"></div></div><div class="ntans"></div>`;
  canvas(); wireMute(); toTop(); round();
}
const ptsAt = s => 1000 - Math.round(900 * s / (N - 1) / 10) * 10;
const grade = p => !p ? 3 : p >= 700 ? 0 : p >= 400 ? 1 : 2, FACE = ['🟩', '🟨', '🟧', '⬛'];
const row = got => got.map(x => FACE[grade(x.p)]).join('');

async function round() {
  const my = ++turn, q = G.list[G.i], b = B[q.k], $ = s => root.querySelector(s);
  root.classList.remove('over');
  $('.ntsay').innerHTML = ''; $('.ntcount b').textContent = 0; $('.ntcount span').textContent = `/ ${b.s[N - 1]} ${T.shapes}`; $('.ntkind').textContent = ''; $('.ntpts').textContent = num(1000); $('.ntgauge i').style.transform = '';
  root.querySelectorAll('.ntdots i').forEach((e, i) => { e.className = i < G.i ? 'g' + grade(G.got[i].p) : i === G.i ? 'now' : ''; });
  $('.ntans').innerHTML = q.opts.map((k, i) => `<button type="button" data-k="${k}"><kbd>${i + 1}</kbd><span>${esc(T.names[k])}</span></button>`).join('');
  shown = null; g.clearRect(0, 0, W, H);
  let hit = null, miss = false, s = -1;      // 기회는 한 번뿐
  const state = G.now = { answer(btn) {
    if (hit !== null || miss || s < 0) return;
    if (btn.dataset.k === q.k) { hit = s; btn.classList.add('ok'); } else { miss = true; btn.classList.add('no'); sfx.bad(); }
  } }, open = () => hit === null && !miss;
  root.querySelectorAll('.ntans button').forEach(e => e.onclick = () => { audio(); state.answer(e); });
  const im = await sheet(q.k), wake = final(q.k); if (my !== turn) return;
  if (!im) { G.list.splice(G.i, 1); if (G.i < G.list.length) round(); else end(); return; }
  if (G.list[G.i + 1]) { sheet(G.list[G.i + 1].k); }
  await wait(700); if (my !== turn) return;      // 이름 네 개를 먼저 읽을 틈
  const put = n => { s = n; shown = { im, b, s, t: performance.now() }; $('.ntcount b').textContent = b.s[s]; $('.ntkind').textContent = '+ ' + b.kind[s]; };
  while (open()) {
    if (s + 1 >= N) break;
    put(s + 1); sfx.tock(s); $('.ntpts').textContent = num(ptsAt(s)); $('.ntgauge i').style.transform = `scaleX(${1 - s / (N - 1)})`;
    for (let w = 0; w < STEP && open(); w += 20) { await wait(20); if (my !== turn) return; }
  }
  for (let w = 0; w < 500 && open(); w += 20) { await wait(20); if (my !== turn) return; }      // 다 만들어진 바로 그때 눌러도 맞은 것으로
  const p = hit === null ? 0 : ptsAt(hit), at = hit === null ? null : b.s[hit];
  G.got.push({ k: q.k, p, at }); G.sum += p; root.classList.add('over');
  root.querySelectorAll('.ntans button').forEach(e => { if (e.dataset.k === q.k) e.classList.add('ok'); else if (!e.classList.contains('no')) e.classList.add('off'); });
  if (p) sfx.good(); else if (!miss) sfx.late();
  while (s < N - 1) { put(s + 1); if (s % 3 === 0) sfx.zip(s); await wait(calm ? 0 : 26); if (my !== turn) return; }
  const fin = await wake; if (my !== turn) return;
  if (fin) shown = { im, b, s, t: 0, fin, ft: performance.now() };
  if (!p && !calm) { root.classList.add('shake'); setTimeout(() => root.classList.remove('shake'), 500); }
  $('.ntkind').textContent = '';
  $('.ntsay').innerHTML = `<div class="ntname"><h2>${esc(T.names[q.k])}</h2><p>${esc(p ? fill(T.named, { n: at, t: b.s[N - 1] }) : miss ? T.wrong : T.late)}</p></div>${p ? `<b class="ntplus">+${num(p)}</b>` : ''}`;
  $('.ntsum').textContent = num(G.sum); root.querySelectorAll('.ntdots i')[G.i].className = 'g' + grade(p);
  G.now = { next() { if (my !== turn) return; delete pics[q.k + '.webp']; G.i++; if (G.i < G.list.length) round(); else end(); } };
  await wait(p ? 2100 : 2600); if (my === turn) G.now.next();
}

function end(again) {
  ++turn; scene = 'end'; shown = null; cv = null;
  const best = +store.get('best') || 0, k = G.got.filter(x => x.p).length, rank = T.ranks[G.sum < 1200 ? 0 : G.sum < 2400 ? 1 : G.sum < 3600 ? 2 : G.sum < 4800 ? 3 : 4], top = !again && G.sum > best;
  if (top) store.set('best', G.sum);
  if (!again && G.mode === 'day') {
    store.set('day', JSON.stringify({ n: G.n, got: G.got, sum: G.sum }));
    const d = streak(); if (d.n !== G.n) store.set('streak', JSON.stringify({ n: G.n, s: d.n === G.n - 1 ? d.s + 1 : 1 }));
  }
  root.className = 'nt end';
  root.innerHTML = `<div class="ntcard"><p class="ntrow" role="img" aria-label="${k} / ${ROUNDS}">${row(G.got)}</p><h2 class="nttotal">0</h2><p class="ntrank">${esc(rank)}</p><p class="ntsub">${[`${esc(T.best)} <b>${num(Math.max(best, G.sum))}</b>`, G.mode === 'day' ? esc(streakText()) : ''].filter(Boolean).join(' · ')}</p>
<div class="ntbtns"><button type="button" class="btn ntshare">${esc(T.share)}</button><button type="button" class="btn alt ntfree">${esc(T.again)}</button></div></div>
<div class="ntgrid">${G.got.map(x => `<figure class="g${grade(x.p)}">${small(x.k)}<figcaption><b>${esc(T.names[x.k])}</b><span>${x.p ? x.at + ' / ' + B[x.k].s[N - 1] : '×'}</span></figcaption></figure>`).join('')}</div>
<div class="ntcta"><p>${esc(T.meet)}</p><a class="btn" href="${T.play}" target="_blank" rel="noopener">${ICON.play}${esc(T.cta)}</a><small>${esc(T.note)}</small></div>`;
  const tot = root.querySelector('.nttotal');
  if (again || calm) tot.textContent = num(G.sum); else { const t0 = performance.now(), my = turn; (function up(now) { if (my !== turn) return; const u = Math.min(1, Math.max(0, (now - t0) / 900)); tot.textContent = num(Math.round(G.sum * (1 - Math.pow(1 - u, 3)))); if (u < 1) requestAnimationFrame(up); })(t0); sfx.end(); }
  root.scrollTop = 0; toTop();
  root.querySelector('.ntfree').onclick = () => { audio(); begin('free'); };
  root.querySelector('.ntshare').onclick = e => share(e.currentTarget, k);
}
async function share(btn, k) {
  const day = G.mode === 'day' ? ' #' + G.n : '';
  const text = `${T.title}${day}\n${row(G.got)} ${num(G.sum)}\n${fill(T.msg, { k })}\n${C.share}`;
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    const a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch (x) { } a.remove();
  }
  if (ok) { const old = btn.textContent; btn.textContent = T.copied; setTimeout(() => { btn.textContent = old; }, 2200); }
}
root.addEventListener('click', e => { if (scene === 'play' && G && G.now && G.now.next && !e.target.closest('.ntmute')) G.now.next(); });
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || scene !== 'play' || !G || !G.now) return;
  const n = '1234'.indexOf(e.key);
  if (G.now.next) { if (e.key === 'Enter' || e.key === ' ' || n >= 0) { e.preventDefault(); G.now.next(); } }
  else if (n >= 0) { audio(); const b = root.querySelectorAll('.ntans button')[n]; if (b) G.now.answer(b); }
});
document.addEventListener('visibilitychange', () => { if (ac && document.hidden) ac.suspend(); else if (ac) ac.resume(); });
setLang(L); start();
})();
