/* Visiocolor · jacquard.js
   One full-screen shader for the jacquard section: the point-paper lifting plan as a paper sheet, then the same
   plan raised into real yarns — navy silk warp, metallic gold weft — woven row by row behind a moving fell line,
   lit with an anisotropic (Kajiya-Kay) highlight, so the damask figure flips between bright and dark as the light turns.
     VisioJacquard.create(canvas, lift(Uint8Array RGBA N*N*4), N) → { draw(state) }                                   */
(function () {
  const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
precision highp float; out vec4 o;
uniform vec2 uRes, uCam; uniform float uT, uZoom, uTilt, uYaw, uRows, uPlan, uYarn, uRisk, uFix, uLight, uN, uHi;
uniform highp usampler2D uTex;
float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
uvec4 cellAt(ivec2 c){ int n = int(uN); return texelFetch(uTex, ivec2(((c.x % n) + n) % n, ((c.y % n) + n) % n), 0); }
float liftAt(ivec2 c){ uvec4 v = cellAt(c); float L = float(v.r > 0u); if (v.b > 0u && uFix > .5) L = 1.; /* a tie lifts the warp over the long float */ return L; }
vec3 aniso(vec3 T, vec3 n, vec3 l, vec3 v, float shin){ vec3 H = normalize(l + v); float th = dot(T, H); return vec3(pow(sqrt(max(0., 1. - th * th)), shin) * smoothstep(0., .2, dot(n, l))); }
void main(){
  vec2 px = gl_FragCoord.xy - uRes * .5; float H = uRes.y, f = H * 1.4;
  float cx = cos(uTilt), sx = sin(uTilt), cz = cos(uYaw), sz = sin(uYaw);
  mat3 Rx = mat3(1,0,0, 0,cx,sx, 0,-sx,cx), Rz = mat3(cz,sz,0, -sz,cz,0, 0,0,1), R = Rx * Rz;
  vec3 e = vec3(0., 0., -f), dir = normalize(vec3(px, f)), n0 = R * vec3(0, 0, -1);
  vec3 bg = vec3(.0012, .0013, .002) + vec3(.002, .004, .008) * max(0., 1. - length(px / H));
  float dn = dot(dir, n0); if (dn > -1e-4) { o = vec4(sqrt(bg), 1.); return; }
  float t = dot(-e, n0) / dn; vec3 P = e + dir * t;
  vec3 Xa = R * vec3(1, 0, 0), Ya = R * vec3(0, 1, 0);
  vec2 q = vec2(dot(P, Xa), dot(P, Ya));
  vec2 c = uCam + vec2(q.x, -q.y) / uZoom;            // thread coordinates: x = warp ends, y = picks (downwards)
  ivec2 ic = ivec2(floor(c)); vec2 fc = fract(c);
  float ps = length(fwidth(c));                        // thread size of one pixel, for level of detail
  // view and light in the cloth's own frame
  vec3 v = normalize(vec3(dot(-dir, Xa), -dot(-dir, Ya), dot(-dir, -n0)));
  vec3 l = normalize(vec3(cos(uLight) * .85, sin(uLight) * .85, .5));
  uvec4 cv = cellAt(ic); float L = liftAt(ic), fig = float(cv.a > 0u), risk = float(cv.g > 0u), tie = float(cv.b > 0u);
  bool sheet = all(greaterThanEqual(c, vec2(0.))) && all(lessThan(c, vec2(uN)));
  // ── paper: the black-and-white lifting plan on point paper ──
  vec3 paper = bg;
  if (sheet && c.y < uPlan) {
    vec3 tint = fig > .5 ? vec3(.93, .86, .70) : vec3(.80, .84, .93);
    paper = L > .5 ? vec3(.07, .075, .1) : tint;
    if (risk > .5) paper = mix(paper, vec3(.95, .22, .18), uRisk * .85 * (1. - (tie * step(.5, uFix))));
    if (risk > .5 && tie > .5 && uFix > .5) paper = mix(paper, vec3(.2, .85, .55), clamp((uFix - .5) * 2., 0., 1.));
    vec2 eg = min(fc, 1. - fc); float gl = smoothstep(.07 + ps, .0, min(eg.x, eg.y));
    paper = mix(paper, vec3(.45, .5, .6), gl * .35 * (1. - smoothstep(.15, .5, ps)));
    vec2 e8 = abs(fract(c / 8. + .5) - .5) * 8.; paper = mix(paper, vec3(.55, .6, .7), smoothstep(.05 + ps, 0., min(e8.x, e8.y)) * .5);
  }
  if (sheet && abs(c.y - uPlan) < 1.2 && uPlan < uN) paper += vec3(.15, .75, .95) * (1. - abs(c.y - uPlan) / 1.2) * .7;
  // ── yarn: the woven cloth ──
  vec3 navy = vec3(.012, .02, .075), gold = vec3(.62, .38, .075);
  bool woven = c.y < uRows;
  float Lu = liftAt(ic + ivec2(0, -1)), Ld = liftAt(ic + ivec2(0, 1)), Ll = liftAt(ic + ivec2(-1, 0)), Lr = liftAt(ic + ivec2(1, 0));
  float wx = (fc.x - .5) / .485, wy = (fc.y - .5) / .49;
  float hW = sqrt(max(0., 1. - wx * wx)), hF = sqrt(max(0., 1. - wy * wy));
  float Hw = -1., Hf = -1.; float bendW = 1., bendF = 1., slW = 0., slF = 0.;
  if (abs(wx) < 1.) {
    if (woven && L > .5) { float a = Lu < .5 ? smoothstep(0., .32, fc.y) : 1., b = Ld < .5 ? smoothstep(0., .32, 1. - fc.y) : 1.; bendW = min(a, b); slW = (Lu < .5 && fc.y < .32 ? -1. : 0.) + (Ld < .5 && fc.y > .68 ? 1. : 0.); Hw = mix(.22, .55 + .45 * hW, bendW); }
    else Hw = woven ? .22 * hW : .45 * hW;
  }
  if (woven && abs(wy) < 1.) {
    if (L < .5) { float a = Ll > .5 ? smoothstep(0., .32, fc.x) : 1., b = Lr > .5 ? smoothstep(0., .32, 1. - fc.x) : 1.; bendF = min(a, b); slF = (Ll > .5 && fc.x < .32 ? -1. : 0.) + (Lr > .5 && fc.x > .68 ? 1. : 0.); Hf = mix(.22, .55 + .45 * hF, bendF); }
    else Hf = .22 * hF;
  }
  vec3 yarn = vec3(.002);
  float glint = 0.;
  if (Hw > 0. || Hf > 0.) {
    bool isW = Hw >= Hf; float Hh = max(Hw, Hf);
    float st = isW ? sin((fc.y * 2.6 + wx * .7 + float(ic.x) * .37) * 18.85) : sin((fc.x * 2.6 + wy * .7 + float(ic.y) * .29) * 18.85);
    vec3 n = isW ? normalize(vec3(wx * 1.15, slW * .9 * (1. - bendW) * 2., hW + .15)) : normalize(vec3(slF * .9 * (1. - bendF) * 2., wy * 1.15, hF + .15));
    vec3 T = isW ? normalize(vec3(st * .18, 1., 0.)) : normalize(vec3(1., st * .18, 0.));
    vec3 alb = isW ? navy : gold; alb *= (.92 + .08 * st) * (.86 + .28 * h1(isW ? vec2(float(ic.x), 3.) : vec2(7., float(ic.y))));
    float dif = .1 + .9 * pow(max(dot(n, l), 0.), 1.4);
    vec3 sp = isW ? aniso(T, n, l, v, 90.) * vec3(.35, .45, .85) * (.32 + .1 * st) : aniso(T, n, l, v, 26.) * vec3(1., .78, .4) * .85;
    
    float ao = .22 + .78 * pow(clamp(Hh, 0., 1.), .8); float other = isW ? Hf : Hw; if (other > 0.) ao *= .75 + .25 * smoothstep(0., .25, Hh - other);
    yarn = (alb * dif + sp + glint * vec3(1., .85, .5)) * ao;
    if (!woven) yarn *= .55;
  }
  // far away a thread is smaller than a pixel: light the weave as a flat anisotropic surface, so the damask still flips
  float lod = smoothstep(.28, .85, ps);
  if (lod > 0.) {
    vec3 nf = vec3(0, 0, 1); float wt = woven ? L : 1.;
    vec3 cw = navy * (.2 + .8 * max(l.z, 0.)) + aniso(vec3(0, 1, 0), nf, l, v, 90.) * vec3(.35, .45, .85) * .35;
    vec3 cf = gold * (.2 + .8 * max(l.z, 0.)) + aniso(vec3(1, 0, 0), nf, l, v, 26.) * vec3(1., .78, .4) * .6;
    vec3 flat_ = mix(cf, cw, wt) * .78; if (!woven) flat_ = navy * .5;
    yarn = mix(yarn, flat_, lod);
  }
  // the fell line and the shuttle running along it
  float fd = c.y - uRows;
  if (uRows < 1e4) { yarn += vec3(.2, .75, 1.) * exp(-abs(fd) * 4.) * .22 * uYarn; float sx2 = fract(uT * .45) * 60. - 30. + uCam.x; yarn += vec3(1., .9, .6) * exp(-length(vec2((c.x - sx2) * .25, fd * 1.5))) * .6 * uYarn * (1. - smoothstep(.3, .8, ps)); }
  vec3 col = mix(paper, yarn, uYarn);
  // fog toward the horizon when the camera tilts
  float fog = exp(-max(0., t - f) / (f * 5.)); col = mix(bg, col, fog);
  col *= 1. - .35 * dot(px / uRes, px / uRes);
  col = col / (1. + col * .9);                         // soft tone curve: highlights roll off instead of blowing out
  col *= 1.25;
  o = vec4(pow(col, vec3(1. / 2.2)), 1.);
}`;
  function create(canvas, data, N) {
    const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false }); if (!gl) return null;
    const sh = (ty, s) => { const x = gl.createShader(ty); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P));
    gl.useProgram(P);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8UI, N, N, 0, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const U = {}; ['uRes', 'uCam', 'uT', 'uZoom', 'uTilt', 'uYaw', 'uRows', 'uPlan', 'uYarn', 'uRisk', 'uFix', 'uLight', 'uN', 'uHi', 'uTex'].forEach(k => U[k] = gl.getUniformLocation(P, k));
    gl.uniform1i(U.uTex, 0); gl.uniform1f(U.uN, N);
    return {
      draw(s) {
        const dpr = Math.min(devicePixelRatio || 1, window.VC_LITE ? 1 : window.VC_MOB ? 1.25 : 1.6), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
        if (!w || !h) return;
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        gl.viewport(0, 0, w, h);
        gl.uniform2f(U.uRes, w, h); gl.uniform2f(U.uCam, s.cx, s.cy); gl.uniform1f(U.uT, s.t); gl.uniform1f(U.uZoom, s.zoom * dpr);
        gl.uniform1f(U.uTilt, s.tilt); gl.uniform1f(U.uYaw, s.yaw); gl.uniform1f(U.uRows, s.rows); gl.uniform1f(U.uPlan, s.plan);
        gl.uniform1f(U.uYarn, s.yarn); gl.uniform1f(U.uRisk, s.risk); gl.uniform1f(U.uFix, s.fix); gl.uniform1f(U.uLight, s.light); gl.uniform1f(U.uHi, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  }
  window.VisioJacquard = { create };
})();
