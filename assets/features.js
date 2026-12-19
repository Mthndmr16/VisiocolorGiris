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
    VCNear(sec).then(() => loadImg('patterns/gen/as_ditsy.webp')).then(img => {
      m = ratioMap(img, 6, S); const base = m.q.pal.map(c => c.slice()), cover = m.q.cover, ground = cover.indexOf(Math.max(...cover));
      const p1 = base.map((c, i) => i === ground ? hex2('#1E2A4A') : c.slice());
      const warm = ['#EBC9C3', '#C08C8E', '#D4AF6A', '#E8D3A2', '#B78A4A'].map(hex2); let w = 0;
      const p2 = p1.map((c, i) => i === ground ? c : warm[(w++) % warm.length]);
      // a soft, tonal pastel colourway: warm oat ground, muted sage / peach / lavender / powder blue, the darkest channel kept as a deep sage line
      const lum = c => .3 * c[0] + .59 * c[1] + .11 * c[2], order = base.map((c, i) => i).filter(i => i !== ground).sort((x, y) => lum(base[x]) - lum(base[y]));
      const pastel = ['#6F7F6C', '#9FB7C9', '#C5B6D9', '#E9B9AE', '#B7CBB2', '#E8D9A8'].map(hex2);
      const p3 = base.map(c => c.slice()); p3[ground] = hex2('#DCCFBE'); order.forEach((ci, n) => { p3[ci] = pastel[Math.min(n, pastel.length - 1)]; });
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
    VCNear(sec).then(() => Promise.all([loadImg('visuals/manken/f_ottoman_elbise.webp'), loadImg('patterns/gen/ottoman.webp')])).then(([a, b]) => { ph = a; pat = b; }).catch(() => {});
    let last = '';
    const ss5 = x => x * x * x * (x * (x * 6 - 15) + 10);
    // the folds of the photographed cloth as a mesh displacement; a = 1 folded, 0 flat
    const DW = (u, v, a) => [a * (Math.sin(v * 3.3 + 1) * .085 + (u - .5) * (v - .5) * .3), a * (Math.sin(u * 4.1) * .065 - (u - .5) * .1)];
    // texture-mapped triangle mesh: every cell is two affine triangles, so the cloth bends without cracks
    function tri(g, img, s0, s1, s2, d0, d1, d2) {
      const den = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1]); if (!den) return;
      const a = ((d1[0] - d0[0]) * (s2[1] - s0[1]) - (d2[0] - d0[0]) * (s1[1] - s0[1])) / den, b = ((d1[1] - d0[1]) * (s2[1] - s0[1]) - (d2[1] - d0[1]) * (s1[1] - s0[1])) / den;
      const c = ((d2[0] - d0[0]) * (s1[0] - s0[0]) - (d1[0] - d0[0]) * (s2[0] - s0[0])) / den, d = ((d2[1] - d0[1]) * (s1[0] - s0[0]) - (d1[1] - d0[1]) * (s2[0] - s0[0])) / den;
      const e = d0[0] - a * s0[0] - c * s0[1], f = d0[1] - b * s0[0] - d * s0[1];
      const cx = (d0[0] + d1[0] + d2[0]) / 3, cy = (d0[1] + d1[1] + d2[1]) / 3, ex = q => [q[0] + (q[0] - cx) * .04 + Math.sign(q[0] - cx) * .6, q[1] + (q[1] - cy) * .04 + Math.sign(q[1] - cy) * .6];
      const A = ex(d0), B = ex(d1), C = ex(d2);
      g.save(); g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.lineTo(C[0], C[1]); g.closePath(); g.clip();
      g.setTransform(a, b, c, d, e, f);
      const x0 = Math.min(s0[0], s1[0], s2[0]), y0 = Math.min(s0[1], s1[1], s2[1]), x1 = Math.max(s0[0], s1[0], s2[0]), y1 = Math.max(s0[1], s1[1], s2[1]);
      g.drawImage(img, x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2, x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2);
      g.restore();
    }
    const FG = 16, FLOWR = [0.0033,-0.0466,0.005,-0.0435,0.0063,-0.0356,0.0049,-0.0308,0.0001,-0.028,-0.0028,-0.023,-0.001,-0.0108,-0.0027,-0.0073,-0.0031,-0.009,-0.001,-0.0053,0.0005,-0.0031,0.0019,-0.0015,0.0046,-0.0023,0.0031,-0.0047,-0.0023,0.0043,-0.0143,0.0124,-0.0196,0.013,0.0037,-0.0462,0.0041,-0.0446,0.0044,-0.037,0.0032,-0.0298,0.001,-0.0264,-0.0004,-0.0203,-0.0004,-0.0105,-0.002,-0.0076,-0.0019,-0.0076,0.0001,-0.0047,0.001,-0.0027,0.0016,-0.0011,0.0024,-0.0023,0.0012,-0.0036,-0.0025,0.0035,-0.0133,0.0097,-0.0189,0.0103,0.0034,-0.0441,0.0012,-0.0439,-0.0001,-0.0359,0.0001,-0.0237,0.0028,-0.0199,0.0018,-0.0141,-0.0004,-0.0086,-0.0009,-0.006,-0.0004,-0.002,0.001,-0.0003,0.0007,0.0001,-0.0007,0.0014,-0.002,-0.0012,-0.0027,-0.0043,-0.0056,0.0011,-0.0148,0.0065,-0.0207,0.0072,-0.0021,-0.0418,-0.0039,-0.0409,-0.0036,-0.0311,-0.0019,-0.0157,-0.0005,-0.0107,-0.0025,-0.0063,-0.0029,-0.0045,-0.002,-0.0034,-0.0006,0.0033,0.0013,0.0063,0.0006,0.0056,-0.0032,0.004,-0.0063,-0.0005,-0.0087,-0.0023,-0.0149,0.0044,-0.024,0.0085,-0.0281,0.0086,-0.0083,-0.0382,-0.0079,-0.0368,-0.0052,-0.0278,-0.0031,-0.0135,-0.0044,-0.0058,-0.0062,-0.0021,-0.0059,-0.0023,-0.0039,-0.004,-0.0003,0.0029,0.0012,0.0089,-0.0002,0.0086,-0.004,0.005,-0.008,0.0001,-0.0138,0.0057,-0.0213,0.0119,-0.0268,0.0131,-0.0284,0.0133,-0.0056,-0.0338,-0.0056,-0.0323,-0.0048,-0.0268,-0.0029,-0.0171,-0.0038,-0.0074,-0.005,-0.0026,-0.0053,-0.0032,-0.0032,-0.0058,0.0008,-0.001,0.0011,0.0066,-0.0019,0.0086,-0.004,0.0064,-0.0062,0.0049,-0.0123,0.0109,-0.0196,0.0143,-0.0247,0.0148,-0.0265,0.0154,-0.0037,-0.0305,-0.0041,-0.0286,-0.004,-0.0254,-0.0025,-0.021,-0.002,-0.0126,-0.0023,-0.0065,-0.0016,-0.0053,0.0005,-0.0047,0.0024,-0.0015,0.0011,0.0033,-0.0026,0.0066,-0.0039,0.0082,-0.0053,0.0092,-0.0114,0.0122,-0.0187,0.014,-0.0236,0.0146,-0.0253,0.0151,-0.0034,-0.0279,-0.0033,-0.026,-0.0025,-0.0232,-0.0017,-0.0202,-0.0011,-0.0142,-0.0007,-0.0084,0.0013,-0.0055,0.0037,-0.0031,0.0039,-0.0003,0.0015,0.003,-0.0018,0.0063,-0.0034,0.0098,-0.0067,0.0119,-0.0135,0.0136,-0.0194,0.0149,-0.0228,0.0158,-0.0238,0.0161,-0.0027,-0.0266,-0.0024,-0.0243,-0.0014,-0.0202,-0.0017,-0.0168,-0.0021,-0.013,-0.0013,-0.0083,0.0014,-0.0049,0.0038,-0.0025,0.0037,0.0004,0.0011,0.0036,-0.0018,0.0064,-0.0044,0.0099,-0.0091,0.0135,-0.0134,0.0153,-0.0167,0.0174,-0.0195,0.0172,-0.02,0.0165,-0.0031,-0.0242,-0.0031,-0.0222,-0.0033,-0.019,-0.0037,-0.0155,-0.0037,-0.0113,-0.0024,-0.0078,0.0007,-0.0048,0.0032,-0.0024,0.0031,0.0003,0.0004,0.0034,-0.003,0.0051,-0.0055,0.0072,-0.0068,0.009,-0.0098,0.01,-0.0124,0.0128,-0.0146,0.0162,-0.0152,0.0175,-0.003,-0.0225,-0.0036,-0.0212,-0.0049,-0.019,-0.0049,-0.0147,-0.0039,-0.0097,-0.0026,-0.0072,0.0004,-0.0042,0.0025,-0.0022,0.0027,-0.0001,0.0009,0.0028,-0.0026,0.0045,-0.004,0.0053,-0.0024,0.0056,-0.0051,0.0064,-0.009,0.0084,-0.0119,0.0154,-0.013,0.0188,-0.0023,-0.0213,-0.0029,-0.0199,-0.0035,-0.0167,-0.0027,-0.0126,-0.0026,-0.0102,-0.0019,-0.0071,0.0003,-0.0026,0.0016,-0.0015,0.0024,-0.0004,0.0017,0.0021,-0.0013,0.0045,-0.0028,0.0058,-0.0019,0.0057,-0.0033,0.006,-0.0075,0.0098,-0.0117,0.017,-0.0131,0.0194,-0.0012,-0.0163,-0.0013,-0.0154,-0.0011,-0.0138,0.0002,-0.0117,0.0004,-0.0104,0.0005,-0.0066,0.0008,-0.0011,0.0012,-0.0004,0.002,-0.0008,0.0019,0.001,-0.0003,0.004,-0.0018,0.0058,-0.0019,0.0063,-0.003,0.0071,-0.0071,0.0121,-0.0119,0.0184,-0.0132,0.0199,0.0012,-0.0126,0.0011,-0.0125,0.0013,-0.012,0.002,-0.011,0.0023,-0.0099,0.0027,-0.0061,0.002,-0.0015,0.0014,0.0001,0.0015,0.0003,0.0016,0.0018,0.0004,0.0047,-0.0008,0.0069,-0.0014,0.0087,-0.0036,0.011,-0.0068,0.014,-0.01,0.0189,-0.011,0.0212,0.0042,-0.011,0.004,-0.0107,0.0034,-0.0101,0.0029,-0.0099,0.0025,-0.0092,0.0026,-0.0055,0.0018,-0.0017,0.0005,0.0004,0.0006,0.0028,0.0014,0.005,0.0006,0.0079,-0.0001,0.0093,-0.001,0.0102,-0.0037,0.013,-0.0054,0.0156,-0.0067,0.0201,-0.0082,0.0228,0.0053,-0.0104,0.0055,-0.01,0.0049,-0.009,0.0033,-0.009,0.0013,-0.0081,0.0013,-0.0032,0.0005,-0.0005,-0.0009,0.0009,-0.0002,0.0051,0.0009,0.0082,0.0003,0.0106,0.0008,0.0102,-0.0003,0.0101,-0.0029,0.013,-0.0036,0.0188,-0.0045,0.0237,-0.0059,0.0255,0.0059,-0.01,0.0062,-0.0096,0.0055,-0.0088,0.0033,-0.0088,-0.0001,-0.0084,0.0002,-0.0032,-0.0002,-0.0004,-0.0013,0.0008,-0.0006,0.0062,0.0005,0.0093,0.0002,0.0114,0.0018,0.01,0.0001,0.0096,-0.0027,0.0125,-0.0035,0.0207,-0.0048,0.0258,-0.0057,0.0271], FLOW = []; for (let q = 0; q < FLOWR.length; q += 2) FLOW.push([FLOWR[q], FLOWR[q + 1]]);
    const CLEAN = [376, 323, 294];
    function flowDraw(g, S, k) {
      const sx = BX * ph.naturalWidth, sy = BY * ph.naturalHeight, ss = BS * ph.naturalWidth, G = FG;
      const src = (i, j) => { const f = FLOW[j * (G + 1) + i]; return [sx + (i / G + f[0] * k) * ss, sy + (j / G + f[1] * k) * ss]; }, dst = (i, j) => [i / G * S, j / G * S];
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
        tri(g, ph, src(i, j), src(i + 1, j), src(i + 1, j + 1), dst(i, j), dst(i + 1, j), dst(i + 1, j + 1));
        tri(g, ph, src(i, j), src(i + 1, j + 1), src(i, j + 1), dst(i, j), dst(i + 1, j + 1), dst(i, j + 1));
      }
    }
    function warpDraw(g, S, a, alpha) {
      const sx = BX * ph.naturalWidth, sy = BY * ph.naturalHeight, ss = BS * ph.naturalWidth, N = 12, base = g.getTransform();
      g.globalAlpha = alpha;
      const src = (u, v) => [sx + u * ss, sy + v * ss], dst = (u, v) => { const d = DW(u, v, a); return [base.a * (u + d[0]) * S + base.e, base.d * (v + d[1]) * S + base.f]; };
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const u0 = i / N, v0 = j / N, u1 = (i + 1) / N, v1 = (j + 1) / N;
        tri(g, ph, src(u0, v0), src(u1, v0), src(u1, v1), dst(u0, v0), dst(u1, v0), dst(u1, v1));
        tri(g, ph, src(u0, v0), src(u1, v1), src(u0, v1), dst(u0, v0), dst(u1, v1), dst(u0, v1));
      }
      g.setTransform(base); g.globalAlpha = 1;
    }
    const flyCv = document.createElement('canvas'); flyCv.width = flyCv.height = 260; flyCv.style.cssText = 'width:100%;height:100%;display:block;border-radius:inherit'; fly.appendChild(flyCv); const fg = flyCv.getContext('2d');
    const patchFig = patchCv.parentElement; { const pins = document.createElement('div'); pins.className = 'cx-pins'; pins.innerHTML = '<i></i><i></i><i></i><i></i>'; patchFig.appendChild(pins); }
    const TILT = (k, z) => `perspective(900px) rotateX(${(16 * k).toFixed(2)}deg) rotateY(${(-24 * k).toFixed(2)}deg) rotateZ(${(-5 * k).toFixed(2)}deg)${z ? ` scale(${(1 - .06 * k).toFixed(3)})` : ''}`;
    function frame(p, now) {
      if (!ph) return;
      const det = smooth(seg(p, .02, .2)), samp = smooth(seg(p, .2, .32)), flyK = seg(p, .3, .43), unw = seg(p, .44, .72), rep = smooth(seg(p, .74, .94));
      sec.style.setProperty('--det', det.toFixed(3)); sec.style.setProperty('--samp', samp.toFixed(3)); sec.style.setProperty('--unw', unw.toFixed(3)); sec.style.setProperty('--rep', rep.toFixed(3));
      sec.style.setProperty('--fly', flyK.toFixed(3));
      steps.forEach((li, i) => li.classList.toggle('on', [det > .5, samp > .5, unw > .5, rep > .5][i]));
      // sample box on the photo
      box.style.left = (BX * 100) + '%'; box.style.top = (BY * 100 * 1) + '%'; box.style.width = (BS * 100) + '%'; box.style.height = (BS * 100 * ph.naturalWidth / ph.naturalHeight) + '%';
      // the lifted square flies from the photo to the middle panel
      const pr = photo.getBoundingClientRect(), cr = patchCv.getBoundingClientRect(), sr = sec.querySelector('.cx-stage').getBoundingClientRect();
      const bx = pr.left + pr.width * BX - sr.left, by = pr.top + pr.height * BY - sr.top, bw = pr.width * BS;
      const ex = cr.left - sr.left, ey = cr.top - sr.top, ew = cr.width;
      const fk = ss5(flyK), pcK = 1 - ss5(seg(unw, 0, .38));
      fly.style.transform = `translate(${lerp(bx, ex, flyK).toFixed(1)}px,${(lerp(by, ey, flyK) - Math.sin(Math.PI * flyK) * 60).toFixed(1)}px) rotate(${(Math.sin(Math.PI * flyK) * -6).toFixed(2)}deg)`;
      fly.style.transformOrigin = '50% 50%';
      fly.style.width = fly.style.height = lerp(bw, ew, flyK).toFixed(1) + 'px'; fly.style.opacity = flyK > 0 ? (1 - smooth(seg(flyK, .97, 1))).toFixed(3) : 0;
      if (flyK > 0 && flyK < 1 && !flyCv.done) { flyCv.done = 1; fg.drawImage(ph, BX * ph.naturalWidth, BY * ph.naturalHeight, BS * ph.naturalWidth, BS * ph.naturalWidth, 0, 0, 260, 260); }
      
      // middle panel: the photographed patch, folded and in perspective, is pulled flat on a mesh; then the clean tile replaces it
      const key = [unw.toFixed(4), (flyK > .95 ? flyK.toFixed(3) : 0), rep.toFixed(3)].join();
      if (key !== last) {
        last = key; const S = patchCv.width; pg.clearRect(0, 0, S, S);
        if (flyK > .96) {
          // landed exactly as photographed. The folds are measured as a flow field between the photo and the clean print
          // (computed from these two images), so the cloth relaxes along its own creases into the flat repeat
          const k = ss5(seg(unw, .04, .86)), c = ss5(seg(unw, .3, .95));
          pg.globalAlpha = smooth(seg(flyK, .96, 1)); flowDraw(pg, S, k); pg.globalAlpha = 1;
          if (c > 0) { pg.globalAlpha = c; pg.drawImage(pat, CLEAN[0], CLEAN[1], CLEAN[2], CLEAN[2], 0, 0, S, S); pg.globalAlpha = 1; }
          const la = .75 * smooth(seg(unw, 0, .12)) * (1 - ss5(seg(unw, .62, .9)));
          if (la > .005) {
            pg.save(); pg.strokeStyle = `rgba(39,190,241,${la.toFixed(3)})`; pg.lineWidth = 1.1; pg.shadowColor = 'rgba(39,190,241,.8)'; pg.shadowBlur = 6;
            const G = FG, amp = 3 * (1 - k);
            for (let a = 0; a <= G; a += 2) for (const ax of [0, 1]) { pg.beginPath(); for (let b = 0; b <= G; b++) { const ii = ax ? a : b, jj = ax ? b : a, f = FLOW[jj * (G + 1) + ii]; const x = (ii / G - f[0] * amp) * S, y = (jj / G - f[1] * amp) * S; b ? pg.lineTo(x, y) : pg.moveTo(x, y); } pg.stroke(); }
            pg.restore();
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
    $('.kc-chips', sec).innerHTML = ['#6E9483', '#A8C0AB', '#E8907A', '#F1C2B3', '#8C7A63', '#F6F0E2'].map(h => `<i style="background:${h}" title="${h}"></i>`).join('');
    // the deck is the same design in its other colourways — a kartela is one pattern in many colours
    const DK = ['hue-rotate(150deg) saturate(1.2)', 'hue-rotate(-40deg) saturate(1.1)', 'hue-rotate(200deg) brightness(.85)', 'hue-rotate(80deg)', 'grayscale(1) sepia(.5) brightness(.9)', 'hue-rotate(260deg) saturate(1.3)'];
    deck.innerHTML = DK.map((f, i) => `<div class="kc-dc" style="--i:${i}"><i class="kc-dci" style="filter:${f}"></i><span class="mono">VC-2027-0${410 + i * 3}</span></div>`).join('');
    VCNear(sec).then(() => { $('.kc-sw', sec).style.backgroundImage = 'url(patterns/gen/kc_pat.webp)'; $$('.kc-dci', deck).forEach(el => { el.style.backgroundImage = 'url(patterns/gen/kc_pat.webp)'; }); });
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
    const sec = $('#jakar'); if (!sec || !window.VisioJacquard) return null;
    const cv = $('.jq-cv', sec), badge = $('.jq-badge', sec), steps = $$('.jq-steps li', sec);
    const N = 120; let J = null, riskN = 0, maxF = 0; const ss5 = x => x * x * x * (x * (x * 6 - 15) + 10);
    VCNear(sec).then(() => loadImg('patterns/gen/jq_pat.webp')).then(img => {
      const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, N, N);
      const d = g.getImageData(0, 0, N, N).data, M = new Uint8Array(N * N), LIFT = new Uint8Array(N * N), RISK = new Uint8Array(N * N), TIE = new Uint8Array(N * N);
      for (let k = 0; k < N * N; k++) M[k] = (.3 * d[k * 4] + .59 * d[k * 4 + 1] + .11 * d[k * 4 + 2]) > 92 ? 1 : 0;
      // true damask: the figure is a warp-faced 5-end satin, the ground the same satin weft-faced
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, s5 = (i * 2 + j) % 5 === 0; LIFT[k] = M[k] ? (s5 ? 0 : 1) : (s5 ? 1 : 0); }
      // a few long weft floats where the figure meets the ground — the risk map finds them, the editor ties them
      for (let j = 3; j < N; j += 11) { const i0 = (j * 7) % (N - 16); for (let i = i0; i < i0 + 12; i++) LIFT[j * N + i] = 0; }
      for (let j = 0; j < N; j++) { let run = 1; for (let i = 1; i <= N; i++) { const same = i < N && LIFT[j * N + i] === LIFT[j * N + i - 1]; if (same) run++; else { if (run >= 8) { riskN++; maxF = Math.max(maxF, run); for (let k = i - run; k < i; k++) { RISK[j * N + k] = 1; if ((k - (i - run)) % 4 === 3) TIE[j * N + k] = 1; } } run = 1; } } }
      const data = new Uint8Array(N * N * 4);
      for (let k = 0; k < N * N; k++) { data[k * 4] = LIFT[k] ? 255 : 0; data[k * 4 + 1] = RISK[k] ? 255 : 0; data[k * 4 + 2] = TIE[k] ? 255 : 0; data[k * 4 + 3] = M[k] ? 255 : 0; }
      try { J = VisioJacquard.create(cv, data, N); } catch (e) { console.warn('jacquard', e); }
    }).catch(() => {});
    let lastP = -1;
    function frame(p, now) {
      if (!J) return;
      const W = cv.clientWidth, H = cv.clientHeight; if (!W) return;
      const M = window.VC_MOB;
      const plan = seg(p, .0, .13), risk = seg(p, .13, .2), fix = ss5(seg(p, .2, .27)), dive = ss5(seg(p, .27, .42)), yarn = ss5(seg(p, .31, .42));
      const weave = seg(p, .38, .76), back = ss5(seg(p, .42, .78)), reveal = ss5(seg(p, .74, .93)), exp = ss5(seg(p, .9, .97));
      // camera: the whole sheet → a dive onto the fell line → pulling back while it weaves → a low raking look at the cloth
      const zFull = Math.min(H * .86, (M ? W * .94 : W * .5)) / N, zMacro = H / (M ? 6 : 8.5), zEnd = zFull * (M ? 1.9 : 2.5);
      const offX = M ? 0 : -W * .2, offY = M ? -H * .14 : 0;
      const sheetC = [N / 2 + offX / zFull, N / 2 + offY / zFull];
      const rows = lerp(7, N * 2.2, ss5(weave));
      const zoomA = Math.exp(lerp(Math.log(zFull), Math.log(zMacro), dive));
      const zoom = Math.exp(lerp(Math.log(zoomA), Math.log(zEnd), back));
      const follow = [N * .38, rows - (H * .18) / zoom];
      let cx = lerp(sheetC[0], follow[0], dive), cy = lerp(sheetC[1], follow[1], dive);
      const endC = [N * .5 + offX / zEnd * .4, N * .62 + offY / zEnd];
      cx = lerp(cx, endC[0], back); cy = lerp(cy, endC[1], back);
      const tilt = .32 * dive * (1 - back) + .62 * reveal, yaw = -.12 * dive + .16 * back - .38 * reveal;
      const light = .55 + now / 1000 * .18 * (1 - reveal) + reveal * Math.PI * 1.3;
      J.draw({ t: now / 1000, cx, cy, zoom, tilt, yaw, rows: yarn > 0 && weave < 1 ? rows : 1e5, plan: plan * N, yarn, risk: risk * (1 - yarn), fix, light });
      const st = [plan > 0 && risk < .3, risk >= .3 && yarn < .5, yarn >= .5 && reveal < .3, reveal >= .3 && exp < .5, exp >= .5];
      if (lastP !== st.indexOf(true)) { lastP = st.indexOf(true); steps.forEach((li, i) => li.classList.toggle('on', st[i])); }
      sec.style.setProperty('--exp', exp.toFixed(3)); sec.style.setProperty('--risk', (risk * (1 - yarn)).toFixed(3));
      badge.textContent = reveal > .3 ? 'Işık döndükçe damask figürü parlıyor · 5\'li çözgü / atkı saten' : yarn > .5 ? `${N} çözgü · gece mavisi ipek · altın metal atkı · ${Math.min(9999, Math.round(rows * 4))} atkı` : fix > .5 ? `✓ ${riskN} yüzme bağlandı · en uzun ${maxF} tel → 4 tel` : risk > 0 ? `⚠ ${riskN} uzun yüzme · en uzun ${maxF} tel` : `Point-paper · ${N} × ${N} ilmek`;
    }
    return { sec, frame };
  })();

  const ALL = [AS, CX, KC, JQ].filter(Boolean);
  function loop(now) { requestAnimationFrame(loop); for (const s of ALL) if (onScreen(s.sec)) s.frame(prog(s.sec), RM ? 0 : now); }
  requestAnimationFrame(loop);
})();
