// 유형 테스트 "내 머릿속에 사는 악몽 보스는?". 글과 점수표는 test-text.js(BTALL), 쪽 설정은 BT = {base, lang, key, embed}.
// 답은 이 기기 밖으로 보내지 않는다.
(() => {
  const C = window.BT, ALL = window.BTALL, D = ALL.text, B = ALL.boss, ORDER = Object.keys(B);
  const W = ALL.w.split('|').map(r => r.split(' '));
  const root = document.getElementById('bt'), SITE = ALL.site, IMG = C.base + (C.embed ? '' : 'test/');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const head = s => esc(s).replace('rent-free', '<span class="nb">rent-free</span>').replace(/\|/g, '<wbr>');      // 제목: | 자리에서만 줄을 바꾼다 (ja · zh-TW)
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const pick = () => {
    const q = new URLSearchParams(location.search).get('lang');
    for (const x of q ? [q] : (navigator.languages || [navigator.language || 'en'])) {
      const s = String(x).toLowerCase(), k = Object.keys(D);
      const m = k.find(l => l.toLowerCase() === s) || (s.startsWith('zh') ? (/tw|hk|hant|mo/.test(s) ? 'zh-TW' : null) : k.find(l => l.split('-')[0] === s.split('-')[0]));
      if (m) return m;
    }
    return 'en';
  };
  let L = C.lang || pick(), T = D[L], U = T.ui, ans = [], busy = false, mine = null;

  const dir = l => ALL.dirs[l];
  const startUrl = l => SITE + (l === 'en' ? '' : l === 'ko' || l === 'ja' ? l + '/' : '') + 'boss-test/' + (['en', 'ko', 'ja'].includes(l) ? '' : dir(l) + '/');
  const resUrl = k => SITE + 'boss-test/r/' + dir(L) + '/' + B[k].slug + '/';
  const big = k => IMG + B[k].slug + '.webp', small = k => IMG + B[k].slug + '-s.webp';
  const name = k => T.names[k];
  const play = k => T.play.replace('{k}', B[k].slug);
  const pairOf = (k, list) => list.find(p => p.includes(k));
  const other = (k, p) => p[0] === k ? p[1] : p[0];
  const push = (st, u) => { if (!C.embed) try { history.pushState(st, '', u); } catch (e) { } };
  const setLang = l => { L = l; T = D[l]; U = T.ui; root.lang = l; if (!C.embed) document.documentElement.lang = l; };
  const top = () => { const y = root.getBoundingClientRect().top + scrollY - (innerWidth > 760 ? 70 : 0); if (scrollY > y || innerWidth <= 760) scrollTo(0, Math.max(0, y)); };

  // ---------- 하늘: 달이 밤 11시에서 아침 7시로 넘어간다 ----------
  const sky = i => {
    const p = Math.max(0, i) / 8, m = root.querySelector('.btmoon');
    root.style.setProperty('--d', i < 0 ? 0 : Math.max(0, (p - .55) / .45).toFixed(2));
    if (m && i < 0) { m.style.left = 'calc(50% - 34px)'; m.style.top = '14px'; }
    else if (m) { m.style.left = 4 + 80 * p + '%'; m.style.top = 74 - 62 * Math.sin(Math.PI * Math.min(1, .12 + p * .8)) + 'px'; }
  };
  const shell = html => {
    root.className = 'bt'; root.removeAttribute('style');
    root.innerHTML = `<div class="btsky" aria-hidden="true"><i class="btdawn"></i><i class="btstars"></i><img class="btmoon" src="${IMG}moon.webp" alt=""></div>${html}<img class="btbed" src="${IMG}bed.webp" alt="" width="420" height="428">`;
  };

  function start() {
    ans = []; busy = false; document.body.classList.remove('btdone');
    shell(`<div class="btstart"><p class="btkick">${esc(U.kick)}</p><h1>${head(U.h1)}</h1><p class="btlead">${esc(U.lead)}</p><button type="button" class="btn btgo">${esc(U.start)}</button><p class="btnote">${esc(U.note)}</p></div>`);
    langs(root.querySelector('.btstart'));
    sky(-1);
    root.querySelector('.btgo').onclick = () => { ask(0); top(); for (const k of ORDER) new Image().src = small(k); };
  }
  function langs(at) {
    const s = document.createElement('select'); s.className = 'btlang'; s.setAttribute('aria-label', 'Language');
    s.innerHTML = Object.keys(D).map(l => `<option value="${l}"${l === L ? ' selected' : ''}>${ALL.names[l]}</option>`).join('');
    s.onchange = () => { setLang(s.value); if (!C.embed) try { history.replaceState(null, '', startUrl(L)); document.title = U.title; } catch (e) { } start(); };
    at.append(s);
  }

  // ---------- 질문 ----------
  function ask(i) {
    const [q, a] = T.q[i];
    if (!root.querySelector('.btq')) shell('<div class="btq"></div>');
    root.querySelector('.btq').innerHTML = `<div class="btbar"><button type="button" class="btback" aria-label="${esc(U.back)}"${i ? '' : ' disabled'}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><b class="btclk">${esc(T.hours[i])}</b><span class="btn9">${i + 1} / 9</span></div>
<div class="btbub"><h2 tabindex="-1">${esc(q)}</h2><div class="btans">${a.map(x => `<button type="button">${esc(x)}</button>`).join('')}</div></div>`;
    sky(i); busy = false;
    root.querySelector('.btback').onclick = () => { ans.pop(); ask(i - 1); };
    root.querySelectorAll('.btans button').forEach((b, n) => b.onclick = async () => {
      if (busy) return; busy = true; b.classList.add('on'); ans[i] = n;
      await wait(calm ? 60 : 260);
      if (i < 8) { ask(i + 1); root.querySelector('.btq h2').focus({ preventScroll: true }); } else finish();
    });
    if (i === 8) for (const w of W[8]) new Image().src = big(w[0]);
  }
  function score() {
    const s = {}; ORDER.forEach(k => s[k] = 0);
    ans.forEach((n, i) => { const [a, b] = W[i][n]; s[a] += 3 + .01 * (i + 1); s[b] += 1; });
    return ORDER.slice().sort((a, b) => s[b] - s[a]);
  }

  // ---------- 아침 7시: 그림자들이 지나가다 하나가 멈춘다 ----------
  async function finish() {
    const s = score(), k = s[0], n = s.slice(1).find(x => !ALL.best.concat(ALL.worst).some(p => p.includes(k) && p.includes(x))); mine = { k, n };
    try { sessionStorage.setItem('bt', JSON.stringify(mine)); } catch (e) { }
    if (!calm) {
      root.querySelector('.btq').innerHTML = `<div class="btrev"><b class="btclk">${esc(T.hours[8])}</b><img alt=""></div>`;
      const im = root.querySelector('.btrev img'), seq = ORDER.filter(x => x !== k).sort(() => Math.random() - .5).slice(0, 10);
      root.classList.add('shake');
      for (let i = 0; i < seq.length; i++) { im.src = small(seq[i]); await wait(70 + i * i * 2.6); }
      im.src = small(k); im.className = 'last'; await wait(520);
    }
    push({ k, m: 'mine' }, resUrl(k)); show(k, 'mine'); top();
  }

  // ---------- 결과 ----------
  function tile(k, head, line, cls) {
    return `<a class="bttile ${cls}" data-k="${k}" href="${resUrl(k)}"><img src="${small(k)}" alt="" width="120" height="110" loading="lazy"><span><small>${esc(head)}</small><b>${esc(name(k))}</b>${line ? `<i>${esc(line)}</i>` : ''}</span></a>`;
  }
  function show(k, mode) {
    const [tag, body, weak] = T.r[k], bp = pairOf(k, ALL.best), wp = pairOf(k, ALL.worst);
    const top3 = mode === 'mine' ? U.resH : mode === 'friend' ? U.friendH : (ORDER.indexOf(k) + 1) + ' / 12';
    document.body.classList.add('btdone');
    root.className = 'bt res' + (mode === 'mine' && !calm ? ' pop' : '');
    root.style.cssText = `--c1:${B[k].c1};--c2:${B[k].c2}`;
    const ext = C.embed ? ' target="_blank"' : '';
    root.innerHTML = `<div class="btcard"><i class="btray" aria-hidden="true"></i><p class="btresh">${esc(top3)}</p><img class="btboss" src="${big(k)}" alt="${esc(name(k))}" width="${B[k].w}" height="${B[k].h}"><h2 tabindex="-1">${esc(name(k))}</h2><p class="bttag">${esc(tag)}</p></div>
<div class="btbox"><p class="btbody">${esc(body)}</p><p class="btweak"><b>${esc(U.weak)}</b><span>${esc(weak)}</span></p>
<div class="btbtns">${mode === 'mine' ? `<button type="button" class="btn" data-a="share">${esc(U.share)}</button><button type="button" class="btn alt" data-a="save">${esc(U.save)}</button><button type="button" class="btplain" data-a="again">${esc(U.again)}</button>` : `<button type="button" class="btn" data-a="again">${esc(U.friendB)}</button>`}</div>
<div class="btpairs">${tile(other(k, bp), U.best, T.p[bp], 'good')}${tile(other(k, wp), U.worst, T.p[wp], 'bad')}${mode === 'mine' && mine ? tile(mine.n, U.next, T.r[mine.n][0], 'soon') : ''}</div>
<div class="btcta"><img src="${small(k)}" alt="" width="120" height="110" loading="lazy"><div><h3>${esc(U.ctaH)}</h3><p>${esc(U.ctaP)}</p><a class="btn" href="${play(k)}" rel="noopener"${ext}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 2.5v19l17-9.5z"/></svg>${esc(U.ctaB)}</a></div></div>
<h3 class="btall">${esc(U.all)}</h3><div class="btgrid">${ORDER.map(x => `<a data-k="${x}" href="${resUrl(x)}"${x === k ? ' aria-current="true"' : ''}><img src="${small(x)}" alt="" width="120" height="110" loading="lazy"><b>${esc(name(x))}</b></a>`).join('')}</div>
<p class="btfun">${esc(U.fun)}</p></div>`;
    root.querySelectorAll('[data-k]').forEach(a => a.onclick = e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
      e.preventDefault(); const x = a.dataset.k, m = mine && mine.k === x ? 'mine' : 'look';
      push({ k: x, m }, resUrl(x)); show(x, m); top();
    });
    const on = (a, f) => { const b = root.querySelector(`[data-a=${a}]`); if (b) b.onclick = f; };
    on('again', () => { mine = null; push(null, startUrl(L)); start(); top(); });
    on('share', e => share(k, e.currentTarget));
    on('save', () => picture(k));
  }

  // ---------- 나누기 ----------
  const line = k => U.txt.replace('{b}', name(k));
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { }
    const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { } t.remove(); return ok;
  }
  async function share(k, b) {
    if (navigator.share && matchMedia('(pointer:coarse)').matches) try { await navigator.share({ text: line(k), url: resUrl(k) }); return; } catch (e) { if (e.name === 'AbortError') return; }
    if (await copy(line(k) + ' ' + resUrl(k))) { const t = b.textContent; b.textContent = U.copied; await wait(1700); b.textContent = t; }
    else prompt(U.share, resUrl(k));
  }
  const load = src => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = src; });
  function lines(g, text, max) {      // 띄어쓰기가 없는 말은 글자마다, 있는 말은 낱말마다 줄을 바꾼다
    const cjk = L === 'ja' || L === 'zh-TW', parts = cjk ? [...text] : text.split(' '), no = '、。，．！？」』）】…ー～!?,.)%'; const out = []; let cur = '';
    for (const w of parts) {
      const t = cur + (cur && !cjk ? ' ' : '') + w;
      if (g.measureText(t).width > max && cur && !(cjk && no.includes(w))) { out.push(cur); cur = w; } else cur = t;
    }
    if (cur) out.push(cur); return out;
  }
  async function draw(k) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), w = c.width = 1080, h = c.height = 1920, F = getComputedStyle(root).getPropertyValue('--head') || 'sans-serif';
    const [tag, , weak] = T.r[k];
    try { await Promise.all([document.fonts.load('60px ' + F.split(',')[0], name(k) + tag), load(big(k))]); } catch (e) { }
    const im = await load(big(k));
    let r = g.createRadialGradient(w / 2, 800, 60, w / 2, 800, 1180); r.addColorStop(0, B[k].c1); r.addColorStop(1, B[k].c2); g.fillStyle = r; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, 800); g.fillStyle = 'rgba(255,255,255,.1)'; for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(-150, -1500); g.lineTo(150, -1500); g.fill(); } g.restore();
    r = g.createLinearGradient(0, 1150, 0, h); r.addColorStop(0, 'rgba(18,10,53,0)'); r.addColorStop(.45, 'rgba(18,10,53,.72)'); r.addColorStop(1, 'rgba(18,10,53,.92)'); g.fillStyle = r; g.fillRect(0, 1150, w, h - 1150);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    const put = (text, size, y, max, gap, fill, edge) => {
      let s = size, ls; do { g.font = s + 'px ' + F; ls = lines(g, text, max); s -= 3; } while ((ls.length > 3 || ls.some(x => g.measureText(x).width > max)) && s > 26);
      s += 3; for (let m = max; ls.length > 1 && m > max * .55; m -= 20) { const t = lines(g, text, m); if (t.length > ls.length || t.some(x => g.measureText(x).width > max)) break; ls = t; }      // 줄 길이를 고르게
      for (const x of ls) { if (edge) { g.lineWidth = edge; g.strokeStyle = '#120a35'; g.strokeText(x, w / 2, y); } g.fillStyle = fill; g.fillText(x, w / 2, y); y += s * gap; } return y;
    };
    put(U.resH, 58, 190, 940, 1.2, '#fff', 14);
    const f = Math.min(980 / im.width, 860 / im.height); g.shadowColor = 'rgba(18,10,53,.5)'; g.shadowBlur = 50; g.shadowOffsetY = 26; g.drawImage(im, (w - im.width * f) / 2, 740 - im.height * f / 2, im.width * f, im.height * f); g.shadowColor = 'transparent';
    let y = put(name(k), 124, 1322, 980, 1.05, '#ffc93b', 26) + 12;
    y = put(tag, 56, y, 920, 1.28, '#fff', 0) + 14;
    put(U.weak + ': ' + weak, 42, y, 920, 1.25, '#cbbdf5', 0);
    put(U.ogr, 44, 1788, 1000, 1.2, '#ffc93b', 0);
    put(SITE.replace(/^https?:\/\//, '') + 'boss-test', 32, 1852, 1040, 1.2, '#fff', 0);
    return new Promise(done => c.toBlob(done, 'image/png'));
  }
  async function picture(k) {
    const blob = await draw(k), url = URL.createObjectURL(blob), file = new File([blob], 'nightmare-boss-' + B[k].slug + '.png', { type: 'image/png' });
    const can = navigator.canShare && navigator.canShare({ files: [file] });
    const o = document.createElement('div'); o.className = 'btpic'; o.lang = L; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.innerHTML = `<img src="${url}" alt="${esc(name(k))}"><p>${esc(U.hold)}</p><div><a class="btn" download="${file.name}" href="${url}">${esc(U.saveB)}</a>${can ? `<button type="button" class="btn alt">${esc(U.shareB)}</button>` : ''}<button type="button" class="btplain">${esc(U.close)}</button></div>`;
    const end = () => { o.remove(); removeEventListener('keydown', key); }, key = e => { if (e.key === 'Escape') end(); };
    addEventListener('keydown', key); o.querySelector('.btplain').onclick = end; o.onclick = e => { if (e.target === o) end(); };
    const s = o.querySelector('button.btn'); if (s) s.onclick = () => navigator.share({ files: [file], text: line(k) + ' ' + resUrl(k) }).catch(() => { });
    document.body.append(o); o.querySelector('a').focus();
  }

  // ---------- 시작 ----------
  setLang(L);
  addEventListener('popstate', e => { const s = e.state; if (s && s.k) show(s.k, s.m); else if (C.key) show(C.key, 'friend'); else start(); });
  if (C.key) {      // 결과 주소로 들어왔다: 방금 내가 낸 결과면 내 것으로, 아니면 친구 것으로 보여 준다
    try { mine = JSON.parse(sessionStorage.getItem('bt')); } catch (e) { }
    const m = mine && mine.k === C.key ? 'mine' : 'friend';
    if (!C.embed) try { history.replaceState({ k: C.key, m }, ''); } catch (e) { }
    show(C.key, m);
  } else start();
  root.classList.add('ready');
  window.BTdev = { score: a => { ans = a; return score(); }, show, draw, ask, set: l => { setLang(l); start(); }, order: ORDER };
})();
