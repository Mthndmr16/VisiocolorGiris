/* Visiocolor — "Loom": the scroll-driven hero stage.
   One WebGL2 fragment shader tells the whole story in a single shot: a single silk thread floats,
   the warp is drawn on, a shuttle weaves the weft row by row (plain weave, real over/under),
   the camera pulls back until the threads become cloth, a print sweep dyes every thread with
   the pattern, colourways change channel by channel, and finally the cloth lifts and ripples like silk.
   Also exports the k-means colour quantiser used by the colour-separation section. */
(function (global) {
  'use strict';

  // ── colour quantisation (k-means on a downsampled copy, assignment at full size) ──
  function quantize(img, k, size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, size, size);
    const d = g.getImageData(0, 0, size, size).data, n = size * size;
    // sample for clustering
    const step = Math.max(1, Math.floor(n / 9000)), S = [];
    for (let i = 0; i < n; i += step) S.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
    // k-means++ seeding
    let rnd = 7; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
    const C = [S[Math.floor(R() * S.length)].slice()];
    while (C.length < k) {
      const D = S.map(p => Math.min(...C.map(q => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2)));
      let s = D.reduce((a, b) => a + b, 0) * R(), i = 0; while ((s -= D[i]) > 0 && i < D.length - 1) i++; C.push(S[i].slice());
    }
    for (let it = 0; it < 14; it++) {
      const acc = C.map(() => [0, 0, 0, 0]);
      for (const p of S) { let b = 0, bd = 1e9; for (let j = 0; j < k; j++) { const q = C[j], e = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (e < bd) { bd = e; b = j; } } const a = acc[b]; a[0] += p[0]; a[1] += p[1]; a[2] += p[2]; a[3]++; }
      acc.forEach((a, j) => { if (a[3]) C[j] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
    }
    // sort dark → light so colourways can be mapped by value
    const lum = q => .2126 * q[0] + .7152 * q[1] + .0722 * q[2];
    const order = C.map((q, j) => j).sort((a, b) => lum(C[a]) - lum(C[b])), rank = []; order.forEach((j, r) => rank[j] = r);
    const pal = order.map(j => C[j].map(Math.round));
    const idx = new Uint8Array(n), count = new Array(k).fill(0);
    for (let i = 0; i < n; i++) {
      const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2]; let bi = 0, bd = 1e9;
      for (let j = 0; j < k; j++) { const q = C[j], e = (r - q[0]) ** 2 + (gg - q[1]) ** 2 + (b - q[2]) ** 2; if (e < bd) { bd = e; bi = j; } }
      idx[i] = rank[bi]; count[rank[bi]]++;
    }
    return { pal, idx, size, cover: count.map(v => v / n) };
  }
  const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));

  // ── shader ──
  const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uRes, uC; uniform float uVH, uDpr, uT, uTpx, uWarp, uWarpLen, uWeft, uShut, uPrint, uDrape, uSway, uN, uRep, uLit, uRx, uRz;
