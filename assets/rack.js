/* Visiocolor — hanger rack. Fabrics hang on hangers that slide along a rail. Each hanger is a damped
   pendulum driven by the acceleration of its hook; each fabric is a verlet cloth pinned to the hanger bar.
   Drag a hanger along the rail (it pushes its neighbours), grab the cloth and pull it, or brush over it. */
(function (global) {
  'use strict';
  const FABRICS = [
    { n: 'İpek saten', d: 'Tavuskuşu · 19 momme', img: 'patterns/gen/peacock.webp', rep: 1.1, gloss: 70, spec: .55, sheen: .35, velvet: 0, bend: .5, metal: 0, th: 120 },
    { n: 'Brokar', d: 'Lale & karanfil · varak', img: 'patterns/gen/ottoman.webp', rep: 1.1, gloss: 40, spec: .45, sheen: .1, velvet: 0, bend: 1, metal: .8, th: 80 },
    { n: 'Kadife', d: 'Kaşmir şal · hav yüzlü', img: 'patterns/gen/paisley.webp', rep: 1.15, gloss: 8, spec: .05, sheen: 0, velvet: 1, bend: .7, metal: 0, th: 90 },
    { n: 'Keten', d: 'Shibori indigo · tok tutum', img: 'patterns/gen/shibori.webp', rep: 1, gloss: 10, spec: .06, sheen: .02, velvet: 0, bend: 1.4, metal: 0, th: 36 },
    { n: 'Şifon', d: 'Leopar · hafif, akışkan', img: 'patterns/gen/leopard.webp', rep: 1.2, gloss: 30, spec: .25, sheen: .25, velvet: 0, bend: .25, metal: 0, th: 140 }
  ];
  const NX = 15, NY = 28, CW = .92, CH = 1.8, BAR = .3, RAILY = 1.35;

  const VS = `#version 300 es
in vec3 aP; in vec3 aN; in vec2 aUV; uniform mat4 uVP; out vec3 vP; out vec3 vN; out vec2 vUV;
void main(){ vP = aP; vN = aN; vUV = aUV; gl_Position = uVP * vec4(aP, 1.); }`;
  const FS = `#version 300 es
precision highp float;
in vec3 vP; in vec3 vN; in vec2 vUV; out vec4 o;
uniform sampler2D uTex; uniform vec3 uEye; uniform float uRep, uGloss, uSpec, uSheen, uVel, uMetal, uTh;
void main(){
  vec3 N = normalize(vN), V = normalize(uEye - vP); bool back = dot(N, V) < 0.; if (back) N = -N;
  vec3 base = texture(uTex, vUV * vec2(uRep, uRep * 1.68)).rgb; base *= base;
  // fine weave on top of the print, fading with distance
  vec2 c = vUV * vec2(uTh, uTh * 1.68); vec2 fw = fwidth(c); float lod = 1. - smoothstep(.3, .8, max(fw.x, fw.y));
  vec2 f = fract(c) - .5; bool w = mod(floor(c.x) + floor(c.y), 2.) < .5; float s = w ? f.x : f.y;
  base *= mix(1., .8 + .28 * sqrt(max(0., 1. - s * s * 4.4)), lod * .8);
  vec3 L1 = normalize(vec3(-.5, .75, .7)), L2 = normalize(vec3(.7, .2, .5));
  float nl = max(dot(N, L1), 0.), dif = nl * .85 + max(dot(N, L2), 0.) * .3 + .2;
  vec3 H = normalize(L1 + V); float sp = pow(max(dot(N, H), 0.), uGloss) * uSpec;
  float fres = pow(1. - max(dot(N, V), 0.), 3.);
  vec3 col = base * dif;
  // velvet: the pile catches light at grazing angles and swallows it head-on
  col = mix(col, base * (.45 + 1.4 * fres) * (.4 + .8 * nl), uVel);
  col += sp * mix(vec3(1.), base * 3., uMetal) + fres * uSheen * (base + .15);
  if (back) col *= .55;
  o = vec4(sqrt(max(col, 0.)), 1.);
}`;

  function mat(fov, asp, eye, tgt) {
    const t = 1 / Math.tan(fov / 2), n = .1, fa = 50;
    const P = [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0];
    let z = eye.map((v, i) => v - tgt[i]); const zl = Math.hypot(...z); z = z.map(v => v / zl);
    let x = [z[2], 0, -z[0]]; const xl = Math.hypot(...x); x = x.map(v => v / xl);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    const Vm = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]), -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]), -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]), 1];
    const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + r] * Vm[c * 4 + k]; o[c * 4 + r] = s; }
    return { VP: o, x, y, z, t };
  }

  function create(stage) {
    const cv = stage.querySelector('.rack-gl'), c2 = stage.querySelector('.rack-2d'), tagBox = stage.querySelector('.rack-tags');
    const gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: false });
    if (!gl) { stage.classList.add('nogl'); return null; }
    const g2 = c2.getContext('2d');
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
    const U = n => gl.getUniformLocation(P, n);
    const NV = NX * NY, idx = [];
    for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i; idx.push(a, a + NX, a + 1, a + 1, a + NX, a + NX + 1); }
    const ib = new Uint16Array(idx);
    const uv = new Float32Array(NV * 2); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { uv[(j * NX + i) * 2] = i / (NX - 1); uv[(j * NX + i) * 2 + 1] = j / (NY - 1); }
    const mobile = () => stage.clientWidth < 700;
    const H = FABRICS.map((f, k) => {
      const h = { f, x: 0, vx: 0, tx: null, th: 0, w: 0, ph: (k - 2) * .15, wp: 0, P: new Float32Array(NV * 3), Q: new Float32Array(NV * 3), N: new Float32Array(NV * 3) };
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const buf = (data, name, n, usage) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage); const l = gl.getAttribLocation(P, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); return b; };
      h.bP = buf(h.P, 'aP', 3, gl.DYNAMIC_DRAW); h.bN = buf(h.N, 'aN', 3, gl.DYNAMIC_DRAW); buf(uv, 'aUV', 2, gl.STATIC_DRAW);
      const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ib, gl.STATIC_DRAW);
      h.vao = vao; gl.bindVertexArray(null);
      h.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, h.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([120, 110, 100, 255]));
      const im = new Image(); im.onload = () => { gl.bindTexture(gl.TEXTURE_2D, h.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); }; im.src = f.img;
      const tag = document.createElement('div'); tag.className = 'rtag'; tag.innerHTML = `<b>${f.n}</b><span>${f.d}</span>`; tagBox.append(tag); h.tag = tag;
      return h;
    });

    // ── layout ──
    let W = 0, Hh = 0, cam = null, railHalf = 3, active = H;
    const eye = [0, .1, 6.2], tgt = [0, -.05, 0], fov = .62;
    function layout() {
      const dpr = Math.min(devicePixelRatio || 1, window.VC_DPR || 2); W = stage.clientWidth; Hh = stage.clientHeight;
      cv.width = c2.width = Math.round(W * dpr); cv.height = c2.height = Math.round(Hh * dpr); g2.setTransform(dpr, 0, 0, dpr, 0, 0);
      const asp = W / Hh;
      eye[2] = asp < 1 ? 8.4 : 6.2;
      cam = mat(fov, asp, eye, tgt);
      railHalf = eye[2] * Math.tan(fov / 2) * asp * .96;
      active = H.slice(0, Math.max(2, Math.min(H.length, Math.floor((railHalf * 2 - .3) / 1.2))));
      H.forEach(h => { h.tag.style.display = active.includes(h) ? '' : 'none'; });
      const sp = Math.min(1.22, (railHalf * 2 - .4) / active.length);
      active.forEach((h, i) => { h.x = (i - (active.length - 1) / 2) * sp; h.vx = 0; h.th = 0; h.w = 0; reset(h); });
    }
    const S = .56;   // spacing used for collisions: hangers keep this half-gap
    function barPoint(h, u, out) {          // u in [-1, 1] across the bar, local → world
      const lx = u * CW / 2, ly = -BAR;
      const c = Math.cos(h.th), s = Math.sin(h.th), x1 = lx * c - ly * s, y1 = lx * s + ly * c;
      const cp = Math.cos(h.ph), sp = Math.sin(h.ph);
      out[0] = h.x + x1 * cp; out[1] = RAILY - .06 + y1; out[2] = -x1 * sp; return out;
    }
    const tmp = [0, 0, 0];
    function reset(h) {
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
        barPoint(h, -1 + 2 * i / (NX - 1), tmp); const k = (j * NX + i) * 3;
        h.P[k] = tmp[0]; h.P[k + 1] = tmp[1] - j * CH / (NY - 1); h.P[k + 2] = tmp[2] + .002 * Math.sin(i * 1.3 + j);
      }
      h.Q.set(h.P);
    }

    // ── cloth ──
    const dx = CW / (NX - 1), dy = CH / (NY - 1), dd = Math.hypot(dx, dy);
    function stick(Pp, a, b, r, k) {
      const A = a * 3, B = b * 3, x = Pp[B] - Pp[A], y = Pp[B + 1] - Pp[A + 1], z = Pp[B + 2] - Pp[A + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-9, m = (d - r) / d * .5 * k;
      Pp[A] += x * m; Pp[A + 1] += y * m; Pp[A + 2] += z * m; Pp[B] -= x * m; Pp[B + 1] -= y * m; Pp[B + 2] -= z * m;
    }
    let grab = null, hover = null, t = 0;
    function stepCloth(h, dt) {
      const Pp = h.P, Q = h.Q, g = -9.8 * dt * dt, f = h.f;
      const br = .0007 * Math.sin(t * .7 + h.x) * dt * 60;
      for (let v = 0; v < NV; v++) {
        const k = v * 3, x = Pp[k], y = Pp[k + 1], z = Pp[k + 2];
        Pp[k] += (x - Q[k]) * .962; Pp[k + 1] += (y - Q[k + 1]) * .975 + g; Pp[k + 2] += (z - Q[k + 2]) * .962 + br * (v / NV);
        Q[k] = x; Q[k + 1] = y; Q[k + 2] = z;
      }
      if (hover && hover.h === h && hover.w) {   // brushing past: a soft, capped push near the pointer (world space, no projection)
        const hx = hover.w[0], hy = hover.w[1], dv = Math.max(-.6, Math.min(.6, hover.dx)) * .00022;
        for (let v = NX * 2; v < NV; v++) { const k = v * 3, ddx = Pp[k] - hx, ddy = Pp[k + 1] - hy, d2 = ddx * ddx + ddy * ddy; if (d2 < .09) { const s = 1 - d2 / .09; Pp[k] += dv * s; Pp[k + 2] -= Math.abs(dv) * s * .6; } }
        hover.dx *= .8;
      }
      const its = grab && grab.h === h ? 6 : 4;
      for (let it = 0; it < its; it++) {
        for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
          const a = j * NX + i;
          if (i < NX - 1) stick(Pp, a, a + 1, dx, 1); if (j < NY - 1) stick(Pp, a, a + NX, dy, 1);
          if (i < NX - 1 && j < NY - 1) { stick(Pp, a, a + NX + 1, dd, .5); stick(Pp, a + 1, a + NX, dd, .5); }
          if (it % 2 === 0) { if (i < NX - 2) stick(Pp, a, a + 2, dx * 2, .12 * f.bend); if (j < NY - 2) stick(Pp, a, a + 2 * NX, dy * 2, .12 * f.bend); }
        }
        for (let i = 0; i < NX; i++) { barPoint(h, -1 + 2 * i / (NX - 1), tmp); Pp[i * 3] = tmp[0]; Pp[i * 3 + 1] = tmp[1]; Pp[i * 3 + 2] = tmp[2]; }
        if (grab && grab.h === h && !grab.hook) {   // a soft pinch over a small patch, never a single vertex
          const gi = grab.v % NX, gj = (grab.v / NX) | 0;
          for (let j = Math.max(2, gj - 1); j <= Math.min(NY - 1, gj + 1); j++) for (let i = Math.max(0, gi - 1); i <= Math.min(NX - 1, gi + 1); i++) {
            const w = (i === gi && j === gj ? .16 : .06), k = (j * NX + i) * 3, ox = (i - gi) * dx, oy = -(j - gj) * dy;
            Pp[k] += (grab.p[0] + ox - Pp[k]) * w; Pp[k + 1] += (grab.p[1] + oy - Pp[k + 1]) * w; Pp[k + 2] += (grab.p[2] - Pp[k + 2]) * w;
          }
        }
      }
      // neighbours never pass through each other: each cloth keeps to its own lane on the rail
      if (h.lo != null) for (let v = NX; v < NV; v++) { const k = v * 3; if (Pp[k] < h.lo) Pp[k] = h.lo; else if (Pp[k] > h.hi) Pp[k] = h.hi; }
      // stretch limit: no point may hang further from its bar anchor than the cloth is long
      for (let j = 2; j < NY; j++) for (let i = 0; i < NX; i++) {
        const k = (j * NX + i) * 3, a = i * 3, x = Pp[k] - Pp[a], y = Pp[k + 1] - Pp[a + 1], z = Pp[k + 2] - Pp[a + 2], d = Math.sqrt(x * x + y * y + z * z), m = j * dy * 1.02;
        if (d > m) { const f = m / d; Pp[k] = Pp[a] + x * f; Pp[k + 1] = Pp[a + 1] + y * f; Pp[k + 2] = Pp[a + 2] + z * f; }
      }
    }
    function normals(h) {
      const Pp = h.P, N = h.N; N.fill(0);
      for (let k = 0; k < ib.length; k += 3) {
        const a = ib[k] * 3, b = ib[k + 1] * 3, c = ib[k + 2] * 3;
        const ux = Pp[b] - Pp[a], uy = Pp[b + 1] - Pp[a + 1], uz = Pp[b + 2] - Pp[a + 2], vx = Pp[c] - Pp[a], vy = Pp[c + 1] - Pp[a + 1], vz = Pp[c + 2] - Pp[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        N[a] += nx; N[a + 1] += ny; N[a + 2] += nz; N[b] += nx; N[b + 1] += ny; N[b + 2] += nz; N[c] += nx; N[c + 1] += ny; N[c + 2] += nz;
      }
    }

    // ── hangers ──
    function stepHangers(dt) {
      active.forEach(h => {
        const v0 = h.vx;
        if (h.tx != null) h.vx += ((h.tx - h.x) * 55 - h.vx * 15) * dt; else h.vx *= 1 - 4.5 * dt;
        h.vx = Math.max(-2.2, Math.min(2.2, h.vx));
        h.x += h.vx * dt;
        const a = (h.vx - v0) / dt;
        h.w += (-(9.8 / .62) * Math.sin(h.th) - (a / .62) * Math.cos(h.th) - 3.4 * h.w) * dt; h.th += h.w * dt; h.th = Math.max(-.5, Math.min(.5, h.th));
        h.wp += (-7 * (h.ph - (h.phT || 0)) - 1.4 * h.wp + .4 * Math.sin(t * .9 + h.x * 3) * .2) * dt; h.ph += h.wp * dt;
      });
      // hangers bump into each other and stop at the rail ends. The rail has a fixed capacity: when it gets crowded the
      // hangers close up to a minimum gap and the cloths turn sideways (like a real, full rack) instead of fighting.
      const L = railHalf - .55, n = active.length, g = Math.min(.4, 2 * L / Math.max(1, n - 1)), gs = 2 * S;
      for (let it = 0; it < 4; it++) {
        const s = active.slice().sort((p, q) => p.x - q.x);
        s.forEach((h, k) => { const lo = -L + k * g, hi = L - (n - 1 - k) * g;
          if (h.tx != null) h.tx = Math.max(lo, Math.min(hi, h.tx));
          if (h.x < lo) { h.x = lo; if (h.vx < 0) h.vx *= -.2; } if (h.x > hi) { h.x = hi; if (h.vx > 0) h.vx *= -.2; } });
        for (let i = 0; i < s.length - 1; i++) {
          const A = s[i], B = s[i + 1], gap = B.x - A.x;
          // soft: hangers like to keep their spacing and drift apart again when there is room
          if (gap < gs && gap >= g) { const o = (gs - gap) * .06, ma = A.tx != null ? 0 : 1, mb = B.tx != null ? 0 : 1, m = ma + mb; if (m) { A.x -= o * ma / m; B.x += o * mb / m; } }
          const o = g - gap;
          if (o > 0) { const ma = A.tx != null ? 0 : 1, mb = B.tx != null ? 0 : 1, m = ma + mb || 2; A.x -= o * (m === 2 && !ma && !mb ? .5 : ma / m); B.x += o * (m === 2 && !ma && !mb ? .5 : mb / m);
            const rv = A.vx - B.vx; if (rv > 0) { const im = rv * .7; if (ma) A.vx -= im * (mb ? .5 : 1); if (mb) B.vx += im * (ma ? .5 : 1); } }
        }
        if (it === 3) s.forEach((h, i) => {
          const gl = i ? h.x - s[i - 1].x : 1e3, gr = i < s.length - 1 ? s[i + 1].x - h.x : 1e3, gap = Math.min(gl, gr);
          const c = Math.min(1, Math.max(.18, (gap - .04) / (CW * 1.04)));
          h.phT = Math.acos(c) * (i % 2 ? 1 : -1);
          const half = CW * Math.max(c, Math.cos(Math.abs(h.ph))) / 2;
          h.lo = i ? Math.min(h.x - half * .6, (s[i - 1].x + h.x) / 2 + .02) : -1e3; h.hi = i < s.length - 1 ? Math.max(h.x + half * .6, (h.x + s[i + 1].x) / 2 - .02) : 1e3;
        });
      }
    }

    // ── projection helpers ──
    function proj(x, y, z) { const m = cam.VP, cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(cx / w * .5 + .5) * W, (1 - (cy / w * .5 + .5)) * Hh]; }
    function ray(px, py, zPlane) {
      const nx = px / W * 2 - 1, ny = 1 - py / Hh * 2, asp = W / Hh, th = Math.tan(fov / 2);
      const d = [0, 1, 2].map(i => -cam.z[i] + cam.x[i] * nx * th * asp + cam.y[i] * ny * th);
      const tt = (zPlane - eye[2]) / d[2]; return [eye[0] + d[0] * tt, eye[1] + d[1] * tt, zPlane];
    }

    // ── interaction ──
    const pos = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function pick(x, y) {
      let best = null, bd = 1e9; const w = ray(x, y, 0);
      active.forEach(h => {
        const hk = proj(h.x, RAILY, 0); if (Math.abs(x - hk[0]) < 46 && y < hk[1] + 60 && y > hk[1] - 30) { const d = Math.abs(x - hk[0]) * .004; if (d < bd) { bd = d; best = { h, kind: 'hook' }; } }
        if (Math.abs(w[0] - h.x) > CW) return;
        for (let v = 0; v < NV; v++) { const k = v * 3, d = Math.hypot(h.P[k] - w[0], h.P[k + 1] - w[1]); if (d < .09 && d < bd) { bd = d; best = { h, kind: v < NX * 2 ? 'hook' : 'cloth', v }; } }
      });
      return best;
    }
    let last = null;
    stage.addEventListener('pointerdown', e => {
      const [x, y] = pos(e), p = pick(x, y); if (!p) return;
      stage.setPointerCapture(e.pointerId); stage.classList.add('grabbing'); e.preventDefault();
      if (p.kind === 'hook') { grab = { h: p.h, hook: true, off: p.h.x - ray(x, y, 0)[0] }; p.h.tx = p.h.x; }
      else { const k = p.v * 3; const o = [p.h.P[k], p.h.P[k + 1], p.h.P[k + 2]]; grab = { h: p.h, v: p.v, z: o[2], o, p: o.slice() }; }
    });
    stage.addEventListener('pointermove', e => {
      const [x, y] = pos(e);
      if (grab) {
        if (grab.hook) grab.h.tx = ray(x, y, 0)[0] + grab.off;
        else { const r = ray(x, y, grab.z), ox = r[0] - grab.o[0], oy = r[1] - grab.o[1], d = Math.hypot(ox, oy), lim = .16, f = d > lim ? lim / d : 1;   // pull is limited: cloth gives, never tears
          grab.p = [grab.o[0] + ox * f, grab.o[1] + oy * f, grab.z + Math.min(.08, d * .2)]; }
        return;
      }
      if (e.pointerType !== 'mouse') return;
      const now = performance.now(); if (now - (pick.t || 0) < 40) return; pick.t = now;   // hover test at most 25×/s
      const p = pick(x, y);
      stage.classList.toggle('can', !!p);
      hover = p && p.kind === 'cloth' && last ? { h: p.h, w: ray(x, y, 0), dx: (x - last[0]) } : null; last = [x, y];
    });
    const up = () => { if (grab && grab.hook) grab.h.tx = null; grab = null; stage.classList.remove('grabbing'); };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('pointerleave', () => { hover = null; });

    // ── draw ──
    function draw() {
      gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      gl.useProgram(P); gl.uniformMatrix4fv(U('uVP'), false, cam.VP); gl.uniform3fv(U('uEye'), eye);
      active.forEach(h => {
        normals(h); const f = h.f;
        gl.bindVertexArray(h.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, h.bP); gl.bufferSubData(gl.ARRAY_BUFFER, 0, h.P); gl.bindBuffer(gl.ARRAY_BUFFER, h.bN); gl.bufferSubData(gl.ARRAY_BUFFER, 0, h.N);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, h.tex); gl.uniform1i(U('uTex'), 0);
        gl.uniform1f(U('uRep'), f.rep); gl.uniform1f(U('uGloss'), f.gloss); gl.uniform1f(U('uSpec'), f.spec); gl.uniform1f(U('uSheen'), f.sheen); gl.uniform1f(U('uVel'), f.velvet); gl.uniform1f(U('uMetal'), f.metal); gl.uniform1f(U('uTh'), f.th);
        gl.drawElements(gl.TRIANGLES, ib.length, gl.UNSIGNED_SHORT, 0);
      });
      gl.bindVertexArray(null);
      // rail, hooks and hanger bodies on the 2D layer
      g2.clearRect(0, 0, W, Hh);
      const a = proj(-railHalf - .3, RAILY + .1, 0), b = proj(railHalf + .3, RAILY + .1, 0), rw = Math.max(5, (proj(0, RAILY + .14, 0)[1] - proj(0, RAILY + .06, 0)[1]));
      const gr = g2.createLinearGradient(0, a[1] - rw, 0, a[1] + rw); gr.addColorStop(0, '#d8d4cc'); gr.addColorStop(.45, '#8d887f'); gr.addColorStop(1, '#2b2926');
      g2.fillStyle = gr; g2.beginPath(); g2.roundRect(a[0], a[1] - rw / 2, b[0] - a[0], rw, rw / 2); g2.fill();
      active.forEach(h => {
        const top = proj(h.x, RAILY + .1, 0), neck = proj(h.x, RAILY - .06, 0);
        const L = barPoint(h, -1.04, [0, 0, 0]), R = barPoint(h, 1.04, [0, 0, 0]), l = proj(...L), r = proj(...R);
        const s = Math.max(1.2, rw * .28);
        // hook
        g2.strokeStyle = '#c9c4b9'; g2.lineWidth = s; g2.lineCap = 'round';
        g2.beginPath(); g2.arc(top[0] + rw * .9, top[1], rw * .95, Math.PI * .95, Math.PI * 2.25); g2.lineTo(neck[0], neck[1]); g2.stroke();
        // body (wood)
        g2.strokeStyle = '#8a5a35'; g2.lineWidth = s * 2.6; g2.lineJoin = 'round';
        g2.beginPath(); g2.moveTo(l[0], l[1]); g2.quadraticCurveTo((l[0] + neck[0]) / 2, neck[1] + (l[1] - neck[1]) * .15, neck[0], neck[1]); g2.quadraticCurveTo((r[0] + neck[0]) / 2, neck[1] + (r[1] - neck[1]) * .15, r[0], r[1]); g2.stroke();
        g2.strokeStyle = 'rgba(255,220,180,.35)'; g2.lineWidth = s * .8; g2.stroke();
        g2.strokeStyle = '#6d4426'; g2.lineWidth = s * 2.2; g2.beginPath(); g2.moveTo(l[0], l[1]); g2.lineTo(r[0], r[1]); g2.stroke();
        // tag hangs from the right end of the bar
        const hv = ((NY - 1) * NX + NX - 1) * 3, hm = proj(h.P[hv], h.P[hv + 1], h.P[hv + 2]);
        h.tag.style.transform = `translate(${hm[0] - 22}px, ${hm[1] - 6}px) rotate(${(h.th * 57 * .6 - 6).toFixed(1)}deg)`;
      });
    }

    let on = false, prev = 0, acc = 0, raf = 0;
    function loop(now) {
      raf = requestAnimationFrame(loop);
      const dtr = Math.min(.05, (now - prev) / 1000 || .016); prev = now; acc += dtr; t += dtr;
      let n = 0; while (acc >= 1 / 120 && n < 6) { stepHangers(1 / 120); active.forEach(h => stepCloth(h, 1 / 120)); acc -= 1 / 120; n++; }
      if (n === 6) acc = 0;
      draw();
    }
    new IntersectionObserver(es => { const v = es[0].isIntersecting; if (v && !on) { on = true; prev = performance.now(); raf = requestAnimationFrame(loop); } else if (!v && on) { on = false; cancelAnimationFrame(raf); } }, { rootMargin: '100px' }).observe(stage);
    layout(); addEventListener('resize', layout);
    // a gentle nudge on first sight so the rack visibly comes alive
    let nudged = false; new IntersectionObserver(es => { if (es[0].intersectionRatio > .5 && !nudged) { nudged = true; const h = active[Math.floor(active.length / 2)]; h.vx = 2.2; } }, { threshold: .5 }).observe(stage);
    return { layout };
  }
  global.VisioRack = { create, FABRICS };
})(window);
