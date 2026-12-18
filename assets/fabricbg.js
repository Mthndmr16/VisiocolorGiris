/* Visiocolor — page background: a dark woven cloth (2/2 twill) lying under the whole page.
   The pointer presses into it like a fingertip on fabric: the threads dent, small folds ripple
   out behind fast moves, and a soft sheen follows the hand. Scroll speed makes the cloth breathe.
   The thread colours cross-fade to the part of the page on screen.
     VisioCloth.init(canvas, [hexWarp, hexWeft])   mount (fixed, full viewport, behind everything)
     VisioCloth.palette([hexWarp, hexWeft], s)     cross-fade thread colours
     VisioCloth.opacity(v)                         fade the whole layer
     VisioCloth.nudge(px)                          scroll delta → a short swell                     */
(function (global) {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
  const NT = 24;
  const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uS, uT, uSwell; uniform vec3 uA, uB; uniform vec4 uTr[${NT}]; uniform vec3 uPtr;
out vec4 o;
float h1(float n){ return fract(sin(n * 91.7) * 43758.5453); }
// height of the cloth surface: pointer dents + travelling ripples + slow folds
float H(vec2 q){
  float h = 0.;
  for (int i = 0; i < ${NT}; i++) {
    vec4 t = uTr[i]; if (t.w <= 0.) continue;
    vec2 d = q - t.xy; float r2 = dot(d, d), age = t.z;
    h -= t.w * exp(-r2 / (5200. + age * 9000.)) * 14.;
    float r = sqrt(r2); h += t.w * sin(r * .045 - age * 9.) * exp(-r * .012) * exp(-age * 2.2) * 4.;
  }
  h += (sin(q.x * .004 + q.y * .0025 + uT * .25) + sin(q.x * -.003 + q.y * .005 - uT * .18)) * (6. + uSwell * 18.);
  return h;
}
void main(){
  vec2 q = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uS;        // css px, y down
  float e = 1.5, hc = H(q);
  vec2 gr = vec2(H(q + vec2(e, 0.)) - hc, H(q + vec2(0., e)) - hc) / e;
  vec3 N = normalize(vec3(-gr * 1.4, 1.));
  // 2/2 twill, threads 5 px
  vec2 c = (q + gr * 6.) / 5.;
  vec2 cell = floor(c), f = fract(c) - .5;
  bool warpTop = mod(cell.x + cell.y, 4.) < 2.;
  float s = warpTop ? f.x : f.y, al = warpTop ? f.y : f.x;
  float prof = sqrt(max(0., 1. - (s / .46) * (s / .46)));
  float tid = warpTop ? cell.x : cell.y + 777.;
  vec3 base = (warpTop ? uA : uB) * (.82 + .3 * h1(tid));
  // yarn lighting + the sheen that follows the pointer
  vec3 L = normalize(vec3((uPtr.xy - q) / 700., .55));
  vec3 Ny = normalize(N + (warpTop ? vec3(s * .9, 0., 0.) : vec3(0., s * .9, 0.)));
  float dif = max(dot(Ny, normalize(vec3(-.35, -.5, .8))), 0.) * .55 + .45;
  vec3 T = warpTop ? vec3(0, 1, 0) : vec3(1, 0, 0), Hv = normalize(L + vec3(0, 0, 1));
  float th = dot(T, Hv), sheen = pow(sqrt(max(0., 1. - th * th)), 26.) * prof;
  float near = exp(-dot(uPtr.xy - q, uPtr.xy - q) / 90000.) * uPtr.z;
  vec3 col = base * dif * (.55 + .45 * prof) * (.8 + .2 * cos(al * 6.283));
  col += (base * 3. + .02) * sheen * (.25 + near * 1.6);
  col *= .8 + .4 * clamp(.5 + hc * .02, 0., 1.);
  // vignette into ink
  vec2 uv = gl_FragCoord.xy / uRes; float v = smoothstep(1.25, .35, length((uv - .5) * vec2(1.25, 1.)));
  col = mix(vec3(.035, .035, .045), col, .35 + .65 * v);
  o = vec4(col, 1.);
}`;
  let cv, gl, pr, U = {}, W = 0, H = 0, S = .5, on = true;
  let A = [.1, .1, .12], B = [.08, .08, .1], A0 = A, B0 = B, A1 = A, B1 = B, fk = 1, fd = 1;
  let opac = 1, opacT = 1, swell = 0, vel = 0, t = 0, last = 0;
  const trail = Array.from({ length: NT }, () => [0, 0, 0, 0]); let ti = 0, lastP = null;
  const ptr = { x: -1e4, y: -1e4, k: 0, kT: 0 };
  function size() { W = innerWidth; H = innerHeight; S = Math.min(devicePixelRatio || 1, window.VC_DPR || 2) * .5; cv.width = Math.ceil(W * S); cv.height = Math.ceil(H * S); }
  function palette(list, s = 1.2) { const c = list.map(hex); A0 = A; B0 = B; A1 = c[0].map(v => v * .55 + .02); B1 = (c[1] || c[0]).map(v => v * .4 + .015); fk = 0; fd = Math.max(.01, s); }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (!RM) t += dt;
    opac += (opacT - opac) * .08; cv.style.opacity = opac.toFixed(3);
    if (opac < .01) { on = false; return; } on = true;
    if (fk < 1) { fk = Math.min(1, fk + dt / fd); const k = fk * fk * (3 - 2 * fk); A = A0.map((v, i) => v + (A1[i] - v) * k); B = B0.map((v, i) => v + (B1[i] - v) * k); }
    vel *= .88; swell += (Math.min(1, Math.abs(vel) * .006) - swell) * .08;
    ptr.k += (ptr.kT - ptr.k) * .08;
    trail.forEach(p => { p[2] += dt; p[3] *= Math.pow(.25, dt); });
    gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(pr);
    gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform1f(U.uS, S); gl.uniform1f(U.uT, t); gl.uniform1f(U.uSwell, swell);
    gl.uniform3fv(U.uA, A); gl.uniform3fv(U.uB, B); gl.uniform3f(U.uPtr, ptr.x, ptr.y, ptr.k);
    gl.uniform4fv(U.uTr, trail.flat());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function init(canvas, list) {
    cv = canvas; gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) { cv.style.display = 'none'; return; }
    const sh = (ty, s) => { const x = gl.createShader(ty); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    ['uRes', 'uS', 'uT', 'uSwell', 'uA', 'uB', 'uTr', 'uPtr'].forEach(k => U[k] = gl.getUniformLocation(pr, k));
    size(); addEventListener('resize', size);
    if (list) { palette(list, .01); A = A1; B = B1; fk = 1; }
    if (matchMedia('(pointer: fine)').matches && !RM) {
      addEventListener('pointermove', e => {
        ptr.x = e.clientX; ptr.y = e.clientY; ptr.kT = 1;
        const sp = lastP ? Math.hypot(e.clientX - lastP[0], e.clientY - lastP[1]) : 0;
        if (!lastP || sp > 18) { const tr = trail[ti++ % NT]; tr[0] = e.clientX; tr[1] = e.clientY; tr[2] = 0; tr[3] = Math.min(1, .35 + sp / 60); lastP = [e.clientX, e.clientY]; }
      }, { passive: true });
      document.addEventListener('pointerleave', () => { ptr.kT = 0; });
    }
    requestAnimationFrame(frame);
  }
  global.VisioCloth = { init, palette, opacity: v => { opacT = v; }, nudge: v => { vel += v; } };
})(window);