uniform vec3 uPal[8], uPal0[8]; uniform sampler2D uIdx, uImg; uniform float uIS, uHasImg;
out vec4 o;
const float PI = 3.14159265;
float h1(float n){ return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
vec3 lin(vec3 c){ return c * c; }
// the real pattern image, recoloured channel by channel (ratio keeps every shade and detail of the original)
vec3 pat(vec2 cell, bool smooth_){
  vec2 u0 = (cell + uN * .5 + (smooth_ ? 0. : .5)) / uN * uRep, uv = fract(u0);
  int i = int(texelFetch(uIdx, ivec2(uv * uIS) % ivec2(int(uIS)), 0).r * 255. + .5);
  if (uHasImg < .5) return uPal[i];
  vec3 im = smooth_ ? textureGrad(uImg, uv, dFdx(u0), dFdy(u0)).rgb : textureLod(uImg, uv, log2(float(textureSize(uImg, 0).x) * uRep / uN)).rgb;
  vec3 r = min(uPal[i] / max(uPal0[i], vec3(.003)), vec3(9.));
  return min(im * im * r, vec3(1.15));
}
void main(){
  vec2 p = (gl_FragCoord.xy / uDpr - uC); p.y = -p.y;
  float H = uRes.y / uDpr;
  // background: ink with a soft pool of light behind the cloth
  float pool = exp(-dot(p, p) / (H * H * .35));
  vec3 bg = lin(vec3(.043, .043, .051)) + lin(vec3(.11, .1, .09)) * pool * uLit;
  // camera: cloth plane tilts and recedes as it starts to drape
  float rx = uDrape * .78 + uRx, ry = -uDrape * .32, rz = uDrape * .1 + uRz;
  mat3 Rx = mat3(1,0,0, 0,cos(rx),sin(rx), 0,-sin(rx),cos(rx));
  mat3 Ry = mat3(cos(ry),0,-sin(ry), 0,1,0, sin(ry),0,cos(ry));
  mat3 Rz = mat3(cos(rz),sin(rz),0, -sin(rz),cos(rz),0, 0,0,1);
  mat3 R = Ry * Rx * Rz;
  float f = H * 1.25;
  vec3 e = vec3(0., 0., -f), dir = vec3(p, f), n0 = R * vec3(0, 0, -1), ax = R * vec3(1, 0, 0), ay = R * vec3(0, 1, 0);
  vec3 o0 = vec3(0., -uDrape * H * .02, uDrape * f * .18);
  float dn = dot(dir, n0); if (dn > -1e-4) { o = vec4(sqrt(bg), 1.); return; }
  float t = dot(o0 - e, n0) / dn;
  vec3 P = e + dir * t - o0;
  vec2 q = vec2(dot(P, ax), dot(P, ay));
  vec2 c = q / uTpx;
  // silk ripples (thread units)
  float A = uDrape * 12.;
  float w1 = c.x * .045 + c.y * .022 + uT * .7, w2 = c.x * .017 - c.y * .05 - uT * .45, w3 = (c.x + c.y) * .085 + uT * 1.1;
  float hh = A * (sin(w1) + 1.3 * sin(w2) + .3 * sin(w3));
  vec2 gr = A * vec2(cos(w1) * .045 + 1.3 * cos(w2) * .017 + .3 * cos(w3) * .085, cos(w1) * .022 - 1.3 * cos(w2) * .05 + .3 * cos(w3) * .085);
  c += gr * 2.5;
  // the single floating thread at the start
  c.x += uSway * (sin(c.y * .055 + uT * .8) * 2.2 + sin(c.y * .019 - uT * .45) * 3.6);
  float hn = uN * .5;
  vec2 cell = floor(c + .5); vec2 fr = c - cell;
  int ii = int(cell.x), jj = int(cell.y);
  float lod = smoothstep(1.1, 4.5, min(uTpx, 1. / max(max(fwidth(c.x), fwidth(c.y)), 1e-3)));
  float wfr = cell.x == 0. ? 1. : clamp((uWarp - abs(cell.x)) / 1.8, 0., 1.);
  float tip = wfr >= 1. ? 1e6 : -uVH - 3. + (1. - pow(1. - wfr, 3.)) * (2. * uVH + 8.);
  bool warp = abs(cell.x) < hn && wfr > 0. && c.y < tip && abs(c.y) < uWarpLen;
  float wf = floor(uWeft); bool ltr = mod(wf, 2.) < .5;
  bool weft = abs(c.x) < min(uWarp - 1.8, hn) + .5 && abs(cell.y) < hn && (cell.y < wf || (cell.y == wf && (ltr ? c.x < uShut : c.x > uShut)));
  if (!warp && !weft) {
    // shuttle glow travels just ahead of the woven edge
    float g = exp(-length((c - vec2(uShut, wf)) * vec2(.35, 1.)) * 1.6) ;
    o = vec4(sqrt(bg + lin(vec3(.85, .68, .36)) * g * .8 * lod), 1.);
    return;
  }
  bool overW = (((ii + jj) % 2) + 2) % 2 == 0;
  bool topWarp = warp && (!weft || overW);
  // yarn geometry
  float r = .43;
  float s = topWarp ? fr.x / r : fr.y / r, along = topWarp ? fr.y : fr.x;
  bool inTop = abs(s) < 1.;
  bool under = false;
  if (!inTop || lod < .02) {
    // gap between top yarns: see the other yarn underneath (or the cloth average when far)
    if (lod > .02 && warp && weft) { topWarp = !topWarp; s = topWarp ? fr.x / r : fr.y / r; along = topWarp ? fr.y : fr.x; under = abs(s) < 1.; }
    if (lod > .02 && !under) { o = vec4(sqrt(bg), 1.); return; }
  }
  float tid = topWarp ? cell.x : cell.y + 911.;
  vec3 cream = topWarp ? lin(vec3(.88, .84, .76)) : lin(vec3(.82, .77, .68));
  vec3 gold = lin(vec3(.86, .69, .42));
  vec3 base = mix(gold, cream, smoothstep(1.5, 12., uWarp)) * (.95 + .1 * h1(tid));
  // print: the sweep dyes threads; near: per-thread colour (jacquard look), far: continuous
  float pm = smoothstep(uPrint + 1.5, uPrint - 1.5, c.y);
  vec3 dye = pat(lod > .5 ? cell : c, lod <= .5);
  base = mix(base, dye * (.92 + .08 * h1(tid)), pm);
  // lighting of a round, crimped, twisted yarn
  float prof = sqrt(max(0., 1. - s * s));
  float crimp = cos(along * PI);
  vec3 N = normalize(topWarp ? vec3(s * .85, -sin(along * PI) * .55, prof + .2) : vec3(-sin(along * PI) * .55, s * .85, prof + .2));
  vec3 L = normalize(vec3(-.45, -.6, .75));
  float dif = max(dot(N, L), 0.) * .8 + .28;
  vec3 T = topWarp ? vec3(0, 1, 0) : vec3(1, 0, 0), Hv = normalize(L + vec3(0, 0, 1));
  float th = dot(T, Hv), spec = pow(sqrt(max(0., 1. - th * th)), 38.) * .28;
  float twist = 1. + .07 * sin((s * 1.2 + along * 2.4 + h1(tid) * 6.) * 2. * PI) * lod;
  vec3 col = base * dif * (.62 + .38 * prof) * (.78 + .22 * crimp) * twist + spec * mix(vec3(1), base * 2., pm * .5);
  if (under) col *= .5;
  // far away the yarn structure averages out into cloth
  vec3 avg = base * .74 + spec * .2;
  col = mix(avg, col, lod);
  // print sweep light: a squeegee line of light
  col += lin(vec3(.95, .8, .5)) * exp(-abs(c.y - uPrint) * .7) * .35 * step(-hn, uPrint) * step(uPrint, hn);
  // drape shading: diffuse + silk sheen on the ripples
  if (uDrape > 0.) {
    vec3 Nw = normalize(vec3(-gr.x * 1.6, -gr.y * 1.6, 1.));
    float d2 = max(dot(Nw, normalize(vec3(-.4, -.7, .6))), 0.);
    float sheen = pow(max(dot(Nw, normalize(vec3(.25, -.55, .8))), 0.), 22.);
    col *= mix(1., .35 + .95 * d2, uDrape);
    col += uDrape * sheen * (.25 + col * 1.4);
    col *= mix(1., .85 + .15 * smoothstep(-A * 2.5, A * 2.5, hh), uDrape);
  }
  // soft edge into the dark at the cloth border and on the fringe
  if (uWarpLen < 1e3) col = mix(bg, col, smoothstep(uWarpLen, hn, abs(c.y)));
  o = vec4(sqrt(max(col, 0.)), 1.);
}`;

  function create(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['uVH', 'uRes', 'uC', 'uDpr', 'uT', 'uTpx', 'uWarp', 'uWarpLen', 'uWeft', 'uShut', 'uPrint', 'uDrape', 'uSway', 'uN', 'uRep', 'uLit', 'uRx', 'uRz', 'uPal', 'uPal0', 'uIdx', 'uIS', 'uImg', 'uHasImg'].forEach(k => U[k] = gl.getUniformLocation(pr, k));
    const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0]));
    gl.uniform1i(U.uIdx, 0); gl.uniform1f(U.uIS, 1);
    const pal = new Float32Array(24).fill(.5), pal0 = new Float32Array(24).fill(.5);
    const img = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, img);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
    gl.uniform1i(U.uImg, 1); gl.uniform1f(U.uHasImg, 0); gl.activeTexture(gl.TEXTURE0);
    let hasImg = 0;
    return {
      setPattern(q, image) {
        gl.useProgram(pr); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, q.size, q.size, 0, gl.RED, gl.UNSIGNED_BYTE, q.idx); gl.uniform1f(U.uIS, q.size);
        q.pal.forEach((c, i) => { for (let k = 0; k < 3; k++) pal0[i * 3 + k] = (c[k] / 255) ** 2; });
        if (image) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, img); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
          gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
          const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
          gl.activeTexture(gl.TEXTURE0); hasImg = 1; }
      },
      setPalette(rgb) { rgb.forEach((c, i) => { for (let k = 0; k < 3; k++) pal[i * 3 + k] = (c[k] / 255) ** 2; }); },
      draw(s) {
        const dpr = Math.min(devicePixelRatio || 1, s.maxDpr || (window.VC_LITE ? 1.25 : 1.75)), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        gl.viewport(0, 0, w, h); gl.useProgram(pr);
        gl.uniform2f(U.uRes, w, h); gl.uniform2f(U.uC, s.cx, s.cy); gl.uniform1f(U.uDpr, dpr); gl.uniform1f(U.uT, s.t);
        gl.uniform1f(U.uVH, s.vh || 20); gl.uniform1f(U.uTpx, s.tpx); gl.uniform1f(U.uWarp, s.warp); gl.uniform1f(U.uWarpLen, s.warpLen); gl.uniform1f(U.uWeft, s.weft); gl.uniform1f(U.uShut, s.shut);
        gl.uniform1f(U.uPrint, s.print); gl.uniform1f(U.uDrape, s.drape); gl.uniform1f(U.uSway, s.sway); gl.uniform1f(U.uN, s.N); gl.uniform1f(U.uRep, s.rep); gl.uniform1f(U.uLit, s.lit); gl.uniform1f(U.uRx, s.rx || 0); gl.uniform1f(U.uRz, s.rz || 0);
        gl.uniform3fv(U.uPal, pal); gl.uniform3fv(U.uPal0, pal0); gl.uniform1f(U.uHasImg, hasImg); gl.uniform1i(U.uIdx, 0); gl.uniform1i(U.uImg, 1);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, img); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(loc);
        gl.disable(gl.DEPTH_TEST);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      gl, tex, img, pal, pal0, get hasImg() { return hasImg; }, prog: pr
    };
  }

  global.VisioLoom = { create, quantize, hex };
})(window);
