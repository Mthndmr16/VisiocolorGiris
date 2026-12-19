/* Visiocolor — four more studios, each told as one scroll-driven scene:
   · AI Asistan (bas-konuş): you speak, the pattern changes, channel by channel
   · Fotoğraftan desen: a dress photo → the garment is found → a patch is lifted, unwarped → a seamless repeat
   · Kartela & QR: a swatch card pulled from the deck, flipped, scanned; the fabric opens in 3D on the phone
   · Dokuma & Jakar: point-paper card → weave assignment → float-risk map → woven on screen → export           */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), seg = (x, a, b) => clamp((x - a) / (b - a)), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t), ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let vh = innerHeight; addEventListener('resize', () => { vh = innerHeight; });
  const prog = el => { if (el.dataset.auto) return VCAuto.p(el); const r = el.getBoundingClientRect(), span = el.offsetHeight - vh; return span > 0 ? clamp(-r.top / span) : clamp(1 - r.top / vh); };
  const onScreen = el => { const r = el.getBoundingClientRect(); return r.bottom > -40 && r.top < vh + 40; };
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const hex2 = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
  const toHex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('').toUpperCase();
  const LIN = new Float32Array(256).map((_, i) => Math.pow(i / 255, 2.2));
  const gam = x => 255 * Math.pow(clamp(x, 0, 1), 1 / 2.2);
  const dpr = () => Math.min(devicePixelRatio || 1, window.VC_DPR || 2);
  function fit(cv, w, h) { const d = dpr(), W = Math.round(w * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return g; }

  // recolour by channel ratio (keeps every shade of the original)
  function ratioMap(img, k, size) {
    const q = VisioLoom.quantize(img, k, size), c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, size, size);
    const d = g.getImageData(0, 0, size, size).data, r = new Float32Array(size * size * 3), pl = q.pal.map(p => p.map(v => LIN[v | 0]));
    for (let i = 0; i < size * size; i++) { const p = pl[q.idx[i]]; for (let j = 0; j < 3; j++) r[i * 3 + j] = LIN[d[i * 4 + j]] / Math.max(.004, p[j]); }
    return { q, r, size };
  }
  function recolour(m, pal, im) {
    const pl = pal.map(c => c.map(v => Math.pow(clamp(v / 255), 2.2))), d = im.data, n = m.size * m.size;
    for (let i = 0, o = 0; i < n; i++, o += 4) { const c = pl[m.q.idx[i]]; d[o] = gam(c[0] * m.r[i * 3]); d[o + 1] = gam(c[1] * m.r[i * 3 + 1]); d[o + 2] = gam(c[2] * m.r[i * 3 + 2]); d[o + 3] = 255; }
    return im;
  }
  const rgb2hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; };
  const hsl2rgb = ([h, s, l]) => { const f = n => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; };

  // ══════════ 1. AI ASSISTANT ══════════
  const AS = (() => {
    const sec = $('#asistan'); if (!sec) return null;
    const cv = $('.as-cv', sec), g = cv.getContext('2d'), wave = $('.as-wave', sec), fx = $('.as-fx', sec), said = $('.as-said', sec), state = $('.as-state', sec), log = $('.as-log', sec), badge = $('.as-badge', sec), art = $('.as-art', sec);
    const S = 512; let m = null, pals = [], frames = [], tiles = null;
    const CMDS = [
      ['Zemini gece mavisi yap.', 'Zemin kanalı Gece mavisi #1E2A4A oldu; diğer 5 kanal korundu.'],
      ['Çiçekleri pudra ve altın tonlarına çek.', 'Motif kanalları Pudra, Gül kurusu ve Altın varak tonlarına taşındı.'],
      ['Bir de daha pastel bir renk yolu dene.', 'Pastel renk yolu kuruldu; varyant olarak kaydedildi.'],
      ['Raportu göster, üçe üç.', 'Rapor 3 × 3 döşendi: ek yeri yok.']
    ];
    loadImg('patterns/gen/liberty.webp').then(img => {
      m = ratioMap(img, 6, S); const base = m.q.pal.map(c => c.slice()), cover = m.q.cover, ground = cover.indexOf(Math.max(...cover));
      const p1 = base.map((c, i) => i === ground ? hex2('#1E2A4A') : c.slice());
      const warm = ['#EBC9C3', '#C08C8E', '#D4AF6A', '#E8D3A2', '#B78A4A'].map(hex2); let w = 0;
      const p2 = p1.map((c, i) => i === ground ? c : warm[(w++) % warm.length]);
      const pastel = ['#9FD0BE', '#EFB49F', '#C3A6DE', '#EDD593', '#E59BAF'].map(hex2); let q = 0;
      const p3 = base.map((c, i) => i === ground ? hex2('#8C9FC2') : pastel[(q++) % pastel.length]);
      pals = [base, p1, p2, p3, p3];
      frames = pals.map(p => { const c = document.createElement('canvas'); c.width = c.height = S; const cg = c.getContext('2d'); cg.putImageData(recolour(m, p, cg.createImageData(S, S)), 0, 0); return c; });
      log.innerHTML = CMDS.map(([u, a], i) => `<li data-i="${i}"><p class="u"><i></i>${u}</p><p class="a mono">✦ ${a}</p></li>`).join('');
    }).catch(() => {});
    // particles that carry the command from the voice into the cloth
    const P = Array.from({ length: 140 }, () => ({ t: Math.random(), s: .4 + Math.random() * .6, o: Math.random() * 2 - 1, h: Math.random() }));
    let lastKey = '';
    function frame(p, now) {
      if (!frames.length) return;
      const n = CMDS.length, x = clamp(seg(p, .04, .96) * n, 0, n - .0001), ci = Math.floor(x), f = x - ci;
      const listen = seg(f, 0, .38), think = seg(f, .38, .5), apply = smooth(seg(f, .5, .78));
      // the spoken words appear one at a time
      const words = CMDS[ci][0].split(' '), shown = Math.ceil(words.length * smooth(listen));
      const txt = words.map((w2, i) => `<span class="${i < shown ? 'on' : ''}">${w2}</span>`).join(' ');
      if (said.dataset.k !== ci + ':' + shown) { said.dataset.k = ci + ':' + shown; said.innerHTML = txt; }
      state.textContent = f < .38 ? 'Dinliyor…' : f < .5 ? 'Anlıyor…' : f < .8 ? 'Uyguluyor…' : 'Tamam ✓';
      sec.classList.toggle('listen', f < .38); sec.classList.toggle('think', f >= .38 && f < .5);
      $$('li', log).forEach((li, i) => { li.classList.toggle('on', i < ci || (i === ci && f >= .8)); li.classList.toggle('now', i === ci); });
      // artwork: the new colourway spreads up from the voice like a wave; the last command tiles the repeat
      const W = art.clientWidth, cg = fit(cv, W, W);
      const tile = ci === 3 ? smooth(seg(f, .5, .85)) : 0, reps = 1 + 2 * tile, sz = W / reps;
      const from = frames[Math.min(ci, 3)], to = frames[Math.min(ci + 1, 4)];
      const draw = (img, s) => { for (let yy = 0; yy < Math.ceil(reps); yy++) for (let xx = 0; xx < Math.ceil(reps); xx++) cg.drawImage(img, xx * s, yy * s, s, s); };
      draw(from, sz);
      if (apply > 0 && ci < 3) {
        cg.save(); cg.beginPath(); const R = W * 1.6 * apply, cx = W / 2, cy = W * 1.05;
        for (let a = 0; a <= 60; a++) { const th = Math.PI + a / 60 * Math.PI, r = R * (1 + .06 * Math.sin(th * 6 + now / 400)); const px = cx + Math.cos(th) * r, py = cy + Math.sin(th) * r; a ? cg.lineTo(px, py) : cg.moveTo(px, py); }
        cg.closePath(); cg.clip(); draw(to, sz); cg.restore();
        cg.strokeStyle = `rgba(160,235,255,${(.8 * (1 - apply)).toFixed(3)})`; cg.lineWidth = 3; cg.beginPath(); cg.arc(W / 2, W * 1.05, R, Math.PI, 2 * Math.PI); cg.stroke();
      }
      if (ci === 3 && tile > 0) { cg.strokeStyle = `rgba(39,190,241,${(.6 * Math.sin(Math.PI * tile)).toFixed(3)})`; cg.lineWidth = 1.5; for (let k = 1; k < reps; k++) { cg.beginPath(); cg.moveTo(k * sz, 0); cg.lineTo(k * sz, W); cg.moveTo(0, k * sz); cg.lineTo(W, k * sz); cg.stroke(); } }
      badge.textContent = ci === 3 ? `Rapor ${tile > .5 ? '3 × 3' : '1 × 1'}` : ['Orijinal', 'Gece mavisi zemin', 'Pudra & altın', 'Pastel renk yolu'][f >= .78 ? ci + 1 : ci];
      // the voice: three glowing ribbons, loud while you speak, a slow swirl while it thinks
      const vw = wave.clientWidth, vhh = wave.clientHeight, wg = fit(wave, vw, vhh); wg.clearRect(0, 0, vw, vhh);
      const amp = (f < .38 ? .55 + .45 * Math.abs(Math.sin(now / 130) * Math.sin(now / 370)) : f < .5 ? .25 : .08) * vhh * .42, t = now / 1000;
      wg.globalCompositeOperation = 'lighter';
      [['39,190,241', 1, 0], ['139,92,255', 1.3, 1.7], ['255,110,190', .8, 3.1]].forEach(([c, fr, ph]) => {
        const gr = wg.createLinearGradient(0, 0, vw, 0); gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(.5, `rgba(${c},.85)`); gr.addColorStop(1, `rgba(${c},0)`);
        wg.fillStyle = gr; wg.beginPath(); wg.moveTo(0, vhh / 2);
        for (let xx = 0; xx <= vw; xx += 4) { const u = xx / vw, env = Math.sin(Math.PI * u) ** 2; wg.lineTo(xx, vhh / 2 - env * amp * Math.sin(u * 9 * fr + t * 5 + ph) * (.7 + .3 * Math.sin(t * 2 + ph))); }
        for (let xx = vw; xx >= 0; xx -= 4) { const u = xx / vw, env = Math.sin(Math.PI * u) ** 2; wg.lineTo(xx, vhh / 2 + env * amp * .6 * Math.sin(u * 7 * fr - t * 4 + ph)); }
        wg.closePath(); wg.fill();
      });
      wg.globalCompositeOperation = 'source-over';
      // particles from the mic into the artwork while a command is applied
      const sr = sec.querySelector('.as-stage').getBoundingClientRect(), fg = fit(fx, sr.width, sr.height); fg.clearRect(0, 0, sr.width, sr.height);
      const flow = f > .45 && f < .82 && ci < 4 ? Math.sin(Math.PI * seg(f, .45, .82)) : 0;
      if (flow > 0) {
        const mic = $('.as-mic', sec).getBoundingClientRect(), ar = art.getBoundingClientRect();
        const x0 = mic.left + mic.width / 2 - sr.left, y0 = mic.top + mic.height / 2 - sr.top;
        fg.globalCompositeOperation = 'lighter';
        P.forEach(q => { q.t = (q.t + .006 * q.s) % 1; const tx = ar.left - sr.left + ar.width * (.5 + q.o * .45), ty = ar.top - sr.top + ar.height * (.15 + q.h * .7), u = q.t;
          const bx = lerp(x0, tx, u) + Math.sin(u * Math.PI) * q.o * 120, by = lerp(y0, ty, u) - Math.sin(u * Math.PI) * 140;
          fg.fillStyle = `rgba(${q.h > .5 ? '160,235,255' : '200,170,255'},${(flow * Math.sin(Math.PI * u) * .9).toFixed(3)})`; fg.beginPath(); fg.arc(bx, by, 1.6 + q.s * 1.6, 0, 7); fg.fill(); });
        fg.globalCompositeOperation = 'source-over';
      }
    }
    return { sec, frame };
  })();

  // ══════════ 2. PATTERN FROM A PHOTO ══════════
  const CX = (() => {
    const sec = $('#cikar'); if (!sec) return null;
    const photo = $('.cx-photo', sec), patchCv = $('.cx-patch canvas', sec), pg = patchCv.getContext('2d'), tileCv = $('.cx-tile canvas', sec), tg = tileCv.getContext('2d'), fly = $('.cx-fly', sec), box = $('.cx-box', sec), steps = $$('.cx-steps li', sec);
    let ph = null, pat = null; const BX = .435, BY = .42, BS = .13;   // the sample box on the dress (fractions of the photo)
    let tpat = null;
    Promise.all([loadImg('visuals/manken/f_ottoman_elbise.webp'), loadImg('patterns/gen/ottoman.webp')]).then(([a, b]) => { ph = a; pat = b; }).catch(() => {});
    let last = '';
    function frame(p, now) {
      if (!ph) return;
      const det = smooth(seg(p, .02, .2)), samp = smooth(seg(p, .2, .32)), flyK = ease(seg(p, .3, .42)), unw = (x => x * x * x * (x * (x * 6 - 15) + 10))(seg(p, .43, .66)), rep = smooth(seg(p, .66, .9));
      sec.style.setProperty('--det', det.toFixed(3)); sec.style.setProperty('--samp', samp.toFixed(3)); sec.style.setProperty('--unw', unw.toFixed(3)); sec.style.setProperty('--rep', rep.toFixed(3));
      sec.style.setProperty('--fly', flyK.toFixed(3));
      steps.forEach((li, i) => li.classList.toggle('on', [det > .5, samp > .5, unw > .5, rep > .5][i]));
      // sample box on the photo
      box.style.left = (BX * 100) + '%'; box.style.top = (BY * 100 * 1) + '%'; box.style.width = (BS * 100) + '%'; box.style.height = (BS * 100 * ph.naturalWidth / ph.naturalHeight) + '%';
      // the lifted square flies from the photo to the middle panel
      const pr = photo.getBoundingClientRect(), cr = patchCv.getBoundingClientRect(), sr = sec.querySelector('.cx-stage').getBoundingClientRect();
      const bx = pr.left + pr.width * BX - sr.left, by = pr.top + pr.height * BY - sr.top, bw = pr.width * BS;
      const ex = cr.left - sr.left, ey = cr.top - sr.top, ew = cr.width;
      fly.style.transform = `translate(${lerp(bx, ex, flyK).toFixed(1)}px,${(lerp(by, ey, flyK) - Math.sin(Math.PI * flyK) * 60).toFixed(1)}px) rotate(${(Math.sin(Math.PI * flyK) * -8).toFixed(2)}deg)`;
      fly.style.width = fly.style.height = lerp(bw, ew, flyK).toFixed(1) + 'px'; fly.style.opacity = flyK > 0 ? (1 - smooth(seg(flyK, .96, 1))).toFixed(3) : 0;
      if (!fly.style.backgroundImage) fly.style.backgroundImage = `url(${ph.src})`;
      fly.style.backgroundSize = `${(lerp(bw, ew, flyK) / BS).toFixed(1)}px auto`; fly.style.backgroundPosition = `${(-BX / BS * lerp(bw, ew, flyK)).toFixed(1)}px ${(-BY * ph.naturalHeight / ph.naturalWidth / BS * lerp(bw, ew, flyK)).toFixed(1)}px`;
      // middle panel: the photographed patch, folded and in perspective, is pulled flat on a mesh; then the clean tile replaces it
      const key = [unw.toFixed(3), (flyK > .95 ? flyK.toFixed(3) : 0), rep.toFixed(3)].join();
      if (key !== last) {
        last = key; const S = patchCv.width; pg.clearRect(0, 0, S, S);
        if (flyK > .96) {
          // the lifted square lands as it was; a correction mesh settles on its folds, then straightens while the clean tile comes through
          const sx = BX * ph.naturalWidth, sy = BY * ph.naturalHeight, ss = BS * ph.naturalWidth, N = 12, a = 1 - unw;
          pg.globalAlpha = smooth(seg(flyK, .96, 1)); pg.drawImage(ph, sx, sy, ss, ss, 0, 0, S, S);
          const cl = smooth(seg(unw, .3, .95)), sc = 1 + .06 * Math.sin(Math.PI * cl);
          pg.globalAlpha = cl; pg.save(); pg.translate(S / 2, S / 2); pg.scale(sc, sc); pg.drawImage(pat, 0, 0, pat.naturalWidth * .5, pat.naturalHeight * .5, -S / 2, -S / 2, S, S); pg.restore(); pg.globalAlpha = 1;
          const D = (u, v) => [a * (Math.sin(v * 3.3 + 1) * .05 + (u - .5) * (v - .5) * .18), a * (Math.sin(u * 4.1) * .04 - (u - .5) * .06)];
          const la = .8 * smooth(seg(unw, 0, .18)) * (1 - smooth(seg(unw, .7, 1)));
          if (la > .005) {
            pg.strokeStyle = `rgba(39,190,241,${la.toFixed(3)})`; pg.lineWidth = 1.2; pg.shadowColor = 'rgba(39,190,241,.8)'; pg.shadowBlur = 6;
            for (let k = 0; k <= N; k++) { pg.beginPath(); for (let t = 0; t <= N * 2; t++) { const d = D(k / N, t / N / 2), x = (k / N + d[0]) * S, y = (t / N / 2 + d[1]) * S; t ? pg.lineTo(x, y) : pg.moveTo(x, y); } pg.stroke(); pg.beginPath(); for (let t = 0; t <= N * 2; t++) { const d = D(t / N / 2, k / N), x = (t / N / 2 + d[0]) * S, y = (k / N + d[1]) * S; t ? pg.lineTo(x, y) : pg.moveTo(x, y); } pg.stroke(); }
            pg.shadowBlur = 0;
          }
        }
        // right panel: the tile repeats outward with its seams glowing once
        const T = tileCv.width; tg.fillStyle = '#0d0d12'; tg.fillRect(0, 0, T, T);
        if (rep > 0) {
          const n = 1 + 2 * Math.ceil(rep * 2), s = T / lerp(1, 3, rep), o = T / 2 - s / 2;
          // one continuous pattern fill, so the repeat is truly seamless (no per-tile edge blending)
          if (!tpat) tpat = tg.createPattern(pat, 'repeat');
          tpat.setTransform(new DOMMatrix().translate(o, o).scale(s / pat.naturalWidth)); tg.fillStyle = tpat;
          const ed = k => Math.round(o + k * s);
          for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const d = Math.max(Math.abs(i), Math.abs(j)); const k = clamp(rep * 3 - d + .5); if (k <= 0) continue; tg.globalAlpha = k; tg.fillRect(ed(i), ed(j), ed(i + 1) - ed(i), ed(j + 1) - ed(j)); }
          tg.globalAlpha = 1; tg.strokeStyle = `rgba(39,190,241,${(.7 * Math.sin(Math.PI * Math.min(1, rep * 1.15))).toFixed(3)})`; tg.lineWidth = 2;
          for (let k = -2; k <= 3; k++) { tg.beginPath(); tg.moveTo(o + k * s, 0); tg.lineTo(o + k * s, T); tg.moveTo(0, o + k * s); tg.lineTo(T, o + k * s); tg.stroke(); }
        }
      }
    }
    return { sec, frame };
  })();

  // ══════════ 3. SWATCH CARD & QR ══════════
  const KC = (() => {
    const sec = $('#kartela'); if (!sec) return null;
    const card = $('.kc-card', sec), deck = $('.kc-deck', sec), phone = $('.kc-phone', sec), steps = $$('.kc-steps li', sec);
    $('.kc-sw', sec).style.backgroundImage = 'url(patterns/gen/ottoman.webp)';
    $('.kc-chips', sec).innerHTML = ['#141B3A', '#26315E', '#9A7838', '#C9A45A', '#E3CB8D', '#F3E7C4'].map(h => `<i style="background:${h}" title="${h}"></i>`).join('');
    const DK = ['peacock', 'liberty', 'ikat', 'kimono', 'jungle', 'paisley'];
    deck.innerHTML = DK.map((k, i) => `<div class="kc-dc" style="--i:${i};background-image:url(patterns/gen/${k}.webp)"><span class="mono">VC-2027-0${410 + i * 3}</span></div>`).join('');
    // QR codes (real, scannable)
    if (window.qrcode) { const q = qrcode(0, 'M'); q.addData('https://visiocolor.com/k/VC-2027-0427'); q.make(); const n = q.getModuleCount();
      [['.kc-qr', '#0b0b0e', '#f4f0e8'], ['.kc-qr-s', '#1b1915', '#f4f0e8']].forEach(([s, fg, bg]) => { const c = $(s, sec), g = c.getContext('2d'), W = c.width, m = W / (n + 4); g.fillStyle = bg; g.fillRect(0, 0, W, W); g.fillStyle = fg; for (let r = 0; r < n; r++) for (let cc = 0; cc < n; cc++) if (q.isDark(r, cc)) g.fillRect(Math.floor((cc + 2) * m), Math.floor((r + 2) * m), Math.ceil(m), Math.ceil(m)); }); }
    function frame(p, now) {
      const pull = ease(seg(p, .02, .24)), flip = ease(seg(p, .26, .44)), ph = ease(seg(p, .44, .6)), scan = seg(p, .6, .7), open = smooth(seg(p, .7, .82)), out = smooth(seg(p, .86, 1));
      const idle = Math.sin(now / 1600) * 4;
      card.style.transform = `translate3d(${lerp(0, -12, ph).toFixed(2)}vw,${lerp(14, 0, pull).toFixed(2)}vh,${lerp(-300, 0, pull).toFixed(1)}px) rotateX(${(lerp(30, 6, pull) + idle * .3).toFixed(2)}deg) rotateY(${(lerp(-28, 0, pull) + 180 * flip + idle).toFixed(2)}deg) rotateZ(${lerp(-8, 0, pull).toFixed(2)}deg) scale(${lerp(.8, 1, pull).toFixed(3)})`;
      sec.style.setProperty('--pull', pull.toFixed(3)); sec.style.setProperty('--flip', flip.toFixed(3)); sec.style.setProperty('--ph', ph.toFixed(3)); sec.style.setProperty('--scan', scan.toFixed(3)); sec.style.setProperty('--open', open.toFixed(3));
      phone.style.transform = `translate3d(${lerp(60, -4, ph).toFixed(2)}vw, ${lerp(10, 0, ph).toFixed(2)}vh, 0) rotateY(${lerp(-35, -12, ph).toFixed(2)}deg) rotateZ(${lerp(12, 2, ph).toFixed(2)}deg)`;
      sec.classList.toggle('scanned', scan >= 1);
      steps.forEach((li, i) => li.classList.toggle('on', [pull > .5, flip > .5, scan > .3, open > .5][i]));
    }
    return { sec, frame };
  })();

  // ══════════ 4. WEAVE & JACQUARD ══════════
  const JQ = (() => {
    const sec = $('#jakar'); if (!sec) return null;
    const cv = $('.jq-cv', sec), cam = $('.jq-cam', sec), badge = $('.jq-badge', sec), steps = $$('.jq-steps li', sec);
    const N = 72; let M = null, LIFT = null, RISK = null, riskN = 0, maxF = 0; let last = '';
    loadImg('patterns/gen/ottoman.webp').then(img => {
      const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, N, N);
      const d = g.getImageData(0, 0, N, N).data; M = new Uint8Array(N * N);
      for (let i = 0; i < N * N; i++) { const l = .3 * d[i * 4] + .59 * d[i * 4 + 1] + .11 * d[i * 4 + 2]; M[i] = l > 95 ? 1 : 0; }
      // lifting plan: ground 5-end satin (warp shows rarely), figure 3/1 twill (warp mostly up)
      LIFT = new Uint8Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; LIFT[k] = M[k] ? ((i + j) % 4 !== 0 ? 1 : 0) : ((i * 2 + j) % 5 === 0 ? 1 : 0); }
      // add a few long floats where figure edges meet, then find every float longer than 6
      for (let j = 0; j < N; j += 9) for (let i = 8; i < 18; i++) LIFT[j * N + ((i + j * 3) % N)] = 1;
      RISK = new Uint8Array(N * N);
      for (let j = 0; j < N; j++) { let run = 1; for (let i = 1; i <= N; i++) { const same = i < N && LIFT[j * N + i] === LIFT[j * N + i - 1]; if (same) run++; else { if (run >= 7) { riskN++; maxF = Math.max(maxF, run); for (let k = i - run; k < i; k++) RISK[j * N + k] = 1; } run = 1; } } }
    }).catch(() => {});
    function frame(p, now) {
      if (!M) return;
      const draw = seg(p, .02, .2), zoom = ease(seg(p, .2, .34)) * (1 - ease(seg(p, .6, .74))), weaveK = smooth(seg(p, .22, .34)), risk = seg(p, .36, .48), fix = smooth(seg(p, .5, .58)), woven = smooth(seg(p, .6, .76)), tilt = smooth(seg(p, .66, .86)), exp = smooth(seg(p, .88, .96));
      steps.forEach((li, i) => li.classList.toggle('on', [draw > .3, weaveK > .5 && woven < .5, risk > .2 && woven < .5, woven > .5, exp > .5][i]));
      sec.style.setProperty('--exp', exp.toFixed(3)); sec.style.setProperty('--risk', (risk * (1 - woven)).toFixed(3));
      badge.textContent = woven > .5 ? `${N} × ${N} ilmek · gece mavisi çözgü · altın atkı` : fix > .5 ? `✓ ${riskN} yüzme bağlandı · en uzun ${maxF} tel → 4 tel` : risk > 0 ? `⚠ ${riskN} uzun yüzme · en uzun ${maxF} tel` : weaveK > .5 ? 'Zemin: 5\'li saten · Figür: 3/1 dimi' : 'Point-paper karton · 72 × 72';
      cam.style.transform = `perspective(1600px) rotateX(${(tilt * 42).toFixed(2)}deg) rotateZ(${(tilt * -14).toFixed(2)}deg) scale(${(1 + zoom * 2.4 - tilt * .08).toFixed(3)})`;
      cam.style.transformOrigin = `${(40 + zoom * 0).toFixed(1)}% 42%`;
      const W = cv.clientWidth, key = [draw.toFixed(3), weaveK.toFixed(2), risk.toFixed(3), fix.toFixed(2), woven.toFixed(3), W].join();
      if (key === last) return; last = key;
      const g = fit(cv, W, W), c = W / N;
      g.fillStyle = '#0c0d12'; g.fillRect(0, 0, W, W);
      const rows = draw * N;
      const NAVY = [24, 32, 66], GOLD = [214, 170, 92], PAPER = [240, 236, 226], INK = [24, 26, 34];
      for (let j = 0; j < N; j++) {
        if (j > rows) break; const rowK = clamp(rows - j);
        for (let i = 0; i < N; i++) {
          const k = j * N + i, x = i * c, y = j * c, up = LIFT[k];
          // point paper: figure / ground first, then the black-and-white lifting plan
          let col = M[k] ? GOLD : NAVY;
          if (weaveK > 0) { const pp = up ? INK : PAPER, tint = M[k] ? [232, 206, 150] : [190, 200, 228]; const b = up ? pp : tint; col = col.map((v, q) => lerp(v, b[q], weaveK)); }
          if (risk > 0 && RISK[k]) { const fl = fix > 0 && (i % 4 === 0) ? fix : 0; const rr = [235, 64, 52]; col = col.map((v, q) => lerp(v, rr[q], risk * (1 - fl) * .85)); if (fl > .5) col = [60, 210, 140]; }
          if (woven > 0) {
            // the woven cloth: a warp (vertical) or weft (horizontal) yarn on top in this cell
            const wc = up ? NAVY.map(v => v * 1.3) : GOLD, sh = up ? (1 - Math.abs((i % 1) - .5)) : 1;
            col = col.map((v, q) => lerp(v, wc[q], woven));
          }
          g.globalAlpha = rowK; g.fillStyle = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`;
          if (woven > .02) {
            const gap = c * .08 * woven;
            g.fillRect(x + (up ? gap : 0), y + (up ? 0 : gap), c - (up ? 2 * gap : 0), c - (up ? 0 : 2 * gap));
            // yarn roundness
            const gr = up ? g.createLinearGradient(x, 0, x + c, 0) : g.createLinearGradient(0, y, 0, y + c);
            gr.addColorStop(0, `rgba(0,0,0,${(.45 * woven).toFixed(3)})`); gr.addColorStop(.45, `rgba(255,255,255,${(.18 * woven).toFixed(3)})`); gr.addColorStop(1, `rgba(0,0,0,${(.5 * woven).toFixed(3)})`);
            g.fillStyle = gr; g.fillRect(x, y, c, c);
          } else g.fillRect(x, y, c, c);
        }
      }
      g.globalAlpha = 1;
      // the point-paper grid (fades out as the cloth is woven)
      const gridA = (1 - woven) * .5;
      if (gridA > .01) { g.strokeStyle = `rgba(120,130,150,${(gridA * .35).toFixed(3)})`; g.lineWidth = .5; g.beginPath(); for (let k = 0; k <= N; k++) { g.moveTo(k * c, 0); g.lineTo(k * c, W); g.moveTo(0, k * c); g.lineTo(W, k * c); } g.stroke();
        g.strokeStyle = `rgba(160,170,190,${(gridA * .8).toFixed(3)})`; g.lineWidth = 1; g.beginPath(); for (let k = 0; k <= N; k += 8) { g.moveTo(k * c, 0); g.lineTo(k * c, W); g.moveTo(0, k * c); g.lineTo(W, k * c); } g.stroke(); }
      // the card reader line while the design is punched in
      if (draw < 1) { const yy = rows * c; g.fillStyle = 'rgba(39,190,241,.9)'; g.fillRect(0, yy - 1, W, 2); g.fillStyle = 'rgba(39,190,241,.15)'; g.fillRect(0, yy - 30, W, 30); }
    }
    return { sec, frame };
  })();

  const ALL = [AS, CX, KC, JQ].filter(Boolean);
  function loop(now) { requestAnimationFrame(loop); for (const s of ALL) if (onScreen(s.sec)) s.frame(prog(s.sec), RM ? 0 : now); }
  requestAnimationFrame(loop);
})();
