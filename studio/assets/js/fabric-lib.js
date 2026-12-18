/* Visiocolor — shared fabric library
   The cloth presets and the procedural weave (GLSL) used by both the fabric simulator (fabric.html)
   and the 3D model page (model.html), so a fabric looks the same wherever it is shown. */
(function (global) {
  'use strict';
  const FABS = [
    { n: 'Pamuk poplin', d: 'Bezayağı · gömleklik', g: 115, p: { type: 0, warp: '#6f93c4', weft: '#e6ebf0', rough: .8, sheen: .14, tint: .25, metal: 0, relief: .55, density: 24, gap: .08, slub: .06, fuzz: .15, trans: .3, ao: .6, abraj: 0, stiff: .35, scale: 1 } },
    { n: 'İpek saten', d: 'Saten · akışkan, parlak', g: 85, p: { type: 2, warp: '#d9bf98', weft: '#a8875f', rough: .3, sheen: .3, tint: .65, metal: 0, relief: .35, density: 46, gap: .02, slub: 0, fuzz: 0, trans: .55, ao: .45, abraj: 0, stiff: .04, scale: 1 } },
    { n: 'Kadife', d: 'Hav · derin renk, kenar ışıltısı', g: 330, p: { type: 4, warp: '#6a1023', weft: '#6a1023', rough: .9, sheen: .95, tint: .85, metal: 0, relief: .4, density: 28, gap: 0, slub: 0, fuzz: .75, trans: .05, ao: .7, abraj: 0, stiff: .3, scale: 1 } },
    { n: 'Keten', d: 'Bezayağı · flamlı, kaba iplik', g: 190, p: { type: 0, warp: '#cdb991', weft: '#bba680', rough: .88, sheen: .06, tint: .1, metal: 0, relief: .9, density: 11, gap: .16, slub: .85, fuzz: .35, trans: .4, ao: .8, abraj: .12, stiff: .55, scale: 1 } },
    { n: 'Polyester krep', d: 'Krep · kumlu, yarı mat', g: 140, p: { type: 3, warp: '#b07a7c', weft: '#a46f72', rough: .62, sheen: .28, tint: .45, metal: 0, relief: .75, density: 28, gap: .05, slub: .2, fuzz: .05, trans: .35, ao: .6, abraj: 0, stiff: .12, scale: 1 } },
    { n: 'Döşemelik jakar', d: 'Jakar · kabartmalı figür', g: 420, p: { type: 5, warp: '#cfa95f', weft: '#1b5563', rough: .5, sheen: .35, tint: .5, metal: .18, relief: 1, density: 15, gap: .03, slub: .1, fuzz: .1, trans: .02, ao: .85, abraj: 0, stiff: .8, scale: 1 } },
    { n: 'Denim', d: 'Dimi 3/1 · indigo çözgü, ham atkı', g: 380, p: { type: 1, warp: '#21457c', weft: '#c8bfa9', rough: .86, sheen: .08, tint: .2, metal: 0, relief: .85, density: 14, gap: .05, slub: .5, fuzz: .2, trans: .04, ao: .75, abraj: .3, stiff: .7, scale: 1 } },
  ];
  const WEAVES = ['Bezayağı', 'Dimi', 'Saten', 'Krep', 'Kadife (hav)', 'Jakar'];
  const lin = hex => global.VisioPatterns.hex2rgb(hex).map(v => Math.pow(v / 255, 2.2));

  /* GLSL (ES 3.0) weave: yarn height, normal, direction and cover for six structures.
     Uniforms are prefixed "f" so the chunk can be injected into three.js materials without clashes. */
  const GLSL = `
uniform float fDensity, fRelief, fGap, fSlub, fMetal, fRepeat;
uniform int fType;
uniform sampler2D fStruct;
float fhash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float fnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(fhash(i), fhash(i+vec2(1,0)), f.x), mix(fhash(i+vec2(0,1)), fhash(i+vec2(1,1)), f.x), f.y); }
float ffbm(vec2 p){ float s = 0.0, a = .5; for (int i = 0; i < 4; i++) { s += a * fnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
// band-limited fbm: octaves finer than about two pixels fade to their mean, so distant cloth stays clean
float ffbmf(vec2 p, float fw){ float s = 0.0, a = .5; for (int i = 0; i < 4; i++) { s += a * mix(fnoise(p), .5, smoothstep(.3, .7, fw)); p = p * 2.03 + 17.1; a *= .5; fw *= 2.03; } return s; }
float flum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }

// ── weave structures: 1 where the warp (lengthwise yarn) lies on top ──────────
float fup(vec2 id){
  if (fType == 0) return mod(id.x + id.y, 2.0);                                   // plain (bezayağı)
  if (fType == 1) return mod(id.x + id.y, 4.0) < 2.5 ? 1.0 : 0.0;                 // 3/1 twill (dimi, denim)
  if (fType == 2) return mod(id.x * 2.0 + id.y, 5.0) < .5 ? 0.0 : 1.0;            // 5-end satin, warp floats
  if (fType == 3) return step(.5, fhash(id * 1.37 + .5));                          // crepe: irregular interlacing
  if (fType == 5) {                                                               // jacquard: figure in satin, ground in weft twill
    float fig = textureLod(fStruct, (id + .5) / fDensity / fRepeat, 0.0).r;
    if (fig > .5) return mod(id.x * 2.0 + id.y, 5.0) < .5 ? 0.0 : 1.0;
    return mod(id.x * 3.0 + id.y, 8.0) < .5 ? 1.0 : 0.0;                         // ground: 8-end weft-faced satin
  }
  return 1.0;
}

struct FYarn { float h; vec3 n; vec3 t; float warp; float yid; float cav; float met; float fib; float gap; };

FYarn fweave(vec2 uv){
  FYarn o; vec2 tt = uv * fDensity; vec2 id = floor(tt), f = fract(tt);
  if (fType == 4) {   // velvet: a dense pile of cut fibres, no interlacing visible; brushed and crushed patches
    float n1 = fnoise(tt * 2.3), n2 = fnoise(tt * 6.1 + 3.0), n3 = fnoise(tt * 13.0);
    o.h = .45 + .35 * n1 + .2 * n3;
    o.n = normalize(vec3((n2 - .5) * .9, (n3 - .5) * .9, 1.0 / max(fRelief, .04)));
    o.t = vec3(0.0, 1.0, 0.0); o.warp = 1.0; o.yid = fhash(floor(tt * 1.5)); o.cav = .7 + .3 * n1; o.met = 0.0; o.fib = n3; o.gap = 0.0;
    return o;
  }
  float top = fup(id); bool warp = top > .5;
  // length of the float this yarn makes over the crossing yarns (long in satin, short in plain weave)
  float a0 = 0.0, a1 = 0.0; bool s0 = true, s1 = true;
  for (int k = 1; k <= 4; k++) {
    vec2 dk = warp ? vec2(0.0, float(k)) : vec2(float(k), 0.0);
    if (s1 && fup(id + dk) == top) a1 = float(k); else s1 = false;
    if (s0 && fup(id - dk) == top) a0 = float(k); else s0 = false;
  }
  float along = warp ? f.y : f.x, across = warp ? f.x : f.y;
  float yarn = warp ? id.x : id.y, alongAbs = warp ? tt.y : tt.x;
  float sl = fnoise(vec2(yarn * 7.31, alongAbs * .21)) - .5;                     // slub: thick & thin places
  float w = (1.0 - fGap) * (1.0 + fSlub * sl * 1.1);
  float wob = fSlub * (fnoise(vec2(yarn * 3.7, alongAbs * .45)) - .5) * .3;
  float c = (across - .5 - wob) / (w * .5);
  float s = (along + a0) / (a0 + a1 + 1.0);
  float arch = pow(max(sin(PI * s), 0.0), .5);
  float prof = pow(max(0.0, 1.0 - c * c), .38);                                   // yarns are flattened ovals, not tubes
  bool inY = abs(c) < 1.0;
  float other = ((warp ? f.y : f.x) - .5) / ((1.0 - fGap) * .5);                 // the crossing yarn seen in the gaps
  float under = sqrt(max(0.0, 1.0 - other * other)) * .3;
  float twist = sin((alongAbs * 2.4 + c * .45 + fhash(vec2(yarn, 7.0)) * 6.283) * 6.283);   // ply twist striations
  float fib = fnoise(vec2(alongAbs * 30.0 + c * 3.0, (across + yarn) * 11.0)) * .7 + fnoise(vec2(alongAbs * 71.0, (across + yarn) * 23.0)) * .3;   // individual fibres
  o.h = inY ? prof * (.62 + .38 * arch) + .1 * twist * prof + .08 * (fib - .5) : under;
  float dc = inY ? -c * 1.4 * (.62 + .38 * arch) + .5 * twist * prof : 0.0;
  float ds = inY ? 1.2 * cos(PI * s) * prof / (a0 + a1 + 1.0) + .6 * (fib - .5) : 0.0;
  vec3 nY = normalize(vec3(-dc * 1.6, -ds * 1.8, 1.0 / max(fRelief, .04)));
  o.n = warp ? nY : vec3(nY.y, nY.x, nY.z);
  vec3 tY = normalize(vec3(-dc * .15, 1.0, ds * 1.2 * fRelief));
  o.t = warp ? tY : vec3(tY.y, tY.x, tY.z);
  o.warp = inY ? (warp ? 1.0 : 0.0) : (warp ? 0.0 : 1.0);
  o.yid = fhash(vec2(yarn, warp ? 1.0 : 2.0));
  o.cav = inY ? .5 + .5 * prof * (.55 + .45 * arch) : .18;
  o.gap = inY ? 0.0 : 1.0;
  o.met = (inY && !warp && fhash(vec2(id.y, 9.1)) < fMetal * .5) ? 1.0 : 0.0;
  o.fib = fib;
  return o;
}

`;
  global.VisioFabric = { FABS, WEAVES, lin, GLSL };
})(window);
