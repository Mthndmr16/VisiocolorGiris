/* Visiocolor — page background: "dikiş".
   One long thread is sewn down the whole page as you scroll: a running stitch (on top, under the cloth,
   on top…) with a needle at its head; ahead of the needle the tailor's chalk line shows where it will go.
   The thread changes colour from section to section like a new spool. Behind it, a cutting-mat dot grid;
   the dots lean toward the pointer like pins to a magnet, and tailor's shears cut the page open behind it.
     VisioStitch.init(canvas, { start: el, colorAt: docY => '#hex' })
     VisioStitch.opacity(v)                                                                        */
(function (global) {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(pointer: fine)').matches;
  const MAXW = 4.2, PATS = .3; let lastCyc = -1, burst = 0; const BITS = []; const pcache = new Map(); const patOf = img => { if (!img.complete || !img.naturalWidth) return null; let p = pcache.get(img); if (!p) { p = g.createPattern(img, 'repeat'); pcache.set(img, p); } return p; };
  let cv, g, W = 0, H = 0, dpr = 1, opts, PTS = null, CUM = null, y0 = 0, step = 6, head = 0, opac = 1, opacT = 1;
  const ptr = { x: -1e4, y: -1e4, on: false };
  function build() {
    dpr = window.VC_MOB ? 1 : Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = opts.start.getBoundingClientRect(); y0 = r.top + scrollY;
    const end = document.documentElement.scrollHeight;
    const n = Math.ceil((end - y0) / step) + 1; PTS = new Float32Array(n * 2); CUM = new Float32Array(n);
    let px = 0, py = 0, s = 0;
    for (let i = 0; i < n; i++) {
      const y = y0 + i * step, t = (y - y0);
      const x = W * (.5 + .36 * Math.sin(t * .00125 + .6) + .09 * Math.sin(t * .0047 + 1.3) + .03 * Math.sin(t * .019));
      PTS[i * 2] = x; PTS[i * 2 + 1] = y;
      if (i) s += Math.hypot(x - px, y - py); CUM[i] = s; px = x; py = y;
    }
  }
  const idxAt = y => Math.max(0, Math.min(CUM.length - 1, Math.round((y - y0) / step)));
  function frame() {
    requestAnimationFrame(frame);
    opac += (opacT - opac) * .08; cv.style.opacity = opac.toFixed(3);
    if (opac < .01 || !PTS) return;
    const sy = scrollY;
    g.clearRect(0, 0, W, H);
    // cutting-mat dots, pulled toward the pointer
    const G = 34, ox = 0, oy = -(sy % G);
    g.fillStyle = 'rgba(236,231,220,.07)';
    for (let y = oy; y < H + G; y += G) for (let x = (W % G) / 2; x < W; x += G) {
      let dx = 0, dy = 0;
      if (ptr.on) { const ex = ptr.x - x, ey = ptr.y - y, d2 = ex * ex + ey * ey; if (d2 < 32000) { const k = (1 - d2 / 32000) * .35; dx = ex * k; dy = ey * k; } }
      g.fillRect(x + dx - .75, y + dy - .75, 1.5, 1.5);
    }
    // the thread: sewn part up to the needle, chalk line beyond
    const tgt = Math.min(CUM[CUM.length - 1], CUM[idxAt(sy + H * .62)]);
    head += (tgt - head) * (RM ? 1 : .12);
    // the shears cut in bites: while the blades close, the slit runs from the pivot out to the tips;
    // while they open again the shears slide forward over the cut, ready for the next bite
    const SC = window.VC_MOB ? .62 : 1.15, BL = 74 * SC, TH = .58;
    const cyc = Math.floor(head / BL), u = head / BL - cyc, ez = x => x * x * (3 - 2 * x);
    let slitEnd, pivotC, theta;
    if (u < .68) { const k = ez(u / .68); slitEnd = (cyc + k) * BL; pivotC = cyc * BL; theta = TH * (1 - k); }
    else { const k = ez((u - .68) / .32); slitEnd = (cyc + 1) * BL; pivotC = (cyc + k) * BL; theta = TH * k; }
    if (cyc !== lastCyc) { if (cyc > lastCyc && lastCyc >= 0) burst = 1; lastCyc = cyc; }
    const cIdx = c => { let lo = 0, hi2 = CUM.length - 1; while (lo < hi2) { const m = (lo + hi2) >> 1; if (CUM[m] < c) lo = m + 1; else hi2 = m; } return lo; };
    const i0 = idxAt(sy - 40), i1 = idxAt(sy + H + 40);
    let hi = i0; while (hi < i1 && CUM[hi] < slitEnd) hi++;
    // chalk guide ahead
    g.save(); g.setLineDash([3, 9]); g.strokeStyle = 'rgba(236,231,220,.16)'; g.lineWidth = 1.2; g.beginPath();
    for (let i = Math.max(i0, hi); i <= i1; i++) { const x = PTS[i * 2], y = PTS[i * 2 + 1] - sy; i === Math.max(i0, hi) ? g.moveTo(x, y) : g.lineTo(x, y); }
    g.stroke(); g.restore();
    // the cut: behind the scissors the page is slit open and the slit gapes wider as it ages;
    // inside, the cloth underneath shows — the patterns we generated, a different one for every section
    if (hi > i0 + 2) {
      const L = [], R = [], segPat = [];
      for (let i = i0; i < Math.min(hi, i1); i++) {
        const x = PTS[i * 2], y = PTS[i * 2 + 1] - sy, j = Math.min(CUM.length - 1, i + 1), k = Math.max(0, i - 1);
        let nx = -(PTS[j * 2 + 1] - PTS[k * 2 + 1]), ny = PTS[j * 2] - PTS[k * 2]; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        const age = slitEnd - CUM[i], fray = 1 + .22 * Math.sin(i * 1.7) * Math.sin(i * .31), w = Math.min(MAXW, age * .035) * fray;
        L.push(x + nx * w, y + ny * w); R.push(x - nx * w, y - ny * w); segPat.push(opts.patAt ? opts.patAt(PTS[i * 2 + 1]) : null);
      }
      const n = L.length / 2;
      // fill chunk by chunk (one pattern per section)
      let a0 = 0;
      while (a0 < n - 1) {
        let a1 = a0; while (a1 < n - 1 && segPat[a1 + 1] === segPat[a0]) a1++;
        const img = segPat[a0], pat = img && patOf(img);
        g.beginPath(); g.moveTo(L[a0 * 2], L[a0 * 2 + 1]);
        for (let q = a0 + 1; q <= Math.min(n - 1, a1 + 1); q++) g.lineTo(L[q * 2], L[q * 2 + 1]);
        for (let q = Math.min(n - 1, a1 + 1); q >= a0; q--) g.lineTo(R[q * 2], R[q * 2 + 1]);
        g.closePath();
        if (pat) { pat.setTransform(new DOMMatrix().translate(0, -sy * .92).scale(PATS)); g.fillStyle = pat; } else g.fillStyle = '#1b1a1e';
        g.fill(); g.fillStyle = 'rgba(8,8,12,.28)'; g.fill();
        a0 = a1 + 1;
      }
      // the cut edges: a dark lip, a lit rim, and loose fibres where the blades went through
      const edge = (A, light) => { g.beginPath(); for (let q = 0; q < n; q++) q ? g.lineTo(A[q * 2], A[q * 2 + 1]) : g.moveTo(A[0], A[1]); g.strokeStyle = light ? 'rgba(236,231,220,.22)' : 'rgba(0,0,0,.65)'; g.lineWidth = light ? 1 : 2.2; g.stroke(); };
      edge(L, false); edge(R, false); edge(L, true); edge(R, true);
      g.strokeStyle = 'rgba(236,231,220,.28)'; g.lineWidth = .7; g.beginPath();
      for (let q = 2; q < n; q += 3) { const s2 = (q * 7919) % 13 / 13; if (s2 < .35) continue; for (const A of [L, R]) { const x = A[q * 2], y = A[q * 2 + 1], dx = A[q * 2 + 2] - A[q * 2 - 2] || 0, dy = A[q * 2 + 3] - A[q * 2 - 1] || 0, d = Math.hypot(dx, dy) || 1, len = 2 + s2 * 4, sg = A === L ? 1 : -1; g.moveTo(x, y); g.lineTo(x - dy / d * len * sg + dx / d * 1.5, y + dx / d * len * sg + dy / d * 1.5); } }
      g.stroke();
    }
    // fibres that spring off the cloth each time the blades close
    const sIdx = Math.min(CUM.length - 1, cIdx(slitEnd));
    if (burst > 0 && !RM) { burst = 0; const ex = PTS[sIdx * 2], ey = PTS[sIdx * 2 + 1] - sy; for (let q = 0; q < 7; q++) { const a = Math.random() * 6.283; BITS.push({ x: ex, y: ey, vx: Math.cos(a) * (.6 + Math.random() * 1.6), vy: Math.sin(a) * (.6 + Math.random() * 1.2) - 1.2, r: Math.random() * 6.283, vr: (Math.random() - .5) * .3, l: 3 + Math.random() * 6, t: 0, sy }); } }
    for (let q = BITS.length - 1; q >= 0; q--) { const b = BITS[q]; b.t += 1 / 60; if (b.t > 1.1) { BITS.splice(q, 1); continue; } b.vy += .08; b.x += b.vx; b.y += b.vy; b.r += b.vr;
      g.save(); g.translate(b.x, b.y - (sy - b.sy)); g.rotate(b.r); g.strokeStyle = `rgba(236,231,220,${(.5 * (1 - b.t / 1.1)).toFixed(3)})`; g.lineWidth = .8; g.beginPath(); g.moveTo(-b.l / 2, 0); g.quadraticCurveTo(0, 1.5, b.l / 2, 0); g.stroke(); g.restore(); }
    // the tailor's shears at the pivot
    const pIdx = Math.min(CUM.length - 1, cIdx(pivotC));
    if (pIdx > i0 && pIdx < i1) {
      const x = PTS[pIdx * 2], y = PTS[pIdx * 2 + 1] - sy, j = Math.min(CUM.length - 1, pIdx + 8), ang = Math.atan2(PTS[j * 2 + 1] - sy - y, PTS[j * 2] - x);
      const col = opts.colorAt(PTS[pIdx * 2 + 1]);
      g.save(); g.translate(x, y); g.rotate(ang); g.scale(SC, SC);
      const L = 74;
      const blade = (sg, under) => {
        g.save(); g.rotate(sg * theta * .5);
        // body: polished flat face, darker for the blade underneath
        const gr = g.createLinearGradient(0, 0, 0, sg * 9);
        if (under) { gr.addColorStop(0, '#7d858e'); gr.addColorStop(.5, '#9aa2ab'); gr.addColorStop(1, '#4b5159'); }
        else { gr.addColorStop(0, '#c9cfd6'); gr.addColorStop(.35, '#f4f6f8'); gr.addColorStop(.7, '#aab2bb'); gr.addColorStop(1, '#6c747d'); }
        g.fillStyle = gr; g.beginPath(); g.moveTo(-10, 0); g.lineTo(L - 4, 0); g.quadraticCurveTo(L + 1, sg * .6, L - 2, sg * 2.2);
        g.bezierCurveTo(L * .62, sg * 6.5, L * .25, sg * 9, -2, sg * 9.5); g.quadraticCurveTo(-10, sg * 8, -12, sg * 3); g.closePath(); g.fill();
        // bevelled cutting edge: a darker strip, then a bright hone line right at the edge
        const bv = g.createLinearGradient(0, 0, 0, sg * 2.6); bv.addColorStop(0, under ? '#c3c9cf' : '#ffffff'); bv.addColorStop(.35, '#8e969f'); bv.addColorStop(1, 'rgba(90,96,104,0)');
        g.fillStyle = bv; g.beginPath(); g.moveTo(-6, 0); g.lineTo(L - 4, 0); g.lineTo(L - 6, sg * 1.4); g.lineTo(-6, sg * 2.6); g.closePath(); g.fill();
        // a moving glint along the spine
        g.strokeStyle = `rgba(255,255,255,${under ? .18 : .55})`; g.lineWidth = .9; g.beginPath(); g.moveTo(2, sg * 7.6); g.bezierCurveTo(L * .3, sg * 7, L * .6, sg * 4.6, L - 6, sg * 1.6); g.stroke();
        g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = .7; g.beginPath(); g.moveTo(-10, 0); g.lineTo(L - 4, 0); g.quadraticCurveTo(L + 1, sg * .6, L - 2, sg * 2.2); g.bezierCurveTo(L * .62, sg * 6.5, L * .25, sg * 9, -2, sg * 9.5); g.stroke();
        // offset handle: a shank bending away from the cloth, then a moulded finger loop
        const big = sg > 0, cx = big ? -44 : -40, cy = sg * (big ? 15 : 13), rx = big ? 20 : 15, ry = big ? 11 : 9;
        const hg = g.createLinearGradient(0, sg * 4, 0, sg * 26); hg.addColorStop(0, col); hg.addColorStop(1, '#14151a');
        g.fillStyle = hg; g.beginPath(); g.moveTo(-8, sg * 2); g.quadraticCurveTo(-18, sg * 3, -26, sg * (big ? 8 : 7)); g.lineTo(-24, sg * (big ? 13 : 11)); g.quadraticCurveTo(-16, sg * 9, -6, sg * 8); g.closePath(); g.fill();
        g.lineWidth = 6; g.strokeStyle = hg; g.beginPath(); g.ellipse(cx, cy, rx, ry, sg * .18, 0, 6.2832); g.stroke();
        g.lineWidth = 1.1; g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(cx, cy, rx + 2, ry + 2, sg * .18, Math.PI * (big ? 1.05 : 1.15), Math.PI * 1.65); g.stroke();
        g.strokeStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.ellipse(cx, cy, rx - 3, ry - 3, sg * .18, 0, 6.2832); g.stroke();
        g.restore();
      };
      g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 14; g.shadowOffsetX = 5; g.shadowOffsetY = 9;
      blade(1, true); blade(-1, false);
      g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetX = g.shadowOffsetY = 0;
      // the pivot screw
      const sc = g.createRadialGradient(-1.2, -1.2, .3, 0, 0, 5); sc.addColorStop(0, '#ffffff'); sc.addColorStop(.5, '#b9c0c8'); sc.addColorStop(1, '#4d545c');
      g.fillStyle = sc; g.beginPath(); g.arc(0, 0, 4.6, 0, 6.2832); g.fill();
      g.strokeStyle = '#3a4047'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-2.6, 1.2); g.lineTo(2.6, -1.2); g.stroke();
      g.restore();
    }
  }
  function init(canvas, o) {
    cv = canvas; g = cv.getContext('2d'); opts = o;
    build(); addEventListener('resize', build); addEventListener('load', build); setTimeout(build, 1500);
    if (FINE) {
      addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true; }, { passive: true });
      document.addEventListener('pointerleave', () => { ptr.on = false; });
    }
    requestAnimationFrame(frame);
  }
  global.VisioStitch = { init, rebuild: () => PTS && build(), opacity: v => { opacT = v; } };
})(window);
