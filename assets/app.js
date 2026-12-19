/* Visiocolor — giriş sayfası v3.
   Lenis yumuşak kaydırma; her bölüm sabitlenir ve kaydırmanın her milimetresi bir şeyi değiştirir.
   Desenlerin hepsi Visiocolor AI Desen Stüdyosu'nda üretildi (patterns/gen). */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const smooth = t => t * t * (3 - 2 * t);
  const outE = t => 1 - Math.pow(1 - t, 3);
  const lerp = (a, b, t) => a + (b - a) * t;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hex2 = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
  const toHex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('').toUpperCase();
  let vw = innerWidth, vh = innerHeight;
  const prog = el => { if (el.dataset.auto) return VCAuto.p(el); const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - vh)); };
  const onScreen = el => { const r = el.getBoundingClientRect(); return r.bottom > -60 && r.top < vh + 60; };
  const mouse = { x: vw / 2, y: vh / 2 };
  addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  const PATS = (window.VC_PATS || []);
  const P = (...ks) => { for (const k of ks) { const p = PATS.find(x => x.k === k); if (p) return p; } return PATS[0]; };
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const lin = v => (v / 255) ** 2.2, gam = v => 255 * Math.pow(clamp(v), 1 / 2.2);

  // a small textile card of named colours used by every colour picker on the page
  const KARTELA = [
    ['Sütlü kahve', '#C8A98B'], ['Kum beji', '#E3D3B8'], ['Kırık beyaz', '#F3EEE3'], ['Antrasit', '#33353A'], ['Gece mavisi', '#1E2A4A'], ['Kobalt', '#2D4FA3'],
    ['Buz mavisi', '#BFD3E6'], ['Petrol', '#1F5C63'], ['Zümrüt', '#1F6B52'], ['Adaçayı', '#9DAE91'], ['Zeytin', '#6E6A3A'], ['Hardal', '#C9A13B'],
    ['Safran', '#E2A33B'], ['Kiremit', '#B5532F'], ['Mercan', '#EE7D63'], ['Gül kurusu', '#C08C8E'], ['Pudra', '#EBC9C3'], ['Bordo', '#6B2234'],
    ['Patlıcan', '#4A2B47'], ['Lavanta', '#A99BC9'], ['Fuşya', '#C2417A'], ['Çam yeşili', '#24453A'], ['Toprak', '#7A5136'], ['Gümüş', '#B9BBBE']
  ].map(([n, h]) => ({ n, h, c: hex2(h) }));
  const kartelaName = c => { let b = KARTELA[0], bd = 1e9; KARTELA.forEach(k => { const d = (k.c[0] - c[0]) ** 2 + (k.c[1] - c[1]) ** 2 + (k.c[2] - c[2]) ** 2; if (d < bd) { bd = d; b = k; } }); return b.n; };

  // recolour by channel ratio: every channel keeps its shading and detail, only its colour moves
  function ratioMap(src, k, size) {
    const q = VisioLoom.quantize(src, k, size), c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, size, size);
    const d = g.getImageData(0, 0, size, size).data, r = new Float32Array(size * size * 3), pl = q.pal.map(c => c.map(lin));
    for (let i = 0; i < size * size; i++) { const p = pl[q.idx[i]]; for (let j = 0; j < 3; j++) r[i * 3 + j] = lin(d[i * 4 + j]) / Math.max(.004, p[j]); }
    return { q, r, size };
  }
  function recolour(m, pal, target, size = m.size, step = 1) {
    const pl = pal.map(c => c.map(lin)), d = target.data, S = m.size;
    for (let y = 0, o = 0; y < size; y++) for (let x = 0; x < size; x++, o += 4) {
      const i = (y * step) * S + x * step, c = pl[m.q.idx[i]];
      d[o] = gam(c[0] * m.r[i * 3]); d[o + 1] = gam(c[1] * m.r[i * 3 + 1]); d[o + 2] = gam(c[2] * m.r[i * 3 + 2]); d[o + 3] = 255;
    }
    return target;
  }

  // ══════════ smooth scrolling ══════════
  let lenis = null;
  if (!RM && window.Lenis) { lenis = new Lenis({ lerp: .085, wheelMultiplier: .9, smoothWheel: true, syncTouch: false }); }
  const scrollTo = (y) => lenis ? lenis.scrollTo(y, { duration: 1.4 }) : scrollTo0(y);
  const scrollTo0 = y => window.scrollTo({ top: y, behavior: RM ? 'auto' : 'smooth' });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return; const id = a.getAttribute('href').slice(1), el = id && document.getElementById(id); if (!el) return;
    e.preventDefault(); const off = el.classList.contains('pinsec') || el.id === 'hikaye' ? 0 : -90; scrollTo(el.getBoundingClientRect().top + scrollY + off);
  });

  // ══════════ header, reveal, counters, pricing ══════════
  const top = $('.top'), thread = $('.scroll-thread i');
  $('.yr') && ($('.yr').textContent = new Date().getFullYear());
  $$('.h2.reveal, .h-xl.reveal').forEach(h => { h.innerHTML = h.innerHTML.split(/<br\s*\/?>/i).map(l => `<span class="ln"><span>${l}</span></span>`).join(''); });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
  $$('.reveal, .mx:not(.hero-h)').forEach(el => io.observe(el));
  const cio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; cio.unobserve(e.target);
    const b = e.target, to = +b.dataset.count, pre = b.dataset.pre || '', suf = b.dataset.suf || '', t0 = performance.now();
    const tick = now => { const k = RM ? 1 : clamp((now - t0) / 1400); b.textContent = pre + Math.round(to * (1 - Math.pow(1 - k, 3))) + suf; if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }), { threshold: .6 });
  $$('[data-count]').forEach(b => cio.observe(b));
  const bill = $('.bill');
  bill && bill.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('button', bill).forEach(x => x.classList.toggle('on', x === b)); const y = b.dataset.bill === 'y'; bill.classList.toggle('y', y);
    $$('.amt b[data-m]').forEach(el => { el.classList.remove('flip'); void el.offsetWidth; el.classList.add('flip'); el.textContent = '$' + (y ? Math.round(el.dataset.m * .8) : el.dataset.m); });
    $$('.tag').forEach(t => { t.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(.8deg)' }, { transform: 'rotate(-.4deg)' }, { transform: 'rotate(0)' }], { duration: 900, easing: 'ease-out' }); }); });

  // ══════════ side navigation: tape measure ══════════
  const SECS = $$('section[data-pil]');
  const PILN = ['Dokuma', 'Desen AI', 'Renk & Baskı', '3D & Ürün'];
  const PILC = ['#d9b26a', '#27bef1', '#ff7a59', '#c9a2ff'];
  const CLOTH = [['#5a4a2e', '#2c3550'], ['#1f4a66', '#21304a'], ['#6b3326', '#3d2b28'], ['#4a3a6b', '#2b2a3d']];
  const tape = $('.tape'), tapeList = $('.tape-list'), tapePin = $('.tape-pin'), ticks = $('.tape-ticks');
  ticks.innerHTML = Array.from({ length: 16 }, (_, i) => `<span style="top:${(i / 15 * 100).toFixed(2)}%">${i * 10}</span>`).join('');
  tapeList.innerHTML = PILN.map((n, i) => `<li class="tp-p" data-p="${i}" style="--pc:${PILC[i]}"><a href="#${SECS.find(s => +s.dataset.pil === i).id}"><i></i>${n}</a><ol>${SECS.filter(s => +s.dataset.pil === i).map(s => `<li><a href="#${s.id}" data-s="${s.id}">${s.dataset.chip}</a></li>`).join('')}</ol></li>`).join('');
  let curPil = -1, curSec = null, tapeSpan = [0, 1];
  function tapeLayout() {
    const a = SECS[0].offsetTop, b = SECS[SECS.length - 1].offsetTop + SECS[SECS.length - 1].offsetHeight - vh; tapeSpan = [a, Math.max(a + 1, b)];
    // each pillar label sits at its own place on the tape
    $$('.tp-p', tapeList).forEach((li, i) => { const s = SECS.find(x => +x.dataset.pil === i); li.style.top = (clamp((s.offsetTop - a) / (tapeSpan[1] - a)) * 100).toFixed(2) + '%'; });
  }
  tapeLayout(); addEventListener('load', tapeLayout); addEventListener('resize', tapeLayout);
  function dockFrame() {
    const mid = vh * .5; let act = SECS[0];
    for (const s of SECS) { const r = s.getBoundingClientRect(); if (r.top <= mid) act = s; }
    const pil = +act.dataset.pil;
    if (pil !== curPil) {
      curPil = pil; $$('.tp-p', tapeList).forEach((li, i) => li.classList.toggle('on', i === pil)); tape.style.setProperty('--pc', PILC[pil]);
    }
    if (act !== curSec) { curSec = act; $$('a[data-s]', tapeList).forEach(a => a.classList.toggle('on', a.dataset.s === act.id)); }
    const k = clamp((scrollY - tapeSpan[0]) / (tapeSpan[1] - tapeSpan[0]));
    tapePin.style.top = (k * 100).toFixed(3) + '%'; const pb = tapePin.querySelector('b'); if (pb.dataset.s !== act.id) { pb.dataset.s = act.id; pb.textContent = act.dataset.chip; }
    tape.classList.toggle('show', scrollY > vh * .3 && $('#urunstudyo').getBoundingClientRect().bottom > vh * .4);
    if (window.VisioStitch) VisioStitch.opacity(act.classList.contains('pinsec') ? .22 : 1);
  }

  // ══════════ 1. STORY ══════════
  const story = $('#hikaye'), pin = $('.story-pin'), canvas = $('.loom'), hero = $('.hero'), chaps = $$('.chap'), rail = $('.rail'), railS = $$('.rail span');
  const mThreads = $('.m-threads'), mScale = $('.m-scale'), shade = $('.story-shade');
  const WAYS = [
    ['Orijinal', null],
    ['Bordo & Altın', ['#22070d', '#3d0f19', '#5e1d29', '#8e5f35', '#bb924f', '#d8bb85', '#f2e4c6']],
    ['Zümrüt & Bakır', ['#05201a', '#0b3229', '#164a3c', '#7d4f2d', '#ad7243', '#d49f6e', '#f0d8bb']],
    ['Siyah & Gümüş', ['#08080a', '#121215', '#202126', '#6c6e74', '#9a9da3', '#c8cacd', '#f0f0ee']],
    ['Pudra & Gül', ['#3a1f2b', '#55293b', '#704052', '#c08a8f', '#d9aaa7', '#ecc9c2', '#faeee8']]
  ].map(([n, p]) => [n, p && p.map(hex2)]);
  let loom = null, drape = null, ways = null, sp = 0, macro = null; const macroCv = $('.macro');
  try { macro = VisioMacro.create(macroCv); } catch (e) { console.warn('macro', e); macroCv.hidden = true; }
  const st = { user: null, wayShown: -1, az: 0, azT: 0, pal: null };
  try { loom = VisioLoom.create(canvas); if (loom) drape = VisioDrape.create(loom); } catch (e) { console.warn(e); }
  if (!loom) { canvas.hidden = true; $('.loom-fallback').hidden = false; }
  const N = 256, REP = 2, K = 7;
  loadImg(P('ottoman').src).then(img => {
    let Q; try { Q = VisioLoom.quantize(img, K, 512); } catch (e) { console.warn('desen okunamadı (sunucu ile açın)', e); return; }
    ways = WAYS.map(([n, p]) => [n, p || Q.pal]);
    if (loom) loom.setPattern(Q, img);
    buildWayUI();
  }).catch(() => {});
  const wayTabs = $('.way-tabs'), wayMini = $('.way-mini') || document.createElement('div'), wayChips = $('.way-chips'), pop = $('.pop'), popG = $('.pop-g');
  let popFor = -1;
  function buildWayUI() {
    wayTabs.innerHTML = ways.map(([n, p], i) => `<button data-w="${i}" title="${n}"><span class="sw">${p.slice().reverse().map(c => `<i style="background:rgb(${c})"></i>`).join('')}</span><b>${n}</b></button>`).join('');
    wayMini.innerHTML = ways.map(([n, p], i) => `<button data-w="${i}" aria-label="${n}"><span class="sw">${p.slice().reverse().slice(0, 4).map(c => `<i style="background:rgb(${c})"></i>`).join('')}</span><b>${n}</b></button>`).join('');
    popG.innerHTML = KARTELA.map((k, i) => `<button data-k="${i}" style="background:${k.h}" title="${k.n} ${k.h}"></button>`).join('');
  }
  function paintChips(pal) {
    const rev = pal.slice().reverse();
    if (wayChips.children.length !== rev.length) wayChips.innerHTML = rev.map((c, i) => `<button data-c="${rev.length - 1 - i}" aria-label="Kanal ${i + 1}"><i></i></button>`).join('');
    [...wayChips.children].forEach((b, i) => { b.firstChild.style.background = `rgb(${rev[i].map(Math.round)})`; b.title = `Kanal ${i + 1} · ${kartelaName(rev[i])} · ${toHex(rev[i])}`; });
  }
  wayMini.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.w; st.user = ways[i][1].map(c => c.slice()); st.userWay = i; });
  wayTabs.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.w; st.user = ways[i][1].map(c => c.slice()); st.userWay = i; pop.hidden = true; });
  wayChips.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.c;
    if (!pop.hidden && popFor === i) { pop.hidden = true; return; }
    popFor = i; pop.hidden = false; const r = b.getBoundingClientRect(), pr = b.closest('.ways').getBoundingClientRect();
    pop.style.left = Math.min(r.left - pr.left, pr.width - 250) + 'px'; $$('button', wayChips).forEach(x => x.classList.toggle('on', x === b));
  });
  popG.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (!st.user) st.user = (st.pal || ways[0][1]).map(c => c.map(Math.round)); st.user[popFor] = KARTELA[+b.dataset.k].c.slice(); st.userWay = -1; pop.hidden = true; $$('button', wayChips).forEach(x => x.classList.remove('on')); });
  document.addEventListener('pointerdown', e => { if (!pop.hidden && !e.target.closest('.ways')) pop.hidden = true; });

  function storyState(p, t) {
    const mob = vw < 820, cx = mob ? vw * .5 : vw * .66, cy = mob ? vh * .63 : vh * .5;
    const t0 = mob ? 24 : 30, fit = (mob ? Math.min(vw * .96, vh * .46) : Math.min(vh * .8, vw * .42)) / N;
    const halfX = Math.max(cx, vw - cx) / t0 + 3, halfY = vh / 2 / t0 + 1.5;
    const a = smooth(seg(p, .02, .1)), b = seg(p, .1, .25), z = ease(seg(p, .255, .38)), pr = smooth(seg(p, .3, .42));
    const zoomed = p >= .2525;
    // the camera: tilts down onto the loom and circles it while the weft is woven, then rises back above the cloth
    const tilt = Math.sin(Math.PI * clamp(seg(p, .08, .36))) * 1.02, rz = -.9 * smooth(seg(p, .08, .3)) + .9 * smooth(seg(p, .28, .38));
    const tpx = Math.exp(lerp(Math.log(t0), Math.log(fit), z));
    const rows = smooth(b) * (2 * halfY + 1);
    const weft = zoomed ? N : (b > 0 ? -halfY - 1 + rows : -1e4);
    const warp = zoomed ? N : lerp(.6, halfX, a);
    const fw = weft - Math.floor(weft), dirL = Math.floor(weft) % 2 === 0, wv = Math.max(1, warp - 1.8);
    const shut = zoomed || b <= 0 || b >= 1 ? 1e4 : (dirL ? lerp(-wv, wv, fw) : lerp(wv, -wv, fw));
    return { cx, cy, t, tpx, fit, warp, weft, shut, vh: halfY, warpLen: zoomed ? lerp(1e4, N / 2 + 5, clamp(z * 1.4)) : 1e4, print: lerp(-N / 2 - 6, N / 2 + 6, pr), drape: 0, sway: 1 - seg(p, .015, .07), N, rep: REP, lit: .4 + .6 * seg(p, .2, .4), maxDpr: window.VC_MOB ? 1.25 : 1.75, rx: tilt, rz };
  }
  function currentPalette(p) {
    if (!ways) return null;
    if (st.user) return st.user;
    st.wayShown = 0; return ways[0][1];
  }
  // new scroll p → the loom's own timeline q (the macro shot owns 0–.24; the colourway stop is gone)
  const QMAP = [[0, .255], [.3, .255], [.34, .27], [.52, .43], [.55, .63], [.93, .86], [1, 1]];
  function qOf(p) { for (let i = 1; i < QMAP.length; i++) if (p <= QMAP[i][0]) { const [a, qa] = QMAP[i - 1], [b, qb] = QMAP[i]; return qa + (qb - qa) * clamp((p - a) / (b - a)); } return 1; }
  function storyText(p) {
    const mob = vw < 820, P0 = p; p = qOf(p);
    const fade = el => { const a = +el.dataset.from, b = +el.dataset.to, d = .022; const op = a === 0 ? 1 - seg(p, b - d, b) : seg(p, a, a + d) * (1 - seg(p, b - d, b)); el.style.opacity = op; el.classList.toggle('vis', op > .3); el.style.transform = (el === hero || mob ? '' : 'translateY(-50%) ') + `translateY(${(1 - op) * (p > (a + b) / 2 ? -24 : 24)}px)`; };
    { const q = p; p = P0; fade(hero); chaps.forEach(fade); p = q; }
    const step = P0 < .05 ? -1 : P0 < .2 ? 0 : P0 < .34 ? 1 : P0 < .55 ? 2 : 3;
    railS.forEach((s, i) => s.classList.toggle('on', i <= step)); rail.style.setProperty('--p', clamp((P0 - .05) / .8)); rail.style.opacity = seg(P0, .03, .06);
    shade.style.setProperty('--shade', .5 + .5 * (1 - seg(p, .66, .76)));
    pin.classList.toggle('orbit', p > .74);
    const s = storyState(p, 0);
    mThreads.textContent = P0 < .3 ? (P0 < .12 ? '1 ipek iplik · 3 kat büküm' : 'çözgü × atkı · bezayağı') : p < .03 ? '1 iplik' : p < .1 ? `${Math.round(s.warp * 2 - 1)} çözgü` : p < .2525 ? `${Math.round(s.warp * 2 - 1)} çözgü · ${Math.max(0, Math.round(s.weft + s.vh))} atkı` : p < .64 ? `${N} × ${N} iplik · ${REP}×${REP} raport` : 'Fizik: ağırlık · sürtünme · kıvrım';
    mScale.textContent = P0 < .3 ? `makro · ${(lerp(.9, 30, seg(P0, .05, .3))).toFixed(1)} mm alan` : p < .64 ? `${(s.tpx / 3.78).toFixed(s.tpx > 10 ? 0 : 1)} mm / iplik` : `${drape && drape.ready ? 'döküm' : 'hesaplanıyor…'}`;
    $$('button', wayTabs).forEach((b, i) => b.classList.toggle('on', st.user ? st.userWay === i : st.wayShown === i));
    $$('button', wayMini).forEach((b, i) => b.classList.toggle('on', st.user ? st.userWay === i : st.wayShown === i));
  }
  let orbit = null;
  pin.addEventListener('pointerdown', e => { if (!pin.classList.contains('orbit') || e.target.closest('a, button, .ways, .way-mini')) return; orbit = { x: e.clientX, az: st.azT }; pin.setPointerCapture(e.pointerId); pin.classList.add('dragging'); });
  pin.addEventListener('pointermove', e => { if (orbit) st.azT = clamp(orbit.az - (e.clientX - orbit.x) / vw * 3.2, -2.6, 2.6); });
  const endOrbit = () => { orbit = null; pin.classList.remove('dragging'); };
  pin.addEventListener('pointerup', endOrbit); pin.addEventListener('pointercancel', endOrbit);
  function storyFrame(now) {
    const tgt = prog(story);
    sp = RM ? tgt : sp + (tgt - sp) * .3; if (Math.abs(tgt - sp) < .0002) sp = tgt;
    st.az += (st.azT - st.az) * .12; if (!orbit) st.azT *= .985;
    const pal = currentPalette(sp); if (pal) { st.pal = pal; if (loom) loom.setPalette(pal); paintChips(pal); }
    storyText(sp);
    const t = RM ? 0 : now / 1000;
    const mk = seg(sp, 0, .32), mvis = 1 - smooth(seg(sp, .27, .33));
    macroCv.style.opacity = mvis;
    pin.style.setProperty('--lb', (1 - smooth(seg(sp, .22, .3))) * smooth(seg(sp, .015, .06)));
    if (macro && mvis > 0) macro.draw(mk, t);
    if (loom && mvis < 1) {
      const q = qOf(sp), s = storyState(q, t), fall = (x => x * x * x * (x * (x * 6 - 15) + 10))(seg(q, .64, .86)); s.rx = 0; s.rz = 0;   // frontal, so the hand-over from the macro shot is seamless
      if (fall > 0 && drape && drape.ready) drape.draw({ k: fall, W: canvas.clientWidth, H: canvas.clientHeight, cx: s.cx, cy: canvas.clientHeight - s.cy, clothPx: s.fit * N, az: st.az, N, rep: REP, IS: 512 });
      else loom.draw(s);
    }
  }

  // ══════════ 2. AI PATTERNS: one collection, six ways to present it (click, drag, arrows, or let it play) ══════════
  const gal = $('#desen'), flow = $('.flow'), flowIn = $('.flow-in'), conType = $('.con-type'), conStyle = $('.con-style'), conBar = $('.con-bar i'), conGo = $('.con-go'), gcNow = $('.gc-now'), galStyles = $('.gal-styles'), galModes = $('.gal-modes');
  const GAL = PATS.filter(p => p.gal !== false);
  $('.gc-all').textContent = String(GAL.length).padStart(2, '0');
  flowIn.innerHTML = GAL.map((p, i) => `<figure class="fc" data-i="${i}"><div class="fc-img" data-n="${p.t}"><img src="${p.src}" alt="${p.t}" loading="${i < 3 ? 'eager' : 'lazy'}" decoding="async" draggable="false"><i class="fc-roll"></i><i class="fc-scan"></i></div><i class="fc-hook" aria-hidden="true"></i><figcaption><b>${p.t}</b><span class="mono">${p.style}</span></figcaption></figure>`).join('');
  galStyles.innerHTML = GAL.map((p, i) => `<span data-i="${i}">${p.style}</span>`).join('');
  // four ways to present the collection; scrolling walks through it, the tabs change the presentation
  const GMODES = [['sergi', 'Sergi', 0], ['yelpaze', 'Kartela yelpazesi', 1], ['vitrin', 'Vitrin askısı', 3], ['rulo', 'Top kumaş', 4]];
  galModes.innerHTML = GMODES.map(([k, n], i) => `<button data-m="${i}"><i class="gm-${k}"></i>${n}</button>`).join('');
  const FC = $$('.fc', flowIn), FS = $$('span', galStyles);
  const G = { mode: 0, a: 0, lastMode: -1, lastI: -1, lastA: -9 };
  galModes.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { G.mode = +b.dataset.m; } });
  // the visitor walks through the collection: arrows, a click on a card, a swipe or the keyboard
  G.t = 0;
  const galGo = t => { G.t = t; };
  const galNav = document.createElement('div'); galNav.className = 'gal-arw';
  galNav.innerHTML = '<button type="button" class="gn-b" data-d="-1" aria-label="Önceki desen">←</button><button type="button" class="gn-b" data-d="1" aria-label="Sonraki desen">→</button>';
  gal.querySelector('.pin').appendChild(galNav);
  galNav.addEventListener('click', e => { const b = e.target.closest('button'); if (b) galGo(G.t + +b.dataset.d); });
  $('.con-go', gal).addEventListener('click', () => galGo(G.t + 1));
  galStyles.addEventListener('click', e => { const sp = e.target.closest('span[data-i]'); if (!sp) return; const n = GAL.length, cur = ((G.t % n) + n) % n; let d = +sp.dataset.i - cur; if (d > n / 2) d -= n; if (d < -n / 2) d += n; galGo(G.t + d); });
  flow.addEventListener('click', e => { const f = e.target.closest('.fc'); if (!f) return; const n = GAL.length, cur = ((G.t % n) + n) % n; let d = +f.dataset.i - cur; if (d > n / 2) d -= n; if (d < -n / 2) d += n; galGo(G.t + d); });
  let gsx = null; flow.addEventListener('pointerdown', e => { gsx = e.clientX; });
  flow.addEventListener('pointerup', e => { if (gsx == null) return; const dx = e.clientX - gsx; gsx = null; if (Math.abs(dx) > 40) galGo(G.t + (dx < 0 ? 1 : -1)); });
  addEventListener('keydown', e => { if (!onScreen(gal) || e.target.closest('input,textarea')) return; const r = gal.getBoundingClientRect(); if (r.top > vh * .5 || r.bottom < vh * .5) return; if (e.key === 'ArrowRight') galGo(G.t + 1); if (e.key === 'ArrowLeft') galGo(G.t - 1); });
  const mixA = (A, B, w) => A.map((v, i) => v + (B[i] - v) * w);
  // per-card placement for a continuous position a: [x, y, z, rotX, rotY, rotZ, scale, clipX, roll, opacity, light]
  function place(c, j, a, cw, n) {
    let d = (((j - a) % n) + n) % n; if (d > n / 2) d -= n;
    const ad = Math.abs(d), sg = Math.sign(d) || 1, w = clamp(1 - ad);
    switch (c) {
      case 0: { // gallery wall: the piece in front faces you, the rest turn away into the dark
        const x = sg * (ad < 1 ? ad * .78 : .78 + (ad - 1) * .24) * cw;
        return [x, 0, -Math.min(ad, 4) * 190 + w * 40, 0, -clamp(d, -1, 1) * 46, 0, 1 - Math.min(ad, 4) * .05, 0, 0, clamp(3.4 - ad), 1 - .5 * clamp(ad)]; }
      case 1: { // swatch fan around one rivet; the chosen leaf slides up out of the deck
        // a real swatch book: tall leaves on one rivet; the chosen leaf slides up out of the deck along its own angle
        const ang = clamp(d, -7.5, 7.5) * 9, L = cw * .42 * w * w, r = ang * Math.PI / 180;
        return [Math.sin(r) * L, -Math.cos(r) * L + cw * .5, w * 60 - ad * 2, 0, 0, ang, 1, 0, 0, ad > 8 ? 0 : 1, .62 + .38 * w]; }
      case 3: { // shop window rail: panels hang edge-on, the chosen one turns to face you
        const off = [sg * (cw * .62 + (Math.max(ad, 1) - 1) * cw * .13), 0, -ad * 16, 0, sg * -74, 0, .8, 0, 0, clamp(6 - ad), .6];
        return mixA(off, [d * cw * .62, cw * .02, 200, 0, -d * 74, 0, .86, 0, 0, 1, 1], w); }
      case 4: { // bolts on the counter: the chosen one unrolls
        // a shelf of bolts standing side by side; the chosen one unrolls in front of them
        const off = [sg * (cw * .34 + (Math.max(ad, 1) - 1) * cw * .17), cw * .04, -30, 0, 0, 0, .92, .4, 1, clamp(5.6 - ad), .82];
        return mixA(off, [d * cw * .34, 0, 140, 0, 0, 0, .9, 0, 0, 1, 1], w); }
    }
  }
  function galFrame(p, now) {
    const n = GAL.length;
    // scroll drives the collection: each pattern gets an equal slice — the prompt types, the model draws it, the next one slides in
    const i = ((G.t % n) + n) % n, aT = G.t;
    G.a += (aT - G.a) * .14; if (Math.abs(aT - G.a) < .0005) G.a = aT;
    // the prompt types and the model draws on its own clock once a pattern is in front: it never stops half-way
    if (G.genI !== i) { G.genI = i; G.genT = now; }
    const el = (now - G.genT) / 1000, typed = clamp(el / .9), gen = clamp((el - .9) / 1.1);
    if (G.mode !== G.lastMode) { if (G.lastMode >= 0) { flow.classList.add('mswitch'); clearTimeout(G.mt); G.mt = setTimeout(() => flow.classList.remove('mswitch'), 950); } flow.dataset.mode = GMODES[G.mode][0]; $$('button', galModes).forEach((b, k) => b.classList.toggle('on', k === G.mode)); }
    if (G.mode !== G.lastMode || Math.abs(G.a - G.lastA) > .0004) {
      G.lastMode = G.mode; G.lastA = G.a;
      const cw = FC[0].offsetWidth || 400, c = GMODES[G.mode][2], on = ((Math.round(G.a) % n) + n) % n;
      FC.forEach((e2, j) => {
        const [x, y, z, rx, ry, rz, s, clipX, roll, op = 1, li = 1] = place(c, j, G.a, cw, n);
        e2.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px) rotateX(${rx}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${s.toFixed(3)})`;
        e2.style.setProperty('--clip', `${(clipX * 100).toFixed(1)}%`); e2.style.setProperty('--roll', roll); e2.style.opacity = op.toFixed(3); e2.style.setProperty('--li', li.toFixed(3));
        let d = (((j - G.a) % n) + n) % n; if (d > n / 2) d -= n;
        e2.style.zIndex = c === 1 ? 100 + Math.round(d * 2) + (j === on ? 60 : 0) : 300 - Math.round(Math.abs(d) * 10);
        e2.classList.toggle('on', j === on);
      });
      FS.forEach((s2, j) => s2.classList.toggle('on', j === on));
      galStyles.style.transform = `translateX(${(-G.a * 150).toFixed(1)}px)`;
    }
    if (G.lastI !== i) { G.lastI = i; conStyle.textContent = GAL[i].style; gcNow.textContent = String(i + 1).padStart(2, '0'); }
    FC.forEach((e2, j) => e2.style.setProperty('--g', (j === i ? gen : 1).toFixed(3)));
    const txt = GAL[i].prompt, nCh = Math.round(txt.length * typed);
    if (conType.dataset.n !== String(nCh) || conType.dataset.i !== String(i)) { conType.textContent = txt.slice(0, nCh); conType.dataset.n = nCh; conType.dataset.i = i; }
    conBar.style.transform = `scaleX(${gen.toFixed(3)})`;
    conGo.classList.toggle('busy', gen > 0 && gen < 1);
    const lab = gen > 0 && gen < 1 ? 'Üretiliyor… ' : gen >= 1 ? 'Desen hazır ' : 'Deseni Üret ';
    if (conGo.firstChild.textContent !== lab) conGo.firstChild.textContent = lab;
  }

  // ══════════ 3. REPEAT: one camera move from a tile to the bolt ══════════
  const rep = $('#raport'), r3cv = $('.r3-cv'), r3Steps = $$('.r3-steps li', rep), r3Cmp = $('.r3-cmp', rep);
  let r3 = null, r3split = .5, r3user = false, r3drag = false;
  loadImg(P('jungle', 'kimono').src).then(img => {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
    g.drawImage(img, 150, 90, 760, 760, 0, 0, 1024, 1024);      // the artwork before it was made seamless: its edges do not meet
    try { r3 = VisioRepeat3D.create(r3cv, img, c); } catch (e) { console.warn('repeat', e); }
  }).catch(() => {});
  const r3move = e => { const r = r3cv.getBoundingClientRect(); r3split = clamp((e.clientX - r.left) / r.width, .05, .95); r3user = true; };
  r3Cmp.addEventListener('pointerdown', e => { r3drag = true; r3Cmp.setPointerCapture(e.pointerId); r3move(e); });
  r3Cmp.addEventListener('pointermove', e => { if (r3drag) r3move(e); });
  r3Cmp.addEventListener('pointerup', () => { r3drag = false; });
  const RP = { sp: -1, fly: 0, t: 0 };
  function repFrame(p, now) {
    if (!r3) return;
    // the scroll position is followed with a soft lag, so every change of camera glides instead of stepping
    const dt = RP.t ? Math.min(.05, (now - RP.t) / 1000) : 0; RP.t = now;
    if (RP.sp < 0 || Math.abs(p - RP.sp) > .5) RP.sp = p; else RP.sp += (p - RP.sp) * (1 - Math.exp(-dt * 7));
    const q = RP.sp, ss = x => x * x * x * (x * (x * 6 - 15) + 10);
    const a = ss(seg(q, 0, .26)), fl = ss(seg(q, .22, .5)), off = ss(seg(q, .5, .6)) * (1 - ss(seg(q, .63, .7))), cmpK = ss(seg(q, .7, .88));
    // fly over the bolt at a speed, never jumping: the distance is integrated, not read from the clock
    RP.fly += dt * .22 * fl * (1 - cmpK);
    const orbit = ss(seg(q, .4, .7));
    const st = { t: now / 1000,
      tilt: lerp(0, 1.05, fl) * (1 - .82 * cmpK),
      yaw: lerp(0, -.55, fl) + .42 * orbit * fl - .1 * cmpK + .03 * Math.sin(now / 1600) * (1 - a),
      dist: lerp(1, 2.6, a) + .35 * fl - .25 * cmpK,
      tiles: lerp(.62, 9, a) + fl * 40,
      seam: seg(q, .14, .26) * (1 - cmpK) * .9 + off * .6,
      split: r3user ? r3split : lerp(0, .5, cmpK), off, fly: RP.fly, tile: .42, cmp: cmpK > .002 ? 1 : 0 };
    if (!r3user) r3split = st.split;
    r3.draw(st);
    rep.classList.toggle('cmp', cmpK > .02); rep.style.setProperty('--split', st.split.toFixed(3)); rep.style.setProperty('--cmpk', cmpK.toFixed(3));
    rep.style.setProperty('--fl', fl.toFixed(3));
    const step = cmpK > .5 ? 4 : off > .3 ? 3 : fl > .2 ? 2 : a > .05 ? 1 : 0;
    if (RP.step !== step) { RP.step = step; r3Steps.forEach((li, i) => li.classList.toggle('on', i === step)); }
    const n = Math.max(1, Math.round(st.tiles * st.tiles * Math.PI * .9));
    $('.r3-count').textContent = step >= 2 ? 'Kumaş topu · ek yeri yok' : n === 1 ? '1 raport' : `${n} raport`;
    $('.r3-size').textContent = step >= 2 ? '140 cm en · 50 m top' : `${Math.round(64 * Math.max(1, st.tiles * 2 - .2))} × ${Math.round(64 * Math.max(1, st.tiles * 2 - .2))} cm`;
  }

  // Turkish possessive after a numeral (kumaşın %14'ü, %20'si, %6'sı …)
  const POSS = n => { if (n % 10) return { 1: "'i", 2: "'si", 3: "'ü", 4: "'ü", 5: "'i", 6: "'sı", 7: "'si", 8: "'i", 9: "'u" }[n % 10]; if (n % 100 === 0) return "'ü"; return { 10: "'u", 20: "'si", 30: "'u", 40: "'ı", 50: "'si", 60: "'ı", 70: "'i", 80: "'i", 90: "'ı" }[n % 100]; };
  // ══════════ 4. COLOURWAY WALL ══════════
  const varS = $('#varyant'), varN = $('.var-n');
  const VPAL = [
    ['Orijinal', null], ['Gece & Kehribar', ['#0f1424', '#22304f', '#3f5b8a', '#c98a35', '#e8c07a', '#f6ead2']], ['Adaçayı & Pudra', ['#2c3a33', '#56705f', '#8ea68f', '#d6a59c', '#ecccc3', '#f7efe8']],
    ['Kiremit & Hardal', ['#3a160d', '#6e2b18', '#b5532f', '#c9a13b', '#e8cf86', '#f6ecd6']], ['Kobalt & Kar', ['#0b1638', '#1b3886', '#2d58c4', '#8aa7e6', '#cfdcf6', '#fbfbf8']],
    ['Zümrüt & Fildişi', ['#06231b', '#0f4a39', '#1f6b52', '#93b59e', '#dfe7d6', '#f8f4ea']], ['Fuşya & Turuncu', ['#2a0a1e', '#6b1640', '#c2417a', '#f08a3c', '#f7c38f', '#fdf0e2']],
    ['Lavanta & Gümüş', ['#26213a', '#4a4070', '#8c7fb8', '#b9bbbe', '#dcd8ea', '#f6f5f9']], ['Toprak & Keten', ['#2a1d14', '#4f3424', '#7a5136', '#b59472', '#dccbb1', '#f4ede1']],
    ['Petrol & Mercan', ['#0a2326', '#14454b', '#1f6b73', '#ee7d63', '#f6b8a6', '#fbeee8']], ['Gece Siyahı', ['#09090b', '#17171b', '#2b2b31', '#5d5e66', '#a3a4ab', '#e9e9ec']],
    ['Safran & Patlıcan', ['#21101f', '#4a2b47', '#7d4a74', '#e2a33b', '#f3d28b', '#fbf3df']], ['Buz & Lacivert', ['#0e1730', '#1e2a4a', '#4a6488', '#9fbcd8', '#d5e4f1', '#f7fbfe']],
    ['Zeytin & Krem', ['#1f1f10', '#3f3d1d', '#6e6a3a', '#a9a46b', '#ddd6ac', '#f7f3e2']], ['Bordo & Pembe', ['#22070d', '#4c1421', '#6b2234', '#c27084', '#ebc1c9', '#fbeef0']],
    ['Neon Gece', ['#070b1a', '#121b45', '#27bef1', '#8b5cff', '#f0d9ff', '#ffffff']]
  ].map(([n, p]) => [n, p && p.map(hex2)]);
  // ══ one pattern, its palette swapped channel by channel: the drawing never changes, only the colours do ══
  let varM = null; const VS = 560;
  const v2cv = $('.v2-cv'), v2g = v2cv.getContext('2d'), v2im = v2g.createImageData(VS, VS), v2ch = $('.v2-ch'), v2book = $('.v2-book'), v2grid = $('.v2-grid'), v2name = $('.v2-name'), v2i = $('.v2-i');
  let v2sig = '', v2last = -1, v2jump = null;
  v2book.innerHTML = VPAL.map(([n], i) => `<button data-i="${i}"><span class="bk-p"></span><b>${n}</b></button>`).join('');
  loadImg(P('ikat').src).then(img => {
    try { varM = ratioMap(img, 6, VS); } catch (e) { return; }
    VPAL[0][1] = varM.q.pal.map(c => c.slice());
    $$('button', v2book).forEach((b, i) => { b.querySelector('.bk-p').innerHTML = VPAL[i][1].map(c => `<i style="background:${toHex(c)}"></i>`).join(''); });
    v2ch.innerHTML = varM.q.pal.map((c, i) => `<div class="v2-c"><i></i><span><b>Kanal ${i + 1}</b><small class="mono"></small></span><em class="mono">%${(varM.q.cover[i] * 100).toFixed(0)}</em></div>`).join('');
    // the overview at the end: all sixteen, made from the same channels
    const c = document.createElement('canvas'); c.width = c.height = 200; const g = c.getContext('2d'), im = g.createImageData(200, 200);
    const small = ratioMap(img, 6, 200); small.q.pal = varM.q.pal;
    v2grid.innerHTML = VPAL.map(([n], i) => `<figure><canvas width="200" height="200"></canvas><figcaption class="mono">${n}</figcaption></figure>`).join('');
    $$('canvas', v2grid).forEach((cv, i) => { recolour(small, VPAL[i][1], im); cv.getContext('2d').putImageData(im, 0, 0); });
  }).catch(() => {});
  v2book.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; VCAuto.seek(varS, .04 + (i + .6) / (VPAL.length - 1) * .82); });
  function varFrame(p) {
    if (!varM) return;
    const n = VPAL.length, T = clamp(seg(p, .04, .86)) * (n - 1), ti = Math.min(n - 1, Math.floor(T)), tf = T - ti, tj = Math.min(n - 1, ti + 1);
    // channels change one after another (light to dark), each with its own short tween — you see the same drawing re-inked
    const pal = varM.q.pal.map((_, c) => { const k = ti === tj ? 0 : smooth(clamp((tf - .35 - c * .07) / .22)); return VPAL[ti][1][c].map((v, j) => lerp(v, VPAL[tj][1][c][j], k)); });
    const sig = pal.map(c => c.map(v => v | 0).join(',')).join(';');
    if (sig !== v2sig) { v2sig = sig; recolour(varM, pal, v2im); v2g.putImageData(v2im, 0, 0);
      $$('.v2-c', v2ch).forEach((el, c) => { el.querySelector('i').style.background = toHex(pal[c]); el.querySelector('small').textContent = kartelaName(pal[c]); }); }
    const now = tf > .6 ? tj : ti;
    if (now !== v2last) { v2last = now; v2name.textContent = VPAL[now][0]; v2i.textContent = `${String(now + 1).padStart(2, '0')} / ${n}`; varN.textContent = now + 1;
      $$('button', v2book).forEach((b, i) => b.classList.toggle('on', i === now));
      const on = v2book.children[now]; if (on) v2book.style.setProperty('--y', `${-Math.max(0, on.offsetTop - v2book.clientHeight * .4)}px`); }
    varS.style.setProperty('--grid', smooth(seg(p, .88, .98)).toFixed(3));
    varS.classList.toggle('busy', tf > .35 && tf < .85 && ti !== tj);
  }

  // ══════════ 5. COLOUR SEPARATION: the print, exploded into its screens, seen from an angle ══════════
  const sep = $('#ayrim'), rig = $('.rp-rig'), leg = $('.rp-leg'), rpModes = $('.rp-modes');
  let layers = [], off = new Set(), hot = -1, rpMode = 0, rpModeAt = -1, rpLast = '';
  loadImg(P('wax').src).then(img => {
    const k = 7, q = VisioLoom.quantize(img, k, 400), n = q.size, order = q.cover.map((c, i) => i).sort((a, b) => q.cover[b] - q.cover[a]);
    const L = c => (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) / 255, darkest = q.pal.indexOf(q.pal.slice().sort((a, b) => L(a) - L(b))[0]);
    let motif = 0;
    layers = order.map((kk, li) => {
      const cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d'), im = g.createImageData(n, n), d = im.data, c = q.pal[kk];
      for (let i = 0; i < n * n; i++) if (q.idx[i] === kk) { d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; }
      g.putImageData(im, 0, 0);
      return { cv, c, name: li === 0 ? 'Zemin' : kk === darkest ? 'Kontur' : `Motif ${++motif}`, cover: q.cover[kk] };
    });
    rig.innerHTML = `<div class="rp-ly base"><i></i></div>` + layers.map((l, i) => `<div class="rp-ly" data-i="${i}" style="--c:${toHex(l.c)}"><span class="rp-reg a"></span><span class="rp-reg b"></span><b class="rp-tag mono">${String(i + 1).padStart(2, '0')} · ${l.name}</b></div>`).join('');
    $$('.rp-ly[data-i]', rig).forEach((el, i) => el.prepend(layers[i].cv));
    leg.innerHTML = layers.map((l, i) => `<li data-i="${i}" style="--c:${toHex(l.c)}"><i></i><span><b>Şablon ${i + 1} · ${l.name}</b><small class="mono">${toHex(l.c)} · ${kartelaName(l.c)}</small></span><em class="mono">%${(l.cover * 100).toFixed(1)}</em></li>`).join('');
    $('.sep-count').textContent = layers.length; $('.sep-ink').textContent = layers.reduce((a, l) => a + l.cover * (1 - L(l.c)) * 24, 0).toFixed(1).replace('.', ',');
  }).catch(() => {});
  leg.addEventListener('click', e => { const li = e.target.closest('li'); if (!li) return; const i = +li.dataset.i; off.has(i) ? off.delete(i) : off.add(i); li.classList.toggle('off', off.has(i)); });
  leg.addEventListener('pointerover', e => { const li = e.target.closest('li'); hot = li ? +li.dataset.i : -1; });
  leg.addEventListener('pointerleave', () => { hot = -1; });
  rpModes.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; rpMode = +b.dataset.m; rpModeAt = prog(sep); $$('button', rpModes).forEach(x => x.classList.toggle('on', x === b)); });
  function sepFrame(p) {
    if (!layers.length) return;
    if (rpModeAt >= 0 && Math.abs(p - rpModeAt) > .18) { rpModeAt = -1; rpMode = 0; $$('button', rpModes).forEach((x, i) => x.classList.toggle('on', i === 0)); }
    const n = layers.length, S = rig.offsetWidth || 400;
    // scroll: top view of the finished print → the camera tips to an angle → the screens lift off one by one → they settle back: printed
    const tip = smooth(seg(p, 0, .16)), open = seg(p, .14, .62), close = smooth(seg(p, .82, .96)), orbit = seg(p, .5, .9);
    let rx = 56 * tip * (1 - .65 * close), rz = -36 * tip + 14 * orbit * (1 - close) + 36 * tip * close * .6, gap = S * .095;
    const side = rpMode === 1, comp = rpMode === 2;
    if (comp) { rx = 0; rz = 0; }
    rig.style.transform = side ? 'rotateX(48deg) rotateZ(-28deg)' : `rotateX(${rx.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
    const shown = [];
    $$('.rp-ly[data-i]', rig).forEach((el, i) => {
      const lift = comp ? 0 : side ? 0 : smooth(clamp(open * (n + 1.5) - i)) * (1 - close);
      const z = (i + 1) * (side ? 0 : 2) + lift * gap * (i + 1) * .9;
      const sx = side ? ((i % 4) - 1.5) * S * .55 : 0, sy = side ? (Math.floor(i / 4) - .5) * S * .62 : 0;
      el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,${z.toFixed(1)}px) scale(${side ? .5 : 1})`;
      el.classList.toggle('off', off.has(i)); el.classList.toggle('dim', hot >= 0 && hot !== i); el.classList.toggle('lift', lift > .5 || side);
      if (lift > .5) shown.push(i);
    });
    $$('li', leg).forEach((li, i) => { li.classList.toggle('on', shown.includes(i) || side); li.classList.toggle('hot', hot === i); });
    sep.classList.toggle('printed', close > .9 && !side); sep.classList.toggle('side', side);
  }

  // ══════════ 6. COLOUR KITCHEN: drop a card colour into a channel jar (or onto the cloth) and watch the dye spread ══════════
  (() => {
    const sec = $('#mutfak'), cv = $('.kk-cv'), g = cv.getContext('2d'), fx = $('.kk-fx'), jarsEl = $('.kk-jars'), chipsEl = $('.kk-chips'), read = $('.kk-read span'), readI = $('.kk-read i'), sayEl = $('.kk-say');
    const S = cv.width, K = 6;
    let m = null, base = null, cur = null, shown = null, sel = -1, demo = { on: false, done: false }, userAt = 0;
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
    const prevC = mk(), nextC = mk(), maskC = mk(), mg = maskC.getContext('2d');
    const im = g.createImageData(S, S);
    const paint = (pal, c) => { recolour(m, pal, im); c.getContext('2d').putImageData(im, 0, 0); };
    loadImg(P('kimono').src).then(img => {
      const t = document.createElement('canvas'); t.width = t.height = S; const tg = t.getContext('2d'); tg.imageSmoothingQuality = 'high';
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) tg.drawImage(img, x * S / 2, y * S / 2, S / 2, S / 2);
      m = ratioMap(t, K, S); base = m.q.pal.map(c => c.slice()); cur = base.map(c => c.slice());
      paint(cur, prevC); g.drawImage(prevC, 0, 0); buildJars();
    }).catch(() => {});
    // jars: one per channel, the liquid level is the channel's share of the cloth
    function buildJars() {
      jarsEl.innerHTML = cur.map((c, i) => `<button class="jar" data-i="${i}" style="--c:${toHex(c)};--lv:${(.28 + m.q.cover[i] * 2.2).toFixed(3)}"><span class="jar-g"><i class="jar-l"></i><i class="jar-s"></i></span><b>Kanal ${i + 1}</b><small class="mono">${kartelaName(c)}</small><em class="mono">%${(m.q.cover[i] * 100).toFixed(0)}</em></button>`).join('');
    }
    const JARS = () => $$('.jar', jarsEl);
    function jarSet(i, c) { const j = JARS()[i]; if (!j) return; j.style.setProperty('--c', toHex(c)); j.querySelector('small').textContent = kartelaName(c); j.classList.remove('pour'); void j.offsetWidth; j.classList.add('pour'); }
    chipsEl.innerHTML = KARTELA.map((k, i) => `<button class="chip" data-k="${i}" style="--c:${k.h}" title="${k.n} ${k.h}"><i></i><span>${k.n}</span><small class="mono">${k.h}</small></button>`).join('');
    const say = t => { sayEl.textContent = t; sayEl.classList.remove('on'); void sayEl.offsetWidth; sayEl.classList.add('on'); };
    // a point of the cloth that belongs to channel c, near the middle
    function pointOf(c) { let best = null, bd = 1e9; for (let k = 0; k < 900; k++) { const x = (Math.random() * .7 + .15) * S | 0, y = (Math.random() * .7 + .15) * S | 0; if (m.q.idx[y * S + x] === c) { const d = Math.hypot(x - S / 2, y - S / 2); if (d < bd) { bd = d; best = [x, y]; } } } return best || [S / 2, S / 2]; }
    // the dye: new colours are painted into nextC and revealed through a growing, wobbly blot with a soft wet edge
    // one spread at a time; a new one first settles the one in progress, so nothing ever queues up or stutters
    let sp = null, running = false;
    function dye(c, col, px, py, delay = 0, pal) {
      const to = pal ? pal.map(v => v.slice()) : cur.map(v => v.slice()); if (!pal) to[c] = col.slice(); cur = to;
      if (sp) { prevC.getContext('2d').drawImage(sp.cv, 0, 0); g.drawImage(prevC, 0, 0); }
      const cvN = mk(); paint(to, cvN);
      sp = { cv: cvN, x: px, y: py, t0: performance.now() + delay, seed: Math.random() * 9, col: toHex(pal ? to[0] : col), dur: pal ? 1500 : 1100 };
      if (!running) { running = true; requestAnimationFrame(tick); }
    }
    function tick(now) {
      if (!sp) { running = false; return; }
      const k = clamp((now - sp.t0) / sp.dur);
      if (k <= 0) { requestAnimationFrame(tick); return; }
      const R = S * 1.5 * (1 - Math.pow(1 - k, 2.4));
      mg.clearRect(0, 0, S, S); mg.globalCompositeOperation = 'source-over'; mg.drawImage(sp.cv, 0, 0);
      mg.globalCompositeOperation = 'destination-in'; mg.beginPath();
      for (let a = 0; a <= 64; a++) { const th = a / 64 * Math.PI * 2, w = 1 + .12 * Math.sin(th * 5 + sp.seed) + .07 * Math.sin(th * 11 - sp.seed * 2) * (1 - k), r = R * w; const x = sp.x + Math.cos(th) * r, y = sp.y + Math.sin(th) * r; a ? mg.lineTo(x, y) : mg.moveTo(x, y); }
      mg.fillStyle = '#000'; mg.fill();
      g.drawImage(prevC, 0, 0); g.drawImage(maskC, 0, 0);
      if (k < 1) { g.save(); g.globalAlpha = .16 * (1 - k); g.strokeStyle = sp.col; g.lineWidth = 12; g.beginPath(); g.arc(sp.x, sp.y, R * .98, 0, 7); g.stroke(); g.restore(); }
      if (k >= 1) { prevC.getContext('2d').drawImage(sp.cv, 0, 0); sp = null; }
      requestAnimationFrame(tick);
    }
    // the drop: falls from where the colour came from onto the cloth, then a splash ring
    function drop(fromEl, c, col, at, delay = 0, dropOnly = false) {
      const cr = cv.getBoundingClientRect(), [px, py] = at || pointOf(c), tx = cr.left + px / S * cr.width, ty = cr.top + py / S * cr.height;
      const fr = fromEl ? fromEl.getBoundingClientRect() : { left: tx, top: ty - 200, width: 0, height: 0 };
      const d = document.createElement('i'); d.className = 'kk-drop'; d.style.setProperty('--c', toHex(col)); document.body.append(d);
      const sx = fr.left + fr.width / 2, sy = fr.top + fr.height / 2;
      d.animate([{ transform: `translate(${sx}px,${sy}px) scale(.6)`, opacity: 0 }, { transform: `translate(${sx}px,${sy - 40}px) scale(1)`, opacity: 1, offset: .25 }, { transform: `translate(${tx}px,${ty}px) scale(1,1.25)`, opacity: 1 }],
        { duration: 650, delay, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' }).onfinish = () => {
        d.remove(); const sp = document.createElement('i'); sp.className = 'kk-splash'; sp.style.setProperty('--c', toHex(col)); sp.style.left = (px / S * 100) + '%'; sp.style.top = (py / S * 100) + '%'; fx.append(sp); setTimeout(() => sp.remove(), 900);
      };
      if (!dropOnly) { dye(c, col, px, py, delay + 620); jarSet(c, col); } else jarSet(c, col);
    }
    // ── hand: drag a chip, hover shows the target, release to pour ──
    let drag = null;
    chipsEl.addEventListener('pointerdown', e => {
      const b = e.target.closest('.chip'); if (!b || !m) return; e.preventDefault(); stopDemo();
      const k = KARTELA[+b.dataset.k], gh = document.createElement('i'); gh.className = 'kk-ghost'; gh.style.setProperty('--c', k.h); document.body.append(gh);
      drag = { k, b, gh, x0: e.clientX, y0: e.clientY, moved: false }; moveGhost(e);
    });
    function target(x, y) {
      const el = document.elementFromPoint(x, y); if (!el) return null;
      const j = el.closest('.jar'); if (j) return { jar: +j.dataset.i };
      if (el === cv) { const r = cv.getBoundingClientRect(), px = (x - r.left) / r.width * S | 0, py = (y - r.top) / r.height * S | 0; return { jar: m.q.idx[clamp(py, 0, S - 1) * S + clamp(px, 0, S - 1)], at: [px, py] }; }
      return null;
    }
    function moveGhost(e) { drag.gh.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; const t = target(e.clientX, e.clientY); JARS().forEach((j, i) => j.classList.toggle('over', !!t && t.jar === i)); sec.classList.toggle('dragging', true); if (t && t.at) hoverRead(t.jar); }
    addEventListener('pointermove', e => { if (!drag) return; if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) drag.moved = true; moveGhost(e); });
    addEventListener('pointerup', e => {
      if (!drag) return; const d = drag; drag = null; d.gh.remove(); sec.classList.remove('dragging'); JARS().forEach(j => j.classList.remove('over'));
      if (!d.moved) { // a click: pour into the selected jar (or the first one)
        const i = sel >= 0 ? sel : 0; drop(d.b, i, d.k.c); say(`Kanal ${i + 1} → ${d.k.n}`); return; }
      const t = target(e.clientX, e.clientY); if (!t) return;
      drop(d.b, t.jar, d.k.c, t.at); say(`Kanal ${t.jar + 1} → ${d.k.n}`); userAt = performance.now();
    });
    jarsEl.addEventListener('click', e => { const j = e.target.closest('.jar'); if (!j) return; stopDemo(); sel = +j.dataset.i; JARS().forEach(x => x.classList.toggle('sel', x === j)); say(`Kanal ${sel + 1} seçildi · bir kartela rengine tıklayın`); });
    // reading the cloth
    function hoverRead(ch) { readI.style.background = toHex(cur[ch]); read.textContent = `Kanal ${ch + 1} · ${kartelaName(cur[ch])} · ${toHex(cur[ch])} · kumaşın %${(m.q.cover[ch] * 100).toFixed(0)}${POSS(Math.round(m.q.cover[ch] * 100))}`; JARS().forEach((j, i) => j.classList.toggle('hov', i === ch)); }
    cv.addEventListener('pointermove', e => { if (!m || drag) return; const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * S | 0, py = (e.clientY - r.top) / r.height * S | 0; hoverRead(m.q.idx[clamp(py, 0, S - 1) * S + clamp(px, 0, S - 1)]); });
    cv.addEventListener('pointerleave', () => JARS().forEach(j => j.classList.remove('hov')));
    cv.addEventListener('click', e => { if (!m) return; const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * S | 0, py = (e.clientY - r.top) / r.height * S | 0; sel = m.q.idx[py * S + px]; JARS().forEach((x, i) => x.classList.toggle('sel', i === sel)); say(`Kanal ${sel + 1} seçildi · bir kartela rengine tıklayın`); stopDemo(); });
    // the chef's suggestions recolour every channel, one drop after another
    const rgb2hsl = ([r, g2, b]) => { r /= 255; g2 /= 255; b /= 255; const mx = Math.max(r, g2, b), mn = Math.min(r, g2, b), l = (mx + mn) / 2; let h = 0, s2 = 0; if (mx !== mn) { const d = mx - mn; s2 = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g2 - b) / d + (g2 < b ? 6 : 0) : mx === g2 ? (b - r) / d + 2 : (r - g2) / d + 4; h /= 6; } return [h, s2, l]; };
    const hsl2rgb = ([h, s2, l]) => { const f = n => { const k = (n + h * 12) % 12, a = s2 * Math.min(l, 1 - l); return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; };
    function chef(kind) {
      const H = base.map(rgb2hsl);
      return H.map(([h, s2, l], i) => {
        if (kind === 'pastel') return hsl2rgb([h, Math.min(.45, s2 * .7), .55 + l * .4]);
        if (kind === 'gece') return hsl2rgb([(.62 + (h - .5) * .15 + 1) % 1, Math.min(.6, s2 * .9 + .1), .08 + l * .62]);
        const off = kind === 'comp' ? (i % 2 ? .5 : 0) : kind === 'ana' ? [-.08, 0, .08][i % 3] : [0, 1 / 3, 2 / 3][i % 3];
        return hsl2rgb([(h + .5 + off + 1) % 1, Math.min(.75, s2 * 1.1 + .05), l]);
      });
    }
    $('.kk-chef').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !m) return; stopDemo(); const pal = chef(b.dataset.h); $$('button', b.parentNode).forEach(x => x.classList.toggle('on', x === b)); pal.forEach((c, i) => drop(JARS()[i], i, c, null, i * 50, true)); dye(0, null, S / 2, S / 2, 560, pal); say(`Şefin önerisi: ${b.textContent}`); });
    $('.kk-reset').addEventListener('click', () => { if (!m) return; stopDemo(); $$('.kk-chef button').forEach(x => x.classList.remove('on')); base.forEach((c, i) => drop(JARS()[i], i, c, null, i * 50, true)); dye(0, null, S / 2, S / 2, 560, base); say('Orijinal tarife dönüldü'); });
    // the first time you arrive, the kitchen shows itself: three colours fly off the shelf into the jars
    function stopDemo() { demo.on = false; sec.classList.remove('demo'); }
    async function runDemo() {
      if (demo.done || !m) return; demo.done = true; demo.on = true; sec.classList.add('demo');
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const moves = [[1, 'Kiremit'], [4, 'Zeytin'], [0, 'Gece mavisi']];
      for (const [ch, name] of moves) {
        if (!demo.on) return;
        const ki = Math.max(0, KARTELA.findIndex(k => k.n === name)), chip = chipsEl.children[ki] || chipsEl.children[(ch * 3) % chipsEl.children.length], k = KARTELA[+chip.dataset.k];
        chip.classList.add('lift'); say(`Kanal ${ch + 1} → ${k.n}`);
        const j = JARS()[ch]; j.classList.add('over');
        // the chip's colour flies into the jar, then drips onto the cloth
        const gh = document.createElement('i'); gh.className = 'kk-ghost'; gh.style.setProperty('--c', k.h); document.body.append(gh);
        const a = chip.getBoundingClientRect(), b = j.getBoundingClientRect();
        await gh.animate([{ transform: `translate(${a.left + a.width / 2}px,${a.top + a.height / 2}px)` }, { transform: `translate(${(a.left + b.left) / 2 + 40}px,${Math.min(a.top, b.top) - 60}px)`, offset: .5 }, { transform: `translate(${b.left + b.width / 2}px,${b.top + b.height / 2}px)` }], { duration: 900, easing: 'cubic-bezier(.4,0,.2,1)' }).finished;
        gh.remove(); chip.classList.remove('lift'); j.classList.remove('over'); if (!demo.on) return;
        drop(j, ch, k.c); await sleep(2100);
      }
      if (demo.on) { stopDemo(); say('Sıra sizde: bir rengi tutup kavanoza ya da kumaşa bırakın'); sec.classList.add('yours'); }
    }
    new IntersectionObserver(es => { if (es[0].isIntersecting) setTimeout(runDemo, 700); }, { threshold: .45 }).observe($('.kk-bench'));
  })();

  // ══════════ 7. ARCHIVE RESCUE: a scanner light passes over the old print three times; each pass leaves a better print behind ══════════
  const up = $('#netlik'), upCv = $('.u2-cv'), ug = upCv.getContext('2d'), uBar = $('.u2-bar'), uBarT = $('.u2-bar span'), uPx = $('.u2-px'), uSteps = $('.u2-steps'), uLoupe = $('.u2-loupe'), ulg = uLoupe.querySelector('canvas').getContext('2d'), uProof = $$('.u2-proof canvas');
  const STG = [['Eski arşiv taraması', '150 px · sararmış · JPEG gürültüsü · toz'], ['Desen Temizleyici', 'Toz, leke ve sıkıştırma izi temizlendi', '90 nokta toz · 6 leke'], ['Vektör Stüdyosu', 'Düz renk alanları, SVG\'ye hazır', '9 renk · ölçeklenebilir'], ['8x Süper çözünürlük', 'Baskı boyutuna büyütüldü', '6400 × 6400 px · 64 cm']];
  uSteps.innerHTML = STG.slice(1).map(([n, d, k], i) => `<li><b class="mono">${String(i + 1).padStart(2, '0')}</b><span><strong>${n}</strong><small>${d}</small></span><em class="mono">${k}</em><i></i></li>`).join('');
  const uLi = $$('li', uSteps);
  let UP = null, uMouse = null, uProofDone = false;
  loadImg(P('peacock').src2 || P('peacock').src).then(async img => {
    const mk = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
    const a0 = mk(150), ag = a0.getContext('2d'); ag.drawImage(img, 0, 0, 150, 150);
    ag.globalCompositeOperation = 'multiply'; ag.fillStyle = 'rgb(236,214,170)'; ag.fillRect(0, 0, 150, 150); ag.globalCompositeOperation = 'source-over';
    let rnd = 3; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { ag.fillStyle = `rgba(${R() < .5 ? '250,245,230' : '30,25,20'},${.4 + R() * .5})`; ag.beginPath(); ag.arc(R() * 150, R() * 150, R() * 1.4 + .3, 0, 7); ag.fill(); }
    ag.strokeStyle = 'rgba(250,245,235,.5)'; ag.lineWidth = .6; for (let i = 0; i < 6; i++) { ag.beginPath(); const x = R() * 150, y = R() * 150; ag.moveTo(x, y); ag.bezierCurveTo(x + R() * 20, y + R() * 10, x - R() * 10, y + R() * 20, x + R() * 14, y + R() * 26); ag.stroke(); }
    const A = await loadImg(a0.toDataURL('image/jpeg', .22));
    const B = mk(320); B.getContext('2d').drawImage(img, 0, 0, 320, 320);
    const q = VisioLoom.quantize(img, 9, 512), C = mk(512), cg = C.getContext('2d'), im = cg.createImageData(512, 512);
    for (let i = 0; i < 512 * 512; i++) { const c = q.pal[q.idx[i]]; im.data[i * 4] = c[0]; im.data[i * 4 + 1] = c[1]; im.data[i * 4 + 2] = c[2]; im.data[i * 4 + 3] = 255; }
    cg.putImageData(im, 0, 0);
    UP = [A, B, C, img]; try { ug.drawImage(img, 0, 0, 1, 1); ug.drawImage(C, 0, 0, 1, 1); } catch (e) {}
  }).catch(() => {});
  upCv.addEventListener('pointermove', e => { const r = upCv.getBoundingClientRect(); uMouse = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; });
  upCv.addEventListener('pointerleave', () => { uMouse = null; });
  const FX = .37, FY = .44, PX = [150, 320, 512, 6400];
  function upFrame(p) {
    const dpr = Math.min(devicePixelRatio || 1, window.VC_DPR || 2), W = upCv.clientWidth, H = upCv.clientHeight;
    if (upCv.width !== Math.round(W * dpr)) { upCv.width = Math.round(W * dpr); upCv.height = Math.round(H * dpr); }
    if (!UP) return;
    const sc = seg(p, .02, .84) * 3, si = Math.min(2, Math.floor(sc)), sf = sc - si, scan = smooth(seg(sf, .08, .9));
    const z = lerp(1, 2.1, ease(seg(p, 0, 1))), sw = 1 / z, sx = clamp(FX - sw / 2, 0, 1 - sw), sy = clamp(FY - sw / 2, 0, 1 - sw);
    ug.setTransform(dpr, 0, 0, dpr, 0, 0);
    const draw = (img, y0, y1) => { const n = img.naturalWidth || img.width; ug.save(); ug.beginPath(); ug.rect(0, y0 * H, W, (y1 - y0) * H); ug.clip(); ug.imageSmoothingEnabled = img !== UP[2] && img !== UP[0]; ug.imageSmoothingQuality = 'high'; ug.drawImage(img, sx * n, sy * n, sw * n, sw * n, 0, 0, W, H); ug.restore(); };
    // above the light: the new print; below it: what the pass has not reached yet
    draw(UP[si + 1], 0, scan); draw(UP[si], scan, 1);
    const live = scan > .001 && scan < .999;
    uBar.style.transform = `translateY(${(scan * H).toFixed(1)}px)`; uBar.style.opacity = live ? 1 : 0;
    uBarT.textContent = `${String(si + 1).padStart(2, '0')} · ${STG[si + 1][0]}`;
    uPx.textContent = `${scan > .5 ? PX[si + 1] : PX[si]} px${si === 2 && scan > .5 ? ' · 64 cm @ 254 DPI' : ''}`;
    uLi.forEach((li, i) => { li.classList.toggle('on', i === si && scan < 1 || i === si && si === 2); li.classList.toggle('done', i < si || (i === si && scan >= 1)); li.style.setProperty('--k', (i < si ? 1 : i === si ? scan : 0).toFixed(3)); });
    // the loupe: under your pointer, the old scan as it came out of the drawer
    if (uMouse) {
      const r = 110, mx = uMouse[0], my = uMouse[1], n = UP[0].naturalWidth || UP[0].width, u = sx + mx * sw, v = sy + my * sw, span = sw * .28;
      ulg.imageSmoothingEnabled = false; ulg.clearRect(0, 0, 220, 220); ulg.drawImage(UP[0], (u - span / 2) * n, (v - span / 2) * n, span * n, span * n, 0, 0, 220, 220);
      uLoupe.style.transform = `translate(${(mx * W - r).toFixed(1)}px, ${(my * H - r).toFixed(1)}px)`; uLoupe.classList.add('on');
    } else uLoupe.classList.remove('on');
    // the proof at the end: the same square centimetre, before and after
    const pr = smooth(seg(p, .86, .97)); up.style.setProperty('--proof', pr.toFixed(3));
    if (pr > 0 && !uProofDone) { uProofDone = true; [UP[0], UP[3]].forEach((img, k) => { const g2 = uProof[k].getContext('2d'), n = img.naturalWidth || img.width, s2 = .09; g2.imageSmoothingEnabled = k === 1; g2.imageSmoothingQuality = 'high'; g2.drawImage(img, (FX - s2 / 2) * n, (FY - s2 / 2) * n, s2 * n, s2 * n, 0, 0, 200, 200); }); }
  }

  // ══════════ 8. RACK ══════════
  try { VisioRack.create($('.rack-stage')); } catch (e) { console.warn('rack', e); }

  // ══════════ 2b. SIMILAR & MULTI-REFERENCE: upload → scan → generate, told twice ══════════
  const mref = $('#benzer'), bzA = $('.bz-a', mref), bzB = $('.bz-b', mref), bzSteps = $$('.bz-steps li', mref);
  function bzAct(el, c) {
    const up = smooth(seg(c, 0, .14)), scan = seg(c, .14, .38), set = smooth(seg(c, .38, .48));
    el.style.setProperty('--up', up.toFixed(3)); el.style.setProperty('--scan', scan.toFixed(3)); el.style.setProperty('--set', set.toFixed(3));
    const ch = $$('.bz-chips li', el); ch.forEach((li, i) => li.classList.toggle('on', scan > (i + .6) / (ch.length + .4)));
    $$('.bz-res figure', el).forEach((f, i) => { f.style.setProperty('--g', smooth(seg(c, .48 + i * .075, .62 + i * .075)).toFixed(3)); });
    return c < .14 ? 0 : c < .46 ? 1 : 2;
  }
  $('.bz-mode', mref).addEventListener('click', e => { const b = e.target.closest('button'); if (b) VCAuto.seek(mref, b.classList.contains('mb') ? .5 : 0); });
  function mrefFrame(p) {
    const ca = seg(p, 0, .48), cb = seg(p, .52, 1), inB = p >= .5;
    bzA.style.opacity = (1 - smooth(seg(p, .46, .52))).toFixed(3); bzB.style.opacity = smooth(seg(p, .48, .54)).toFixed(3);
    bzA.style.visibility = p < .53 ? 'visible' : 'hidden'; bzB.style.visibility = p > .47 ? 'visible' : 'hidden';
    const sa = bzAct(bzA, ca), sb = bzAct(bzB, cb), st = inB ? sb : sa;
    mref.classList.toggle('b', inB);
    bzSteps.forEach((li, i) => { li.classList.toggle('on', i === st); li.classList.toggle('done', i < st); });
  }

  // ══════════ 4b. VARIANT EDITOR + LIVE 3D ══════════
  let ed = null;
  const live3d = $('#canli');
  new IntersectionObserver(es => { if (es[0].isIntersecting && !ed && window.VisioEditor3D) { try { ed = VisioEditor3D.create($('.ed'), { pats: ['bauhaus', 'shibori', 'leopard', 'paisley', 'jungle'].map(k => P(k)), kartela: KARTELA, recolour, ratioMap, toHex, kartelaName }); } catch (e) { console.warn('editor', e); } } }, { rootMargin: '120% 0px' }).observe(live3d);

  // ══════════ 8b. FABRIC STUDIO ══════════
  let fab = null;
  const fabS = $('#kumas');
  // the real fabric engine, embedded; it is loaded only when the section comes near
  { const fr = $('.fb-frame'); if (fr) new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { fr.src = fr.dataset.src; o.disconnect(); } }, { rootMargin: '80% 0px' }).observe(fr); }

  // ══════════ 9. LOOKBOOK ══════════
  const look = $('#manken'), lkTrack = $('.lk-track'), lkF = $('.lk-f');
  const LOOK = [
    ['m_ottoman_elbise', 'k', 'Kolsuz midi elbise', 'ottoman'], ['m_jungle_gomlek', 'e', 'Kısa kollu resort gömlek', 'jungle'], ['m_peacock_bluz', 'k', 'İpek saten fiyonklu bluz', 'peacock'],
    ['m_paisley_gomlek', 'e', 'Uzun kollu klasik gömlek', 'paisley'], ['m_liberty_maxi', 'k', 'Kat kat maxi elbise', 'liberty'], ['m_kimono_ceket', 'e', 'Oversize kimono ceket', 'kimono'],
    ['m_leopard_slip', 'k', 'İpek slip elbise', 'leopard'], ['m_ebru_trenc', 'k', 'Kemerli trençkot', 'ebru'], ['m_bauhaus_tisort', 'e', 'Oversize tişört', 'bauhaus']
  ];
  lkTrack.innerHTML = `<article class="lk-intro"><p class="mono">Nasıl üretildi</p><div class="lk-flow"><span><img src="${P('ottoman').src}" alt=""><b>Kaynak desen</b></span><i>+</i><span class="lk-mq"><svg viewBox="0 0 40 80"><circle cx="20" cy="9" r="7"/><path d="M11 20h18l4 26-6 2-1 30h-12l-1-30-6-2z"/></svg><b>Hedef manken</b></span><i>→</i><span><img src="visuals/manken/f_ottoman_elbise.webp" alt=""><b>Giydirilmiş ürün</b></span></div><p>AI Asistan Stüdyosu'nda “Desen Üret → Mankene Giydir” akışı: deseni seçin, mankeni ve kıyafeti tarif edin; desen gerçek ölçeğiyle kumaşa oturur.</p></article>` +
    LOOK.map(([f, g, n, pk], i) => `<figure class="lk-card" data-g="${g}" style="--i:${i}"><div class="lk-img"><img src="visuals/manken/${f.replace('m_', 'f_')}.webp" alt="${g === 'k' ? 'Kadın' : 'Erkek'} manken: ${n}, ${P(pk).t} deseni" loading="lazy" decoding="async"><span class="lk-sw" style="background-image:url(${P(pk).src})"></span></div><figcaption><span class="mono">${g === 'k' ? 'Kadın' : 'Erkek'} · ${String(i + 1).padStart(2, '0')}</span><b>${n}</b><small>${P(pk).t} · ${P(pk).style}</small></figcaption></figure>`).join('');
  $('.lk-all').textContent = String(LOOK.length).padStart(2, '0');
  let lkMax = 0;
  const lkLayout = () => { lkMax = Math.max(0, lkTrack.scrollWidth - vw + 80); };
  lkF.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('button', lkF).forEach(x => x.classList.toggle('on', x === b)); $$('.lk-card', lkTrack).forEach(c => c.classList.toggle('hide', b.dataset.f !== 'all' && c.dataset.g !== b.dataset.f)); setTimeout(lkLayout, 650); });
  addEventListener('load', lkLayout); addEventListener('resize', lkLayout); setTimeout(lkLayout, 500);
  function lookFrame(p) {
    if (!lkMax) lkLayout();
    const x = -lkMax * smooth(seg(p, .06, .96)); lkTrack.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
    const cards = $$('.lk-card:not(.hide)', lkTrack); let best = 0, bd = 1e9;
    cards.forEach((c, i) => { const r = c.getBoundingClientRect(), k = (r.left + r.width / 2 - vw * .55) / vw; c.style.setProperty('--k', k.toFixed(3)); if (Math.abs(k) < bd) { bd = Math.abs(k); best = i; } });
    $('.lk-now').textContent = String(best + 1).padStart(2, '0'); $('.lk-all').textContent = String(cards.length).padStart(2, '0');
  }

  // ══════════ 10. AI PRODUCT STUDIO: the background dissolves under a scan line ══════════
  const ps = $('#urunstudyo'), psFrame = $('.ps-frame'), psBg = $('.ps-bg'), psOrig = $('.ps-orig'), psCut = $('.ps-cut'), psSizes = $('.ps-sizes'), psScenes = $('.ps-scenes'), psSize = $('.ps-size'), psSteps = $$('.ps-steps li', ps), psFx = $('.ps-fx'), pfx = psFx.getContext('2d');
  psOrig.src = 'visuals/manken/f_ottoman_elbise.webp'; psCut.src = 'visuals/manken/cut_ottoman_elbise_f.webp';
  const SIZES = [['1:1', 'IG Kare', 1080, 1080], ['4:5', 'IG Dikey', 1080, 1350], ['9:16', 'Reels', 1080, 1920], ['16:9', 'Banner', 1920, 1080], ['2:3', 'Moda', 1200, 1800], ['4:3', 'Katalog', 1600, 1200]];
  const SCENES = [['Krem stüdyo', 'radial-gradient(70% 60% at 50% 40%, #f4ede2, #d8cbb6)'], ['Gece mavisi', 'radial-gradient(70% 60% at 50% 35%, #2d3f6e, #0f1730)'], ['Terrakota', 'linear-gradient(160deg, #d9825b, #8e3f24)'], ['Desen fon', `url(${P('ottoman').src}) center / 40% `]];
  psSizes.innerHTML = SIZES.map(([r, n, w, h], i) => `<button data-i="${i}"><i style="aspect-ratio:${w}/${h}"></i><b>${r}</b><small>${n}</small></button>`).join('');
  psBg.innerHTML = SCENES.map(([n, bg], i) => `<i class="ps-sc" style="background:${bg}"></i>`).join(''); const psSc = $$('.ps-sc', psBg);
  psScenes.innerHTML = SCENES.map(([n, bg], i) => `<button data-i="${i}" style="background:${bg}" title="${n}"><span>${n}</span></button>`).join('');
  let psMan = null, psManAt = 0, baHold = false, psLast = '', PT = null;
  psSizes.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; psMan = { ...(psMan || {}), size: +b.dataset.i }; psManAt = prog(ps); });
  psScenes.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; psMan = { ...(psMan || {}), scene: +b.dataset.i }; psManAt = prog(ps); });
  const ba = $('.ps-ba'); ba.addEventListener('pointerdown', () => { baHold = true; }); addEventListener('pointerup', () => { baHold = false; });
  // particles: every background pixel (where the cut-out is empty) becomes a grain that the scan line sets free
  Promise.all([loadImg(psOrig.src), loadImg(psCut.src)]).then(([o, c]) => {
    const W = 420, H = Math.round(W * o.naturalHeight / o.naturalWidth), t = document.createElement('canvas'); t.width = W; t.height = H; const g = t.getContext('2d', { willReadFrequently: true });
    g.drawImage(o, 0, 0, W, H); const od = g.getImageData(0, 0, W, H).data; g.clearRect(0, 0, W, H); g.drawImage(c, 0, 0, W, H); const cd = g.getImageData(0, 0, W, H).data;
    const pts = []; const st = 4;
    for (let y = 0; y < H; y += st) for (let x = 0; x < W; x += st) { const i = (y * W + x) * 4; if (cd[i + 3] < 40) pts.push([x / W, y / H, od[i], od[i + 1], od[i + 2], Math.random(), Math.random()]); }
    PT = { pts, o, c, ar: H / W, st: st / W };
  }).catch(() => {});
  function dissolve(k, now) {
    const r = psFrame.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, window.VC_DPR || 2), W = Math.round(r.width), H = Math.round(r.height);
    if (psFx.width !== W * dpr || psFx.height !== H * dpr) { psFx.width = W * dpr; psFx.height = H * dpr; }
    pfx.setTransform(dpr, 0, 0, dpr, 0, 0); pfx.clearRect(0, 0, W, H);
    if (!PT || k <= 0 || k >= 1.02) return;
    // the photo is drawn "contain" at the frame's height, centred — same as the <img>
    const ih = H, iw = H / PT.ar, ix = (W - iw) / 2, scan = ix + iw * k * 1.08 - iw * .04;
    pfx.save(); pfx.beginPath(); pfx.rect(scan, 0, W - scan, H); pfx.clip(); pfx.drawImage(PT.o, ix, 0, iw, ih); pfx.restore();
    const sz = Math.max(1.5, PT.st * iw);
    for (const p of PT.pts) {
      const x0 = ix + p[0] * iw, y0 = p[1] * ih; if (x0 > scan) continue;
      const age = Math.min(1.2, (scan - x0) / (iw * .55)), a = 1 - age; if (a <= 0) continue;
      const dx = age * age * (60 + p[5] * 220), dy = -age * (30 + p[6] * 160) + Math.sin(now / 300 + p[5] * 9) * 6 * age;
      const glow = Math.max(0, 1 - age * 4);
      pfx.fillStyle = `rgba(${Math.round(p[2] + (90 - p[2]) * glow)},${Math.round(p[3] + (220 - p[3]) * glow)},${Math.round(p[4] + (255 - p[4]) * glow)},${a.toFixed(3)})`;
      const s2 = sz * (1 - age * .6); pfx.fillRect(x0 + dx, y0 + dy, s2, s2);
    }
    // the scan line
    const gr = pfx.createLinearGradient(scan - 40, 0, scan + 6, 0); gr.addColorStop(0, 'rgba(39,190,241,0)'); gr.addColorStop(1, 'rgba(160,235,255,.95)');
    pfx.fillStyle = gr; pfx.fillRect(scan - 40, 0, 46, H); pfx.fillStyle = '#fff'; pfx.fillRect(scan, 0, 2, H);
  }
  function psFrameFn(p, now) {
    if (psMan && Math.abs(p - psManAt) > .1) psMan = null;
    const cutK = seg(p, .06, .3), step = p < .32 ? 0 : p < .55 ? 1 : p < .74 ? 2 : 3;
    const size = psMan && psMan.size != null ? psMan.size : step < 3 ? 1 : Math.min(SIZES.length - 1, Math.floor(seg(p, .74, .98) * SIZES.length));
    // scenes open one after another as a circle of light spreading out from behind the model
    const sceneF = psMan && psMan.scene != null ? psMan.scene + 1 : seg(p, .3, .56) * SCENES.length;
    const scene = sceneF < .02 ? -1 : Math.min(SCENES.length - 1, Math.ceil(sceneF) - 1);
    psSc.forEach((el, i) => { const k = smooth(clamp(sceneF - i)); el.style.clipPath = k >= 1 ? 'none' : `circle(${(k * 85).toFixed(2)}% at 50% 58%)`; el.style.opacity = k > 0 ? 1 : 0; });
    psFrame.classList.toggle('cut', sceneF < .02);
    // poster: the type arrives line by line, the price drops in last
    const pk = baHold ? 0 : seg(p, .56, .72); ps.style.setProperty('--pk', pk.toFixed(3));
    psFrame.style.setProperty('--lift', smooth(seg(p, .3, .4)).toFixed(3));
    const dissolving = cutK > 0 && cutK < 1 && !baHold;
    psOrig.style.opacity = baHold || cutK <= 0 ? 1 : 0; psCut.style.opacity = baHold || cutK <= 0 ? 0 : 1;
    ps.classList.toggle('scan', dissolving); ps.style.setProperty('--edge', (dissolving ? Math.sin(cutK * Math.PI) : 0).toFixed(3));
    dissolve(dissolving ? cutK : 0, now);
    const key = [step, size, scene, baHold].join();
    if (key !== psLast) {
      psLast = key;
      const [r, n, w, h] = SIZES[size]; psFrame.style.aspectRatio = `${w}/${h}`; psSize.textContent = `${n} · ${w} × ${h} px`;
      ps.classList.toggle('poster', step >= 2 && !baHold);
      $$('button', psSizes).forEach((b, i) => b.classList.toggle('on', i === size)); $$('button', psScenes).forEach((b, i) => b.classList.toggle('on', i === scene));
      psSteps.forEach((li, i) => li.classList.toggle('on', i === step));
      $$('.ps-modes button', ps).forEach((b, i) => b.classList.toggle('on', i === (step === 2 ? 4 : step === 3 ? 5 : 0)));
    }
  }

  // ══════════ modules ══════════
  const ICON = {
    t: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>', r: '<circle cx="8" cy="9" r="3.4"/><circle cx="16" cy="9" r="3.4"/><circle cx="12" cy="15.5" r="3.4"/>',
    3: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>', a: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18 16l.8 2.2L21 19l-2.2.8L18 22l-.8-2.2L15 19l2.2-.8z"/>',
    p: '<rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><path d="M7 7h.01M7 17h.01"/>'
  };
  const MODS = [
    ['a', 'Yapay Zeka Desen Tasarımı', 'Metinden, benzer desenden ya da çoklu referanstan 2K raportlu desen; 20+ tekstil stili.', '/studyolar/yapay-zeka-studyosu/', 'ottoman'],
    ['a', 'AI Asistan Stüdyosu', 'Doğal dille tasarım, varyant ve manken giydirme; bas-konuş desteği.', '/studyolar/yapay-zeka-studyosu/', 'kimono'],
    ['a', 'AI Ürün Görseli Stüdyosu', 'Arka plan kaldırma, stüdyo çekimi, toplu işlem ve sosyal medya ölçüleri.', '/studyolar/yapay-zeka-studyosu/', 'leopard'],
    ['a', 'Desen Büyütme & Netleştirme', '2x, 4x, 8x netlik; raport korumalı, ek yersiz büyütme.', '/studyolar/yapay-zeka-studyosu/', 'peacock'],
    ['t', 'Artwork & Motif Editörü', 'Serbest motif çizimi, simetri, diziliş modları ve hazır tekstil şablonları.', '/studyolar/renk-studyosu/', 'liberty'],
    ['t', 'Raport & Rötuş Stüdyosu', 'Piksel temizleme, kenar eşleme ve ek yeri kılavuzlarıyla kusursuz raport.', '/studyolar/renk-studyosu/', 'jungle'],
    ['t', 'Vektör Stüdyosu', 'Uygun desenleri ölçeklenebilir SVG\'ye çevirin.', '/studyolar/renk-studyosu/', 'bauhaus'],
    ['t', 'Desen Dosyası İçe Aktar', 'PSD, TIFF, MIF, AVA4 ve CFR; klasör göçü ve doğrulama raporu.', '/studyolar/platform-ve-arsiv/', 'toile'],
    ['r', 'Renk Mutfağı', 'Baskı reçeteleri, armoni, kontrast ve en yakın Pantone® / TCX eşleşmesi.', '/studyolar/renk-studyosu/', 'paisley'],
    ['r', 'Renk Ayrımı Stüdyosu', '4–16 şablon, tram, leke ve oyuk temizliği, ICC profili ve render intent.', '/studyolar/otomatik-rip/', 'wax'],
    ['r', 'Pantone® & TCX Katalogları', 'Tekstil standart renkleri; QTX, CxF ve JSON dışa aktarım.', '/studyolar/renk-studyosu/', 'ikat'],
    ['r', 'Desen Temizleyici', 'Toz, tüy, leke ve sıkıştırma izi giderme; raport kenarını koruyarak.', '/studyolar/yapay-zeka-studyosu/', 'shibori'],
    ['3', 'Kumaş & Doku Stüdyosu', 'Saten, ipek, kadife, keten; askıda gömlek, döküm, esinti ve ışık.', '/studyolar/kumas-ve-3d/', 'peacock'],
    ['3', '3D Mekân & Giydirme', 'Perde, döşemelik ve giysi; oda fotoğrafına perspektifle yerleştirme, 4K render.', '/studyolar/kumas-ve-3d/', 'toile'],
    ['3', '3D Model & Sanal Numune', 'Manken, hazır model ve mekânlarda gerçek desen ölçeği.', '/studyolar/kumas-ve-3d/', 'ebru'],
    ['3', 'Dokuma & Jakar Editörü', 'Armür örgü kartonu, point-paper, WIF ve yüzme risk haritası.', '/studyolar/kumas-ve-3d/', 'ikat'],
    ['a', 'Game Studio', '2D oyun görseli, animasyon şeridi, hitbox ve oyun paketi.', '/studyolar/yapay-zeka-studyosu/', 'bauhaus'],
    ['p', 'Portfolyo & Koleksiyonlar', 'Sezon, müşteri ve temaya göre koleksiyon; PDF katalog ve paylaşım.', '/studyolar/platform-ve-arsiv/', 'toile'],
    ['p', 'Ekip, Yetki & Mesajlar', 'Desinatör rolleri, ekip sohbeti ve müşteri onay linkleri.', '/studyolar/platform-ve-arsiv/', 'kimono'],
    ['p', 'Sistem & Depolama', 'Kurumsal depolama, Google Drive yedekleme, firma standartları.', '/studyolar/platform-ve-arsiv/', 'shibori'],
    ['p', 'Visiocolor Köprüsü', 'Masaüstü hızlandırıcı ve Windows klasör önizlemesi; Mac için de kurulum.', '/studyolar/platform-ve-arsiv/', 'wax']
  ];
  const CAT = { t: 'Tasarım', r: 'Renk & Baskı', 3: 'Kumaş & 3D', a: 'Yapay Zeka', p: 'Platform' };
  const modG = $('.mod-g');
  if (modG) {
    modG.innerHTML = MODS.map(([c, n, d, h, pk], i) => `<a class="mod reveal" data-c="${c}" href="${h}" style="--i:${i};--pat:url(${new URL(P(pk).src, location.href).href})"><span class="mod-ic"><svg viewBox="0 0 24 24">${ICON[c]}</svg></span><b>${n}</b><span class="mod-d">${d}</span><span class="mod-t mono">${CAT[c]}</span></a>`).join('');
    $$('.mod').forEach(el => io.observe(el));
    $('.mod-f').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('.mod-f button').forEach(x => x.classList.toggle('on', x === b)); const f = b.dataset.f, M = $$('.mod');
      // matching studios move to the front (FLIP: measure, reorder, animate from the old place), the rest dim behind them
      const before = new Map(M.map(m => [m, m.getBoundingClientRect()]));
      M.forEach((m, i) => { const hit = f === 'all' || m.dataset.c === f; m.classList.toggle('dim', !hit); m.style.order = hit ? i : 100 + i; });
      M.forEach(m => { const a2 = before.get(m), b2 = m.getBoundingClientRect(), dx = a2.left - b2.left, dy = a2.top - b2.top; if (dx || dy) m.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
      const g0 = modG.getBoundingClientRect(); if (g0.top < 0 || g0.top > vh * .6) (lenis ? lenis.scrollTo(scrollY + g0.top - 140, { duration: .9 }) : scrollTo({ top: scrollY + g0.top - 140, behavior: 'smooth' })); });
    modG.addEventListener('pointermove', e => { const m = e.target.closest('.mod'); if (!m) return; const r = m.getBoundingClientRect(); m.style.setProperty('--mx', `${e.clientX - r.left}px`); m.style.setProperty('--my', `${e.clientY - r.top}px`); });
  }

  // ══════════ closing wall ══════════
  const close = $('.close'), cwall = $('.close-wall');
  const cl = PATS.slice(); cwall.innerHTML = [0, 1, 2, 3].map(c => `<div class="col">${[0, 1, 2].map(r => { const p = cl[(c * 3 + r) % cl.length]; return `<img src="${p.src}" alt="" loading="lazy">`; }).join('')}</div>`).join('');
  const cols = $$('.close-wall .col');

  // decode every pattern once while the browser is idle, so no section stalls on first sight
  addEventListener('load', () => { const ric = window.requestIdleCallback || (f => setTimeout(f, 400)); let k = 0; const w = document.createElement('canvas').getContext('2d');
    const go = () => { const p = PATS[k++]; if (!p) return; loadImg(p.src).then(i => { try { w.drawImage(i, 0, 0, 1, 1); } catch (e) {} ric(go); }).catch(() => ric(go)); }; ric(go); });

  // ══════════ camera moves between scenes: each set swings in from one side and out the other ══════════
  // ══ between sections: a soft dissolve — the leaving scene sinks back and dims, the next one rises out of the dark ══
  // ══ between sections: one camera in one 3D world. While the next section comes up, the vertical scroll is
  //    held still and spent on a camera move instead — an orbit, a cube turn, a crane, a dolly through —
  //    each boundary with its own move and its own numbers, all smootherstep curves of the scroll ══
  const ss5 = x => x * x * x * (x * (x * 6 - 15) + 10);
  const SEQ = $$('#main > section').map(x => ({ s: x, el: x.classList.contains('pinsec') ? x.querySelector('.pin') : x.id === 'hikaye' ? x.querySelector('.story-pin') : x, pin: x.classList.contains('pinsec') || x.id === 'hikaye' }));
  const rnd = k => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const MOVES = ['orbit', 'cube', 'truck', 'dolly', 'crane', 'swing', 'spiral', 'orbitX', 'roll'];
  const BND = SEQ.slice(0, -1).map((a, i) => ({ a, b: SEQ[i + 1], kind: MOVES[i % MOVES.length], dir: (i * 7 + 3) % 4 < 2 ? 1 : -1, r1: rnd(i + 1), r2: rnd(i + 7.3) }));
  const world = document.createElement('div'); world.className = 'world'; world.setAttribute('aria-hidden', 'true'); world.innerHTML = '<div class="w-floor"></div><div class="w-ceil"></div><div class="w-glow"></div>'; document.body.prepend(world);
  const wFloor = world.children[0], wCeil = world.children[1];
  // one move: returns [transform A, opacity A, transform B, opacity B] for the eased progress e
  function move(m, e, W, H, M) {
    const s = m.dir, P = 'perspective(1800px) ', pull = Math.sin(Math.PI * e), D = M ? .6 : 1;
    const zp = `translateZ(${(-pull * (260 + 260 * m.r2) * D).toFixed(1)}px) `;
    switch (m.kind) {
      case 'orbit': { const a = (70 + 20 * m.r1) * (M ? .8 : 1), R = W * (.5 + .25 * m.r2);
        return [P + zp + `translateZ(${-R}px) rotateY(${(s * a * e).toFixed(2)}deg) translateZ(${R}px)`, 1 - .4 * e, P + zp + `translateZ(${-R}px) rotateY(${(-s * a * (1 - e)).toFixed(2)}deg) translateZ(${R}px)`, .6 + .4 * e]; }
      case 'orbitX': { const a = 60 + 25 * m.r1, R = W * .6;
        return [P + zp + `translateZ(${-R}px) rotate3d(.35,${s},0,${(a * e).toFixed(2)}deg) translateZ(${R}px)`, 1 - .45 * e, P + zp + `translateZ(${-R}px) rotate3d(.35,${s},0,${(-a * (1 - e)).toFixed(2)}deg) translateZ(${R}px)`, .55 + .45 * e]; }
      case 'cube': { const R = H / 2;
        return [P + zp + `translateZ(${-R}px) rotateX(${(s * 90 * e).toFixed(2)}deg) translateZ(${R}px)`, 1 - .5 * e, P + zp + `translateZ(${-R}px) rotateX(${(-s * 90 * (1 - e)).toFixed(2)}deg) translateZ(${R}px)`, .5 + .5 * e]; }
      case 'truck': { const dx = W * (1.05 + .2 * m.r1), ry = (22 + 14 * m.r2) * D;
        return [P + `translate3d(${(-s * dx * e).toFixed(1)}px,0,${(-pull * 520 * D).toFixed(1)}px) rotateY(${(s * ry * e).toFixed(2)}deg)`, 1 - .3 * e, P + `translate3d(${(s * dx * (1 - e)).toFixed(1)}px,0,${(-pull * 520 * D).toFixed(1)}px) rotateY(${(-s * ry * (1 - e)).toFixed(2)}deg)`, .7 + .3 * e]; }
      case 'dolly': { const rz = (10 + 14 * m.r1) * s;
        return [P + `translateZ(${(e * 1100).toFixed(1)}px) rotateZ(${(-rz * e * .4).toFixed(2)}deg)`, 1 - ss5(Math.min(1, e * 1.25)), P + `translateZ(${(-(1 - e) * 1600 * D).toFixed(1)}px) rotateZ(${(rz * (1 - e)).toFixed(2)}deg)`, Math.min(1, e * 1.6)]; }
      case 'crane': { const rx = 28 + 18 * m.r2;
        return [P + `translate3d(0,${(s * H * 1.02 * e).toFixed(1)}px,${(-pull * 480 * D).toFixed(1)}px) rotateX(${(-s * rx * e).toFixed(2)}deg)`, 1 - .3 * e, P + `translate3d(0,${(-s * H * 1.02 * (1 - e)).toFixed(1)}px,${(-pull * 480 * D).toFixed(1)}px) rotateX(${(s * rx * (1 - e)).toFixed(2)}deg)`, .7 + .3 * e]; }
      case 'swing': { const a = (95 + 15 * m.r1) * (M ? .7 : 1);
        return [P + `translateX(${(-s * W * .5).toFixed(1)}px) rotateY(${(s * a * e).toFixed(2)}deg) translateX(${(s * W * .5).toFixed(1)}px)`, 1 - .55 * e, P + `translateZ(${(-(1 - e) * 900 * D).toFixed(1)}px) translateX(${(-s * (1 - e) * W * .25).toFixed(1)}px) rotateY(${(-s * (1 - e) * 25 * D).toFixed(2)}deg)`, Math.min(1, .2 + e)]; }
      case 'spiral': { const rz = (30 + 25 * m.r1) * s;
        return [P + `translateZ(${(-e * 1500 * D).toFixed(1)}px) rotateZ(${(rz * e).toFixed(2)}deg) rotateX(${(e * 18).toFixed(2)}deg)`, 1 - .85 * e, P + `translateZ(${((1 - e) * 700 * D).toFixed(1)}px) rotateZ(${(-rz * .6 * (1 - e)).toFixed(2)}deg)`, Math.min(1, e * 1.4)]; }
      case 'roll': { const R = W * .45;
        return [P + zp + `translateZ(${-R}px) rotateY(${(s * 75 * e).toFixed(2)}deg) rotateZ(${(-s * 8 * e).toFixed(2)}deg) translateZ(${R}px)`, 1 - .5 * e, P + zp + `translateY(${(-(1 - e) * H * .35).toFixed(1)}px) translateZ(${-R}px) rotateY(${(-s * 75 * (1 - e)).toFixed(2)}deg) rotateZ(${(s * 8 * (1 - e)).toFixed(2)}deg) translateZ(${R}px)`, .5 + .5 * e]; }
    }
    return ['', 1, '', 1];
  }
  const setT = (o, tr, op, org) => { const key = tr + '|' + op.toFixed(3) + org; if (o.key === key) return; o.key = key; o.el.style.transformOrigin = org; o.el.style.transform = tr; o.el.style.opacity = op < .999 ? op.toFixed(3) : ''; };
  const clearT = o => { if (!o.key) return; o.key = ''; o.el.style.transform = ''; o.el.style.opacity = ''; };
  function scenes() {
    if (RM) return;
    const M = window.VC_MOB, W = innerWidth, used = new Set();
    let camX = 0, camY = 0, act = 0;
    for (const m of BND) {
      const ra = m.a.s.getBoundingClientRect(), rb = m.b.s.getBoundingClientRect();
      const ok = ra.height > vh * .95 && rb.height > vh * .95;
      const t = ok ? clamp(1 - rb.top / vh) : (rb.top < 0 ? 1 : 0);
      const e = ss5(t), sgn = m.dir;
      // the world's floor drifts with the camera, so the moves read as one path through one space
      const yawish = m.kind === 'cube' || m.kind === 'crane' ? 0 : 1;
      camX += sgn * e * (yawish ? 1 : .2); camY += (1 - yawish) * sgn * e;
      if (!ok || t <= 0 || t >= 1) continue;
      act = Math.max(act, Math.sin(Math.PI * t));
      const [ta, oa, tb, ob] = move(m, e, W, vh, M);
      const aTop = m.a.pin ? Math.min(0, ra.bottom - vh) : ra.top, aComp = Math.max(0, vh - ra.bottom), aVis = aTop + aComp;
      const bTop = rb.top, bComp = -bTop;
      setT(m.a, `translateY(${aComp.toFixed(1)}px) ` + ta, oa, `50% ${(vh * .5 - aVis).toFixed(0)}px`);
      setT(m.b, `translateY(${bComp.toFixed(1)}px) ` + tb, ob, `50% ${(vh * .5).toFixed(0)}px`);
      used.add(m.a); used.add(m.b);
    }
    for (const o of SEQ) if (!used.has(o)) clearT(o);
    const wk = act.toFixed(3); if (world.dataset.k !== wk) { world.dataset.k = wk; world.style.opacity = wk; }
    if (act > 0) { wFloor.style.backgroundPosition = `${(camX * 520).toFixed(1)}px ${(scrollY * .35 + camY * 400).toFixed(1)}px`; wCeil.style.backgroundPosition = `${(camX * 380).toFixed(1)}px ${(-scrollY * .25).toFixed(1)}px`; }
  }
  // zips between chapters open as they cross the screen
  const ZIPS = $$('.zip');
  function zips() { ZIPS.forEach(z2 => { const r = z2.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) return; z2.style.setProperty('--z', clamp((vh * .9 - r.top) / (vh * .65)).toFixed(4)); }); }

  // ══════════ main loop ══════════
  const SECY = () => SECS.map(s => [s.offsetTop, PILC[+s.dataset.pil]]);
  let secY = SECY(); addEventListener('load', () => { secY = SECY(); }); addEventListener('resize', () => { secY = SECY(); });
  const CUTP = ['peacock', 'ebru', 'liberty', 'ottoman', 'kimono', 'paisley', 'jungle', 'toile', 'wax', 'ikat', 'leopard', 'bauhaus', 'shibori'].map(k => { const i = new Image(); i.src = P(k).src; return i; });
  const SECP = () => SECS.map((s, i) => [s.offsetTop, CUTP[i % CUTP.length]]); let secP = SECP(); addEventListener('load', () => { secP = SECP(); }); addEventListener('resize', () => { secP = SECP(); });
  if (window.VisioStitch) try { VisioStitch.init($('.stitchbg'), { start: $('#desen'), colorAt: y => { let c = PILC[1]; for (const [t, col] of secY) if (y >= t) c = col; return c; }, patAt: y => { let c = CUTP[0]; for (const [t, im] of secP) if (y >= t) c = im; return c; } }); } catch (e) { console.warn('stitch', e); }
  let lastY = scrollY;
  function frame(now) {
    if (lenis) lenis.raf(now);
    const y = scrollY, H = document.documentElement.scrollHeight - vh;
    lastY = y;
    top.classList.toggle('solid', y > story.offsetTop + story.offsetHeight - vh * 1.05);
    thread.style.transform = `scaleX(${clamp(y / Math.max(1, H))})`;
    dockFrame(); scenes(); zips();
    if (onScreen(story)) storyFrame(now);
    if (onScreen(gal)) galFrame(prog(gal), now);
    if (onScreen(rep)) repFrame(prog(rep), now);
    if (onScreen(varS)) varFrame(prog(varS));
    if (onScreen(sep)) sepFrame(prog(sep));
    if (onScreen(up)) upFrame(prog(up));
    if (onScreen(mref)) mrefFrame(prog(mref));
    if (ed && onScreen(live3d)) ed.frame(now);
    if (fab && onScreen(fabS)) fab.frame(now / 1000);
    if (onScreen(look)) lookFrame(prog(look));
    if (onScreen(ps)) psFrameFn(prog(ps), now);
    if (onScreen(close)) { const r = close.getBoundingClientRect(), k = (r.top + r.height / 2 - vh / 2) / vh; cols.forEach((c, i) => c.style.transform = `translateY(${k * (i % 2 ? 120 : -90)}px)`); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  addEventListener('resize', () => { vw = innerWidth; vh = innerHeight; });
  window.vcLanding = { storyState, prog, st, lenis };
})();
