/* Visiocolor — "Drape": the woven, printed cloth leaves the loom and falls onto a form.
   A position-based cloth simulation is baked once in a Web Worker (cloth dropped onto the seat of a tall wooden stool), then the page scrubs through the baked frames with the scroll, so the fall is perfectly
   smooth and reversible. The first frame is seen from straight above, matching the flat loom view exactly. */
(function (global) {
  'use strict';
  const G = 64, NV = (G + 1) * (G + 1);
  const RS = .5, ST = .075, FLOOR = -1.15, Y0 = .64, CL = .82, LEGT = .3, LEGB = .4, LR = .03;

  // ── baking worker ──
  const WORKER = `
  const G = ${G}, NV = (G + 1) * (G + 1), CL = ${CL}, RS = ${RS}, ST = ${ST}, FLOOR = ${FLOOR}, Y0 = ${Y0}, LEGT = ${LEGT}, LEGB = ${LEGB}, LR = ${LR};
  const LEGS = [0, 1, 2, 3].map(i => { const a = Math.PI / 4 + i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); return [c * LEGT, -ST, s * LEGT, c * LEGB, FLOOR, s * LEGB]; });
  onmessage = (ev) => {
    const OPT = (ev && ev.data) || {}, BEND = OPT.bend == null ? 1 : OPT.bend;
    const P = new Float32Array(NV * 3), Q = new Float32Array(NV * 3), L = 2 * CL / G;
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) {
      const k = (j * (G + 1) + i) * 3, x = -CL + i * L, z = -CL + j * L;
      // slightly off-centre and not perfectly flat, so the folds are natural and asymmetric
      P[k] = x; P[k + 1] = Y0 + .012 * Math.sin(x * 2.3 + 1.1) * Math.cos(z * 1.7); P[k + 2] = z;
    }
    Q.set(P);
    const X0 = P.slice(), LAND = new Uint8Array(NV), LX = new Float32Array(NV * 2);
    const C = [];
    const add = (a, b, w = 1) => { const dx = P[a * 3] - P[b * 3], dy = P[a * 3 + 1] - P[b * 3 + 1], dz = P[a * 3 + 2] - P[b * 3 + 2]; C.push(a, b, Math.hypot(dx, dy, dz), w); };
    const id = (i, j) => j * (G + 1) + i;
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) {
      if (i < G) add(id(i, j), id(i + 1, j)); if (j < G) add(id(i, j), id(i, j + 1));
      if (i < G && j < G) { add(id(i, j), id(i + 1, j + 1)); add(id(i + 1, j), id(i, j + 1)); }
      if (i < G - 1) add(id(i, j), id(i + 2, j), BEND); if (j < G - 1) add(id(i, j), id(i, j + 2), BEND);
      if (BEND > 1 && i < G - 3) add(id(i, j), id(i + 4, j), BEND - 1); if (BEND > 1 && j < G - 3) add(id(i, j), id(i, j + 4), BEND - 1);
    }
    const CC = new Float32Array(C), nc = C.length / 4;
    const SUB = 10, DT = 1 / 60 / SUB, STEPS = 60 * 3.8, EVERY = 2, frames = [];
    const g = -9.8 * DT * DT;
    const solve = () => {
      for (let c = 0; c < nc; c++) {
        const a = CC[c * 4] * 3, b = CC[c * 4 + 1] * 3, r = CC[c * 4 + 2], w = Math.min(1, CC[c * 4 + 3]);
        const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
        const k = (d - r) / d * .5 * (d > r ? 1 : .9) * w;
        P[a] += dx * k; P[a + 1] += dy * k; P[a + 2] += dz * k; P[b] -= dx * k; P[b + 1] -= dy * k; P[b + 2] -= dz * k;
      }
    };
    const collide = () => {
      for (let v = 0; v < NV; v++) {
        const k = v * 3; let x = P[k], y = P[k + 1], z = P[k + 2];
        // the round wooden seat of a tall stool: a solid disc
        const E = .012, r = Math.hypot(x, z);
        if (y < E && y > -ST - E && r < RS + E) {
          const top = E - y < RS + E - r || y > -ST * .4;
          if (top) { y = E; if (Math.hypot(X0[k], X0[k + 2]) < RS * .55) { x = X0[k]; z = X0[k + 2]; } } else { const f = (RS + E) / Math.max(r, 1e-6); x *= f; z *= f; }
          P[k] = x; P[k + 1] = y; P[k + 2] = z;
          // cloth lying on the wooden seat grips it (static friction); on the edge it may still slide a little
          const fr = top ? .97 : .6; Q[k] += (x - Q[k]) * fr; Q[k + 1] += (y - Q[k + 1]) * fr; Q[k + 2] += (z - Q[k + 2]) * fr;
        }
        // the legs
        for (const L of LEGS) {
          const ax = L[3] - L[0], ay = L[4] - L[1], az = L[5] - L[2], t = Math.max(0, Math.min(1, ((x - L[0]) * ax + (y - L[1]) * ay + (z - L[2]) * az) / (ax * ax + ay * ay + az * az)));
          const px = x - (L[0] + ax * t), py = y - (L[1] + ay * t), pz = z - (L[2] + az * t), d = Math.hypot(px, py, pz), rr = LR + E;
          if (d < rr && d > 1e-6) { const f = rr / d; x = L[0] + ax * t + px * f; y = L[1] + ay * t + py * f; z = L[2] + az * t + pz * f; P[k] = x; P[k + 1] = y; P[k + 2] = z; Q[k] += (x - Q[k]) * .5; Q[k + 1] += (y - Q[k + 1]) * .5; Q[k + 2] += (z - Q[k + 2]) * .5; }
        }
        if (P[k + 1] < FLOOR + .006) { P[k + 1] = FLOOR + .006; Q[k] += (P[k] - Q[k]) * .7; Q[k + 2] += (P[k + 2] - Q[k + 2]) * .7; Q[k + 1] = P[k + 1]; }
      }
    };
    // crude self-collision: neighbouring layers keep a minimum gap (spatial hash)
    const CELL = .03, H = new Map();
    const selfc = () => {
      H.clear();
      for (let v = 0; v < NV; v++) { const k = v * 3, key = Math.floor(P[k] / CELL) + ',' + Math.floor(P[k + 1] / CELL) + ',' + Math.floor(P[k + 2] / CELL); let a = H.get(key); if (!a) H.set(key, a = []); a.push(v); }
      for (let v = 0; v < NV; v++) {
        const k = v * 3, cx = Math.floor(P[k] / CELL), cy = Math.floor(P[k + 1] / CELL), cz = Math.floor(P[k + 2] / CELL), vi = v % (G + 1), vj = (v / (G + 1)) | 0;
        for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) for (let oz = -1; oz <= 1; oz++) {
          const a = H.get((cx + ox) + ',' + (cy + oy) + ',' + (cz + oz)); if (!a) continue;
          for (const u of a) { if (u <= v) continue; const ui = u % (G + 1), uj = (u / (G + 1)) | 0; if (Math.abs(ui - vi) < 4 && Math.abs(uj - vj) < 4) continue;
            const m = u * 3, dx = P[m] - P[k], dy = P[m + 1] - P[k + 1], dz = P[m + 2] - P[k + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (d < .022 && d > 1e-6) { const s = (.022 - d) / d * .5; P[k] -= dx * s; P[k + 1] -= dy * s; P[k + 2] -= dz * s; P[m] += dx * s; P[m + 1] += dy * s; P[m + 2] += dz * s; } }
        }
      }
    };
    frames.push(P.slice());
    for (let st = 0; st < STEPS; st++) {
      for (let s = 0; s < SUB; s++) {
        for (let v = 0; v < NV * 3; v += 3) {
          const x = P[v], y = P[v + 1], z = P[v + 2];
          P[v] += (x - Q[v]) * .996; P[v + 1] += (y - Q[v + 1]) * .996 + g; P[v + 2] += (z - Q[v + 2]) * .996;
          Q[v] = x; Q[v + 1] = y; Q[v + 2] = z;
        }
        solve(); solve(); solve(); collide();
      }
      if (st % 3 === 0) selfc();
      if (st % EVERY === EVERY - 1) frames.push(P.slice());
      if (st % 20 === 0) postMessage({ progress: st / STEPS });
    }
    const out = new Float32Array(frames.length * NV * 3); frames.forEach((f, i) => out.set(f, i * NV * 3));
    postMessage({ done: true, frames: frames.length, data: out }, [out.buffer]);
  };`;

  // ── matrices ──
  const M = {
    persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2), r = 1 / (n - f); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * r, -1, 0, 0, 2 * f * n * r, 0]; },
    look(e, c, u) {
      let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]]; const zl = Math.hypot(...z); z = z.map(v => v / zl);
      let x = [u[1] * z[2] - u[2] * z[1], u[2] * z[0] - u[0] * z[2], u[0] * z[1] - u[1] * z[0]]; const xl = Math.hypot(...x); x = x.map(v => v / xl);
      const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
      return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1];
    },
    mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
  };

  const VS = `#version 300 es
in vec3 aP; in vec3 aN; in vec2 aUV; uniform mat4 uVP; out vec3 vP; out vec3 vN; out vec2 vUV;
void main(){ vP = aP; vN = aN; vUV = aUV; gl_Position = uVP * vec4(aP, 1.); }`;
  const FS = `#version 300 es
precision highp float; precision highp int;
in vec3 vP; in vec3 vN; in vec2 vUV; out vec4 o;
uniform vec3 uEye, uPal[8], uPal0[8]; uniform sampler2D uIdx, uImg; uniform float uIS, uN, uRep, uK, uFloor, uHasImg;
const float PI = 3.14159265;
vec3 lin(vec3 c){ return c * c; }
void main(){
  vec3 N = normalize(vN); vec3 V = normalize(uEye - vP); if (dot(N, V) < 0.) N = -N;
  vec2 tc = fract(vUV * uRep);
  int pi = int(texelFetch(uIdx, ivec2(tc * uIS) % ivec2(int(uIS)), 0).r * 255. + .5);
  vec3 base = uPal[pi];
  if (uHasImg > .5) { vec3 im = textureGrad(uImg, tc, dFdx(vUV * uRep), dFdy(vUV * uRep)).rgb; base = min(im * im * min(uPal[pi] / max(uPal0[pi], vec3(.003)), vec3(9.)), vec3(1.15)); }
  // the weave stays visible on the cloth: plain-weave threads in uv, faded by pixel footprint
  vec2 c = vUV * uN; vec2 fw = fwidth(c); float lod = 1. - smoothstep(.25, .7, max(fw.x, fw.y));
  vec2 f = fract(c) - .5; bool w = mod(floor(c.x) + floor(c.y), 2.) < .5;
  float s = w ? f.x : f.y, al = w ? f.y : f.x;
  float yarn = sqrt(max(0., 1. - (s / .45) * (s / .45))) * (.8 + .2 * cos(al * PI));
  base *= mix(1., .72 + .38 * yarn, lod);
  vec3 L1 = normalize(vec3(-.55, .9, .55)), L2 = normalize(vec3(.8, .35, -.6));
  float dif = max(dot(N, L1), 0.) * .9 + max(dot(N, L2), 0.) * .25 + .16;
  vec3 Hh = normalize(L1 + V); float spec = pow(max(dot(N, Hh), 0.), 48.) * .35;
  float sheen = pow(1. - abs(dot(N, V)), 3.) * .35;
  // contact darkening near the floor and under the form
  float ao = mix(.45, 1., smoothstep(uFloor, uFloor + .28, vP.y)) * mix(.6, 1., smoothstep(-.6, .2, N.y));
  vec3 col = base * dif * ao + (spec + sheen * .6) * mix(vec3(1.), base * 2.2, .35) * ao;
  col *= .92;
  o = vec4(sqrt(max(col, 0.)), 1.);
}`;
  const GVS = `#version 300 es
in vec3 aP; uniform mat4 uVP; out vec3 vP; void main(){ vP = aP; gl_Position = uVP * vec4(aP, 1.); }`;
  const GFS = `#version 300 es
precision highp float; in vec3 vP; out vec4 o; uniform float uA; uniform vec3 uSh;
void main(){
  float r = length(vP.xz);
  float pool = exp(-r * r * .35);
  float sh = smoothstep(uSh.x, uSh.y, length(vP.xz - vec2(.05, -.03))) * uSh.z;
  vec3 c = vec3(.043, .043, .051) * (1. + pool * .9) * (1. - sh * .75);
  o = vec4(sqrt(c * c * 1.0), uA * smoothstep(6., 2., r));
}`;

  const SVS = `#version 300 es
in vec3 aP; in vec3 aN; uniform mat4 uVP; out vec3 vP; out vec3 vN; void main(){ vP = aP; vN = aN; gl_Position = uVP * vec4(aP, 1.); }`;
  const SFS = `#version 300 es
precision highp float; in vec3 vP; in vec3 vN; out vec4 o; uniform vec3 uEye; uniform float uA;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec3 N = normalize(vN), V = normalize(uEye - vP), L = normalize(vec3(-.55, .9, .55));
  // walnut: rings on the seat top, long grain on the legs and the seat edge
  float r = length(vP.xz), g;
  if (N.y > .6) g = r * 46. + n2(vP.xz * 7.) * 3.2; else g = vP.y * 4. + n2(vec2(atan(vP.z, vP.x) * 9., vP.y * 2.)) * 2.5 + n2(vP.xz * 30.) * .6;
  float rg = .5 + .5 * sin(g * 3.14159); rg = pow(rg, 2.5);
  vec3 wood = mix(vec3(.36, .2, .11), vec3(.2, .1, .05), rg) * (.85 + .3 * n2(vP.xz * 60. + vP.y * 40.));
  float d = max(dot(N, L), 0.) * .85 + .18, s = pow(max(dot(N, normalize(L + V)), 0.), 40.) * .35, f = pow(1. - max(dot(N, V), 0.), 4.) * .15;
  float ao = mix(.55, 1., smoothstep(${FLOOR}, ${FLOOR} + .35, vP.y));
  vec3 c = (wood * wood * d + s * vec3(1., .85, .7) + f * .2) * ao;
  o = vec4(sqrt(c), uA); }`;
  function create(loom) {
    const gl = loom.gl;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
    const P = prog(VS, FS), PG = prog(GVS, GFS), PS = prog(SVS, SFS);
    // the stool: seat disc, four splayed legs and a ring of stretchers
    const sv = [], si = [];
    const cyl = (A, B, rA, rB, seg, capA, capB) => {
      const ax = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], al = Math.hypot(...ax), w = ax.map(v => v / al);
      let t = Math.abs(w[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; let u = [w[1] * t[2] - w[2] * t[1], w[2] * t[0] - w[0] * t[2], w[0] * t[1] - w[1] * t[0]]; const ul = Math.hypot(...u); u = u.map(v => v / ul);
      const v2 = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
      const b0 = sv.length / 6;
      for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), s2 = Math.sin(a), n = [u[0] * c + v2[0] * s2, u[1] * c + v2[1] * s2, u[2] * c + v2[2] * s2];
        sv.push(A[0] + n[0] * rA, A[1] + n[1] * rA, A[2] + n[2] * rA, ...n, B[0] + n[0] * rB, B[1] + n[1] * rB, B[2] + n[2] * rB, ...n); }
      for (let i = 0; i < seg; i++) { const a = b0 + i * 2; si.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      const cap = (P0, r, nn) => { const c0 = sv.length / 6; sv.push(...P0, ...nn); for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), s2 = Math.sin(a); sv.push(P0[0] + (u[0] * c + v2[0] * s2) * r, P0[1] + (u[1] * c + v2[1] * s2) * r, P0[2] + (u[2] * c + v2[2] * s2) * r, ...nn); } for (let i = 0; i < seg; i++) si.push(c0, c0 + 1 + i, c0 + 2 + i); };
      if (capA) cap(A, rA, w.map(v => -v)); if (capB) cap(B, rB, w);
    };
    cyl([0, -ST, 0], [0, -.004, 0], RS - .004, RS - .004, 72, true, true);
    const LG = [0, 1, 2, 3].map(i => { const a = Math.PI / 4 + i * Math.PI / 2; return [Math.cos(a), Math.sin(a)]; });
    LG.forEach(([c, s2]) => cyl([c * LEGT, -ST, s2 * LEGT], [c * LEGB, FLOOR, s2 * LEGB], LR, LR * .85, 16, false, true));
    const ry = -.78, rr = LEGT + (LEGB - LEGT) * ((-ST - ry) / (-ST - FLOOR));
    LG.forEach(([c, s2], i) => { const [c2, s3] = LG[(i + 1) % 4]; cyl([c * rr, ry, s2 * rr], [c2 * rr, ry, s3 * rr], .014, .014, 10, false, false); });
    const SG = si.length;
    const svao = gl.createVertexArray(); gl.bindVertexArray(svao);
    const sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sv), gl.STATIC_DRAW);
    const sl = gl.getAttribLocation(PS, 'aP'); gl.enableVertexAttribArray(sl); gl.vertexAttribPointer(sl, 3, gl.FLOAT, false, 24, 0);
    const sn = gl.getAttribLocation(PS, 'aN'); gl.enableVertexAttribArray(sn); gl.vertexAttribPointer(sn, 3, gl.FLOAT, false, 24, 12);
    const sib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(si), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const u = (p, n) => gl.getUniformLocation(p, n);
    // mesh buffers
    const pos = new Float32Array(NV * 3), nrm = new Float32Array(NV * 3), uv = new Float32Array(NV * 2), idx = new Uint16Array(G * G * 6);
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const k = j * (G + 1) + i; uv[k * 2] = i / G; uv[k * 2 + 1] = j / G; pos[k * 3] = (-1 + 2 * i / G) * CL; pos[k * 3 + 1] = Y0; pos[k * 3 + 2] = (-1 + 2 * j / G) * CL; }
    let q = 0; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = j * (G + 1) + i, b = a + 1, c = a + G + 1, d = c + 1; idx.set([a, c, b, b, c, d], q); q += 6; }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const mk = (data, loc, n, usage) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage); const l = gl.getAttribLocation(P, loc); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); return b; };
    const bP = mk(pos, 'aP', 3, gl.DYNAMIC_DRAW), bN = mk(nrm, 'aN', 3, gl.DYNAMIC_DRAW); mk(uv, 'aUV', 2, gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const gvao = gl.createVertexArray(); gl.bindVertexArray(gvao);
    const gb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-8, FLOOR, -8, 8, FLOOR, -8, -8, FLOOR, 8, 8, FLOOR, 8]), gl.STATIC_DRAW);
    const gl0 = gl.getAttribLocation(PG, 'aP'); gl.enableVertexAttribArray(gl0); gl.vertexAttribPointer(gl0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    let baked = null, nFrames = 0, lastF = -1, onReady = null, progress = 0;
    try {
      const w = new Worker(URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })));
      w.onmessage = e => { if (e.data.progress != null) progress = e.data.progress; if (e.data.done) { baked = e.data.data; nFrames = e.data.frames; progress = 1; onReady && onReady(); w.terminate(); } };
      w.postMessage(0);
    } catch (e) { console.warn('drape bake failed', e); }

    function setFrame(fk) {
      if (!baked) return false;
      const f = Math.max(0, Math.min(nFrames - 1.001, fk * (nFrames - 1))), a = Math.floor(f), t = f - a;
      if (Math.abs(f - lastF) < 1e-4) return true; lastF = f;
      const A = a * NV * 3, B = (a + 1) * NV * 3;
      for (let i = 0; i < NV * 3; i++) pos[i] = baked[A + i] + (baked[B + i] - baked[A + i]) * t;
      nrm.fill(0);
      for (let k = 0; k < idx.length; k += 3) {
        const a3 = idx[k] * 3, b3 = idx[k + 1] * 3, c3 = idx[k + 2] * 3;
        const ux = pos[b3] - pos[a3], uy = pos[b3 + 1] - pos[a3 + 1], uz = pos[b3 + 2] - pos[a3 + 2], vx = pos[c3] - pos[a3], vy = pos[c3 + 1] - pos[a3 + 1], vz = pos[c3 + 2] - pos[a3 + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const o of [a3, b3, c3]) { nrm[o] += nx; nrm[o + 1] += ny; nrm[o + 2] += nz; }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, bP); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
      gl.bindBuffer(gl.ARRAY_BUFFER, bN); gl.bufferSubData(gl.ARRAY_BUFFER, 0, nrm);
      return true;
    }

    // s: { k (0..1 fall), W, H, dpr, cx, cy, clothPx, az (extra orbit), N, rep }
    function draw(s) {
      const ok = setFrame(s.k);
      const W = s.W, Hh = s.H, fov = .52, tanH = Math.tan(fov / 2);
      // camera: straight down at k=0 so the cloth matches the flat loom view, then down to a three-quarter view
      const k = s.k, e = (1 - k) * Math.PI / 2 + k * .36, a = -.42 * k + (s.az || 0) * k;
      const D0 = Hh * CL / (s.clothPx * tanH), D1 = Math.max(D0 * 1.02, 4.9);
      const dist = D0 + (D1 - D0) * k, ty = Y0 + (-.42 - Y0) * k;
      const tgt = [0, ty, 0], eye = [tgt[0] + dist * Math.cos(e) * Math.sin(a), ty + dist * Math.sin(e), tgt[2] + dist * Math.cos(e) * Math.cos(a)];
      const up = [-Math.sin(e) * Math.sin(a), Math.cos(e), -Math.sin(e) * Math.cos(a)];
      const proj = M.persp(fov, W / Hh, .05, 60);
      const ox = (s.cx - W / 2) / (W / 2), oy = -(s.cy - Hh / 2) / (Hh / 2);
      proj[8] -= ox; proj[9] -= oy;            // shift the image so the cloth centre sits where the loom drew it
      const VP = M.mul(proj, M.look(eye, tgt, up));
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      gl.enable(gl.DEPTH_TEST); gl.clearColor(.043, .043, .051, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      // floor fades in as the camera comes down
      gl.useProgram(PG); gl.uniformMatrix4fv(u(PG, 'uVP'), false, VP); gl.uniform1f(u(PG, 'uA'), Math.min(1, k * 3));
      gl.uniform3f(u(PG, 'uSh'), 1.15, .25, Math.min(1, k * 2.5));
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.bindVertexArray(gvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthMask(true); gl.disable(gl.BLEND);
      if (k > .02) { gl.useProgram(PS); gl.uniformMatrix4fv(u(PS, 'uVP'), false, VP); gl.uniform3fv(u(PS, 'uEye'), eye); gl.uniform1f(u(PS, 'uA'), Math.min(1, k * 4));
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(svao); gl.drawElements(gl.TRIANGLES, SG, gl.UNSIGNED_SHORT, 0); gl.disable(gl.BLEND); }
      gl.useProgram(P);
      gl.uniformMatrix4fv(u(P, 'uVP'), false, VP); gl.uniform3fv(u(P, 'uEye'), eye);
      gl.uniform3fv(u(P, 'uPal'), loom.pal); gl.uniform3fv(u(P, 'uPal0'), loom.pal0); gl.uniform1i(u(P, 'uIdx'), 0); gl.uniform1i(u(P, 'uImg'), 1); gl.uniform1f(u(P, 'uHasImg'), loom.hasImg); gl.uniform1f(u(P, 'uIS'), s.IS || 512);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, loom.img);
      gl.uniform1f(u(P, 'uN'), s.N); gl.uniform1f(u(P, 'uRep'), s.rep); gl.uniform1f(u(P, 'uFloor'), FLOOR);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, loom.tex);
      gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null);
      return ok;
    }
    return { draw, get ready() { return !!baked; }, get progress() { return progress; }, set onReady(f) { onReady = f; } };
  }
  // bake a drape off the page (used by the fabric studio): bend 0..2 (soft silk → stiff denim)
  function bake(opt) {
    return new Promise((res, rej) => {
      try { const w = new Worker(URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })));
        w.onmessage = e => { if (e.data.done) { res({ frames: e.data.frames, data: e.data.data, G, CL, RS, ST, FLOOR, LEGT, LEGB, LR }); w.terminate(); } else if (opt && opt.onProgress && e.data.progress != null) opt.onProgress(e.data.progress); };
        w.postMessage({ bend: opt && opt.bend }); } catch (e) { rej(e); }
    });
  }
  global.VisioDrape = { create, bake, G, CL, RS, ST, FLOOR, LEGT, LEGB, LR };
})(window);
