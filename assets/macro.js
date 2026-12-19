/* Visiocolor — the opening macro shot.
   A lens almost touching a silk yarn: three twisted plies, every fibre catching the light, backlit fuzz glowing,
   the cloth behind it a soft blur. As you scroll the camera slides along the yarn, pulls back and racks focus:
   the yarn turns into the weft and lies down over and under the warp; the shuttle weaves the next rows,
   then everything melts into bokeh and the loom takes over.
   Analytic yarns (no meshes), real depth of field per yarn, bloom, chromatic fringe and grain in a post pass.
     VisioMacro.create(canvas) → { draw(k, t, opt) }                                                  */
(function (global) {
  'use strict';
  const VS = `#version 300 es
in vec2 p; out vec2 vUv; void main(){ vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uT, uDc, uH, uAng, uRoll, uFd, uAp, uRows, uCrimp, uMob, uNeu;
uniform vec2 uCam; uniform float uTilt;
in vec2 vUv; out vec4 o;
const float PI = 3.14159265, F = 1.25, R = .47, A = .36;
float h1(float n){ return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
vec3 L3; float LITE, RIMW;
// one yarn sample: s = signed distance / radius, a = along (world), soft = blur in s units
vec4 yarn(float s, float a, float soft, vec3 base, vec2 dir, float id, float shade){
  float ad = abs(s); if (ad > 1. + soft) return vec4(0.);
  float al = 1. - smoothstep(1. - soft, 1. + soft, ad);
  float det = 1. / (1. + soft * 6.);
  float sc = clamp(s, -.999, .999), prof = sqrt(1. - sc * sc);
  // three plies twisted together, each made of fine fibres
  float ply = sc * .95 + a / 1.15 * 3. + id * 1.7, pf = fract(ply), pc = pf * 2. - 1., pb = sqrt(max(0., 1. - pc * pc));
  float fib = h1(floor(ply * 15.) + id * 31.), fib2 = h1(floor(ply * 41.) + id * 7.);
  vec3 N = normalize(vec3(sc + pc * .3 * det, -pc * .22 * det, prof + .12));
  vec2 ax = vec2(dir.y, -dir.x);
  vec3 L = normalize(vec3(dot(L3.xy, ax), dot(L3.xy, dir), L3.z));
  float dif = max(dot(N, L), 0.) * .9 + .04;
  // Kajiya-Kay: the fibres run along the ply, tilted by the twist
  vec3 T = normalize(vec3(.62, 1., -sc * .35)), Hh = normalize(L + vec3(0, 0, 1));
  float th = dot(T, Hh), sh = sqrt(max(0., 1. - th * th));
  vec3 T2 = normalize(T + N * .3); float th2 = dot(T2, Hh), sh2 = sqrt(max(0., 1. - th2 * th2));
  float spec = pow(sh, 90.) * 1.6 * (.6 + .8 * fib2), spec2 = pow(sh2, 18.) * .45;
  float occ = mix(1., .22 + .78 * pow(pb, .7), det) * (.45 + .55 * prof);
  float fv = mix(1., .55 + .9 * fib, det) * mix(1., .8 + .4 * fib2, det);
  vec3 rim = mix(vec3(.5, .55, .62), vec3(1., .85, .6), RIMW) * pow(1. - prof, 4.) * (.25 + .8 * RIMW);
  vec3 c = (base * dif * occ * fv + (spec * vec3(1., .96, .86) + spec2 * base * 1.6) * occ / (1. + soft * 2.)) * shade * LITE + rim * min(shade, 1.) * (.35 + .65 * LITE);
  return vec4(c * al, al);
}
vec3 bgCol(vec2 p){
  vec3 c = vec3(.043, .043, .051); c *= c;
  c += vec3(.16, .11, .07) * .55 * exp(-dot(p - vec2(.25, .05), p - vec2(.25, .05)) * 2.2);
  // a slanted shaft of light
  float sd = dot(p, normalize(vec2(.8, .6))) - .05;
  c += vec3(.9, .7, .45) * .035 * exp(-abs(sd) * 7.) * (.6 + .4 * sin(uT * .35 + p.y * 3.));
  return c;
}
// the cloth plane, tipped away from the lens by uTilt: ray → plane → (cloth coords, depth)
vec3 hitT(vec2 p, float zoff, float tl){
  vec3 dir = vec3(p / F, 1.), n = vec3(0., -sin(tl), cos(tl)), C = vec3(0., 0., uDc);
  float dn = dot(dir, n); if (dn < .02) return vec3(0., 0., -1.);
  float sd = (zoff + dot(C, n)) / dn; vec3 X = dir * sd - C;
  return vec3(X.x + uCam.x, dot(X, vec3(0., cos(tl), sin(tl))) + uCam.y, sd);
}
vec3 hitP(vec2 p, float zoff){ return hitT(p, zoff, uTilt); }
void main(){
  vec2 p = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  float cr = cos(uRoll), sr = sin(uRoll); p = mat2(cr, sr, -sr, cr) * p;
  L3 = normalize(vec3(-.55, .55, .62));
  vec4 S[8]; float D[8]; int n = 0; RIMW = 0.;
  float pool = mix(.05 + 1.45 * exp(-dot(p - vec2(.2, .08), p - vec2(.2, .08)) * 3.2), 1.05, uNeu);
  vec3 cream = mix(vec3(.84, .79, .69), vec3(.88, .84, .76), uNeu), gold = mix(vec3(.86, .6, .26), vec3(.82, .77, .68), uNeu), weftC = mix(vec3(.74, .6, .4), vec3(.82, .77, .68), uNeu);
  cream *= cream; gold *= gold; weftC *= weftC;
  vec3 H0 = hitP(p, 0.); if (H0.z < 0.) { o = vec4(bgCol(p), 1.); return; } vec2 w0 = H0.xy;
  // warp yarns (vertical)
  float i0 = floor(w0.x + .5);
  for (int k = -1; k <= 1; k++) {
    float i = i0 + float(k); if (abs(i) > 34.) continue;
    float jn = floor(w0.y + .5);
    float zw = -A * cos(PI * (w0.y - i));
    vec3 hh = hitP(p, zw); if (hh.z < 0.) continue; float dist = hh.z; vec2 w = hh.xy;
    float s = (w.x - i) / R;
    float coc = uAp * abs(dist - uFd) / dist * dist / F / R + .004 * dist / R;
    bool under = mod(i + jn, 2.) > .5 && (jn < .5 || jn > 4.5 || w.x < -44. + 88. * clamp(uRows * 4. - (jn - 1.), 0., 1.));
    float shade = under ? .5 + .5 * smoothstep(.3, .62, abs(w.y - jn)) : 1.;
    LITE = pool * exp(-max(dist - uDc + 1.6, 0.) * .35);
    vec4 y = yarn(s, w.y, coc, cream * (.92 + .16 * h1(i)), vec2(0, 1), i, shade);
    if (y.a > 0.) { S[n] = y; D[n] = dist; n++; }
  }
  // weft rows already woven (below) and being woven by the shuttle (above)
  float j0 = floor(w0.y + .5);
  for (int k = -1; k <= 1; k++) {
    float j = j0 + float(k); if (abs(j) > 26. || abs(j) < .5) continue;
    float shut = (j < 0. || j > 4.) ? 99. : -44. + 88. * clamp(uRows * 4. - (j - 1.), 0., 1.);
    float zr = A * cos(PI * (w0.x - j));
    vec3 hh = hitP(p, zr); if (hh.z < 0.) continue; float dist = hh.z; vec2 w = hh.xy;
    if (w.x > shut) continue;
    float s = (w.y - j) / R;
    float coc = uAp * abs(dist - uFd) / dist * dist / F / R + .004 * dist / R;
    float in_ = floor(w.x + .5); bool under = mod(in_ + j, 2.) < .5;
    float shade = under ? .5 + .5 * smoothstep(.3, .62, abs(w.x - in_)) : 1.;
    LITE = pool * exp(-max(dist - uDc + 1.6, 0.) * .35);
    vec4 y = yarn(s, w.x, coc, weftC * (.92 + .16 * h1(j + 40.)), vec2(1, 0), j + 40., shade);
    float edge = smoothstep(0., .6, shut - w.x); y *= edge;
    if (y.a > 0.) { S[n] = y; D[n] = dist; n++; }
  }
  // the hero yarn: starts lifted towards the lens on a diagonal, lands as weft row 0
  vec2 dir = vec2(cos(uAng), sin(uAng)), ax = vec2(dir.y, -dir.x);
  float zh = -uH + uCrimp * A * cos(PI * w0.x);
  // the hero yarn floats square to the lens until it lands; then it lies in the (tipped) cloth
  float htl = uTilt * clamp(1. - uH / 1.6, 0., 1.);
  vec3 hp = hitT(p, zh, htl); float hd = hp.z; vec2 wh = hp.xy;
  zh = -uH + uCrimp * A * cos(PI * wh.x); hp = hitT(p, zh, htl); hd = hp.z; wh = hp.xy;
  float sH = dot(wh, ax) / R, aH = dot(wh, dir);
  float cocH = uAp * abs(hd - uFd) / hd * hd / F / R + .004 * hd / R;
  float inH = floor(wh.x + .5); bool underH = uCrimp > .5 && mod(inH, 2.) < .5;
  RIMW = 1.; LITE = pool * 1.15 * exp(-max(hd - uDc + 1.6, 0.) * .35);
  vec4 hy = yarn(sH, aH, cocH, gold, dir, 3.3, underH ? .5 + .5 * smoothstep(.3, .62, abs(wh.x - inH)) : 1.);
  // backlit fuzz: loose fibres standing off the yarn glow in the rim light
  vec3 fuzz = vec3(0.);
  if (abs(sH) < 2.2) for (int m = 0; m < 7; m++) {
    float fm = float(m), sg = mod(fm, 2.) < .5 ? 1. : -1.;
    float sm = sg * (1.03 + (.12 + .45 * h1(fm)) * pow(.5 + .5 * sin(aH * (1.1 + h1(fm + 9.)) + fm * 2.3 + uT * .25), 2.));
    float wdt = .018 + cocH;
    float g = (1. - smoothstep(0., wdt, abs(sH - sm))) * smoothstep(.5, .9, sin(aH * .6 + fm * 1.9) * .5 + .5) * (1. - .85 * uCrimp);
    fuzz += vec3(1., .86, .62) * g * .7 * (.3 + pool) / (1. + cocH * 8.) * (1. - uNeu);
  }
  if (hy.a > 0.) { S[n] = hy; D[n] = hd - .001; n++; }
  // sort near → far and composite
  for (int a = 1; a < 8; a++) { if (a >= n) break; for (int b = a; b > 0; b--) { if (D[b] < D[b - 1]) { vec4 t = S[b]; S[b] = S[b - 1]; S[b - 1] = t; float u = D[b]; D[b] = D[b - 1]; D[b - 1] = u; } } }
  vec4 acc = vec4(0.);
  for (int a = 0; a < 8; a++) { if (a >= n) break; acc += (1. - acc.a) * S[a]; }
  vec3 col = acc.rgb + (1. - acc.a) * bgCol(p) + fuzz;
  col = mix(col, bgCol(p), smoothstep(uDc * 1.8, uDc * 3.6, H0.z));   // far side of the tipped cloth fades into the dark
  // floating dust, out of focus: hexagon-ish bokeh with bright rims
  for (int m = 0; m < 34; m++) {
    float fm = float(m);
    float z = .8 + 9. * h1(fm * 3.1);
    vec2 wp = vec2(h1(fm) * 2. - 1., h1(fm + 17.) * 2. - 1.) * vec2(1.1, .65) * z * .9;
    wp += vec2(sin(uT * .09 + fm), cos(uT * .07 + fm * 1.3)) * .25 * z * .1;
    vec2 sp = (wp - uCam * .4) * F / z;
    float coc = uAp * abs(z - uFd) / z * 1.4 + .002;
    float d = length(p - sp) / coc;
    if (d < 1.1) {
      float disk = (1. - smoothstep(.86, 1.02, d)) * (.45 + .55 * smoothstep(.5, .98, d));
      float e = .0009 / (coc * coc + .0004) * (.4 + .6 * h1(fm + 5.));
      col += mix(vec3(1., .78, .5), vec3(.6, .75, 1.), step(.75, h1(fm + 2.))) * disk * min(e, 1.) * .5 * (1. - uNeu);
    }
  }
  o = vec4(col, 1.);
}`;
  const PS = `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform vec2 uRes; uniform float uT, uLb, uNeu;
in vec2 vUv; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 uv = vUv, d = uv - .5;
  float ca = .0035 * length(d) * 2.;
  vec3 c = vec3(texture(uTex, uv - d * ca).r, texture(uTex, uv).g, texture(uTex, uv + d * ca).b);
  vec3 bl = textureLod(uTex, uv, 3.).rgb * .35 + textureLod(uTex, uv, 5.).rgb * .4 + textureLod(uTex, uv, 6.5).rgb * .3;
  vec3 raw = c;
  c += max(bl - .28, 0.) * .7 * (1. - uNeu);
  c *= .62;
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  c = sqrt(max(c, 0.));
  c = mix(c, sqrt(max(raw * .95, 0.)), uNeu);
  c *= 1. - .7 * (1. - uNeu * .8) * pow(length(d * vec2(1., .8)) * 1.3, 2.2);
  c += (h(gl_FragCoord.xy + fract(uT * 13.) * 91.) - .5) * .035 * (1. - uNeu);
  o = vec4(c, 1.);
}`;
  function create(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false });
    if (!gl) return null;
    const hdr = !!gl.getExtension('EXT_color_buffer_float') && !!gl.getExtension('OES_texture_float_linear');
    const mk = (fs) => {
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      const U = {}; const nU = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); for (let i = 0; i < nU; i++) { const a = gl.getActiveUniform(pr, i); U[a.name] = gl.getUniformLocation(pr, a.name); }
      return { pr, U };
    };
    const scene = mk(FS), post = mk(PS);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture(), fb = gl.createFramebuffer(); let TW = 0, TH = 0;
    function alloc(w, h) {
      TW = w; TH = h; gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, hdr ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    }
    const smooth = x => x * x * (3 - 2 * x), ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, seg = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a))), lerp = (a, b, t) => a + (b - a) * t;
    return {
      draw(k, t, opt = {}) {
        const dpr = Math.min(devicePixelRatio || 1, window.VC_DPR || 2) * (opt.scale || (window.VC_MOB || window.VC_LITE ? .5 : .7));
        const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
        if (!w || !h) return;
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        if (w !== TW || h !== TH) alloc(w, h);
        const mob = canvas.clientWidth < 820;
        // the shot list: lens almost on the yarn → slide along it → it lands as weft → the camera keeps pulling back
        // until the threads are just cloth (≈30 px a thread, the loom's own scale), lit evenly, and the loom takes over
        const land = ease(seg(k, .14, .42)), back = seg(k, .12, 1);
        const Dc = Math.exp(lerp(Math.log(3.9), Math.log(38), ease(back))) + .06 * Math.sin(t * .4) * (1 - back);
        const H = lerp(1.6, 0, land);
        const ang = lerp(-.4, 0, ease(seg(k, .12, .4)));
        const heroD = Dc - H;
        const fd = lerp(heroD, Dc, ease(seg(k, .2, .45)));
        const ap = lerp(.055, .02, ease(seg(k, .5, 1)));
        const camX = lerp(mob ? 0 : -.62, 0, ease(seg(k, 0, .45))) + lerp(-.25, .25, k) * (1 - land) + .04 * Math.sin(t * .23) * (1 - back);
        const camY = (mob ? -.4 : 0) * (1 - land) + .03 * Math.cos(t * .19) * (1 - back);
        const roll = lerp(-.14, 0, ease(seg(k, 0, .6))) + .015 * Math.sin(t * .17) * (1 - back);
        const neu = smooth(seg(k, .7, 1));
        const tilt = lerp(.8, 0, ease(seg(k, .3, .86))) + .03 * Math.sin(t * .21) * (1 - back);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h);
        gl.useProgram(scene.pr); const U = scene.U;
        gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uT, t); gl.uniform1f(U.uDc, Dc); gl.uniform1f(U.uH, H); gl.uniform1f(U.uAng, ang); gl.uniform1f(U.uRoll, roll);
        gl.uniform1f(U.uFd, fd); gl.uniform1f(U.uAp, ap); gl.uniform1f(U.uRows, seg(k, .3, .6)); gl.uniform1f(U.uCrimp, ease(seg(k, .28, .5))); gl.uniform1f(U.uNeu, neu); gl.uniform1f(U.uTilt, tilt); gl.uniform2f(U.uCam, camX, camY);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindTexture(gl.TEXTURE_2D, tex); gl.generateMipmap(gl.TEXTURE_2D);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
        gl.useProgram(post.pr); gl.uniform1i(post.U.uTex, 0); gl.uniform2f(post.U.uRes, w, h); gl.uniform1f(post.U.uT, t); gl.uniform1f(post.U.uNeu, neu);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  }
  global.VisioMacro = { create };
})(window);
