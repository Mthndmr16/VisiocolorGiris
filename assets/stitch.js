/* Visiocolor — page background: "dikiş".
   One long thread is sewn down the whole page as you scroll: a running stitch (on top, under the cloth,
   on top…) with a needle at its head; ahead of the needle the tailor's chalk line shows where it will go.
   The thread changes colour from section to section like a new spool. Behind it, a cutting-mat dot grid;
   the dots lean toward the pointer like pins to a magnet, and a short loose thread hangs from the pointer.
     VisioStitch.init(canvas, { start: el, colorAt: docY => '#hex' })
     VisioStitch.opacity(v)                                                                        */
(function (global) {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(pointer: fine)').matches;
  const MAXW = 4.2, PATS = .3; let snip = 0, lastHead = 0; const pcache = new Map(); const patOf = img => { if (!img.complete || !img.naturalWidth) return null; let p = pcache.get(img); if (!p) { p = g.createPattern(img, 'repeat'); pcache.set(img, p); } return p; };
  let cv, g, W = 0, H = 0, dpr = 1, opts, PTS = null, CUM = null, y0 = 0, step = 6, head = 0, opac = 1, opacT = 1;
  const ptr = { x: -1e4, y: -1e4, on: false };
  // loose thread at the pointer: verlet rope
  const RN = 18, RL = 7; const rope = Array.from({ length: RN }, () => ({ x: -1e4, y: -1e4, px: -1e4, py: -1e4 }));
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
    const i0 = idxAt(sy - 40), i1 = idxAt(sy + H + 40);
    let hi = i0; while (hi < i1 && CUM[hi] < head) hi++;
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
        const age = head - CUM[i], fray = 1 + .22 * Math.sin(i * 1.7) * Math.sin(i * .31), w = Math.min(MAXW, age * .035) * fray;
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
    // the scissors at the head: blades snip open and shut as they travel
    if (hi > i0 && hi < i1) {
      const x = PTS[hi * 2], y = PTS[hi * 2 + 1] - sy, j = Math.min(CUM.length - 1, hi + 6), ang = Math.atan2(PTS[j * 2 + 1] - sy - y, PTS[j * 2] - x);
      snip += Math.abs(head - lastHead) * .045; lastHead = head;
      const open = .1 + .26 * Math.abs(Math.sin(snip));
      const col = opts.colorAt(PTS[hi * 2 + 1]);
      g.save(); g.translate(x, y); g.rotate(ang); g.scale(1.35, 1.35);
      const blade = (sg) => {
        g.save(); g.rotate(sg * open);
        const gr = g.createLinearGradient(0, -4 * sg, 0, 4 * sg); gr.addColorStop(0, '#f7f9fb'); gr.addColorStop(.5, '#a9b1ba'); gr.addColorStop(1, '#5b626b');
        g.fillStyle = gr; g.beginPath(); g.moveTo(-6, 0); g.lineTo(34, sg * .4); g.quadraticCurveTo(20, sg * 5.5, -4, sg * 5); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = .6; g.stroke();
        // handle ring behind the pivot
        g.strokeStyle = col; g.lineWidth = 3.4; g.beginPath(); g.ellipse(-24, sg * 8, 10, 6.5, sg * .35, 0, 7); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); g.ellipse(-22, sg * 7, 9, 6, sg * .35, Math.PI * 1.1, Math.PI * 1.7); g.stroke();
        g.fillStyle = col; g.beginPath(); g.moveTo(-8, sg * 1); g.lineTo(-14, sg * 4); g.lineTo(-12, sg * 6); g.lineTo(-4, sg * 3); g.fill();
        g.restore();
      };
      g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
      blade(1); blade(-1);
      g.shadowColor = 'transparent';
      g.fillStyle = '#d7dce2'; g.beginPath(); g.arc(0, 0, 2.6, 0, 7); g.fill(); g.fillStyle = '#4d545c'; g.beginPath(); g.arc(0, 0, 1.1, 0, 7); g.fill();
      g.restore();
    }
    // loose thread at the pointer
    if (FINE && ptr.on && !RM) {
      rope[0].x = ptr.x + 8; rope[0].y = ptr.y + 10;
      for (let i = 1; i < RN; i++) { const p = rope[i], vx = (p.x - p.px) * .96, vy = (p.y - p.py) * .96; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + .45; }
      for (let k = 0; k < 6; k++) for (let i = 1; i < RN; i++) { const a = rope[i - 1], b = rope[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, m = (d - RL) / d; if (i === 1) { b.x -= dx * m; b.y -= dy * m; } else { a.x += dx * m * .5; a.y += dy * m * .5; b.x -= dx * m * .5; b.y -= dy * m * .5; } }
      rope[0].x = ptr.x + 8; rope[0].y = ptr.y + 10;
      g.strokeStyle = opts.colorAt(sy + ptr.y); g.lineWidth = 1.6; g.beginPath(); g.moveTo(rope[0].x, rope[0].y);
      for (let i = 1; i < RN - 1; i++) { const mx = (rope[i].x + rope[i + 1].x) / 2, my = (rope[i].y + rope[i + 1].y) / 2; g.quadraticCurveTo(rope[i].x, rope[i].y, mx, my); }
      g.stroke(); const e = rope[RN - 1]; g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(e.x, e.y, 2.2, 0, 7); g.fill();
    }
  }
  function init(canvas, o) {
    cv = canvas; g = cv.getContext('2d'); opts = o;
    build(); addEventListener('resize', build); addEventListener('load', build); setTimeout(build, 1500);
    if (FINE) {
      addEventListener('pointermove', e => { if (!ptr.on) rope.forEach(p => { p.x = p.px = e.clientX + 8; p.y = p.py = e.clientY + 10; }); ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true; }, { passive: true });
      document.addEventListener('pointerleave', () => { ptr.on = false; });
    }
    requestAnimationFrame(frame);
  }
  global.VisioStitch = { init, rebuild: () => PTS && build(), opacity: v => { opacT = v; } };
})(window);
