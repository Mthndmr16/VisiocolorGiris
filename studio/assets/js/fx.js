/* Visiocolor FX: aurora, fabric-curtain transitions, dye cursor + thread trail, spotlight, tilt, magnetic buttons, word reveal, stitches, shuttle, odometers, sewn preloader */
(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const VP = window.VisioPatterns;

  // ── Aurora ─────────────────────────────────────────────────
  /* Five dye clouds drifting over the linen. They are soft and slow, so they are painted into one
     small canvas (~200 px wide) about 12 times a second and stretched to the window: one layer,
     a handful of pixels, instead of five full-screen layers composited every frame. */
  (() => {
    const cv = document.createElement('canvas'); cv.className = 'fx-aurora'; cv.setAttribute('aria-hidden', 'true');
    document.body.prepend(cv);
    const g = cv.getContext('2d');
    const blobs = ['#2742a6', '#b8382e', '#d9a441', '#2e7d5b', '#6e3d4b'].map((c, i) => ({ rgb: VP.hex2rgb(c), l: (10 + i * 18) / 100, t: ((i * 37) % 70) / 100, x0: -10 + i * 5, y0: i * 4, x1: 15 - i * 8, y1: -10 + i * 6, T: (34 + i * 9) * 1000 }));
    let W = 0, H = 0, s = 1;
    const size = () => { W = innerWidth; H = innerHeight; cv.width = 200; cv.height = Math.max(60, Math.round(200 * H / W)); s = cv.width / W; };
    size(); addEventListener('resize', size);
    const t0 = performance.now() - Math.random() * 40000;
    const draw = now => {
      g.clearRect(0, 0, cv.width, cv.height);
      const vw = W / 100, vh = H / 100;
      for (const b of blobs) {
        const p = (1 - Math.cos(Math.PI * ((now - t0) % (2 * b.T)) / b.T)) / 2; // ease-in-out, alternating
        const r = 30 * vw * (1 + .25 * p);
        const cx = -.1 * W + b.l * 1.2 * W + 30 * vw + (b.x0 + (b.x1 - b.x0) * p) * vw;
        const cy = -.1 * H + b.t * 1.2 * H + 30 * vw + (b.y0 + (b.y1 - b.y0) * p) * vh;
        const [R, G, B] = b.rgb, gr = g.createRadialGradient(cx * s, cy * s, 0, cx * s, cy * s, r * s);
        gr.addColorStop(0, `rgba(${R},${G},${B},1)`); gr.addColorStop(.35, `rgba(${R},${G},${B},.45)`); gr.addColorStop(.72, `rgba(${R},${G},${B},0)`);
        g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
      }
    };
    draw(performance.now());
    if (reduce) return;
    let last = 0;
    const loop = now => { if (!document.hidden && now - last > 80) { last = now; draw(now); } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  })();

  // ── Fabric curtain transitions (seamless: critical CSS covers the page until this mounts) ──
  (() => {
    const c = document.createElement('div'); c.className = 'fx-curtain'; c.setAttribute('aria-hidden', 'true');
    const pats = ['damask', 'botanik', 'paisley', 'sal', 'ikat', 'geometrik'];
    c.innerHTML = Array.from({ length: 6 }, (_, i) => `<i style="--i:${i}"><b></b></i>`).join('') + '<span class="word"></span>';
    document.body.append(c);
    const hems = ['#d9a441', '#b8382e', '#2742a6', '#2e7d5b', '#c0247a', '#0c6f7c'];
    const dress = () => { if (!VP) return; const types = [...VP.TYPES].sort(() => Math.random() - .5); const pk = Object.keys(VP.PALETTES); const hem = hems[Math.floor(Math.random() * hems.length)];
      c.querySelectorAll('i').forEach((p, i) => { const pal = VP.PALETTES[pk[Math.floor(Math.random() * pk.length)]]; const t = VP.tile({ size: 180, type: types[i % types.length], palette: ['#17191c', pal[1], pal[2], pal[3], pal[4]], seed: Math.floor(Math.random() * 9999) }); p.style.setProperty('--pat', `url(${t.toDataURL()})`); p.style.setProperty('--hem', hem); }); };
    let entering = null; try { entering = sessionStorage.getItem('vc-curtain'); sessionStorage.removeItem('vc-curtain'); } catch (e) {}
    if (entering && !reduce) {
      c.querySelector('.word').textContent = entering === '1' ? '' : entering;
      c.classList.add('out'); document.documentElement.style.setProperty('--rd', '.55s');
      // hand over from the critical overlay to the animated curtain without a gap
      requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('curtained')));
      setTimeout(() => c.classList.remove('out'), 1200);
    } else document.documentElement.classList.remove('curtained');
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]'); if (!a || reduce) return;
      const href = a.getAttribute('href'); if (!href || href.startsWith('#') || a.target === '_blank' || /^https?:/.test(href) || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      const label = (a.querySelector('b')?.textContent || a.getAttribute('aria-label') || a.textContent).trim().split('\n')[0].slice(0, 36);
      c.querySelector('.word').textContent = label;
      dress(); c.classList.add('in');
      try { sessionStorage.setItem('vc-curtain', label || '1'); } catch (err) {}
      setTimeout(() => { location.href = href; }, 920);
    }, true);
    addEventListener('pageshow', (e) => { if (e.persisted) { c.classList.remove('in'); document.documentElement.classList.remove('curtained'); } });
  })();

  // ── Preloader (once per session): the mark is sewn ─────────
  (() => {
    let seen = false; try { seen = sessionStorage.getItem('vc-seen'); } catch (e) {}
    if (seen || document.body.dataset.shell === 'none' || document.documentElement.classList.contains('curtained')) return;
    const l = document.createElement('div'); l.className = 'fx-loader';
    l.innerHTML = `<svg viewBox="0 0 100 100"><path d="M50 8 L92 50 L50 92 L8 50 Z" stroke="#ecebe6"/><path d="M50 8 L50 92" stroke="#2742a6"/><path d="M8 50 L92 50" stroke="#b8382e"/><path d="M29 29 L71 71 M71 29 L29 71" stroke="#d9a441"/><circle class="fill" cx="50" cy="50" r="4" style="color:#ecebe6"/></svg><p>İplik geçiriliyor</p>`;
    document.body.append(l);
    setTimeout(() => { l.classList.add('done'); try { sessionStorage.setItem('vc-seen', '1'); } catch (e) {} setTimeout(() => l.remove(), 600); }, reduce ? 0 : 1500);
  })();

  // ── Dye cursor + thread trail ──────────────────────────────
  if (fine && !reduce) {
    const cur = document.createElement('div'); cur.className = 'fx-cursor hide'; document.body.append(cur);
    const tc = document.createElement('canvas'); tc.className = 'fx-thread'; document.body.append(tc); const tg = tc.getContext('2d');
    const fit = () => { tc.width = innerWidth * devicePixelRatio; tc.height = innerHeight * devicePixelRatio; tg.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); }; fit(); addEventListener('resize', fit);
    let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y; const trail = []; let threadCol = '#d9a441';
    addEventListener('pointermove', (e) => {
      tx = e.clientX; ty = e.clientY; cur.classList.remove('hide');
      const t = e.target.closest && e.target.closest('a, button, input, select, textarea, label, [data-tilt], canvas, .chip');
      cur.classList.toggle('hot', !!t);
      const chip = e.target.closest && e.target.closest('.chip, [data-hex], .sw');
      const col = chip && (getComputedStyle(chip).getPropertyValue('--c').trim() || chip.dataset.hex);
      if (col && /^#/.test(col)) { cur.classList.add('sample'); cur.style.setProperty('--c', col); cur.dataset.label = col.toUpperCase(); threadCol = col; } else cur.classList.remove('sample');
    });
    document.addEventListener('mouseleave', () => cur.classList.add('hide'));
    let active = false, lastMove = 0;
    // while the mouse rests the thread canvas is hidden: an idle full-screen layer would still be re-blended every frame
    let box = null; const hideTc = () => { tc.style.visibility = 'hidden'; }; hideTc();
    addEventListener('pointermove', () => { lastMove = performance.now(); if (!active) { active = true; tc.style.visibility = 'visible'; loop(); } });
    function loop() {
      if (performance.now() - lastMove > 900 && trail.length === 0) { active = false; if (box) tg.clearRect(...box); box = null; hideTc(); return; }
      cur.style.transform = `translate(${tx}px, ${ty}px)`;
      x += (tx - x) * .35; y += (ty - y) * .35;
      trail.push({ x, y, t: performance.now(), c: threadCol }); while (trail.length && performance.now() - trail[0].t > 650) trail.shift();
      // clear only where the thread was (dirty rectangle), not the whole window
      if (box) tg.clearRect(...box);
      if (trail.length) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of trail) { if (q.x < x0) x0 = q.x; if (q.y < y0) y0 = q.y; if (q.x > x1) x1 = q.x; if (q.y > y1) y1 = q.y; } box = [x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8]; } else box = null;
      if (trail.length > 2) { // a single thread, thinning toward the tail, with a tiny stitch every few points
        for (let i = 1; i < trail.length; i++) { const a = (i / trail.length); tg.strokeStyle = trail[i].c; tg.globalAlpha = a * .55; tg.lineWidth = .6 + a * 1.4; tg.beginPath(); tg.moveTo(trail[i - 1].x, trail[i - 1].y); tg.lineTo(trail[i].x, trail[i].y); tg.stroke(); }
        tg.globalAlpha = 1;
      }
      requestAnimationFrame(loop);
    }
    loop();
  }

  // ── Spotlight + glow + tilt + magnetic ─────────────────────
  const SURF = '.panel, .card, .strip, .sw-card, .fab, .mdl, .cat, .ch, .var, .job, .slot, .style, .it';
  const dress = () => document.querySelectorAll(SURF).forEach(el => el.classList.add('fx-spot', 'fx-glow'));
  dress(); new MutationObserver(dress).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest && e.target.closest('.fx-spot'); if (!el) return;
    const r = el.getBoundingClientRect(); el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px');
  });
  if (fine && !reduce) {
    document.addEventListener('pointermove', (e) => {
      const el = e.target.closest && e.target.closest('[data-tilt]'); if (!el) return;
      const r = el.getBoundingClientRect(); if (r.width < 140 || r.height < 100) return; const px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5; const k = +(el.dataset.tilt || 8);
      el.classList.add('tilting'); el.style.transform = `perspective(900px) rotateX(${-py * k}deg) rotateY(${px * k}deg) translateY(-4px)`;
    });
    document.addEventListener('pointerout', (e) => { const el = e.target.closest && e.target.closest('[data-tilt]'); if (el && !el.contains(e.relatedTarget)) { el.classList.remove('tilting'); el.style.transform = ''; } });
    document.addEventListener('pointermove', (e) => { const b = e.target.closest && e.target.closest('.btn-primary, .btn-lg'); if (!b) return; const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .18}px, ${(e.clientY - r.top - r.height / 2) * .3}px)`; });
    document.addEventListener('pointerout', (e) => { const b = e.target.closest && e.target.closest('.btn-primary, .btn-lg'); if (b && !b.contains(e.relatedTarget)) b.style.transform = ''; });
  }
  document.addEventListener('pointerdown', (e) => { const b = e.target.closest && e.target.closest('.btn'); if (!b || reduce) return; const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2; const i = document.createElement('i'); i.className = 'rip'; i.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`; b.append(i); setTimeout(() => i.remove(), 700); });

  // ── Word reveal on display headlines ───────────────────────
  if (!reduce) document.querySelectorAll('h1.display').forEach(h => {
    if (h.dataset.noSplit) return;
    const html = h.innerHTML; const parts = html.split(/(<br\s*\/?>|<em>.*?<\/em>|\s+)/).filter(p => p && !/^\s+$/.test(p));
    let i = 0; h.innerHTML = parts.map(p => /^<br/.test(p) ? p : `<span class="w"><span style="--i:${i++}">${p}</span></span> `).join(''); h.classList.add('fx-words');
  });

  // ── Running stitch under section titles ────────────────────
  document.querySelectorAll('h2.display, .page-head h1.display').forEach(h => {
    h.classList.add('stitch');
    const n = document.createElement('span'); n.className = 'needle'; n.innerHTML = '<svg viewBox="0 0 14 14" width="14" height="14"><path d="M1 13 L13 1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="11" cy="3" r="1.6" fill="none" stroke="currentColor" stroke-width="1"/></svg>'; h.append(n);
  });

  // ── Shuttle: scroll progress thread in the topbar ──────────
  (() => { const tb = document.querySelector('.topbar'); if (!tb) return; const s = document.createElement('i'); s.className = 'fx-shuttle'; tb.append(s);
    const upd = () => { const m = document.documentElement.scrollHeight - innerHeight; const w = m > 0 ? scrollY / m * 100 : 0; s.style.setProperty('--w', w + '%'); s.classList.toggle('on', w > 0.5); }; addEventListener('scroll', upd, { passive: true }); upd(); })();

  // ── VisioVoice: the shuttle thread trembles like a waveform while listening
  (() => { const vb = document.getElementById('voice-btn'), tb = document.querySelector('.topbar'); if (!vb || !tb) return;
    const w = document.createElement('canvas'); w.className = 'fx-wave'; tb.append(w); const g = w.getContext('2d'); let on = false, raf;
    const loop = () => { const W = w.width = tb.clientWidth * devicePixelRatio, H = w.height = 12 * devicePixelRatio; g.clearRect(0, 0, W, H); const t = performance.now() / 1000;
      g.strokeStyle = '#d9a441'; g.lineWidth = 1.5 * devicePixelRatio; g.beginPath(); for (let x = 0; x <= W; x += 4) { const a = Math.sin(x / 40 + t * 9) * Math.sin(x / 7 - t * 13) * (H / 2 - 2) * (.4 + .6 * Math.abs(Math.sin(t * 2.3))); x ? g.lineTo(x, H / 2 + a) : g.moveTo(x, H / 2 + a); } g.stroke(); if (on) raf = requestAnimationFrame(loop); else g.clearRect(0, 0, W, H); };
    new MutationObserver(() => { const now = vb.classList.contains('on'); if (now && !on) { on = true; w.classList.add('on'); loop(); } else if (!now && on) { on = false; w.classList.remove('on'); cancelAnimationFrame(raf); } }).observe(vb, { attributes: true, attributeFilter: ['class'] });
  })();

  // ── Odometer upgrade for data-count ────────────────────────
  if (!reduce) document.querySelectorAll('[data-count]').forEach(el => {
    const raw = el.dataset.count, end = parseFloat(raw.replace(',', '.')), dec = (raw.split(/[.,]/)[1] || '').length;
    const str = end.toLocaleString('tr-TR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    el.classList.add('odo'); el.textContent = '';
    [...str].forEach(ch => { if (!/\d/.test(ch)) { const s = document.createElement('span'); s.textContent = ch; el.append(s); return; } const d = document.createElement('span'); d.className = 'd'; d.innerHTML = `<i>${Array.from({ length: 10 }, (_, n) => `<b>${n}</b>`).join('')}</i>`; el.append(d); requestAnimationFrame(() => setTimeout(() => d.firstChild.style.transform = `translateY(-${+ch}em)`, 150)); });
  });

  // ── Chip ribbon on pages that ask for it ───────────────────
  const rib = document.getElementById('ribbon');
  if (rib && window.TCX_DATA) {
    const pick = TCX_DATA.filter((_, i) => i % 3 === 0);
    const html = pick.map(([c, code, n], i) => `<div class="chip" style="--c:${c};--i:${i}" title="${code} ${n}"><span><b>${n}</b>${code}</span></div>`).join('');
    rib.innerHTML = `<div class="track">${html}${html}</div>`;
  }
})();
