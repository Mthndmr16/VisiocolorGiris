/* Visiocolor — procedural textile pattern engine
   Generates seamless tiles on canvas from a seed + palette (channels).
   Everything visual in the prototype comes from here: no stock imagery. */
(function (global) {
  'use strict';

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Curated channel sets — named like real colourist recipes
  const PALETTES = {
    civit:   ['#1d2f6f', '#e9e4d6', '#8fa3c8', '#c86b3c', '#f2c14e'],
    kokboya: ['#6b1e22', '#efe3d0', '#b8382e', '#d99a5b', '#2f3b2f'],
    safran:  ['#f1c35a', '#2b2b2b', '#e07a2e', '#f6ebd3', '#5b7f5c'],
    nane:    ['#dfeee6', '#1f4d3a', '#8fc1a9', '#f3f0e6', '#c48b5a'],
    gece:    ['#15161a', '#d6cfc0', '#4b5a8a', '#9b2a3a', '#b48c4a'],
    pudra:   ['#f1dcd6', '#6e3d4b', '#c99aa4', '#fbf6f2', '#8a9a7b'],
    turkuaz: ['#0c6f7c', '#f4efe3', '#e2a344', '#133b4a', '#d8d2c3'],
    toprak:  ['#8a5a3a', '#f0e6d2', '#4d3a2a', '#c8a26b', '#6e7a5a'],
    fusya:   ['#c0247a', '#f6f1ec', '#2a2a3a', '#f3a8c6', '#4d9a8a'],
    zeytin:  ['#55602e', '#efe9d4', '#a3a86b', '#2a2d1c', '#d4b37a'],
  };

  const TYPES = ['botanik', 'damask', 'geometrik', 'paisley', 'ikat', 'puantiye', 'sal'];

  function hex2rgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // Draw one seamless tile. Returns the canvas.
  function tile(opts) {
    const o = Object.assign({ size: 320, type: 'botanik', seed: 1, palette: PALETTES.civit }, opts);
    const S = o.size, rnd = mulberry32(o.seed * 9973 + 17);
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const P = o.palette;
    g.fillStyle = P[0];
    g.fillRect(0, 0, S, S);

    // draw at 9 offsets so shapes crossing edges wrap → seamless
    const wrap = (fn) => {
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        g.save(); g.translate(dx * S, dy * S); fn(mulberry32(o.seed * 7 + 3)); g.restore();
      }
    };

    const leaf = (x, y, r, a, col) => {
      g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col;
      g.beginPath(); g.moveTo(0, -r);
      g.bezierCurveTo(r * 0.75, -r * 0.6, r * 0.75, r * 0.6, 0, r);
      g.bezierCurveTo(-r * 0.75, r * 0.6, -r * 0.75, -r * 0.6, 0, -r);
      g.fill();
      g.strokeStyle = P[0]; g.lineWidth = Math.max(1, r * 0.06);
      g.beginPath(); g.moveTo(0, -r * 0.9); g.lineTo(0, r * 0.9); g.stroke();
      g.restore();
    };
    const petal = (x, y, r, n, col, col2) => {
      g.save(); g.translate(x, y);
      for (let i = 0; i < n; i++) {
        g.rotate((Math.PI * 2) / n);
        g.fillStyle = col; g.beginPath();
        g.ellipse(0, r * 0.55, r * 0.28, r * 0.55, 0, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = col2; g.beginPath(); g.arc(0, 0, r * 0.26, 0, Math.PI * 2); g.fill();
      g.restore();
    };
    const drop = (x, y, r, a, col, col2) => {
      g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col;
      g.beginPath(); g.moveTo(0, -r * 1.3);
      g.bezierCurveTo(r * 1.1, -r * 0.4, r * 0.9, r * 0.9, 0, r);
      g.bezierCurveTo(-r * 0.9, r * 0.9, -r * 0.6, -r * 0.1, 0, -r * 1.3);
      g.fill();
      g.strokeStyle = col2; g.lineWidth = Math.max(1, r * 0.08);
      g.beginPath(); g.moveTo(0, -r * 0.9);
      g.bezierCurveTo(r * 0.6, -r * 0.3, r * 0.5, r * 0.5, 0, r * 0.6);
      g.bezierCurveTo(-r * 0.5, r * 0.5, -r * 0.3, 0, 0, -r * 0.9); g.stroke();
      g.fillStyle = col2; g.beginPath(); g.arc(0, r * 0.2, r * 0.15, 0, Math.PI * 2); g.fill();
      g.restore();
    };

    switch (o.type) {
      case 'botanik': {
        wrap((rnd) => {
          for (let i = 0; i < 9; i++) {
            const x = rnd() * S, y = rnd() * S, r = S * (0.08 + rnd() * 0.09), a = rnd() * 6.28;
            // stem
            g.strokeStyle = P[4]; g.lineWidth = r * 0.12; g.lineCap = 'round';
            g.beginPath(); g.moveTo(x, y);
            g.quadraticCurveTo(x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4, x + Math.cos(a + 0.6) * r * 2.4, y + Math.sin(a + 0.6) * r * 2.4);
            g.stroke();
            leaf(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.7, a + 1.2, P[2]);
            leaf(x + Math.cos(a + 0.6) * r * 1.8, y + Math.sin(a + 0.6) * r * 1.8, r * 0.6, a - 0.4, P[2]);
            petal(x, y, r, 5 + Math.floor(rnd() * 3), P[1], P[3]);
          }
          for (let i = 0; i < 24; i++) {
            g.fillStyle = P[3]; g.globalAlpha = 0.9;
            g.beginPath(); g.arc(rnd() * S, rnd() * S, 1.5 + rnd() * 2.5, 0, 6.28); g.fill();
            g.globalAlpha = 1;
          }
        });
        break;
      }
      case 'damask': {
        // mirrored quadrant motif → classic symmetric damask
        const q = document.createElement('canvas'); q.width = q.height = S / 2;
        const qg = q.getContext('2d');
        const r2 = mulberry32(o.seed * 31 + 5);
        qg.fillStyle = P[1]; qg.globalAlpha = 0.95;
        for (let i = 0; i < 14; i++) {
          const x = r2() * S / 2, y = r2() * S / 2, r = S * (0.03 + r2() * 0.06);
          qg.beginPath(); qg.ellipse(x, y, r, r * (0.4 + r2()), r2() * 3, 0, 6.28); qg.fill();
        }
        qg.strokeStyle = P[2]; qg.lineWidth = S * 0.012; qg.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
          qg.beginPath(); qg.moveTo(r2() * S / 2, r2() * S / 2);
          qg.bezierCurveTo(r2() * S / 2, r2() * S / 2, r2() * S / 2, r2() * S / 2, r2() * S / 2, r2() * S / 2); qg.stroke();
        }
        qg.fillStyle = P[3];
        for (let i = 0; i < 6; i++) { qg.beginPath(); qg.arc(r2() * S / 2, r2() * S / 2, S * 0.015, 0, 6.28); qg.fill(); }
        // tile mirrors
        g.drawImage(q, 0, 0);
        g.save(); g.translate(S, 0); g.scale(-1, 1); g.drawImage(q, 0, 0); g.restore();
        g.save(); g.translate(0, S); g.scale(1, -1); g.drawImage(q, 0, 0); g.restore();
        g.save(); g.translate(S, S); g.scale(-1, -1); g.drawImage(q, 0, 0); g.restore();
        // centre medallion
        g.save(); g.translate(S / 2, S / 2); petal(0, 0, S * 0.11, 8, P[2], P[3]); g.restore();
        break;
      }
      case 'geometrik': {
        const n = 4 + Math.floor(rnd() * 3), cell = S / n;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const x = i * cell, y = j * cell, k = Math.floor(rnd() * 4);
          g.fillStyle = P[1 + ((i + j) % 2)];
          g.beginPath();
          if (k === 0) { g.moveTo(x, y); g.lineTo(x + cell, y); g.lineTo(x, y + cell); }
          else if (k === 1) { g.moveTo(x + cell, y); g.lineTo(x + cell, y + cell); g.lineTo(x, y + cell); }
          else if (k === 2) { g.arc(x + cell / 2, y + cell / 2, cell * 0.42, 0, 6.28); }
          else { g.rect(x + cell * 0.2, y + cell * 0.2, cell * 0.6, cell * 0.6); }
          g.fill();
          if (rnd() > 0.6) { g.fillStyle = P[3]; g.beginPath(); g.arc(x + cell / 2, y + cell / 2, cell * 0.1, 0, 6.28); g.fill(); }
        }
        g.strokeStyle = P[4]; g.lineWidth = 2; g.globalAlpha = 0.5;
        for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, S); g.stroke(); g.beginPath(); g.moveTo(0, i * cell); g.lineTo(S, i * cell); g.stroke(); }
        g.globalAlpha = 1;
        break;
      }
      case 'paisley': {
        wrap((rnd) => {
          for (let i = 0; i < 7; i++) {
            const x = rnd() * S, y = rnd() * S, r = S * (0.07 + rnd() * 0.08);
            drop(x, y, r, rnd() * 6.28, P[1 + Math.floor(rnd() * 2)], P[3]);
          }
          for (let i = 0; i < 40; i++) {
            g.fillStyle = P[4]; g.beginPath(); g.arc(rnd() * S, rnd() * S, 1 + rnd() * 2, 0, 6.28); g.fill();
          }
        });
        break;
      }
      case 'ikat': {
        const bands = 10 + Math.floor(rnd() * 6), bw = S / bands;
        for (let b = 0; b < bands; b++) {
          g.fillStyle = P[1 + (b % 3)];
          for (let y = 0; y < S; y += 4) {
            const j = (rnd() - 0.5) * bw * 0.9;
            g.fillRect(b * bw + j, y, bw * 0.75, 4);
          }
        }
        // chevrons
        g.strokeStyle = P[4]; g.lineWidth = S * 0.02; g.globalAlpha = 0.6;
        for (let y = 0; y <= S; y += S / 4) {
          g.beginPath();
          for (let x = 0; x <= S; x += S / 8) g.lineTo(x, y + ((x / (S / 8)) % 2 ? S / 16 : -S / 16));
          g.stroke();
        }
        g.globalAlpha = 1;
        break;
      }
      case 'puantiye': {
        const n = 5 + Math.floor(rnd() * 4), cell = S / n;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const off = (j % 2) * cell / 2;
          const x = ((i * cell + off) % S), y = j * cell + cell / 2;
          g.fillStyle = P[1 + ((i * 3 + j) % 3)];
          const rr = cell * (0.18 + rnd() * 0.12);
          wrap(() => { g.beginPath(); g.arc(x + cell / 2, y, rr, 0, 6.28); g.fill(); });
        }
        break;
      }
      case 'sal': {
        // shawl / kilim: diamonds + hooks
        const n = 3 + Math.floor(rnd() * 2), cell = S / n;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const cx = i * cell + cell / 2, cy = j * cell + cell / 2;
          for (let k = 3; k >= 0; k--) {
            const r = cell * 0.46 * (k + 1) / 4;
            g.fillStyle = P[(k + i + j) % 4 + 1];
            g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy); g.closePath(); g.fill();
          }
        }
        g.strokeStyle = P[0]; g.lineWidth = S * 0.01;
        for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(0, i * cell); g.lineTo(S, i * cell); g.stroke(); }
        break;
      }
    }
    return c;
  }

  // Fill an element's background with a tile (CSS repeat)
  function apply(el, opts) {
    const c = tile(opts);
    el.style.backgroundImage = `url(${c.toDataURL('image/png')})`;
    el.style.backgroundSize = (opts && opts.css) || `${c.width / 2}px`;
    return c;
  }

  // Hash a string to a seed
  function seedOf(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 100000; }

  // Weave animation: threads in palette colours knit a rect over time (used in hero / loaders)
  function weave(canvas, palette, opts) {
    const o = Object.assign({ speed: 1, density: 14 }, opts);
    const g = canvas.getContext('2d');
    let w, h, t = 0, raf, running = true;
    const resize = () => { const r = canvas.getBoundingClientRect(); w = canvas.width = r.width * devicePixelRatio; h = canvas.height = r.height * devicePixelRatio; };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(canvas);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frame = () => {
      t += 0.004 * o.speed;
      g.clearRect(0, 0, w, h);
      const th = Math.max(2, w / 160);
      const rows = o.density;
      for (let i = 0; i < rows; i++) {
        const y = (i + 0.5) * (h / rows);
        g.strokeStyle = palette[i % palette.length];
        g.lineWidth = th * (1.2 + 0.8 * Math.sin(t * 3 + i));
        g.globalAlpha = 0.85;
        g.beginPath();
        for (let x = 0; x <= w; x += 6 * devicePixelRatio) {
          const yy = y + Math.sin(x / (w / 14) + t * 6 + i * 0.7) * (h / rows) * 0.45 * Math.sin(t * 1.3 + i);
          x === 0 ? g.moveTo(x, yy) : g.lineTo(x, yy);
        }
        g.stroke();
      }
      g.globalAlpha = 1;
      if (running && !reduce) raf = requestAnimationFrame(frame);
    };
    frame();
    return () => { running = false; cancelAnimationFrame(raf); ro.disconnect(); };
  }

  global.VisioPatterns = { tile, apply, seedOf, weave, PALETTES, TYPES, hex2rgb, rng: mulberry32 };
})(window);
