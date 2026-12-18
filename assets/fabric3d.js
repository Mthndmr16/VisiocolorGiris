/* Visiocolor — Kumaş & Doku Stüdyosu in real 3D (three.js), like the app:
   · Askıda: the app's T-shirt on a wooden hanger, seen a little from the side so light and shadow read
   · Kumaş Dökümü: the cloth dropped on a tall wooden stool (baked cloth simulation; "Kumaş tokluğu" re-drapes it)
   · Düz Numune: a flat swatch close up, where the weave itself is visible
   Every control works: library, weave (plain, twill, satin, crepe, velvet, jacquard), warp/weft colours, drape,
   relief, thread density, silky sheen, light transmission, print scale, light (studio / daylight / evening),
   Salla / Dokun / Esinti, and the print laid on top.
     VisioFabric3D.create(root, { pats }) → { frame(t) }                                                  */
(function (global) {
  'use strict';
  const LIB = [
    { n: 'Pamuk Poplin', d: 'Bezayağı · 130 g/m²', w: 0, warp: '#ece7dc', weft: '#e2dccf', drape: .35, relief: .45, dens: 34, sheen: .18, trans: .08 },
    { n: 'Ham Keten', d: 'Gevşek bezayağı · 185 g/m²', w: 0, warp: '#cbb99a', weft: '#b9a684', drape: .25, relief: .85, dens: 18, sheen: .05, trans: .05 },
    { n: 'İpek Saten', d: '5\'li saten · 85 g/m²', w: 2, warp: '#e9b9ae', weft: '#d99b8f', drape: .8, relief: .2, dens: 60, sheen: .85, trans: .1 },
    { n: 'İndigo Denim', d: '3/1 Dimi · 380 g/m²', w: 1, warp: '#1e2c4f', weft: '#d9d3c4', drape: .12, relief: .8, dens: 26, sheen: .06, trans: 0 },
    { n: 'İpek Kadife', d: 'Kesik hav · 320 g/m²', w: 4, warp: '#6a1328', weft: '#4a0a1b', drape: .55, relief: .3, dens: 40, sheen: .8, trans: 0 },
    { n: 'İpek Krep', d: 'Bükümlü iplik · 110 g/m²', w: 3, warp: '#2f5b4b', weft: '#284e40', drape: .7, relief: .6, dens: 44, sheen: .25, trans: .12 },
    { n: 'Altın Brokar', d: 'Jakar + Lurex · 290 g/m²', w: 5, warp: '#2a2440', weft: '#d4ab5c', drape: .22, relief: .9, dens: 36, sheen: .7, trans: 0 },
    { n: 'İpek Şifon', d: 'Seyrek bezayağı · 42 g/m²', w: 0, warp: '#f2e6d8', weft: '#efe0cf', drape: .95, relief: .25, dens: 50, sheen: .3, trans: .55 }
  ];
  const WEAVES = ['Bezayağı', 'Dimi 3/1', 'Saten', 'Krep', 'Kadife', 'Jakar'];
  // a normal map for one weave repeat (8×8 threads); alpha = 1 where the warp is on top
  function weaveTex(T, w) {
    const N = 256, th = 8, cs = N / th, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data;
    let rnd = 7; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647; const noise = Array.from({ length: 64 }, R);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = Math.floor(x / cs), j = Math.floor(y / cs), fx = (x % cs) / cs - .5, fy = (y % cs) / cs - .5;
      let top = w === 1 ? ((i + j) % 4) < 3 : w === 2 ? ((i * 2 + j) % 5) !== 0 : w === 3 ? noise[(i * 8 + j) % 64] > .5 : ((i + j) % 2) === 0;
      let nx, ny;
      const s = top ? fx : fy, al = top ? fy : fx, prof = Math.sqrt(Math.max(0, 1 - (s / .46) ** 2));
      if (w === 4) { nx = (R() - .5) * .25; ny = (R() - .5) * .25; }           // velvet pile: fine random fibres
      else if (w === 3) { nx = (noise[(i * 8 + j) % 64] - .5) * .8 + s * .9; ny = (noise[(j * 8 + i) % 64] - .5) * .8 - Math.sin(al * Math.PI) * .3; }
      else { nx = top ? s * 1.5 : -Math.sin(al * Math.PI) * .45; ny = top ? -Math.sin(al * Math.PI) * .45 : s * 1.5; if (prof === 0) { nx *= .2; ny *= .2; } }
      const l = Math.hypot(nx, ny, 1), o = (y * N + x) * 4;
      d[o] = (nx / l * .5 + .5) * 255; d[o + 1] = (ny / l * .5 + .5) * 255; d[o + 2] = (1 / l * .5 + .5) * 255; d[o + 3] = top ? 255 : 0;
      if (prof === 0 && w !== 4) { d[o] = 128; d[o + 1] = 128; d[o + 2] = 200; }
    }
    g.putImageData(im, 0, 0);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.premultiplyAlpha = false; return t;
  }
  function create(root, opt) {
    const T = global.THREE; if (!T) return null;
    const q = s => root.querySelector(s), qa = s => [...root.querySelectorAll(s)];
    const canvas = q('.fb-gl');
    const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: false }); R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .05, 60);
    // a photo studio: a seamless cyclorama (floor curving up into the wall) that catches soft shadows
    const cyc = (() => { const r = 1.6, F = -1.15, Z = -2.6, W = 16, rows = [[6, F]];
      for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI / 2; rows.push([Z + r - Math.sin(a) * r, F + r - Math.cos(a) * r]); }
      rows.push([Z, 6]);
      const g = new T.BufferGeometry(), pos = [], idx = [];
      rows.forEach(([z, y]) => pos.push(-W / 2, y, z, W / 2, y, z));
      for (let i = 0; i < rows.length - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x2a2826, roughness: .95, metalness: 0, side: T.DoubleSide })); m.receiveShadow = true; return m; })();
    scene.add(cyc);
    // soft reflections: an environment of softboxes, prefiltered once
    const pm = new T.PMREMGenerator(R); const envS = new T.Scene(); envS.background = new T.Color(0x0c0c0e);
    const box = (w, h, x, y, z, c, i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); envS.add(m); return m; };
    const envBoxes = [box(4, 3, -5, 4, 4, 0xfff4e6, 3.2), box(2, 5, 6, 2, -2, 0xdfe8ff, 1.6), box(6, 1.2, 0, 7, -3, 0xffffff, 1.2), box(10, 2, 0, -3, 6, 0x6a6058, .5)];
    let envRT = null; const bakeEnv = () => { if (envRT) envRT.dispose(); envRT = pm.fromScene(envS, .03); scene.environment = envRT.texture; };
    bakeEnv();
    scene.fog = new T.Fog(0x2a2826, 6, 14);
    const hemi = new T.HemisphereLight(0xffffff, 0x2a2622, .35); scene.add(hemi);
    const key = new T.SpotLight(0xffffff, 1.6, 0, .5, .75, 1); key.position.set(-3.2, 4.6, 3.4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 8; scene.add(key); scene.add(key.target);
    const fill = new T.DirectionalLight(0xdfe7ff, .3); fill.position.set(3.5, 1.6, 2.5); scene.add(fill);
    const rim = new T.SpotLight(0xffffff, 1.3, 0, .6, .8, 1); rim.position.set(2.2, 3.4, -3.6); scene.add(rim); scene.add(rim.target);
    const LIGHTS = [
      // studio: warm softbox key, cool kicker from behind, charcoal sweep
      { key: 0xfff1e0, ki: 1.7, kp: [-3.2, 4.6, 3.4], fill: 0xdfe7ff, fi: .3, rim: 0xcfe0ff, ri: 1.4, hemi: [0xffffff, 0x2a2622, .35], bg: 0x2b2927, env: [0xfff4e6, 0xdfe8ff], exp: 1.0 },
      // daylight: big cool window, bright pale sweep
      { key: 0xf3f7ff, ki: 1.5, kp: [4.6, 3.6, 2.6], fill: 0xbfd6ff, fi: .55, rim: 0xffffff, ri: .6, hemi: [0xe3efff, 0x9b948a, .8], bg: 0xd9d6d0, env: [0xffffff, 0xcfe0ff], exp: 1.05 },
      // evening: low amber sun, blue dusk from behind
      { key: 0xff9448, ki: 2.1, kp: [-4.8, 1.5, 1.8], fill: 0x4d63b8, fi: .35, rim: 0x6f8cff, ri: 1.8, hemi: [0x3a4570, 0x2a1d16, .35], bg: 0x1d1a22, env: [0xffa060, 0x5a70ff], exp: .95 }
    ];
    // ── material ──
    const weaves = WEAVES.map((_, i) => weaveTex(T, i));
    const blank = (() => { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); return new T.CanvasTexture(c); })();
    const U = { uWR: { value: 40 }, uWarp: { value: new T.Color() }, uWeft: { value: new T.Color() }, uHasPat: { value: 0 }, uJac: { value: 0 }, uWeave: { value: weaves[0] }, uRelief: { value: .45 }, uVel: { value: 0 } };
    const mat = new T.MeshPhysicalMaterial({ map: blank, roughness: .8, sheen: new T.Color(.1, .1, .1), side: T.DoubleSide, transparent: false });
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vUv0; varying vec3 vVN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUv0 = uv; vVN = normalize(normalMatrix * normal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vUv0; varying vec3 vVN; uniform float uWR, uHasPat, uJac, uRelief, uVel; uniform vec3 uWarp, uWeft; uniform sampler2D uWeave;`)
        .replace('#include <map_fragment>', `
  vec4 wv = texture2D(uWeave, vUv0 * uWR);
  float wl = clamp(1. - length(fwidth(vUv0 * uWR)) * 18., 0., 1.); wv.a = mix(.6, wv.a, wl);
  vec3 yarn = mix(uWeft, uWarp, wv.a);
  vec4 tx = mapTexelToLinear(texture2D(map, vUv));
  vec3 base = uHasPat > .5 ? tx.rgb * (.95 + .1 * wv.a) : yarn;
  if (uJac > .5) base = mix(uWarp, uWeft, smoothstep(.38, .6, dot(uHasPat > .5 ? tx.rgb : vec3(wv.a), vec3(.33))));
  diffuseColor.rgb *= base;`)
        .replace('#include <normal_fragment_maps>', `
  vec3 wn = texture2D(uWeave, vUv0 * uWR).xyz * 2. - 1.; wn.xy *= uRelief * .75 * clamp(1. - length(fwidth(vUv0 * uWR)) * 14., 0., 1.);
  { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 st0 = dFdx(vUv0 * uWR), st1 = dFdy(vUv0 * uWR);
    vec3 S = normalize(q0 * st1.t - q1 * st0.t), Tt = normalize(-q0 * st1.s + q1 * st0.s); mat3 tsn = mat3(S, Tt, normal);
    normal = normalize(tsn * normalize(wn)); }
  if (uVel > .5) { float rim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.); diffuseColor.rgb *= .65 + .7 * (1. - rim); }`);
    };
    let patTex = null;
    function setPatTex(i) {
      if (i < 0) { mat.map = blank; U.uHasPat.value = 0; mat.needsUpdate = true; return; }
      new T.TextureLoader().load(opt.pats[i].src, t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 12; patTex = t; t.repeat.set(st.rep, st.rep); mat.map = t; U.uHasPat.value = 1; mat.needsUpdate = true; });
    }
    // ── objects ──
    const views = [new T.Group(), new T.Group(), new T.Group()]; views.forEach(v => scene.add(v));
    const wood = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d'); for (let x = 0; x < 512; x++) { const v = .5 + .5 * Math.sin(x * .09 + Math.sin(x * .013) * 4); g.fillStyle = `rgb(${110 + v * 40},${66 + v * 24},${34 + v * 12})`; g.fillRect(x, 0, 1, 64); } const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; return new T.MeshStandardMaterial({ map: t, roughness: .45, metalness: 0 }); })();
    const steel = new T.MeshStandardMaterial({ color: 0xb8bcc2, roughness: .25, metalness: .9 });
    // 0: the T-shirt on a hanger
    const hang = new T.Group(); views[0].add(hang); hang.position.y = .95;
    const hcurve = new T.CatmullRomCurve3([new T.Vector3(-.5, -.17, 0), new T.Vector3(-.25, -.06, 0), new T.Vector3(0, 0, 0), new T.Vector3(.25, -.06, 0), new T.Vector3(.5, -.17, 0)]);
    const hb = new T.Mesh(new T.TubeGeometry(hcurve, 40, .022, 12), wood); hb.castShadow = true; hang.add(hb);
    const hook = new T.Mesh(new T.TorusGeometry(.07, .008, 8, 24, Math.PI * 1.3), steel); hook.position.set(.03, .1, 0); hook.rotation.z = -.4; hang.add(hook);
    const neck = new T.Mesh(new T.CylinderGeometry(.008, .008, .06, 8), steel); neck.position.y = .03; hang.add(neck);
    const shirt = new T.Group(); hang.add(shirt);
    if (false) { const ld = new T.GLTFLoader(); ld.load('models/shirt.glb', g => {
      const o = g.scene; o.updateMatrixWorld(true); const b = new T.Box3().setFromObject(o), sz = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()), s = 1.05 / sz.y;
      o.scale.multiplyScalar(s); o.position.set(-c.x * s, -b.max.y * s + .035, -c.z * s);
      o.traverse(m => { if (m.isMesh) { if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals(); m.material = mat; m.castShadow = true; m.receiveShadow = true; } });
      shirt.add(o);
    }); }
    // 1: the stool and the draped cloth
    const D = global.VisioDrape;
    const stool = new T.Group(); views[1].add(stool);
    const seat = new T.Mesh(new T.CylinderGeometry(D.RS - .004, D.RS - .004, D.ST, 64), wood); seat.position.y = -D.ST / 2; seat.castShadow = seat.receiveShadow = true; stool.add(seat);
    [0, 1, 2, 3].forEach(i => { const a = Math.PI / 4 + i * Math.PI / 2, A = new T.Vector3(Math.cos(a) * D.LEGT, -D.ST, Math.sin(a) * D.LEGT), B = new T.Vector3(Math.cos(a) * D.LEGB, D.FLOOR, Math.sin(a) * D.LEGB);
      const len = A.distanceTo(B), leg = new T.Mesh(new T.CylinderGeometry(D.LR, D.LR * .85, len, 16), wood); leg.position.copy(A).add(B).multiplyScalar(.5); leg.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); leg.castShadow = true; stool.add(leg); });
    const G = D.G, NV = (G + 1) * (G + 1);
    const cgeo = new T.BufferGeometry(); const cpos = new Float32Array(NV * 3), cuv = new Float32Array(NV * 2), cidx = [];
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const k = j * (G + 1) + i; cuv[k * 2] = i / G; cuv[k * 2 + 1] = j / G; cpos[k * 3] = (-1 + 2 * i / G) * D.CL; cpos[k * 3 + 1] = .64; cpos[k * 3 + 2] = (-1 + 2 * j / G) * D.CL; }
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = j * (G + 1) + i, b = a + 1, c = a + G + 1, d = c + 1; cidx.push(a, c, b, b, c, d); }
    cgeo.setAttribute('position', new T.BufferAttribute(cpos, 3)); cgeo.setAttribute('uv', new T.BufferAttribute(cuv, 2)); cgeo.setIndex(cidx); cgeo.computeVertexNormals();
    const cloth = new T.Mesh(cgeo, mat); cloth.castShadow = true; cloth.receiveShadow = true; views[1].add(cloth);
    let bake = null, bakeBusy = false, playK = 1, wantBend = -1;
    const note = q('.fb-note');
    function rebake() {
      if (!D || !D.bake || bakeBusy) return; const bend = .4 + st.drape; if (Math.abs(bend - wantBend) < .01 && bake) return; wantBend = bend; bakeBusy = true;
      note.textContent = 'Kumaş tokluğu değişti: döküm yeniden hesaplanıyor…'; note.hidden = false;
      D.bake({ bend: 1.95 - bend * .5, onProgress: p => { note.textContent = `Döküm hesaplanıyor… %${Math.round(p * 100)}`; } }).then(b => { bake = b; bakeBusy = false; playK = 0; setFrame.done = false; note.hidden = true; if (Math.abs(.4 + st.drape - wantBend) > .01) rebake(); });
    }
    function setFrame(k) {
      if (!bake) return; const f = Math.min(bake.frames - 1, k * (bake.frames - 1)), a = Math.floor(f), t = f - a, b2 = Math.min(bake.frames - 1, a + 1), A = a * NV * 3, B = b2 * NV * 3, d = bake.data;
      for (let i = 0; i < NV * 3; i++) cpos[i] = d[A + i] + (d[B + i] - d[A + i]) * t;
      cgeo.attributes.position.needsUpdate = true; cgeo.computeVertexNormals();
    }
    // 2: the flat swatch
    const sw = new T.Mesh(new T.PlaneGeometry(1.4, 1.4, 60, 60), mat); sw.rotation.x = -Math.PI / 2; sw.position.y = -.2; sw.receiveShadow = false; sw.castShadow = true; views[2].add(sw);
    const swp = sw.geometry.attributes.position; for (let i = 0; i < swp.count; i++) swp.setZ(i, .02 * Math.sin(swp.getX(i) * 4 + 1) * Math.cos(swp.getY(i) * 3)); sw.geometry.computeVertexNormals();
    // ── state & UI ──
    const st = { fab: 0, view: 1, light: 0, pat: 0, rep: 2.5, swing: 0, swingV: 0, wind: false, ...LIB[0] };
    const libBox = q('.fb-lib'), wBox = q('.fb-weave'), patBox = q('.fb-pats');
    libBox.innerHTML = LIB.map((f, i) => `<button data-i="${i}"><i style="background:linear-gradient(135deg,${f.warp} 50%,${f.weft} 50%)"></i><span><b>${f.n}</b><small>${f.d}</small></span></button>`).join('');
    wBox.innerHTML = WEAVES.map((w, i) => `<button data-w="${i}">${w}</button>`).join('');
    patBox.innerHTML = `<button data-p="-1" class="none"><span>Desensiz</span></button>` + opt.pats.map((p, i) => `<button data-p="${i}" style="background-image:url(${p.src})" title="${p.t}"><span>${p.t}</span></button>`).join('');
    const SL = { drape: [0, 1, .01], relief: [0, 1, .01], dens: [12, 70, 1], sheen: [0, 1, .01], trans: [0, .8, .01], rep: [1, 6, .1] };
    qa('.fb-sl input').forEach(inp => { const k = inp.dataset.k; inp.min = SL[k][0]; inp.max = SL[k][1]; inp.step = SL[k][2]; inp.addEventListener('input', () => { st[k] = +inp.value; apply(); if (k === 'drape') { clearTimeout(apply.t); apply.t = setTimeout(rebake, 350); } }); });
    function apply() {
      const L = LIB[st.fab];
      U.uWarp.value.set(st.warp).convertSRGBToLinear(); U.uWeft.value.set(st.weft).convertSRGBToLinear();
      U.uWeave.value = weaves[st.w]; U.uJac.value = st.w === 5 ? 1 : 0; U.uVel.value = st.w === 4 ? 1 : 0;
      U.uRelief.value = st.relief; U.uWR.value = st.dens * (st.view === 2 ? .8 : 1.1);
      mat.roughness = Math.max(.18, .92 - st.sheen * .7); mat.sheen.setScalar(st.w === 4 ? .35 + st.sheen * .5 : st.sheen * .45);
      mat.clearcoat = st.w === 2 ? st.sheen * .35 : 0; mat.clearcoatRoughness = .35;
      const tr = Math.max(0, st.trans - .25) * 1.3; mat.transmission = tr; mat.thickness = .02; mat.opacity = 1 - tr * .45; mat.transparent = tr > .02; mat.depthWrite = tr < .4;
      if (patTex) patTex.repeat.set(st.rep, st.rep);
      mat.needsUpdate = true;
      const Lg = LIGHTS[st.light]; key.color.set(Lg.key); key.intensity = Lg.ki; key.position.set(...Lg.kp); fill.color.set(Lg.fill); fill.intensity = Lg.fi; rim.color.set(Lg.rim); rim.intensity = Lg.ri; hemi.color.set(Lg.hemi[0]); hemi.groundColor.set(Lg.hemi[1]); hemi.intensity = Lg.hemi[2]; R.toneMappingExposure = Lg.exp;
      if (apply.light !== st.light) { apply.light = st.light; cyc.material.color.set(Lg.bg); scene.fog.color.set(Lg.bg); R.setClearColor(Lg.bg); envBoxes[0].material.color.set(Lg.env[0]).multiplyScalar(3.2); envBoxes[1].material.color.set(Lg.env[1]).multiplyScalar(1.6); bakeEnv(); }
      mat.envMapIntensity = .35 + st.sheen * 1.1;
      views.forEach((v, i) => { v.visible = i === st.view; });
      qa('.fb-lib button').forEach((b2, i) => b2.classList.toggle('on', i === st.fab));
      qa('.fb-weave button').forEach((b2, i) => b2.classList.toggle('on', i === st.w));
      qa('.fb-pats button').forEach(b2 => b2.classList.toggle('on', +b2.dataset.p === st.pat));
      qa('.fb-views button[data-v]').forEach(b2 => b2.classList.toggle('on', +b2.dataset.v === st.view));
      q('.fb-views [data-act=esinti]').classList.toggle('on', st.wind);
      qa('.fb-light button').forEach((b2, i) => b2.classList.toggle('on', i === st.light));
      qa('.fb-sl input').forEach(inp => { const k = inp.dataset.k; inp.value = st[k]; inp.nextElementSibling.textContent = k === 'dens' ? `${st.dens} tel/cm` : k === 'rep' ? `${(+st.rep).toFixed(1)}×` : (+st[k]).toFixed(2); });
      q('.fb-warp i').style.background = st.warp; q('.fb-weft i').style.background = st.weft; q('.fb-warp input').value = st.warp; q('.fb-weft input').value = st.weft;
      const gsm = Math.round(+L.d.match(/(\d+) g/)[1] * (st.dens / L.dens));
      q('.fb-cap').textContent = `${L.n} · ${WEAVES[st.w]} · ${st.dens} tel/cm · ${gsm} g/m²`;
      q('.fb-pat-n').textContent = st.pat < 0 ? 'Desensiz (Ham Kumaş)' : opt.pats[st.pat].t;
    }
    libBox.addEventListener('click', e => { const b2 = e.target.closest('button'); if (!b2) return; const i = +b2.dataset.i; Object.assign(st, LIB[i], { fab: i }); apply(); rebake(); });
    wBox.addEventListener('click', e => { const b2 = e.target.closest('button'); if (b2) { st.w = +b2.dataset.w; apply(); } });
    patBox.addEventListener('click', e => { const b2 = e.target.closest('button'); if (!b2) return; st.pat = +b2.dataset.p; setPatTex(st.pat); apply(); });
    q('.fb-views').addEventListener('click', e => { const b2 = e.target.closest('button'); if (!b2) return;
      if (b2.dataset.v != null) { st.view = +b2.dataset.v; camT = CAMS[st.view].slice(); apply(); return; }
      const a = b2.dataset.act; if (a === 'esinti') { st.wind = !st.wind; apply(); } else if (a === 'salla') touch(1); else if (a === 'dokun') { const r = canvas.getBoundingClientRect(); touch(.5, { clientX: r.left + r.width * .5, clientY: r.top + r.height * .45 }); } else if (a === 'sifirla') { Object.assign(st, LIB[st.fab]); camT = CAMS[st.view].slice(); apply(); rebake(); } });
    qa('.fb-light button').forEach((b2, i) => b2.addEventListener('click', () => { st.light = i; apply(); }));
    const colIn = (sel, k) => q(sel + ' input').addEventListener('input', e => { st[k] = e.target.value; apply(); });
    colIn('.fb-warp', 'warp'); colIn('.fb-weft', 'weft');
    q('.fb-save').addEventListener('click', () => { note.textContent = `“${LIB[st.fab].n}” profili kütüphaneye kaydedildi`; note.hidden = false; setTimeout(() => { note.hidden = true; }, 1800); });
    // motion on top of the settled drape: a breeze, a shake, and pokes that ripple out from where you touch
    let shake = 0; const pokes = []; const swBase = Float32Array.from(swp.array);
    const rc = new T.Raycaster(), ndc = new T.Vector2();
    function touch(k, e) {
      if (!e) { shake = Math.min(1.4, shake + k); return; }
      const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); rc.setFromCamera(ndc, cam);
      const hit = rc.intersectObject(st.view === 1 ? cloth : sw)[0];
      if (hit) { const pnt = st.view === 1 ? hit.point.clone() : sw.worldToLocal(hit.point.clone()); pokes.push({ p: pnt, t0: performance.now() / 1000 }); if (pokes.length > 4) pokes.shift(); }
      else shake = Math.min(1.4, shake + .5);
    }
    // camera: drag to orbit; each view has its own framing (the hanger a little from the side)
    const CAMS = [[.62, .12, 3.4, .55], [.5, .32, 4.4, -.45], [.25, .95, 2.1, -.2]];
    let camC = CAMS[1].slice(), camT = CAMS[1].slice(), drag = null, moved = 0;
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, a: camT[0], b: camT[1] }; moved = 0; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.abs(dx) + Math.abs(dy)); camT[0] = drag.a - dx / 200; camT[1] = Math.max(-.05, Math.min(1.3, drag.b + dy / 260)); });
    canvas.addEventListener('pointerup', e => { if (drag && moved < 5) touch(.6, e); drag = null; });
    Object.assign(st, LIB[0]); apply(); setPatTex(0); rebake();
    let W = 0, H = 0;
    return {
      frame(t) {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (w !== W || h !== H) { W = w; H = h; R.setPixelRatio(Math.min(devicePixelRatio || 1, window.VC_DPR || 2)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
        for (let i = 0; i < 4; i++) camC[i] += (camT[i] - camC[i]) * .08;
        const [a, b, d, ty] = camC; cam.position.set(Math.sin(a) * Math.cos(b) * d, ty + Math.sin(b) * d, Math.cos(a) * Math.cos(b) * d); cam.lookAt(0, ty, 0);
        shake *= .985; const now = performance.now() / 1000; while (pokes.length && now - pokes[0].t0 > 3) pokes.shift();
        const moving = st.wind || shake > .01 || pokes.length;
        if (bake && st.view === 1) {
          if (playK < 1) { const dt = Math.min(.1, t - (setFrame.t || t)); setFrame.t = t; playK = Math.min(1, playK + dt / 2.6); setFrame(1 - Math.pow(1 - playK, 2)); if (playK >= 1) setFrame.t = 0; }
          else if (moving || setFrame.moved) {
            // the settled drape plus motion: what hangs over the edge moves, what lies on the seat stays put
            const d = bake.data, A = (bake.frames - 1) * NV * 3;
            for (let v = 0; v < NV; v++) {
              const k = v * 3, x = d[A + k], y = d[A + k + 1], z = d[A + k + 2], hang = Math.min(1, Math.max(0, -y / 1.1)) ** 1.3;
              let dx = 0, dz = 0, dy = 0;
              if (st.wind) { dx += hang * (.045 * Math.sin(t * 2.1 + y * 4 + z * 3) + .02 * Math.sin(t * 3.7 + x * 6)); dz += hang * .03 * Math.cos(t * 1.7 + y * 5 + x * 2); }
              if (shake > .01) { const ss = shake * hang; dx += ss * .09 * Math.sin(t * 9 + y * 3); dz += ss * .07 * Math.cos(t * 8 + y * 4 + x); }
              for (const pk of pokes) { const age = now - pk.t0, ddx = x - pk.p.x, ddy = y - pk.p.y, ddz = z - pk.p.z, dist = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz);
                if (dist < .45) { const f = (1 - dist / .45) ** 2 * Math.exp(-age * 2.4) * Math.cos(age * 13 - dist * 18) * .06 * (.3 + hang), n = Math.hypot(ddx, ddz) || 1; dx += ddx / n * f; dz += ddz / n * f; dy += f * .3; } }
              cpos[k] = x + dx; cpos[k + 1] = y + dy; cpos[k + 2] = z + dz;
            }
            cgeo.attributes.position.needsUpdate = true; cgeo.computeVertexNormals(); setFrame.moved = moving;
          } else if (!setFrame.done) { setFrame(1); setFrame.done = true; }
        }
        if (st.view === 2 && (moving || sw.userData.moved)) {
          const a2 = swp.array;
          for (let i = 0; i < swp.count; i++) { const x = swBase[i * 3], y = swBase[i * 3 + 1]; let z = swBase[i * 3 + 2];
            if (st.wind) z += .035 * Math.sin(x * 5 + t * 2.6) * Math.cos(y * 3 - t * 1.3) + .015 * Math.sin((x + y) * 9 + t * 4);
            if (shake > .01) z += shake * .07 * Math.sin(x * 4 - t * 10) * Math.cos(y * 2);
            for (const pk of pokes) { const age = now - pk.t0, dist = Math.hypot(x - pk.p.x, y - pk.p.y); z += .05 * Math.exp(-age * 1.8) * Math.exp(-dist * 2.5) * Math.sin(dist * 22 - age * 11); }
            a2[i * 3 + 2] = z; }
          swp.needsUpdate = true; sw.geometry.computeVertexNormals(); sw.userData.moved = moving;
        }
        R.render(scene, cam);
      }
    };
  }
  global.VisioFabric3D = { create, LIB };
})(window);
