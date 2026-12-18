/* Visiocolor — "Canlı 3D": the Variant Editor with its live 3D simulation side panel, as in the app.
   Pick a pattern, click a colour channel and give it a new colour from the card: the pattern and the
   T-shirt in the 3D panel change together. Hide / solo channels, save variants, switch fabric recipe.
     VisioEditor3D.create(root, { pats, kartela, quantize, recolour, ratioMap, toHex, kartelaName }) */
(function (global) {
  'use strict';
  const $ = (s, r) => r.querySelector(s), $$ = (s, r) => [...r.querySelectorAll(s)];
  const RECIPES = [
    { n: 'Pamuk Poplin', d: 'Bezayağı · 130 g/m²', rough: .78, sheen: .12, bump: .5 },
    { n: 'İpek Saten', d: '5\'li saten · 85 g/m²', rough: .32, sheen: .55, bump: .15 },
    { n: 'Ham Keten', d: 'Gevşek bezayağı · 185 g/m²', rough: .9, sheen: .05, bump: .9 },
    { n: 'İpek Kadife', d: 'Kesik hav · 320 g/m²', rough: .95, sheen: .9, bump: .3 }
  ];
  function create(root, U) {
    const T = global.THREE;
    const cv = document.createElement('canvas'); cv.width = cv.height = 768; const cg = cv.getContext('2d', { willReadFrequently: true }), S = cv.width;
    const view = $('.ed-cv', root), vg = view.getContext('2d'); view.width = view.height = 1024; let tiled = false;
    const chBox = $('.ed-ch', root), varBox = $('.ed-vars', root), patBox = $('.ed-pats', root), stat = $('.ed-status', root), gl = $('.ed-gl', root);
    const pop = $('.ed-pop', root), popG = $('.ed-pop-g', root), toast = $('.ed-toast', root);
    let m = null, base = null, cur = null, vars = [], vSel = 0, hidden = new Set(), solo = -1, pick = -1, patI = 0, anim = 0;
    const out = cg.createImageData(S, S);
    // ── 3D: the app's T-shirt model ──
    let R = null, scene, cam, mesh = [], mat = null, tex = null, spin = .5, spinT = .5, drag = null, ready = false;
    if (T && T.GLTFLoader && gl) {
      R = new T.WebGLRenderer({ canvas: gl, antialias: true, alpha: true }); R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping;
      scene = new T.Scene(); cam = new T.PerspectiveCamera(30, 1, .05, 50);
      scene.add(new T.HemisphereLight(0xffffff, 0x8a8f9c, .7)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMappingExposure = 1.08;
      const fl = new T.Mesh(new T.CircleGeometry(1.4, 48), new T.ShadowMaterial({ opacity: .22 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -.82; fl.receiveShadow = true; scene.add(fl);
      const k = new T.DirectionalLight(0xffffff, 1.3); k.position.set(-2, 3, 4); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.radius = 6; scene.add(k);
      const r2 = new T.DirectionalLight(0xdfe8ff, .55); r2.position.set(3, 1, -3); scene.add(r2);
      tex = new T.CanvasTexture(cv); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.encoding = T.sRGBEncoding; tex.anisotropy = 8;
      mat = new T.MeshPhysicalMaterial({ map: tex, roughness: .78, sheen: new T.Color(.12, .12, .12), side: T.DoubleSide });
      const ld = new T.GLTFLoader(); if (global.MeshoptDecoder) ld.setMeshoptDecoder(global.MeshoptDecoder);
      ld.load('models/shirt.glb', g2 => {
        const obj = g2.scene; obj.updateMatrixWorld(true);
        const box = new T.Box3().setFromObject(obj), sz = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3()), s = 1.6 / Math.max(sz.x, sz.y, sz.z);
        obj.scale.multiplyScalar(s); obj.position.sub(c.multiplyScalar(s));
        obj.traverse(o => { if (o.isMesh) { if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals(); o.material = mat; o.castShadow = true; mesh.push(o); } });
        const piv = new T.Group(); piv.add(obj); scene.add(piv); scene.userData.piv = piv; ready = true; root.classList.add('ready');
      });
      gl.addEventListener('pointerdown', e => { drag = { x: e.clientX, s: spinT }; gl.setPointerCapture(e.pointerId); });
      gl.addEventListener('pointermove', e => { if (drag) spinT = drag.s + (e.clientX - drag.x) / 120; });
      gl.addEventListener('pointerup', () => { drag = null; });
    }
    function setRep(v) { if (tex) { tex.repeat.set(v, v); tex.needsUpdate = true; } $('.ed-rep-v', root).textContent = v.toFixed(1); }
    function setRecipe(i) { const r = RECIPES[i]; if (mat) { mat.roughness = r.rough; mat.sheen.setScalar(r.sheen * .6); mat.needsUpdate = true; } $$('.ed-rec button', root).forEach((b, k) => b.classList.toggle('on', k === i)); }
    // ── pattern + channels ──
    function effective() {
      return cur.map((c, i) => hidden.has(i) ? cur[0] : (solo >= 0 && solo !== i ? (() => { const l = c[0] * .3 + c[1] * .59 + c[2] * .11; return [l * .4 + 140, l * .4 + 140, l * .4 + 140]; })() : c));
    }
    function paint() {
      U.recolour(m, effective(), out); cg.putImageData(out, 0, 0); show();
      if (tex) tex.needsUpdate = true;
    }
    function show() { const n = tiled ? 2 : 1, w = 1024 / n; vg.imageSmoothingQuality = 'high'; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) vg.drawImage(cv, x * w, y * w, w, w); if (tiled) { vg.strokeStyle = 'rgba(37,99,235,.7)'; vg.setLineDash([10, 8]); vg.lineWidth = 2; vg.beginPath(); vg.moveTo(512, 0); vg.lineTo(512, 1024); vg.moveTo(0, 512); vg.lineTo(1024, 512); vg.stroke(); vg.setLineDash([]); } }
    function renderCh() {
      chBox.innerHTML = cur.map((c, i) => {
        const l = c[0] * .3 + c[1] * .59 + c[2] * .11;
        return `<div class="ed-row ${pick === i ? 'pick' : ''} ${hidden.has(i) ? 'off' : ''}" data-i="${i}" style="--c:${U.toHex(c)};--t:${l > 140 ? '#111' : '#fff'}"><button class="ed-name" data-a="pick">Kanal ${i + 1}${i === 0 ? ' (Zemin)' : ''}<small>${U.kartelaName(c)} · %${(m.q.cover[i] * 100).toFixed(0)}</small></button><button class="ed-ic ${hidden.has(i) ? '' : 'on'}" data-a="eye" title="Göster / gizle">◉</button><button class="ed-ic ${solo === i ? 'on' : ''}" data-a="solo" title="Tek göster">S</button></div>`;
      }).join('');
    }
    function renderVars() {
      varBox.innerHTML = vars.map((v, i) => `<button class="ed-var ${i === vSel ? 'on' : ''}" data-v="${i}"><canvas width="64" height="64"></canvas><span><b>${v.n}</b><i>${v.p.map(c => `<s style="background:${U.toHex(c)}"></s>`).join('')}</i></span></button>`).join('');
      $$('.ed-var canvas', varBox).forEach((c, i) => { const g = c.getContext('2d'), im = g.createImageData(64, 64); U.recolour(m, vars[i].p, im, 64, Math.floor(S / 64)); g.putImageData(im, 0, 0); });
      $('.ed-vn', root).textContent = `${vSel + 1} / ${vars.length}`;
    }
    function status(t) { stat.innerHTML = t; }
    function tween(to, done) {
      const from = cur.map(c => c.slice()), t0 = performance.now(); cancelAnimationFrame(anim);
      const f = now => { const k = Math.min(1, (now - t0) / 380), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; cur = from.map((c, i) => c.map((v, j) => v + (to[i][j] - v) * e)); paint(); if (k < 1) anim = requestAnimationFrame(f); else { cur = to.map(c => c.slice()); renderCh(); done && done(); } };
      anim = requestAnimationFrame(f);
    }
    const rgb2hsl = ([r, g2, b]) => { r /= 255; g2 /= 255; b /= 255; const mx = Math.max(r, g2, b), mn = Math.min(r, g2, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g2 - b) / d + (g2 < b ? 6 : 0) : mx === g2 ? (b - r) / d + 2 : (r - g2) / d + 4; h /= 6; } return [h, s, l]; };
    const hsl2rgb = ([h, s, l]) => { const f = n => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; };
    const shift = (pal, hs, sat = 1) => pal.map(c => { const [h, s, l] = rgb2hsl(c); return hsl2rgb([(h + hs + 1) % 1, Math.min(.85, s * sat), l]); });
    function loadPattern(i) {
      patI = i; const p = U.pats[i];
      $$('button', patBox).forEach((b, k) => b.classList.toggle('on', k === i));
      const img = new Image(); img.onload = () => {
        const t = document.createElement('canvas'); t.width = t.height = S; t.getContext('2d').drawImage(img, 0, 0, S, S);
        m = U.ratioMap(t, 7, S); base = m.q.pal.map(c => c.slice()); cur = base.map(c => c.slice()); hidden.clear(); solo = -1; pick = -1;
        vars = [{ n: 'Varyant 1 (Orijinal)', p: base.map(c => c.slice()) }, { n: 'Varyant 2', p: shift(base, .33, 1.05) }, { n: 'Varyant 3', p: shift(base, .62, .9) }];
        vSel = 0; paint(); renderCh(); renderVars();
        $('.ed-file', root).textContent = p.t; status(`${S} × ${S} px (@254 DPI) · <b>${p.t}</b> · ${m.q.pal.length} kanal`);
      }; img.src = p.src;
    }
    patBox.innerHTML = U.pats.map((p, i) => `<button data-p="${i}" style="background-image:url(${p.src})" title="${p.t}"><span>${p.t}</span></button>`).join('');
    patBox.addEventListener('click', e => { const b = e.target.closest('button'); if (b) loadPattern(+b.dataset.p); });
    popG.innerHTML = U.kartela.map((k, i) => `<button data-k="${i}" style="background:${k.h}" title="${k.n}"></button>`).join('');
    chBox.addEventListener('click', e => {
      const b = e.target.closest('button'), row = e.target.closest('.ed-row'); if (!b || !row) return; const i = +row.dataset.i, a = b.dataset.a;
      if (a === 'eye') { hidden.has(i) ? hidden.delete(i) : hidden.add(i); paint(); renderCh(); say(hidden.has(i) ? `Kanal ${i + 1} gizlendi` : `Kanal ${i + 1} gösteriliyor`); return; }
      if (a === 'solo') { solo = solo === i ? -1 : i; paint(); renderCh(); return; }
      pick = i; renderCh(); pop.hidden = false; const r = $$('.ed-row', chBox)[i].getBoundingClientRect(), rr = pop.offsetParent.getBoundingClientRect();
      pop.style.top = (r.bottom - rr.top + 6) + 'px'; pop.style.right = '14px';
    });
    popG.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || pick < 0) return; const k = U.kartela[+b.dataset.k], to = cur.map(c => c.slice()); to[pick] = k.c.slice(); const i = pick; pop.hidden = true; pick = -1; tween(to, () => say(`Kanal ${i + 1} → ${k.n} · 3D anında güncellendi`)); });
    root.addEventListener('pointerdown', e => { if (!pop.hidden && !e.target.closest('.ed-pop, .ed-row')) { pop.hidden = true; pick = -1; renderCh(); } });
    varBox.addEventListener('click', e => { const b = e.target.closest('.ed-var'); if (!b) return; vSel = +b.dataset.v; renderVars(); tween(vars[vSel].p.map(c => c.slice())); });
    $('.ed-save', root).addEventListener('click', () => { vars.push({ n: `Varyant ${vars.length + 1}`, p: cur.map(c => c.map(Math.round)) }); vSel = vars.length - 1; renderVars(); say('Varyant kaydedildi'); });
    $('.ed-ai', root).addEventListener('click', () => { const p = shift(base, Math.random(), .8 + Math.random() * .4); vars.push({ n: `AI Varyant ${vars.length + 1}`, p }); vSel = vars.length - 1; renderVars(); tween(p.map(c => c.slice()), () => say('AI Varyant Üretici yeni bir renk yolu önerdi')); });
    $('.ed-reset', root).addEventListener('click', () => { hidden.clear(); solo = -1; tween(base.map(c => c.slice()), () => say('Kanallar sıfırlandı')); });
    $$('.ed-rec button', root).forEach((b, i) => b.addEventListener('click', () => { setRecipe(i); say(`Kumaş reçetesi: ${RECIPES[i].n}`); }));
    const rep = $('.ed-rep', root); rep.addEventListener('input', () => setRep(+rep.value));
    const at = e => { const r = view.getBoundingClientRect(), n = tiled ? 2 : 1; return [Math.min(S - 1, Math.floor(((e.clientX - r.left) / r.width * n % 1) * S)), Math.min(S - 1, Math.floor(((e.clientY - r.top) / r.height * n % 1) * S))]; };
    view.addEventListener('pointermove', e => { if (!m) return; const [x, y] = at(e), ch = m.q.idx[y * S + x];
      status(`${S} × ${S} px (@254 DPI) · Varyant ${vSel + 1}/${vars.length} · <i style="background:${U.toHex(cur[ch])}"></i>Kanal ${ch + 1} (${U.toHex(cur[ch])}) · Doluluk %${(m.q.cover[ch] * 100).toFixed(1)}`); });
    view.addEventListener('click', e => { if (!m) return; const [x, y] = at(e); const ch = m.q.idx[y * S + x]; const row = $$('.ed-row', chBox)[ch]; row && row.querySelector('.ed-name').click(); });
    // every button in the top bar does something
    const btn = a => $(`[data-act="${a}"]`, root);
    btn('portfolyo').addEventListener('click', () => say('Portfolyo: bu desenin tüm varyantları arşivde'));
    btn('kaydet').addEventListener('click', () => { vars.push({ n: `Varyant ${vars.length + 1}`, p: cur.map(c => c.map(Math.round)) }); vSel = vars.length - 1; renderVars(); say('Kaydedildi · yeni varyant arşive eklendi'); });
    btn('raport').addEventListener('click', e => { tiled = !tiled; e.currentTarget.classList.toggle('on', tiled); show(); say(tiled ? 'Raport görünümü: 2×2' : 'Tek raport'); });
    btn('boyut').addEventListener('click', e => { const p2 = $('.ed-size', root); p2.hidden = !p2.hidden; e.currentTarget.classList.toggle('on', !p2.hidden); });
    $('.ed-size button', root).addEventListener('click', () => { $('.ed-size', root).hidden = true; btn('boyut').classList.remove('on'); say('6400 × 6400 px · 64 cm @ 254 DPI baskı dosyası hazırlandı'); });
    btn('3d').addEventListener('click', e => { root.classList.toggle('no3d'); e.currentTarget.classList.toggle('on', !root.classList.contains('no3d')); W = 0; });
    btn('ai').addEventListener('click', e => { const p2 = $('.ed-chat', root); p2.hidden = !p2.hidden; e.currentTarget.classList.toggle('on', !p2.hidden); });
    $('.ed-chat', root).addEventListener('click', e => { const b = e.target.closest('button[data-q]'); if (!b) return; const q = b.dataset.q;
      const p = q === 'pastel' ? base.map(c => { const [h, s2, l] = rgb2hsl(c); return hsl2rgb([h, s2 * .45, Math.min(.88, l * .6 + .4)]); }) : q === 'gece' ? cur.map((c, i) => i === 0 ? [24, 33, 64] : c) : shift(base, .5, 1.1);
      $('.ed-chat-log', root).insertAdjacentHTML('beforeend', `<p class="me">${b.textContent}</p><p class="ai">Uyguladım: ${q === 'pastel' ? 'tüm kanallar pastel tona çekildi' : q === 'gece' ? 'zemin gece mavisi yapıldı' : 'tamamlayıcı renk yolu kuruldu'}. 3D önizleme güncellendi.</p>`);
      tween(p.map(c => c.slice()), () => say('AI Asistan önerisi uygulandı')); });
    // live collaboration: a colleague in the same file; you see where she is and what she changes, as it happens
    const mate = $('.ed-mate', root);
    let mateT = 0, myT = 0, mateBusy = false;
    root.addEventListener('pointerdown', () => { myT = performance.now(); });
    // Turkish genitive after a numeral, by how the number is read: 1'in, 2'nin, 3'ün, 4'ün, 6'nın, 9'un, 10'un …
    const GEN = n => { const w = n % 10 || (n % 100 ? n % 100 : 100); const t = { 1: "'in", 2: "'nin", 3: "'ün", 4: "'ün", 5: "'in", 6: "'nın", 7: "'nin", 8: "'in", 9: "'un" }; if (n % 10) return t[n % 10]; return ({ 10: "'un", 20: "'nin", 30: "'un", 40: "'ın", 50: "'nin", 60: "'ın", 70: "'in", 80: "'in", 90: "'ın" })[n % 100] || "'ün"; };
    const mate2 = $('.ed-mate.m2', root);
    const point = (el, who, txt) => { const rr = root.getBoundingClientRect(), r = el.getBoundingClientRect();
      who.style.transform = `translate(${(r.left - rr.left + r.width * .45).toFixed(0)}px, ${(r.top - rr.top + r.height * .55).toFixed(0)}px)`; who.classList.add('on'); who.querySelector('span').textContent = txt; };
    function mateMove() {
      if (!m || mateBusy || !root.classList.contains('live')) return; mateBusy = true;
      const turn = mateT++;
      if (turn % 2 === 1 && mate2) {
        // Can is on the same file too: he tries the pattern on another fabric
        const recs = $$('.ed-rec button', root), j = [1, 3, 2, 0][(turn >> 1) % 4], b = recs[j]; if (!b) { mateBusy = false; return; }
        point(b, mate2, `Can · Kumaş reçetesi`);
        setTimeout(() => { b.classList.add('mate2'); setRecipe(j); say(`Can, kumaşı ${b.textContent} olarak değiştirdi`); setTimeout(() => { b.classList.remove('mate2'); mateBusy = false; }, 1600); }, 1100);
        return;
      }
      const i = Math.min(cur.length - 1, [5, 3, 1, 4, 2][(turn >> 1) % 5]), row = $$('.ed-row', chBox)[i]; if (!row) { mateBusy = false; return; }
      point(row, mate, `Ayşe · Kanal ${i + 1}`);
      setTimeout(() => {
        row.classList.add('mate'); const k = U.kartela[(Math.random() * U.kartela.length) | 0], to = cur.map(c => c.slice()); to[i] = k.c.slice();
        tween(to, () => { say(`Ayşe, Kanal ${i + 1}${GEN(i + 1)} rengini ${k.n} yaptı`); setTimeout(() => { $$('.ed-row', chBox).forEach(x => x.classList.remove('mate')); mateBusy = false; }, 1600); });
      }, 1100);
    }
    setInterval(() => { if (document.hidden || performance.now() - myT < 7000) return; const r = root.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; mateMove(); }, 4800);
    btn('live').addEventListener('click', e => { root.classList.toggle('live'); const on = root.classList.contains('live'); e.currentTarget.classList.toggle('on', on); say(on ? 'Canlı paylaşım açık · Ayşe ve Can bu desende' : 'Canlı paylaşım kapalı'); if (!on) { mate.classList.remove('on'); if (mate2) mate2.classList.remove('on'); } });
    let tt; function say(t) { toast.textContent = t; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 1900); }
    loadPattern(0); setRecipe(0); setRep(3);
    let W = 0, H = 0;
    function frame(now) {
      if (!R || !ready) return;
      const w = gl.clientWidth, h = gl.clientHeight;
      if (w !== W || h !== H) { W = w; H = h; R.setPixelRatio(Math.min(devicePixelRatio || 1, window.VC_DPR || 2)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
      if (!drag) spinT += .004; spin += (spinT - spin) * .12;
      scene.userData.piv.rotation.y = spin;
      cam.position.set(0, .15, 3.2); cam.lookAt(0, 0, 0);
      R.render(scene, cam);
    }
    return { frame };
  }
  global.VisioEditor3D = { create };
})(window);
