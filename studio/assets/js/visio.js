/* Visiocolor shell: navigation, theme, command palette, toasts, helpers */
(function () {
  'use strict';
  const VP = window.VisioPatterns;

  // ── Module registry (mirrors the live app's routes) ──────────
  const MODULES = [
    { id: 'dashboard', href: 'index.html', label: 'Panel', group: null, c: '#17191c' },
    { id: 'portfolio', href: 'portfolio.html', label: 'Portfolyo', group: null, c: '#2742a6' },
    { id: 'design', label: 'Tasarım & Çizim', group: true, c: '#b8382e', items: [
      { id: 'ai', href: 'ai-studio.html', label: 'Yapay zeka desen tasarımı', desc: 'Metinden ve eskizden raportlu desen', type: 'botanik', pal: 'kokboya' },
      { id: 'artwork', href: 'artwork.html', label: 'Artwork & motif editörü', desc: 'Serbest çizim, simetri, puantiye', type: 'geometrik', pal: 'safran' },
      { id: 'upscale', href: 'upscale.html', label: 'Desen büyütme & netleştirme', desc: '4× ve 8× detay korumalı büyütme', type: 'puantiye', pal: 'nane' },
      { id: 'retouch', href: 'retouch.html', label: 'Raport & rötuş stüdyosu', desc: 'Piksel temizleme, soter eşleme', type: 'ikat', pal: 'toprak' },
    ] },
    { id: 'color', label: 'Renk Stüdyosu', group: true, c: '#d9a441', items: [
      { id: 'separation', href: 'color-separation.html', label: 'Renk ayrımı stüdyosu', desc: 'PSD, TIFF, CFR & MIF kanal çözümleme', type: 'damask', pal: 'civit' },
      { id: 'kitchen', href: 'color-kitchen.html', label: 'Renk mutfağı', desc: 'Reçete, armoni, kontrast analizi', type: 'paisley', pal: 'fusya' },
      { id: 'catalogs', href: 'catalogs.html', label: 'Pantone & TCX katalogları', desc: '15.670 renklik canlı havuz', type: 'sal', pal: 'turkuaz' },
      { id: 'labdip', href: 'labdip.html', label: 'Lab-dip onay kabini', desc: 'Işık kabini, ΔE2000, onay mührü', type: 'puantiye', pal: 'gece' },
    ] },
    { id: 'sim', label: '3D Simülasyon', group: true, c: '#2e7d5b', items: [
      { id: 'fabric', href: 'fabric.html', label: 'Kumaş & doku simülasyonu', desc: 'PBR: parlaklık, dokuma, ışık', type: 'ikat', pal: 'zeytin' },
      { id: 'model', href: 'model.html', label: '3D model & sanal numune', desc: 'Manken ve mekân giydirme', type: 'botanik', pal: 'pudra' },
    ] },
  ];
  const ALL = MODULES.flatMap(m => m.group ? m.items : [m]).concat([
    { id: 'editor', href: 'editor.html', label: 'Varyant editörü', desc: 'Kanal renklendirme ve varyantlama', type: 'damask', pal: 'gece' },
    { id: 'import', href: 'import.html', label: 'Desen dosyası yükle', desc: 'PSD, TIFF, CFR, PNG', type: 'geometrik', pal: 'civit' },
  ]);

  // panels on tool pages are revealed once the page script has filled them (see visio.css)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => document.documentElement.classList.add('vc-ready')); else document.documentElement.classList.add('vc-ready');
  const page = document.body.dataset.page || 'dashboard';
  // small swatches are memoised in memory and, for the shared navigation, across pages in sessionStorage
  const swMem = new Map(); let swStore = {}; try { swStore = JSON.parse(sessionStorage.getItem('vc-sw') || '{}'); } catch (e) {}
  const sw = (type, pal, seed) => { const k = `${type}|${pal}|${seed || 0}`; if (swMem.has(k)) return swMem.get(k); let url = swStore[k]; if (!url) { url = `url(${VP.tile({ size: 96, type, palette: VP.PALETTES[pal], seed: seed || VP.seedOf(type + pal) }).toDataURL()})`; if (!seed) { swStore[k] = url; try { sessionStorage.setItem('vc-sw', JSON.stringify(swStore)); } catch (e) {} } } swMem.set(k, url); return url; };

  // ── Topbar ───────────────────────────────────────────────────
  function icon(name) {
    const I = {
      chat: '<path d="M4 5h16v10H8l-4 4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
      sun: '<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
      moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
      help: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5v.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="17" r=".9" fill="currentColor"/>',
      search: '<circle cx="11" cy="11" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m16 16 4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
      mic: '<rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    };
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${I[name]}</svg>`;
  }

  function buildTopbar() {
    if (document.body.dataset.shell === 'none') return;
    const nav = document.createElement('header');
    nav.className = 'topbar';
    const current = (href) => href === location.pathname.split('/').pop() || (href === 'index.html' && (location.pathname.endsWith('/') || location.pathname === ''));
    const mods = MODULES.map(m => {
      if (!m.group) return `<a href="${m.href}" ${current(m.href) ? 'aria-current="page"' : ''}><i class="dot" style="--c:${m.c}"></i>${m.label}</a>`;
      const active = m.items.some(i => current(i.href));
      return `<div class="menu ${active ? 'active' : ''}"><button type="button" aria-haspopup="true"><i class="dot" style="--c:${m.c}"></i>${m.label}</button>
        <div class="menu-panel" role="menu">${m.items.map(i => `<a role="menuitem" href="${i.href}"><span class="sw" style="background-image:${sw(i.type, i.pal)}"></span><span><b>${i.label}</b><small>${i.desc}</small></span></a>`).join('')}</div></div>`;
    }).join('');
    nav.innerHTML = `
      <a class="brand" href="index.html" aria-label="Visiocolor ana sayfa"><span class="brand-mark"><i></i><i></i><i></i><i></i></span>Visiocolor</a>
      <nav class="modules" aria-label="Modüller">${mods}</nav>
      <div class="topbar-right">
        <button class="kbd" id="cmdk-open" type="button" aria-label="Komut paleti">${icon('search')}<span>Ara veya git</span><kbd>Ctrl</kbd><kbd>K</kbd></button>
        <button class="icon-btn" id="voice-btn" type="button" title="VisioVoice sesli komut (V)">${icon('mic')}</button>
        <button class="icon-btn" type="button" title="Sohbet ve mesajlar">${icon('chat')}</button>
        <button class="icon-btn" id="theme-btn" type="button" title="Tema">${icon('moon')}</button>
        <button class="icon-btn" type="button" title="Yardım ve kısayollar">${icon('help')}</button>
        <a class="user" href="#" title="Hesap"><span class="avatar">M</span><span><b>Metehan Demir</b><small>Firma yöneticisi</small></span></a>
      </div>`;
    document.body.prepend(nav);
    const app = document.querySelector('.app'); if (app) app.prepend(nav);
    // hover intent: the panel stays open for a moment after the pointer leaves, and opens on tap/click too
    const menus = [...nav.querySelectorAll('.menu')], timers = new Map();
    const closeOthers = (keep) => menus.forEach(x => { if (x !== keep) { clearTimeout(timers.get(x)); x.classList.remove('open'); if (x.contains(document.activeElement)) document.activeElement.blur(); } });
    menus.forEach(m => {
      // entering a menu closes its siblings in the same frame, so one panel hands over to the next without overlap
      m.addEventListener('pointerenter', () => { clearTimeout(timers.get(m)); closeOthers(m); m.classList.add('open'); });
      new MutationObserver(() => m.querySelector('button').setAttribute('aria-expanded', m.classList.contains('open'))).observe(m, { attributes: true, attributeFilter: ['class'] });
      m.addEventListener('pointerleave', () => { clearTimeout(timers.get(m)); timers.set(m, setTimeout(() => m.classList.remove('open'), 220)); });
      m.querySelector('button').addEventListener('click', () => { closeOthers(m); m.classList.toggle('open'); });
    });
    document.addEventListener('pointerdown', e => { if (!e.target.closest('.menu')) nav.querySelectorAll('.menu.open').forEach(x => x.classList.remove('open')); });
  }

  // ── Theme ────────────────────────────────────────────────────
  function initTheme() {
    let t = 'dark'; try { t = localStorage.getItem('vc-theme') || 'dark'; } catch (e) {}
    document.documentElement.dataset.theme = t;
    const btn = document.getElementById('theme-btn');
    if (!btn) return;
    const paint = () => { btn.innerHTML = icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon'); };
    paint();
    btn.addEventListener('click', (e) => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      const go = () => { document.documentElement.dataset.theme = next; paint(); try { localStorage.setItem('vc-theme', next); } catch (err) {} };
      // circular reveal from the button
      if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const x = e.clientX, y = e.clientY, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        const vt = document.startViewTransition(go);
        vt.ready.then(() => document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 600, easing: 'cubic-bezier(.2,.7,.2,1)', pseudoElement: '::view-transition-new(root)' }));
      } else go();
    });
  }

  // ── Command palette ──────────────────────────────────────────
  function initCmdk() {
    const root = document.createElement('div'); root.className = 'cmdk'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Komut paleti');
    root.innerHTML = `<div class="cmdk-box"><input type="text" placeholder="Bir modül, araç veya komut yazın…" autocomplete="off"><ul role="listbox"></ul></div>`;
    document.body.append(root);
    const input = root.querySelector('input'), list = root.querySelector('ul');
    const cmds = ALL.map(m => ({ ...m, kind: 'Modül' })).concat([
      { label: 'Temayı değiştir', desc: 'Açık / koyu', kind: 'Komut', run: () => document.getElementById('theme-btn')?.click(), type: 'puantiye', pal: 'gece' },
      { label: 'Yeni desen yükle', desc: 'PSD, TIFF, CFR', kind: 'Komut', href: 'import.html', type: 'geometrik', pal: 'civit' },
    ]);
    let sel = 0, items = [];
    const render = (q) => {
      q = q.trim().toLowerCase();
      items = cmds.filter(c => !q || (c.label + ' ' + (c.desc || '')).toLowerCase().includes(q));
      sel = 0;
      list.innerHTML = items.map((c, i) => `<li role="option" aria-selected="${i === 0}" data-i="${i}"><span class="sw" style="background-image:${sw(c.type, c.pal)}"></span><span><b>${c.label}</b> <span class="muted">— ${c.desc || ''}</span></span><small>${c.kind}</small></li>`).join('') || '<li class="muted">Sonuç yok</li>';
    };
    const open = () => { root.classList.add('open'); input.value = ''; render(''); setTimeout(() => input.focus(), 30); };
    const close = () => root.classList.remove('open');
    const go = (i) => { const c = items[i]; if (!c) return; close(); c.run ? c.run() : (location.href = c.href); };
    document.getElementById('cmdk-open')?.addEventListener('click', open);
    addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); root.classList.contains('open') ? close() : open(); }
      if (!root.classList.contains('open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, items.length - 1); paintSel(); e.preventDefault(); }
      if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); paintSel(); e.preventDefault(); }
      if (e.key === 'Enter') go(sel);
    });
    const paintSel = () => list.querySelectorAll('li').forEach((li, i) => li.setAttribute('aria-selected', i === sel));
    input.addEventListener('input', () => render(input.value));
    list.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) go(+li.dataset.i); });
    root.addEventListener('click', (e) => { if (e.target === root) close(); });
  }

  // ── Toast ────────────────────────────────────────────────────
  const toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status');
  let toastT;
  function toast(msg) { document.body.append(toastEl); toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2400); }

  // ── Voice (VisioVoice) – lightweight listening indicator ─────
  function initVoice() {
    const b = document.getElementById('voice-btn'); if (!b) return;
    const go = () => { b.classList.toggle('on'); b.style.color = b.classList.contains('on') ? 'var(--kok)' : ''; toast(b.classList.contains('on') ? 'VisioVoice dinliyor… "gri kanalını fuşya yap" deneyin' : 'VisioVoice kapatıldı'); };
    b.addEventListener('click', go);
    addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'v' && !/input|textarea|select/i.test(document.activeElement.tagName)) go(); });
  }

  // ── Count-up numbers ─────────────────────────────────────────
  function countUp(el) {
    const end = parseFloat(el.dataset.count.replace(',', '.')), dec = (el.dataset.count.split(/[.,]/)[1] || '').length;
    const fmt = (v) => v.toLocaleString('tr-TR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = fmt(end); return; }
    const t0 = performance.now(), d = 1100;
    const tick = (t) => { const p = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(end * e); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }

  // ── Scroll reveal (one-time, for below-the-fold only) ────────
  function initReveal() {
    const io = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    document.querySelectorAll('[data-reveal]').forEach(el => io.observe(el));
  }

  // init
  buildTopbar(); initTheme(); initCmdk(); initVoice(); initReveal();
  document.querySelectorAll('[data-count]').forEach(countUp);
  window.Visio = { MODULES, ALL, toast, sw, countUp };
})();
