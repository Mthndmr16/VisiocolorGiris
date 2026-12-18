/* Visiocolor — Kumaş & Doku Stüdyosu (as in the app): a fabric library, six weave structures, yarn colours,
   drape / relief / density / sheen sliders, three views (on the hanger, draped, flat swatch), studio /
   daylight / evening light, and a print laid on the cloth. One WebGL2 shader: a height-field cloth with
   a procedural yarn structure underneath the print.
     VisioFabric.create(stage, { pats }) → { frame(t) }                                              */
(function (global) {
  'use strict';
  const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
  const LIB = [
    { n: 'Pamuk Poplin', d: 'Bezayağı · 130 g/m²', w: 0, warp: '#ece7dc', weft: '#e2dccf', drape: .35, relief: .45, dens: 34, sheen: .18 },
    { n: 'Ham Keten', d: 'Gevşek bezayağı · 185 g/m²', w: 0, warp: '#cbb99a', weft: '#b9a684', drape: .25, relief: .8, dens: 18, sheen: .05 },
    { n: 'İpek Saten', d: '5\'li saten · 85 g/m²', w: 2, warp: '#e9b9ae', weft: '#d99b8f', drape: .75, relief: .2, dens: 60, sheen: .85 },
    { n: 'İndigo Denim', d: '3/1 Dimi · 380 g/m²', w: 1, warp: '#1e2c4f', weft: '#c9c4b8', drape: .15, relief: .75, dens: 26, sheen: .08 },
    { n: 'İpek Kadife', d: 'Kesik hav · 320 g/m²', w: 4, warp: '#5a0f22', weft: '#3d0716', drape: .55, relief: .3, dens: 40, sheen: .7 },
    { n: 'İpek Krep', d: 'Bükümlü iplik · 110 g/m²', w: 3, warp: '#2f5b4b', weft: '#284e40', drape: .65, relief: .55, dens: 44, sheen: .25 },
    { n: 'Altın Brokar', d: 'Jakar + Lurex · 290 g/m²', w: 5, warp: '#2a2440', weft: '#c9a45a', drape: .25, relief: .9, dens: 36, sheen: .7 },
    { n: 'İpek Şifon', d: 'Seyrek bezayağı · 42 g/m²', w: 0, warp: '#f2e6d8', weft: '#efe0cf', drape: .95, relief: .2, dens: 50, sheen: .3 }
  ];
  const WEAVES = ['Bezayağı', 'Dimi 3/1', 'Saten', 'Krep', 'Kadife', 'Jakar'];
  const VS = `#version 300 es
in vec2 p; out vec2 vU; void main(){ vU = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
precision highp float;
in vec2 vU; out vec4 o;
uniform vec2 uRes; uniform float uT, uView, uDrape, uRelief, uDens, uSheen, uRep, uHasPat, uW, uShake, uWind, uLight;
uniform vec3 uWarp, uWeft; uniform sampler2D uPat;
float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
// macro shape of the cloth (height, in px) for each view
float macro(vec2 q){
  float t = uT, a = mix(10., 46., uDrape), f = mix(.010, .022, 1. - uDrape);
  float sway = sin(t * 1.3) * uShake + sin(q.y * .004 + t * 1.7) * uWind;
  if (uView < .5) {           // on the hanger: vertical folds that deepen toward the hem
    float k = smoothstep(.0, .9, q.y / uRes.y);
    return (sin(q.x * f + n2(vec2(q.x * .004, 0.)) * 3. + sway * 2.) + .45 * sin(q.x * f * 2.3 + 1.7)) * a * k;
  } else if (uView < 1.5) {   // draped: soft swags across
    return (sin(q.x * .008 + q.y * .006 + sway) + .7 * sin(q.x * -.004 + q.y * .011 + 2. + sway * .6) + .35 * n2(q * .01)) * a * .8;
  }
  return (n2(q * .006 + t * .05 * uWind) - .5) * 6.;   // flat swatch
}
void main(){
  vec2 q = vec2(vU.x, 1. - vU.y) * uRes;
  // the cloth outline: hem waves under the hanger, edges fray slightly
  float hem = uRes.y * (uView < .5 ? .93 : 1.2) + sin(q.x * .02 + uT) * 6. * uDrape;
  float side = uView < .5 ? uRes.x * .08 : -1.;
  if (q.y > hem || q.x < side || q.x > uRes.x - side) { o = vec4(0.); return; }
  float e = 1.5, h = macro(q);
  vec2 gr = vec2(macro(q + vec2(e, 0.)) - h, macro(q + vec2(0., e)) - h) / e;
  vec3 N = normalize(vec3(-gr, 1.));
  // yarn structure (threads per screen px from density)
  float tp = mix(9., 2.6, clamp((uDens - 14.) / 50., 0., 1.)) * (uView > 1.5 ? 2.2 : 1.);
  vec2 c = (q + gr * 4.) / tp, cell = floor(c), f = fract(c) - .5;
  bool top; int w = int(uW + .5);
  if (w == 0 || w == 5) top = mod(cell.x + cell.y, 2.) < .5;
  else if (w == 1) top = mod(cell.x + cell.y, 4.) < 3.;
  else if (w == 2) top = mod(cell.x * 2. + cell.y, 5.) > .5;
  else top = h1(cell) > .5;
  float s = top ? f.x : f.y, al = top ? f.y : f.x;
  float prof = sqrt(max(0., 1. - (s / .46) * (s / .46)));
  vec3 yN = top ? vec3(s * 1.4, -sin(al * 3.14) * .5, 1.) : vec3(-sin(al * 3.14) * .5, s * 1.4, 1.);
  if (w == 3) yN = vec3(n2(c * 2.3) - .5, n2(c * 2.3 + 7.) - .5, 1.) * vec3(1.6, 1.6, 1.);
  if (w == 4) yN = vec3(0, 0, 1);
  vec3 Nf = normalize(N + (normalize(yN) - vec3(0, 0, 1)) * uRelief * .9);
  // colour: yarn colours, then the print on top
  vec3 base = top ? uWarp : uWeft; base *= base;
  vec2 uv = q / uRes.y * uRep + gr * .002;
  if (uHasPat > .5) { vec3 pc = texture(uPat, uv).rgb; base = mix(base, pc * pc, .94); }
  if (w == 5) { float lum = dot(texture(uPat, uv).rgb, vec3(.33)); base = mix(uWarp * uWarp, uWeft * uWeft, smoothstep(.35, .6, uHasPat > .5 ? lum : n2(q * .03))); }
  // light
  vec3 L = uLight < .5 ? normalize(vec3(-.4, -.6, .7)) : uLight < 1.5 ? normalize(vec3(.6, -.5, .6)) : normalize(vec3(.8, -.15, .35));
  vec3 Lc = uLight < .5 ? vec3(1.) : uLight < 1.5 ? vec3(1., .97, .9) : vec3(1., .72, .48);
  float dif = max(dot(Nf, L), 0.) * .85 + .22;
  vec3 V = vec3(0, 0, 1), Hh = normalize(L + V);
  vec3 Tg = top ? vec3(0, 1, 0) : vec3(1, 0, 0); float th = dot(Tg, Hh);
  float aniso = pow(sqrt(max(0., 1. - th * th)), mix(12., 60., uSheen)) * prof;
  float spec = mix(pow(max(dot(Nf, Hh), 0.), 30.), aniso, .7) * uSheen * 1.4;
  if (w == 4) { float rim = pow(1. - max(dot(N, V), 0.), 2.2); dif *= .7 + .3 * (1. - rim); spec = rim * uSheen * .9; }
  if (w == 5) spec += aniso * step(.5, dot(base, vec3(.33))) * 1.2;
  vec3 col = base * dif * Lc * (.78 + .22 * prof) + spec * Lc * mix(vec3(1), sqrt(base) * 1.4, .4);
  // depth in the folds
  col *= .78 + .22 * smoothstep(-30., 30., h);
  o = vec4(sqrt(max(col, 0.)), 1.);
}`;
  function create(stage, opt) {
    const cvs = stage.querySelector('.fb-gl'), gl = cvs.getContext('webgl2', { premultipliedAlpha: false, alpha: true, antialias: true });
    if (!gl) return null;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['uRes', 'uT', 'uView', 'uDrape', 'uRelief', 'uDens', 'uSheen', 'uRep', 'uHasPat', 'uW', 'uShake', 'uWind', 'uLight', 'uWarp', 'uWeft', 'uPat'].forEach(k => U[k] = gl.getUniformLocation(P, k));
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 200, 200, 255]));
    const st = { fab: 0, view: 0, light: 0, pat: -1, shake: 0, wind: 0, windOn: false, ...LIB[0] };
    const q = s => stage.querySelector(s), qa = s => [...stage.querySelectorAll(s)];
    const libBox = q('.fb-lib'), wBox = q('.fb-weave'), patBox = q('.fb-pats');
    libBox.innerHTML = LIB.map((f, i) => `<button data-i="${i}"><i style="background:linear-gradient(135deg,${f.warp} 50%,${f.weft} 50%)"></i><span><b>${f.n}</b><small>${f.d}</small></span></button>`).join('');
    wBox.innerHTML = WEAVES.map((w, i) => `<button data-w="${i}">${w}</button>`).join('');
    patBox.innerHTML = `<button data-p="-1" class="none"><span>Desensiz</span></button>` + opt.pats.map((p, i) => `<button data-p="${i}" style="background-image:url(${p.src})" title="${p.t}"><span>${p.t}</span></button>`).join('');
    const SL = { drape: [0, 1, .01], relief: [0, 1, .01], dens: [12, 70, 1], sheen: [0, 1, .01], rep: [1, 8, .1] };
    qa('.fb-sl input').forEach(inp => { const k = inp.dataset.k; inp.min = SL[k][0]; inp.max = SL[k][1]; inp.step = SL[k][2]; inp.addEventListener('input', () => { st[k] = +inp.value; sync(); }); });
    function sync() {
      qa('.fb-lib button').forEach((b2, i) => b2.classList.toggle('on', i === st.fab));
      qa('.fb-weave button').forEach((b2, i) => b2.classList.toggle('on', i === st.w));
      qa('.fb-pats button').forEach(b2 => b2.classList.toggle('on', +b2.dataset.p === st.pat));
      qa('.fb-views button').forEach((b2, i) => b2.classList.toggle('on', i === st.view));
      qa('.fb-light button').forEach((b2, i) => b2.classList.toggle('on', i === st.light));
      qa('.fb-sl input').forEach(inp => { inp.value = st[inp.dataset.k]; inp.nextElementSibling.textContent = inp.dataset.k === 'dens' ? `${st.dens} tel/cm` : inp.dataset.k === 'rep' ? `${(+st.rep).toFixed(1)}×` : (+st[inp.dataset.k]).toFixed(2); });
      q('.fb-warp i').style.background = st.warp; q('.fb-weft i').style.background = st.weft;
      q('.fb-cap').textContent = `${LIB[st.fab].n} · ${WEAVES[st.w]} · ${st.dens} tel/cm · ${Math.round(LIB[st.fab].d.match(/(\d+) g/)[1] * (st.dens / LIB[st.fab].dens))} g/m²`;
      q('.fb-pat-n').textContent = st.pat < 0 ? 'Desensiz (Ham Kumaş)' : opt.pats[st.pat].t;
    }
    function setFab(i) { Object.assign(st, LIB[i], { fab: i, rep: st.rep || 3 }); sync(); }
    function setPat(i) {
      st.pat = i; sync(); if (i < 0) return;
      const im = new Image(); im.onload = () => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); }; im.src = opt.pats[i].src;
    }
    libBox.addEventListener('click', e => { const b2 = e.target.closest('button'); if (b2) setFab(+b2.dataset.i); });
    wBox.addEventListener('click', e => { const b2 = e.target.closest('button'); if (b2) { st.w = +b2.dataset.w; sync(); } });
    patBox.addEventListener('click', e => { const b2 = e.target.closest('button'); if (b2) setPat(+b2.dataset.p); });
    qa('.fb-views button').forEach((b2, i) => b2.addEventListener('click', () => { if (b2.dataset.act === 'salla') { st.shake = 1; return; } if (b2.dataset.act === 'esinti') { st.windOn = !st.windOn; b2.classList.toggle('on', st.windOn); return; } st.view = i; sync(); }));
    qa('.fb-light button').forEach((b2, i) => b2.addEventListener('click', () => { st.light = i; sync(); }));
    const colIn = (sel, key) => { const inp = q(sel + ' input'); inp.addEventListener('input', () => { st[key] = inp.value; sync(); }); };
    colIn('.fb-warp', 'warp'); colIn('.fb-weft', 'weft');
    cvs.addEventListener('pointerdown', () => { st.shake = Math.min(1.4, st.shake + .8); });
    setFab(0); st.rep = 3; setPat(-1); sync();
    let W = 0, H = 0;
    return {
      frame(t) {
        const dpr = Math.min(devicePixelRatio || 1, window.VC_DPR || 2), w = cvs.clientWidth, h = cvs.clientHeight;
        if (w !== W || h !== H) { W = w; H = h; cvs.width = Math.round(w * dpr); cvs.height = Math.round(h * dpr); }
        st.shake *= .985; st.wind += ((st.windOn ? 1 : 0) - st.wind) * .03;
        gl.viewport(0, 0, cvs.width, cvs.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(P);
        gl.uniform2f(U.uRes, cvs.width, cvs.height); gl.uniform1f(U.uT, t); gl.uniform1f(U.uView, st.view); gl.uniform1f(U.uDrape, st.drape);
        gl.uniform1f(U.uRelief, st.relief); gl.uniform1f(U.uDens, st.dens); gl.uniform1f(U.uSheen, st.sheen); gl.uniform1f(U.uRep, st.rep); gl.uniform1f(U.uHasPat, st.pat >= 0 ? 1 : 0);
        gl.uniform1f(U.uW, st.w); gl.uniform1f(U.uShake, st.shake * 1.5); gl.uniform1f(U.uWind, st.wind * .8); gl.uniform1f(U.uLight, st.light);
        gl.uniform3fv(U.uWarp, hex(st.warp)); gl.uniform3fv(U.uWeft, hex(st.weft));
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U.uPat, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  }
  global.VisioFabric = { create, LIB };
})(window);
