/* Visiocolor — raport, in one camera move. A single tile floats in the dark; the repeats pop out around it
   ring by ring; the camera tips down and flies low over an endless bolt of the cloth (the seams light up and
   show nothing to hide); the rows slide half a repeat for the %50 check; finally the original, before it was
   made seamless, sits beside the result under a handle you can drag.
     VisioRepeat3D.create(canvas, seamlessImg, rawCanvas) → { draw(state) }                          */
(function (global) {
  'use strict';
  const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
precision highp float; out vec4 o;
uniform vec2 uRes; uniform float uT, uTilt, uYaw, uDist, uTiles, uSeam, uSplit, uOff, uFly, uTile, uCmp;
uniform sampler2D uTex, uRaw;
float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 px = gl_FragCoord.xy - uRes * .5; float H = uRes.y;
  float f = H * 1.3;
  float cx = cos(uTilt), sx = sin(uTilt), cz = cos(uYaw), sz = sin(uYaw);
  mat3 Rx = mat3(1,0,0, 0,cx,sx, 0,-sx,cx), Rz = mat3(cz,sz,0, -sz,cz,0, 0,0,1);
  mat3 R = Rx * Rz;
  vec3 e = vec3(0., 0., -f * uDist), dir = normalize(vec3(px, f)), n0 = R * vec3(0, 0, -1);
  vec3 bg = vec3(.035, .036, .048) + vec3(.02, .04, .07) * (1. - length(px / H));
  float dn = dot(dir, n0); if (dn > -1e-4) { o = vec4(bg, 1.); return; }
  float t = dot(-e, n0) / dn; vec3 P = e + dir * t;
  vec2 q = vec2(dot(P, R * vec3(1, 0, 0)), dot(P, R * vec3(0, 1, 0)));
  vec2 c = q / uTile + vec2(.5, .5 - uFly);
  // gradients of the continuous coordinate: sampling with these keeps the mip level steady across tile edges (no seam lines)
  vec2 gx = dFdx(c), gy = dFdy(c);
  vec2 cell = floor(c);
  // half-drop: every other column slides half a repeat
  float odd = mod(cell.x, 2.); c.y += odd * .5 * uOff; cell = floor(c);
  vec2 f2 = fract(c);
  // repeats pop out ring by ring around the master tile
  float d = length(cell + vec2(0., floor(uFly))), pop = clamp(uTiles - d, 0., 1.); pop = pop * pop * (3. - 2. * pop);
  vec2 g = (f2 - .5) / max(pop, .001) + .5;
  bool inside = pop > .001 && all(greaterThan(g, vec2(0.))) && all(lessThan(g, vec2(1.)));
  // fog toward the horizon
  float fog = exp(-max(0., t - f * uDist) / (f * 7.));
  if (!inside) { float dots = step(.94, fract(c.x * 4.)) * step(.94, fract(c.y * 4.)) * .06; o = vec4(bg + dots * fog, 1.); return; }
  bool raw = gl_FragCoord.x < uSplit * uRes.x && uCmp > .5;
  vec2 tg = vec2(g.x, 1. - g.y), dgx = vec2(gx.x, -gx.y) / max(pop, .001), dgy = vec2(gy.x, -gy.y) / max(pop, .001);
  vec3 col = raw ? textureGrad(uRaw, tg, dgx, dgy).rgb : textureGrad(uTex, tg, dgx, dgy).rgb;
  col = pow(col, vec3(2.2));
  // soft studio light across the cloth, a little sheen that travels
  float sheen = pow(max(0., 1. - abs(q.x / uTile * .35 + q.y / uTile * .2 - sin(uT * .4) * 2.)), 6.) * .18;
  col *= .78 + .3 * (1. - length(px / H) * .6);
  col += sheen * (col + .05);
  // seams: thin light at every repeat edge; the sweep shows there is nothing to hide
  vec2 eg = min(g, 1. - g); float edge = min(eg.x, eg.y);
  float sweep = .5 + .5 * sin((cell.x + cell.y) * .9 - uT * 2.4);
  float seamGlow = smoothstep(.012, .0, edge) * uSeam * (.35 + .65 * sweep);
  col += vec3(.15, .55, .95) * seamGlow;
  // the master tile keeps a white frame while it is alone
  if (cell == vec2(0., -floor(uFly)) || (abs(cell.x) < .5 && abs(cell.y + floor(uFly)) < .5)) col += vec3(.9) * smoothstep(.006, .0, edge) * clamp(1.6 - uTiles, 0., 1.);
  col = mix(bg * bg, col * pop, fog);
  o = vec4(pow(col, vec3(1. / 2.2)), 1.);
}`;
  function create(canvas, img, raw) {
    const gl = canvas.getContext('webgl2', { antialias: true }); if (!gl) return null;
    const sh = (ty, s) => { const x = gl.createShader(ty); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['uRes', 'uT', 'uTilt', 'uYaw', 'uDist', 'uTiles', 'uSeam', 'uSplit', 'uOff', 'uFly', 'uTile', 'uCmp', 'uTex', 'uRaw'].forEach(k => U[k] = gl.getUniformLocation(P, k));
    const mk = (src, unit, wrap) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 12); return t; };
    mk(img, 0, true); mk(raw, 1, false);
    gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uRaw, 1);
    return {
      draw(s) {
        const dpr = Math.min(devicePixelRatio || 1, window.VC_DPR || 2), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        gl.viewport(0, 0, w, h); gl.useProgram(P);
        gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uT, s.t); gl.uniform1f(U.uTilt, s.tilt); gl.uniform1f(U.uYaw, s.yaw); gl.uniform1f(U.uDist, s.dist);
        gl.uniform1f(U.uTiles, s.tiles); gl.uniform1f(U.uSeam, s.seam); gl.uniform1f(U.uSplit, s.split); gl.uniform1f(U.uOff, s.off); gl.uniform1f(U.uFly, s.fly);
        gl.uniform1f(U.uTile, h * s.tile); gl.uniform1f(U.uCmp, s.cmp);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  }
  global.VisioRepeat3D = { create };
})(window);
