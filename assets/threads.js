/* Visiocolor — "threads": one fixed layer of glowing silk threads behind the whole page.
   Thin bright cores are drawn on one canvas; a quarter-resolution copy, blurred by CSS, gives the glow.
   The threads part around the pointer like yarn in water, swell with scroll speed, and cross-fade
   to the colours of whichever part of the page is on screen.
     VisioThreads.init(core, glow)        mount
     VisioThreads.palette([...hex], s)    cross-fade the thread colours
     VisioThreads.energy(v)               amplitude/brightness (1 = rest)
     VisioThreads.opacity(v)              dim the whole layer
     VisioThreads.weave(k)                0 free threads → 1 threads pulled straight (a loom)            */
(function (global) {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
  const N = 15, SEG = 90;
  let cv, gv, g, gg, W = 0, H = 0, dpr = 1, on = true;
  let cur = [], from = [], to = [], fadeT = 1, fadeD = 1;
  let energy = 1, energyT = 1, opac = 1, opacT = 1, weaveK = 0, weaveT = 0, vel = 0;
  const ptr = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, vx: 0, vy: 0, in: false };
  const ph = Array.from({ length: N }, (_, i) => ({ a: Math.random() * 6.28, b: Math.random() * 6.28, s: .6 + Math.random() * .8, w: .5 + Math.random(), o: (i - (N - 1) / 2) / N }));

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    gv.width = Math.ceil(W / 4); gv.height = Math.ceil(H / 4); gg.setTransform(1 / 4, 0, 0, 1 / 4, 0, 0);
  }
  function palette(list, s = 1.2) {
    from = cur.length ? cur.map(c => c.slice()) : list.map(hex); to = list.map(hex);
    while (to.length < N) to = to.concat(to); to = to.slice(0, N);
    while (from.length < N) from = from.concat(from); from = from.slice(0, N);
    if (!cur.length) cur = to.map(c => c.slice());
    fadeT = 0; fadeD = Math.max(.01, s);
  }
  function path(i, t) {
    const p = ph[i], pts = [], cy = H * .52, band = Math.min(H * .56, 520);
    const yRow = H * (.12 + .76 * (i + .5) / N);
    for (let k = 0; k <= SEG; k++) {
      const u = k / SEG, x = -40 + u * (W + 80);
      let y = cy + p.o * band * (.75 + .25 * Math.sin(t * .13 + p.a))
        + Math.sin(u * 3.1 * p.w + t * .35 * p.s + p.a) * 46 * energy
        + Math.sin(u * 7.3 + t * .6 * p.s + p.b) * 12 * energy
        + Math.sin(u * 1.4 - t * .21 + i * .3) * 70 * energy;
      y = y + (yRow - y) * weaveK;
      // the pointer parts the threads
      const dx = x - ptr.x, dy = y - ptr.y, d2 = dx * dx + dy * dy, R = 150;
      if (d2 < R * R * 4) { const f = Math.exp(-d2 / (R * R)); y += Math.sign(dy || 1) * f * 46 + ptr.vy * f * .25; }
      pts.push(x, y);
    }
    return pts;
  }
  function stroke(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let k = 2; k < pts.length - 2; k += 2) { const mx = (pts[k] + pts[k + 2]) / 2, my = (pts[k + 1] + pts[k + 3]) / 2; ctx.quadraticCurveTo(pts[k], pts[k + 1], mx, my); } ctx.lineTo(pts[pts.length - 2], pts[pts.length - 1]); ctx.stroke(); }
  let last = 0, t = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    t += RM ? 0 : dt * (1 + Math.min(2.5, Math.abs(vel) * .004));
    vel *= .9;
    energy += (energyT + Math.min(.6, Math.abs(vel) * .0012) - energy) * .06;
    opac += (opacT - opac) * .08; weaveK += (weaveT - weaveK) * .07;
    ptr.vx *= .9; ptr.vy *= .9; ptr.x += (ptr.tx - ptr.x) * .14; ptr.y += (ptr.ty - ptr.y) * .14;
    if (fadeT < 1) { fadeT = Math.min(1, fadeT + dt / fadeD); const k = fadeT * fadeT * (3 - 2 * fadeT); cur = from.map((c, i) => c.map((v, j) => v + (to[i][j] - v) * k)); }
    if (opac < .01) { if (on) { g.clearRect(0, 0, W, H); gg.clearRect(0, 0, W * 4, H * 4); on = false; } cv.style.opacity = gv.style.opacity = 0; return; }
    on = true; cv.style.opacity = opac; gv.style.opacity = opac * .95;
    g.clearRect(0, 0, W, H); gg.clearRect(0, 0, W * 4, H * 4);
    g.globalCompositeOperation = gg.globalCompositeOperation = 'lighter';
    for (let i = 0; i < N; i++) {
      const pts = path(i, t), c = cur[i] || [120, 180, 255], col = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
      const a = (.35 + .4 * (.5 + .5 * Math.sin(t * .5 + ph[i].a))) * Math.min(1.4, energy);
      gg.strokeStyle = col; gg.globalAlpha = a * .5; gg.lineWidth = 22; stroke(gg, pts);
      g.strokeStyle = col; g.globalAlpha = a * .32; g.lineWidth = 3; stroke(g, pts);
      g.globalAlpha = Math.min(1, a * .95); g.strokeStyle = `rgb(${Math.min(255, c[0] * .5 + 140) | 0},${Math.min(255, c[1] * .5 + 140) | 0},${Math.min(255, c[2] * .5 + 140) | 0})`; g.lineWidth = .9; stroke(g, pts);
    }
    g.globalAlpha = gg.globalAlpha = 1;
  }
  function init(core, glow, list) {
    cv = core; gv = glow; g = cv.getContext('2d'); gg = gv.getContext('2d');
    size(); addEventListener('resize', size);
    palette(list || ['#27bef1', '#7a5cff', '#d9b26a'], .01);
    if (matchMedia('(pointer: fine)').matches && !RM) {
      addEventListener('pointermove', e => { ptr.vx = e.clientX - ptr.tx; ptr.vy = e.clientY - ptr.ty; ptr.tx = e.clientX; ptr.ty = e.clientY; if (!ptr.in) { ptr.x = ptr.tx; ptr.y = ptr.ty; ptr.in = true; } }, { passive: true });
      document.addEventListener('pointerleave', () => { ptr.tx = ptr.ty = -1e4; ptr.in = false; });
    }
    requestAnimationFrame(frame);
  }
  global.VisioThreads = { init, palette, energy: v => { energyT = v; }, opacity: v => { opacT = v; }, weave: v => { weaveT = v; }, nudge: v => { vel += v; } };
})(window);
